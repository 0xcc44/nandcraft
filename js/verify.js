// verify.js — build a level circuit and run its tests. No DOM dependencies.

import { Circuit } from './sim.js';
import { comboCases } from './levels.js';
import { padProg, segChar } from './components.js';

/** Create a circuit containing the level's fixed IO parts. */
export function buildLevelCircuit(level, registry, layout = null) {
  const c = new Circuit(registry);
  level.inputs.forEach((inp, i) => {
    const pos = layout?.inputs?.[i] || { x: 0, y: 32 + i * 96 };
    c.addPart('IN', pos.x, pos.y, { id: `io_${inp.id}`, fixed: true, label: inp.label, width: inp.w });
  });
  level.outputs.forEach((out, i) => {
    const pos = layout?.outputs?.[i] || { x: 640, y: 32 + i * 96 };
    c.addPart('OUT', pos.x, pos.y, { id: `io_${out.id}`, fixed: true, label: out.label, width: out.w });
  });
  for (const fx of level.fixtures || []) {
    const part = c.addPart(fx.type, fx.x, fx.y, { id: `fx_${fx.id}`, fixed: true });
    if (fx.state) {
      part.stateInit = fx.state; // survives Circuit.reset()
      Object.assign(c.state.get(part.id), JSON.parse(JSON.stringify(fx.state)));
    }
  }
  // wiring the level starts with — used by levels whose puzzle is the software
  for (const [from, to] of level.prewired || []) {
    const ref = (r) => {
      if (r.includes('.')) return { part: r.slice(0, r.lastIndexOf('.')), pin: r.slice(r.lastIndexOf('.') + 1) };
      const inp = level.inputs.find(i => i.id === r);
      return { part: `io_${r}`, pin: inp ? 'out' : 'in' };
    };
    c.connect(ref(from), ref(to));
  }
  return c;
}

/** The programmable chip on a level's board, if it has one. */
export function programmablePart(circuit) {
  return [...circuit.parts.values()].find(p => ['CPU8', 'ROM8', 'CPU', 'ROM', 'RAM16'].includes(p.type));
}

/** Load a level's reference answer: its circuit, plus its program or microcode if it has one. */
export function applySolution(circuit, level, solutionData) {
  circuit.load(solutionData);
  if (level.solution?.program) {
    const chip = programmablePart(circuit);
    if (chip) circuit.state.get(chip.id).prog = padProg(level.solution.program);
  }
  if (level.solution?.ucode) {
    const rom = [...circuit.parts.values()].find(p => p.type === 'MCODE');
    if (rom) circuit.state.get(rom.id).ucode = level.solution.ucode.map(r => [...r]);
  }
  if (level.solution?.table) {
    const rom = [...circuit.parts.values()].find(p => p.type === 'SEGROM');
    if (rom) circuit.state.get(rom.id).table = [...level.solution.table];
  }
}

const setEnv = (c, level, env) => {
  for (const [id, v] of Object.entries(env)) c.setInput(`io_${id}`, v);
};

const readOuts = (c, level) => {
  const res = {};
  for (const o of level.outputs) res[o.id] = c.readOut(`io_${o.id}`);
  return res;
};

const outsMatch = (expected, actual) =>
  Object.entries(expected).every(([k, v]) => actual[k] === v);

/**
 * Run a level's tests against the circuit. Resets signal + part state first
 * (callers wanting to preserve interactive state should snapshot/restore).
 * Returns {pass, total, failures:[{label, inputs, expected, actual, unstable, note}]}.
 */
export function runTests(circuit, level) {
  const t = level.tests;
  const failures = [];
  let total = 0;

  if (!t) return { pass: true, total: 0, failures };

  circuit.reset();
  circuit.settle();

  if (t.kind === 'combo') {
    for (const env of comboCases(level)) {
      total++;
      setEnv(circuit, level, env);
      const stable = circuit.settle();
      const expected = t.expect(env);
      const actual = readOuts(circuit, level);
      const shorted = circuit.shorts.size > 0;
      if (!stable || shorted || !outsMatch(expected, actual)) {
        failures.push({ inputs: { ...env }, expected, actual, unstable: !stable, shorted });
        if (failures.length >= 8) break;
      }
    }
  } else if (t.kind === 'program') {
    // one run, or several with different switch settings (e.g. signed / unsigned readout)
    const runs = t.runs || [{ inputs: {}, expectSeq: t.expectSeq, expectFinal: t.expectFinal, expectShown: t.expectShown, note: t.note }];
    const outId = `io_${level.outputs[0].id}`;
    // a free-running clock on the board (a display's 555) ticks once per CPU tick here
    const clocks = [...circuit.parts.values()].filter(p => p.type === 'CLOCK');
    const display = [...circuit.parts.values()].find(p => p.type === 'DISP4');
    for (const run of runs) {
      total++;
      if (run !== runs[0]) circuit.reset();
      setEnv(circuit, level, run.inputs || {});
      circuit.settle();
      const seen = [];
      for (let i = 0; i < (t.ticks || 120); i++) {
        for (const p of clocks) circuit.state.get(p.id).v ^= 1;
        circuit.setInput('io_cl', 1); circuit.settle();
        for (const p of clocks) circuit.state.get(p.id).v ^= 1;
        circuit.setInput('io_cl', 0); circuit.settle();
        seen.push(circuit.readOut(outId));
      }
      // what the program actually *emitted*: consecutive repeats collapse, and a
      // program that has not produced anything yet should not be judged on its zeros
      const emitted = [];
      for (const v of seen) if (emitted[emitted.length - 1] !== v) emitted.push(v);
      if (run.expectSeq?.[0] !== 0) while (emitted.length && emitted[0] === 0) emitted.shift();
      if (run.expectSeq) {
        const got = emitted.slice(0, run.expectSeq.length);
        if (got.length !== run.expectSeq.length || got.some((v, i) => v !== run.expectSeq[i])) {
          failures.push({ label: 'output', inputs: { ...(run.inputs || {}) }, expected: { sequence: run.expectSeq.join(', ') },
            actual: { sequence: emitted.slice(0, Math.max(8, run.expectSeq.length)).join(', ') || '(nothing)' },
            note: run.note });
        }
      } else if (run.expectFinal !== undefined) {
        const last = seen[seen.length - 1];
        if (last !== run.expectFinal) {
          failures.push({ label: 'final output', inputs: { ...(run.inputs || {}) }, expected: { out: run.expectFinal }, actual: { out: last }, note: run.note });
        }
      }
      if (run.expectShown !== undefined) {
        const digits = display ? (circuit.state.get(display.id)?.digits || [0, 0, 0, 0]) : null;
        const shown = digits ? [3, 2, 1, 0].map(i => segChar(digits[i])).join('') : '(no display)';
        if (shown.trim() !== run.expectShown.trim()) {
          failures.push({ label: 'display', inputs: { ...(run.inputs || {}) }, expected: { display: run.expectShown }, actual: { display: shown }, note: run.note });
        }
      }
    }
  } else if (t.kind === 'seq') {
    const env = {};
    for (let i = 0; i < t.steps.length; i++) {
      const step = t.steps[i];
      total++;
      Object.assign(env, step.set);
      setEnv(circuit, level, env);
      const stable = circuit.settle();
      const actual = readOuts(circuit, level);
      const shorted = circuit.shorts.size > 0;
      if (!stable || shorted || !outsMatch(step.expect, actual)) {
        failures.push({
          label: `step ${i + 1}`, inputs: { ...env }, expected: step.expect,
          actual, unstable: !stable, shorted, note: step.note,
        });
        break; // later steps depend on earlier state; stop at first failure
      }
    }
  }

  return { pass: failures.length === 0, total, failures };
}
