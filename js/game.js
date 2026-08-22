// game.js — level screen controller: palette, live simulation, verify, undo/redo,
// progress, help/result sheets, sandbox.

import { makeRegistry, TYPES, OPS, MNEMONICS, toMenu, fromMenu, padProg, PRESET_PROGRAMS, PRESET_PROGRAMS8, SAP_OPS, SAP, CTRL, CTRL_DESC, BEN_UCODE, BEN_UCODE_FLAGS, COND, emptyUcode, ucodeCells, SEG, SEG_TABLE, emptyTable } from './components.js';

// Programs for the SAP-1's unified RAM: [opcode, operand] per byte, data bytes too.
const sapProg = (rows, data = {}) => { const p = padProg(rows); for (const [a, v] of Object.entries(data)) p[+a] = [(v >> 4) & 15, v & 15]; return p; };
const PRESET_SAP = [
  { id: 'sap42', name: 'Add 28 + 14', prog: sapProg([[SAP.LDA, 14], [SAP.ADD, 15], [SAP.OUT, 0], [SAP.HLT, 0]], { 14: 28, 15: 14 }) },
  { id: 'sapcount', name: 'Count by 5', prog: sapProg([[SAP.LDI, 0], [SAP.ADD, 15], [SAP.OUT, 0], [SAP.JMP, 1]], { 15: 5 }) },
  // Ben's demo once the flags exist: count up in 50s until the adder carries, then back down to zero
  { id: 'sapbounce', name: 'Bounce 0 ↔ 250', prog: sapProg([
    [SAP.OUT, 0], [SAP.ADD, 15], [SAP.JC, 4], [SAP.JMP, 0],
    [SAP.SUB, 15], [SAP.OUT, 0], [SAP.JZ, 0], [SAP.JMP, 4]], { 15: 50 }) },
  // Ben's showpiece: Fibonacci, two terms kept in RAM, until the byte overflows
  { id: 'sapfib', name: 'Fibonacci', prog: sapProg([
    [SAP.LDI, 1], [SAP.STA, 14], [SAP.LDI, 0], [SAP.STA, 15],
    [SAP.OUT, 0], [SAP.LDA, 14], [SAP.ADD, 15], [SAP.STA, 14],
    [SAP.OUT, 0], [SAP.LDA, 15], [SAP.ADD, 14], [SAP.STA, 15], [SAP.JMP, 4]]) },
];
import { LEVELS, CHAPTERS, SANDBOX, levelById, levelIndex, solutionData, comboCases, progLength, bytesUsed } from './levels.js';
import { buildLevelCircuit, runTests, applySolution, programmablePart } from './verify.js';
import { Editor, paletteIcon, geometry } from './editor.js';
import { sound } from './sound.js';
import { Z } from './sim.js';
import { skin, CHIP } from './skin.js';

const $ = (sel) => document.querySelector(sel);
const registry = makeRegistry();

// ——— persistence ———
// All storage access is failure-tolerant (private browsing, sandboxed iframes).
const store = {
  get progress() {
    try { return JSON.parse(localStorage.getItem('nandcraft.progress')) || {}; }
    catch { return this._mem?.progress || {}; }
  },
  set progress(p) {
    (this._mem ||= {}).progress = p;
    try { localStorage.setItem('nandcraft.progress', JSON.stringify(p)); } catch { /* in-memory only */ }
  },
  circuit(id) {
    try { return JSON.parse(localStorage.getItem(`nandcraft.circuit.${id}`)); }
    catch { return this._mem?.[`c.${id}`] || null; }
  },
  saveCircuit(id, data) {
    (this._mem ||= {})[`c.${id}`] = data;
    try { localStorage.setItem(`nandcraft.circuit.${id}`, JSON.stringify(data)); } catch { /* in-memory only */ }
  },
  resetAll() {
    this._mem = {};
    try {
      for (const k of Object.keys(localStorage)) if (k.startsWith('nandcraft.')) localStorage.removeItem(k);
    } catch { /* nothing stored */ }
  },
};

export function progressOf(levelId) { return store.progress[levelId] || null; }
export function isUnlocked(levelId) {
  if (store.progress[levelId]?.done) return true; // a solved level never re-locks
  const i = levelIndex(levelId);
  if (i <= 0) return true;
  return !!store.progress[LEVELS[i - 1].id]?.done;
}
export function unlockedParts() {
  // NAND is seeded so pre-relay-level saves keep their tray; the set dedupes the
  // overlap with the level that now unlocks it.
  const parts = new Set(['NAND']);
  for (const l of LEVELS) if (l.unlocks && store.progress[l.id]?.done) parts.add(l.unlocks);
  return [...parts];
}
export function doneCount() { return LEVELS.filter(l => store.progress[l.id]?.done).length; }
export { store };

// Sandbox-only palette entries that place IN/OUT parts
const SANDBOX_IO = {
  SW1: { name: 'Switch', place: ['IN', 1], desc: 'Tap it to flip between 0 and 1. Wire its output to anything.' },
  SW4: { name: 'Switch ×4', place: ['IN', 4], desc: 'Four switches on one 4-bit output. Tap a bit to flip it.' },
  SW8: { name: 'Switch ×8', place: ['IN', 8], desc: 'Eight switches on one byte-wide output. Tap a bit to flip it.' },
  LAMP1: { name: 'Lamp', place: ['OUT', 1], desc: 'Lights when its input is 1.' },
  LAMP4: { name: 'Lamp ×4', place: ['OUT', 4], desc: 'Four lamps showing a 4-bit value, with the number next to them.' },
  LAMP8: { name: 'Lamp ×8', place: ['OUT', 8], desc: 'Eight lamps showing a whole byte, with the number next to them.' },
};

// ——— part cards: what a part is, and its table ———
const fmtVal = (v) => v === Z ? 'Z' : String(v);
/**
 * A truth table for a combinational part with up to 4 input bits, computed from
 * its own eval; wider parts get a few worked examples instead. Stateful parts
 * (registers, counters, memories) get their pins listed — a table can't say
 * what they do, the clock does.
 */
function partTableHtml(t) {
  if (!t.eval || t.stateful || t.persist || !t.ins.length || !t.outs.length) return '';
  const bits = t.ins.reduce((n, p) => n + p.w, 0);
  let rows, label;
  if (bits <= 4) {
    label = 'Truth table';
    rows = Array.from({ length: 1 << bits }, (_, v) => {
      const vals = []; let shift = bits;
      for (const p of t.ins) { shift -= p.w; vals.push((v >>> shift) & ((1 << p.w) - 1)); }
      return vals;
    });
  } else {
    label = 'Examples';
    let seed = [...t.name].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 7);
    const rnd = () => (seed = (seed * 1103515245 + 12345) >>> 0) >>> 8;
    rows = [t.ins.map(() => 0), ...Array.from({ length: 3 }, () => t.ins.map(p => rnd() % (1 << p.w)))];
  }
  let body = '';
  try {
    body = rows.map(vals => {
      const outs = t.eval(vals, t.init ? t.init() : {});
      return `<tr>${vals.map(v => `<td>${fmtVal(v)}</td>`).join('')}<td class="div"></td>${outs.map(v => `<td>${fmtVal(v)}</td>`).join('')}</tr>`;
    }).join('');
  } catch { return ''; }
  return `<div class="tip-label">${label}</div><table class="truth"><thead><tr>${t.ins.map(p => `<th>${p.n}</th>`).join('')}<th class="div"></th>${t.outs.map(p => `<th>${p.n}</th>`).join('')}</tr></thead><tbody>${body}</tbody></table>`;
}

const LEVEL_IO = {
  IN: { name: 'Input', desc: 'One of this level’s inputs. Tap a bit to flip it and watch your circuit respond; the tests will drive it through every case in the table.' },
  OUT: { name: 'Output', desc: 'One of this level’s outputs. The tests check what it shows — match the table and you are done.' },
};
function partInfoHtml(typeId) {
  const io = SANDBOX_IO[typeId] || LEVEL_IO[typeId];
  if (io) return `<div class="tip-name"><b>${io.name}</b></div><div class="tip-desc">${io.desc}</div>`;
  const t = TYPES[typeId];
  if (!t) return '';
  const pins = (ps) => ps.map(p => p.w > 1 ? `${p.n}[${p.w}]` : p.n).join(', ');
  const chip = skin.breadboard && CHIP[typeId] ? `<span class="tip-chip">${CHIP[typeId]}</span>` : '';
  const cost = t.cost > 0 ? `<span class="tip-chip">${t.cost} NAND</span>` : '';
  const table = partTableHtml(t);
  const pinLine = (t.ins.length || t.outs.length) ? `<div class="tip-pins">${pins(t.ins) || '—'} → ${pins(t.outs) || '—'}</div>` : '';
  return `<div class="tip-name"><b>${t.name}</b>${chip}${cost}</div><div class="tip-desc">${t.desc || ''}</div>${pinLine}${table}` +
    (t.stateful || t.persist ? `<div class="tip-more">${t.edge ? 'Changes only on a rising clock edge.' : 'Keeps state — no single table describes it.'}</div>` : '');
}

/** The rows a combinational level's table shows: everything for small levels, the samples for wide ones. */
function specRows(l) {
  const bits = l.inputs.reduce((n, i) => n + i.w, 0);
  return bits <= 4 ? comboCases(l) : (l.samples || []);
}

/**
 * The level's specification as a table: what the tests will check. With `live`
 * (what the player's circuit currently gives for each row, see specActuals) a
 * second group of columns shows their outputs, wrong ones in red.
 */
function levelSpecHtml(l, live = null) {
  let spec = '';
  if (l.tests?.kind === 'combo') {
    const rows = specRows(l);
    if (rows.length) {
      const ins = l.inputs.map(i => i.id), outs = l.outputs.map(o => o.id);
      const yoursHead = live ? `<th class="div"></th>${outs.map(o => `<th class="yours">${o}</th>`).join('')}` : '';
      spec = `<table class="truth"><thead><tr>${ins.map(i => `<th>${i}</th>`).join('')}<th class="div"></th>${outs.map(o => `<th>${o}</th>`).join('')}${yoursHead}</tr></thead><tbody>` +
        rows.map((env, r) => {
          const exp = l.tests.expect(env);
          const got = live?.[r];
          const yours = got ? `<td class="div"></td>${outs.map(o => got.__short ? `<td class="bad">💥</td>` : `<td class="${got[o] === exp[o] ? 'ok' : 'bad'}">${got[o] === 'Z' ? 'Z' : got[o]}</td>`).join('')}` : '';
          return `<tr>${ins.map(i => `<td>${env[i]}</td>`).join('')}<td class="div"></td>${outs.map(o => `<td>${exp[o]}</td>`).join('')}${yours}</tr>`;
        }).join('') + '</tbody></table>';
      if (l.inputs.reduce((n, i) => n + i.w, 0) > 4) spec = `<p class="spec-note">A few examples:</p>` + spec;
      if (live) {
        const good = live.filter((g, r) => g && !g.__short && l.outputs.every(o => g[o.id] === l.tests.expect(rows[r])[o.id])).length;
        spec = `<p class="spec-score ${good === rows.length ? 'all' : ''}">${good === rows.length ? '✓ every row matches' : `${good} of ${rows.length} rows match — red is yours, wrong`}</p>` + spec;
      }
    }
  } else if (l.tests?.kind === 'seq') {
    spec = `<table class="truth seq"><thead><tr><th>#</th><th>set</th><th class="div"></th><th>expect</th>${live ? '<th class="div"></th><th class="yours">yours</th>' : ''}<th></th></tr></thead><tbody>` +
      l.tests.steps.map((s, i) => {
        const got = live?.[i];
        const yours = got ? `<td class="div"></td><td class="${got.__ok ? 'ok' : 'bad'}">${got.__short ? '💥' : Object.keys(s.expect).map(k => `${k}=${got[k]}`).join(' ')}</td>` : '';
        return `<tr class="${got?.__after ? 'after' : ''}"><td>${i + 1}</td><td>${Object.entries(s.set || {}).map(([k, v]) => `${k}=${v}`).join(' ')}</td><td class="div"></td>` +
          `<td>${Object.entries(s.expect).map(([k, v]) => `${k}=${v}`).join(' ')}</td>${yours}<td class="note">${s.note || ''}</td></tr>`;
      }).join('') + '</tbody></table><p class="spec-note">Steps run in order — earlier steps set up state for later ones.</p>';
    if (live) {
      const first = live.findIndex(g => !g.__ok);
      spec = `<p class="spec-score ${first < 0 ? 'all' : ''}">${first < 0 ? '✓ every step matches' : `goes wrong at step ${first + 1}`}</p>` + spec;
    }
  } else if (l.tests?.kind === 'program') {
    const runs = l.tests.runs || [l.tests];
    spec = `<ul class="spec-runs">` + runs.map(r => {
      const inputs = Object.entries(r.inputs || {}).map(([k, v]) => `${k}=${v}`).join(' ');
      const want = r.expectSeq ? `output: ${r.expectSeq.join(', ')}` : r.expectFinal !== undefined ? `ends with ${r.expectFinal} on the output` : '';
      const shown = r.expectShown !== undefined ? `display reads <b>${r.expectShown}</b>` : '';
      return `<li>${inputs ? `<b>${inputs}</b> → ` : ''}${[want, shown].filter(Boolean).join(', ')}${r.note ? ` <span class="spec-note">(${r.note})</span>` : ''}</li>`;
    }).join('') + '</ul>';
  }
  return spec;
}

export class Game {
  constructor({ onExit }) {
    this.onExit = onExit;
    this.level = null;
    this.circuit = null;
    this.editor = null;
    this.undoStack = [];
    this.undoPos = -1;
    this.clockTimer = null;
    this.runTimer = null;
    this.speed = 1;
    this._bindChrome();
  }

  // ——— level lifecycle ———
  open(levelId) {
    const level = levelById(levelId);
    if (!level) return;
    this.level = level;
    this.isSandbox = levelId === 'sandbox';

    // IO layout: outputs sit just right of the reference solution's footprint
    let outX = 620;
    if (!this.isSandbox) {
      let maxX = 0;
      for (const [, [, x]] of Object.entries(level.solution.parts)) maxX = Math.max(maxX, x);
      outX = maxX ? Math.max(560, maxX + 240) : 420;
    }
    const spacing = (ios) => (ios.some(io => io.w > 4) ? 124 : ios.length <= 3 ? 112 : 96);
    // a level with modular boards says exactly where its switches and lamps sit
    const layout = level.layout ? {
      inputs: (level.inputs || []).map(io => level.layout.inputs?.[io.id] || { x: 32, y: 48 }),
      outputs: (level.outputs || []).map(io => level.layout.outputs?.[io.id] || { x: outX, y: 64 }),
    } : {
      inputs: (level.inputs || []).map((_, i) => ({ x: 32, y: 48 + i * spacing(level.inputs) })),
      outputs: (level.outputs || []).map((_, i) => ({ x: outX, y: 64 + i * spacing(level.outputs) })),
    };
    this.circuit = buildLevelCircuit(level, registry, layout);

    // fresh editor per level
    const wrap = $('#board-wrap');
    wrap.querySelector('svg')?.remove();
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.id = 'board';
    wrap.prepend(svg);
    this.editor = new Editor(svg, this.circuit, registry, {
      onHover: (id, e) => id ? this.showPartTip(this.circuit.parts.get(id)?.type, e.clientX, e.clientY, 'hover') : this.hidePartTip('hover'),
      onLongPress: (id, e) => this.showPartTip(this.circuit.parts.get(id)?.type, e.clientX, e.clientY, 'press'),
      onChange: () => this.afterMutation(),
      onMove: () => this.afterMutation({ render: false }),
      onToggle: (id, bit) => this.toggleInput(id, bit),
      onSelect: (sel) => this.updateActionBar(sel),
      onError: (msg) => { sound.error(); toast(msg, 'warn'); },
      onPickPin: (pin) => { $('#wire-hint').classList.toggle('show', !!pin); },
    });
    this.editor.setBoards(level.boards);

    // restore save
    const saved = store.circuit(levelId);
    if (saved) {
      try {
        this.circuit.load(saved.circuit || saved);
        for (const [ioId, v] of Object.entries(saved.inputs || {})) this.circuit.setInput(ioId, v);
      } catch (e) { console.warn('bad save', e); }
    }

    this.undoStack = [JSON.stringify(this.snapshotState())];
    this.undoPos = 0;

    // chrome
    $('#level-name').textContent = level.name;
    const idx = levelIndex(levelId);
    $('#level-num').textContent = this.isSandbox ? 'Free play — anything goes' : `Level ${idx + 1} of ${LEVELS.length}`;
    $('#btn-verify').style.display = this.isSandbox ? 'none' : '';
    this.buildPalette();
    this.renderSpec();
    this.updateActionBar(null);
    this.setupTransport();

    this.settleAndPaint(true);
    this.editor.autofit = true;
    requestAnimationFrame(() => this.editor.fit());
    setTimeout(() => { if (this.editor.autofit) this.editor.fit(); }, 250);
    this.manageClock();

    // Open the brief the first time you arrive at a level — the task should greet
    // you rather than hide behind a button. Once per level; '?' reopens it any time.
    if (!this.isSandbox) {
      const p = store.progress;
      const seen = p.__seen || (p.__seen = {});
      if (!seen[levelId]) {
        seen[levelId] = true;
        store.progress = p;
        setTimeout(() => { if (this.level?.id === levelId) this.showHelp(); }, 380);
      }
    }
  }

  close() {
    this.saveNow();
    this.stopRun();
    if (this.clockTimer) { clearInterval(this.clockTimer); this.clockTimer = null; }
  }

  // ——— clock transport (levels driven by a cl input) ———
  get clockId() { return this.circuit?.parts.has('io_cl') ? 'io_cl' : null; }

  setupTransport() {
    this.stopRun();
    $('#transport').hidden = !this.clockId;
    $('#btn-speed').textContent = `${this.speed}×`;
  }

  /** One full clock cycle: rise, settle, fall, settle. */
  tick(withSound = false) {
    const id = this.clockId;
    if (!id) return;
    this.circuit.setInput(id, 1);
    this.settleAndPaint(false);
    if (withSound) sound.tick();
    const gap = Math.max(40, 260 / this.speed);
    setTimeout(() => {
      if (!this.clockId) return;
      this.circuit.setInput(id, 0);
      this.settleAndPaint(false);
      this.saveNow();
    }, gap);
  }

  startRun() {
    if (!this.clockId || this.runTimer) return;
    const period = Math.max(140, 900 / this.speed);
    this.runTimer = setInterval(() => this.tick(false), period);
    $('#btn-play').textContent = '⏸';
    $('#btn-play').classList.add('running');
    $('#btn-play').setAttribute('aria-label', 'Pause the clock');
  }

  stopRun() {
    if (this.runTimer) { clearInterval(this.runTimer); this.runTimer = null; }
    const b = $('#btn-play');
    if (b) { b.textContent = '▶'; b.classList.remove('running'); b.setAttribute('aria-label', 'Run the clock'); }
  }

  toggleRun() { this.runTimer ? this.stopRun() : this.startRun(); }

  rewind() {
    this.stopRun();
    if (this.clockId) this.circuit.setInput(this.clockId, 0);
    this.circuit.resetRuntime();
    this.settleAndPaint(false);
    this.saveNow();
    toast('Back to the start.');
  }

  snapshotState() {
    return { circuit: this.circuit.serialize() };
  }

  saveNow() {
    if (!this.level) return;
    const inputs = {};
    for (const p of this.circuit.parts.values()) {
      if (p.type === 'IN' && p.fixed) inputs[p.id] = this.circuit.getInput(p.id);
    }
    store.saveCircuit(this.level.id, { circuit: this.circuit.serialize(), inputs });
  }

  // ——— palette ———
  buildPalette() {
    const pal = $('#palette');
    pal.textContent = '';
    let entries = this.level.palette;
    if (this.isSandbox) {
      entries = ['SW1', 'SW4', 'SW8', 'LAMP1', 'LAMP4', 'LAMP8', 'RELAY_MAKE', 'RELAY_BREAK', 'PMOS', 'NMOS', ...unlockedParts(),
        'SPLIT4', 'MERGE4', 'SPLIT84', 'MERGE84', 'ONE', 'GND', 'BUS8', 'DIGIT', 'SEG7', 'DISP4', 'CLOCK', 'ROM', 'ROM8', 'MCODE', 'SEGROM'];
    }
    if (!entries || !entries.length) {
      const note = document.createElement('div');
      note.className = 'pal-empty';
      note.textContent = this.isUcodeLevel
        ? 'The machine is wired. Tap the Microcode ROM, then Microcode, and fill in the table.'
        : this.scoreKind === 'bytes'
        ? 'The machine is wired. Tap the RAM chip, then Program, and write the code into it.'
        : this.isProgramLevel
        ? 'Nothing to wire here — the machine is built. Tap the CPU, then Program, and write the code.'
        : 'No parts needed — just wires. Tap a pin, then tap another.';
      pal.appendChild(note);
      return;
    }
    for (const id of entries) {
      const io = SANDBOX_IO[id];
      const t = io ? null : TYPES[id];
      const item = document.createElement('button');
      item.className = 'pal-item';
      item.type = 'button';
      if (io) {
        const mini = document.createElement('div');
        mini.className = `pal-io ${id.startsWith('SW') ? 'sw' : 'lamp'}`;
        item.appendChild(mini);
      } else {
        item.appendChild(paletteIcon(id, registry));
      }
      const name = document.createElement('span');
      name.textContent = io ? io.name : t.name;
      item.appendChild(name);
      if (t && t.cost > 0) {
        const cost = document.createElement('em');
        cost.textContent = t.cost;
        cost.title = `${t.cost} NAND${t.cost > 1 ? 's' : ''} inside`;
        item.appendChild(cost);
      }
      let press = null;
      item.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        this.hidePartTip();
        // press and hold without dragging → the part's card; once it has shown,
        // lifting the finger must not also drop the part onto the board
        let cardShown = false;
        const canTapPlace = () => !cardShown;
        if (io) this.editor.startPalettePlace(io.place[0], e, { width: io.place[1], canTapPlace });
        else this.editor.startPalettePlace(id, e, { canTapPlace });
        const x0 = e.clientX, y0 = e.clientY;
        clearTimeout(press);
        press = setTimeout(() => { cardShown = true; this.showPartTip(id, x0, y0, 'press'); }, 550);
        const cancel = (ev) => { if (ev.type === 'pointermove' && Math.hypot(ev.clientX - x0, ev.clientY - y0) < 8) return; clearTimeout(press); document.removeEventListener('pointermove', cancel); document.removeEventListener('pointerup', cancel); document.removeEventListener('pointercancel', cancel); };
        document.addEventListener('pointermove', cancel); document.addEventListener('pointerup', cancel); document.addEventListener('pointercancel', cancel);
      });
      item.addEventListener('click', (e) => e.preventDefault());
      item.addEventListener('mouseenter', (e) => { if (e.sourceCapabilities?.firesTouchEvents) return; const r = item.getBoundingClientRect(); this.showPartTip(id, r.left + r.width / 2, r.top, 'hover'); });
      item.addEventListener('mouseleave', () => this.hidePartTip('hover'));
      item.addEventListener('contextmenu', (e) => { e.preventDefault(); this.showPartTip(id, e.clientX, e.clientY, 'press'); });
      const info = document.createElement('i');
      info.className = 'pal-info';
      info.textContent = 'i';
      info.title = 'What is this?';
      info.addEventListener('pointerdown', (e) => {
        e.preventDefault(); e.stopPropagation();   // not a drag, not a placement
        const r = item.getBoundingClientRect();
        this.showPartTip(id, r.left + r.width / 2, r.top, 'press');
      });
      item.appendChild(info);
      pal.appendChild(item);
    }
  }

  // ——— part cards ———
  showPartTip(typeId, x, y, mode = 'hover') {
    if (!typeId) return;
    clearTimeout(this.tipTimer);
    // hover cards wait a beat, so sweeping the mouse across the board to drag
    // something does not pop a card on every part you pass over
    if (mode === 'hover') { this.tipTimer = setTimeout(() => this._showTip(typeId, x, y, mode), 450); return; }
    this._showTip(typeId, x, y, mode);
  }

  _showTip(typeId, x, y, mode) {
    const html = partInfoHtml(typeId);
    if (!html) return;
    const tip = $('#part-tip');
    tip.innerHTML = html;
    tip.hidden = false;
    this.tipMode = mode;
    // above the point when there is room, otherwise below; never off-screen
    const r = tip.getBoundingClientRect();
    const gap = 14;
    const left = Math.max(8, Math.min(x - r.width / 2, window.innerWidth - r.width - 8));
    let top = y - r.height - gap;
    if (top < 8) top = Math.max(8, Math.min(y + gap, window.innerHeight - r.height - 8));
    tip.style.left = `${left}px`;
    tip.style.top = `${top}px`;
  }

  hidePartTip(mode) {
    clearTimeout(this.tipTimer);
    if (mode && this.tipMode !== mode) return;   // a hover ending must not dismiss a pressed card
    $('#part-tip').hidden = true;
    this.tipMode = null;
  }

  // ——— the spec overlay: the level's table, kept on screen while you build ———
  renderSpec() {
    const l = this.level;
    const btn = $('#btn-spec');
    if (!l || this.isSandbox) { btn.style.display = 'none'; $('#spec-overlay').hidden = true; return; }
    btn.style.display = '';
    const spec = levelSpecHtml(l);
    $('#spec-body').innerHTML = `<p class="spec-blurb">${l.blurb}</p>${spec || '<p class="spec-note">No table for this one — the brief (?) has the details.</p>'}`;
    const pref = localStorage.getItem('nandcraft.spec');
    this.setSpecOpen(pref === '1' || pref === '2', pref === '2');
  }

  /**
   * What the player's circuit gives right now for each row of the spec (combo) or
   * each step (seq): the "yours" columns of the overlay. Runs on a snapshot, so
   * switch positions and register contents are untouched.
   */
  specActuals() {
    const l = this.level, t = l?.tests, c = this.circuit;
    if (!t || (t.kind !== 'combo' && t.kind !== 'seq')) return null;
    const snap = c.snapshot();
    const read = () => Object.fromEntries(l.outputs.map(o => [o.id, c.readOut(`io_${o.id}`)]));
    let out = null;
    try {
      c.reset(); c.settle();
      if (t.kind === 'combo') {
        out = specRows(l).map(env => {
          for (const [k, v] of Object.entries(env)) c.setInput(`io_${k}`, v);
          c.settle();
          return { ...read(), __short: c.shorts.size > 0 };
        });
      } else {
        const env = {}; out = []; let failed = false;
        for (const s of t.steps) {
          Object.assign(env, s.set);
          for (const [k, v] of Object.entries(env)) c.setInput(`io_${k}`, v);
          c.settle();
          const a = read();
          const ok = c.shorts.size === 0 && Object.entries(s.expect).every(([k, v]) => a[k] === v);
          out.push({ ...a, __ok: ok, __after: failed, __short: c.shorts.size > 0 });
          if (!ok) failed = true;
        }
      }
    } catch { out = null; }
    c.restore(snap); c.settle();
    return out;
  }

  /** Redraw the overlay's table with the current circuit's answers (cheap: a few settles). */
  refreshSpec() {
    const ov = $('#spec-overlay');
    if (ov.hidden || ov.classList.contains('collapsed') || !this.level || this.isSandbox) return;
    const table = levelSpecHtml(this.level, this.specActuals());
    $('#spec-body').innerHTML = `<p class="spec-blurb">${this.level.blurb}</p>${table || '<p class="spec-note">No table for this one — the brief (?) has the details.</p>'}`;
  }

  /** open: shown at all; collapsed: folded to its title tab, so it stops covering the board. */
  setSpecOpen(open, collapsed = false) {
    const ov = $('#spec-overlay');
    ov.hidden = !open;
    ov.classList.toggle('collapsed', open && collapsed);
    ov.querySelector('.spec-toggle').setAttribute('aria-expanded', String(open && !collapsed));
    $('#btn-spec').classList.toggle('active', open);
    try { localStorage.setItem('nandcraft.spec', !open ? '0' : collapsed ? '2' : '1'); } catch { /* fine */ }
    if (open && !collapsed) this.refreshSpec();
  }

  // ——— live sim ———
  settleAndPaint(fullRender = false) {
    const stable = this.circuit.settle();
    const shorted = this.circuit.shorts.size > 0;
    $('#badge-unstable').classList.toggle('show', !stable && !shorted);
    $('#badge-short').classList.toggle('show', shorted);
    if (fullRender) this.editor.render();
    else this.editor.updateSignals();
    this.updateCost();
  }

  /** Once, the first time the player builds something: how to get a part's card. */
  hintCardsOnce() {
    const p = store.progress;
    if (p.__hintCards || this.isSandbox || !this.level?.palette?.length) return;
    p.__hintCards = true;
    store.progress = p;
    toast('Tip: tap ⓘ on a tray part, or select a part and tap Info, for what it does and its table.', 'info', 6500);
  }

  afterMutation({ render = true } = {}) {
    this.hintCardsOnce();
    this.refreshSpec();
    // truncate redo tail, push new state
    const snap = JSON.stringify(this.snapshotState());
    this.undoStack = this.undoStack.slice(0, this.undoPos + 1);
    if (snap !== this.undoStack[this.undoPos]) {
      this.undoStack.push(snap);
      if (this.undoStack.length > 100) this.undoStack.shift();
      this.undoPos = this.undoStack.length - 1;
    }
    this.settleAndPaint(render);
    this.saveNow();
    this.manageClock();
    this.updateUndoButtons();
  }

  toggleInput(partId, bit) {
    const part = this.circuit.parts.get(partId);
    if (!part) return;
    const v = this.circuit.getInput(partId);
    const w = part.width || 1;
    let nv;
    if (w === 1) nv = v ^ 1;
    else if (bit !== null && bit !== undefined) nv = v ^ (1 << bit);
    else nv = (v + 1) & ((1 << w) - 1);
    if (bit !== null && bit !== undefined) (nv >> bit) & 1 ? sound.switchOn() : sound.switchOff();
    else if (w === 1) nv ? sound.switchOn() : sound.switchOff();
    else sound.tick();
    this.circuit.setInput(partId, nv);
    this.settleAndPaint(false);
    this.saveNow();
  }

  get isProgramLevel() { return this.level?.tests?.kind === 'program'; }

  /** What a level is scored on: microcode steps, bytes of RAM, lines of code, or NAND-equivalents. */
  get scoreKind() { const l = this.level; return l?.cost || (l?.solution?.program ? 'lines' : 'nand'); }

  get isUcodeLevel() { return this.scoreKind === 'ucode'; }

  levelCost() {
    const kind = this.scoreKind;
    if (kind === 'ucode') {
      const rom = [...this.circuit.parts.values()].find(p => p.type === 'MCODE');
      return ucodeCells(this.circuit.state.get(rom?.id)?.ucode);
    }
    if (kind === 'nand') return this.circuit.nandCost();
    const chip = programmablePart(this.circuit);
    const prog = this.circuit.state.get(chip?.id)?.prog || [];
    return kind === 'bytes' ? bytesUsed(prog) : progLength(prog);
  }

  updateCost() {
    const cost = this.levelCost();
    const el = $('#cost-chip');
    const kind = this.scoreKind;
    if (kind !== 'nand') {
      const unit = { ucode: 'STEPS', bytes: 'BYTES', lines: 'LINES' }[kind];
      el.innerHTML = `<b>${cost}</b>&hairsp;/&hairsp;${this.level.par} <span class="unit">${unit}</span>`;
      el.classList.toggle('over', cost > this.level.par);
      el.title = `You are using ${cost} ${unit.toLowerCase()} · the reference uses ${this.level.par}`;
      return;
    }
    if (this.isSandbox) { el.innerHTML = `<b>${cost}</b> <span class="unit">NAND</span>`; return; }
    el.innerHTML = `<b>${cost}</b>&hairsp;/&hairsp;${this.level.par} <span class="unit">NAND</span>`;
    el.classList.toggle('over', cost > this.level.par);
    el.title = `Your circuit costs ${cost} NAND-equivalents · reference solution: ${this.level.par}`;
  }

  // ——— undo/redo/selection ———
  restoreState(json) {
    const state = JSON.parse(json);
    for (const p of [...this.circuit.parts.values()]) if (!p.fixed) this.circuit.removePart(p.id);
    for (const w of [...this.circuit.wires.keys()]) this.circuit.removeWire(w);
    this.circuit.load(state.circuit);
    this.editor.select(null);
    this.editor.setPendingPin(null);
    this.settleAndPaint(true);
    this.saveNow();
    this.manageClock();
    this.updateUndoButtons();
  }

  undo() { if (this.undoPos > 0) { sound.tick(); this.undoPos--; this.restoreState(this.undoStack[this.undoPos]); } }
  redo() { if (this.undoPos < this.undoStack.length - 1) { sound.tick(); this.undoPos++; this.restoreState(this.undoStack[this.undoPos]); } }

  updateUndoButtons() {
    $('#btn-undo').disabled = this.undoPos <= 0;
    $('#btn-redo').disabled = this.undoPos >= this.undoStack.length - 1;
  }

  updateActionBar(sel) {
    const bar = $('#action-bar');
    const progBtn = $('#btn-program'), infoBtn = $('#btn-info');
    // the transport shares this corner, so move it out of the way explicitly
    const shift = (on) => $('#transport')?.classList.toggle('nudged', on);
    progBtn.style.display = 'none';
    infoBtn.style.display = 'none';
    if (!sel) { bar.classList.remove('show'); shift(false); return; }
    if (sel.kind === 'part') {
      const part = this.circuit.parts.get(sel.id);
      const programmable = ['ROM', 'CPU', 'ROM8', 'CPU8', 'RAM16', 'MCODE', 'SEGROM'].includes(part?.type);
      if (!part) { bar.classList.remove('show'); shift(false); return; }
      $('#action-label').textContent = part.type === 'IN' ? 'Switch' : part.type === 'OUT' ? 'Lamp' : (TYPES[part.type]?.name || part.type);
      $('#btn-delete').style.display = part.fixed ? 'none' : '';
      // the touch-native route to a part's card: select it, tap Info
      infoBtn.style.display = '';
      infoBtn.onclick = () => { const r = bar.getBoundingClientRect(); this.showPartTip(part.type, r.left + r.width / 2, r.top - 6, 'press'); };
      if (programmable) {
        progBtn.style.display = '';
        progBtn.textContent = part.type === 'MCODE' ? 'Microcode' : part.type === 'SEGROM' ? 'Burn' : 'Program';
        progBtn.onclick = () => part.type === 'MCODE' ? this.showMicrocodeEditor(part.id)
          : part.type === 'SEGROM' ? this.showSegmentEditor(part.id) : this.showProgramEditor(part.id);
      }
    } else {
      $('#action-label').textContent = 'Wire';
      $('#btn-delete').style.display = '';
    }
    bar.classList.add('show');
    shift(true);
  }

  deleteSelection() {
    const sel = this.editor.sel;
    if (!sel) return;
    if (sel.kind === 'part') this.circuit.removePart(sel.id);
    else this.circuit.removeWire(sel.id);
    sound.remove();
    this.editor.select(null);
    this.afterMutation();
  }

  // ——— clock (sandbox toy) ———
  manageClock() {
    const clocks = [...this.circuit.parts.values()].filter(p => p.type === 'CLOCK');
    if (clocks.length && !this.clockTimer) {
      this.clockTimer = setInterval(() => {
        for (const p of this.circuit.parts.values()) {
          if (p.type === 'CLOCK') { const st = this.circuit.state.get(p.id); st.v ^= 1; }
        }
        this.settleAndPaint(false);
      }, 350);
    } else if (!clocks.length && this.clockTimer) {
      clearInterval(this.clockTimer);
      this.clockTimer = null;
    }
  }

  // ——— verify ———
  verify() {
    if (this.isSandbox) return;
    this.stopRun();
    const snap = this.circuit.snapshot();
    const result = runTests(this.circuit, this.level);
    this.circuit.restore(snap);
    this.circuit.settle();
    this.editor.updateSignals();

    if (result.pass) this.onSolved(result);
    else this.onFailed(result);
  }

  onSolved() {
    const cost = this.levelCost();
    const par = this.level.par;
    const stars = cost <= par ? 3 : cost <= par * 2 ? 2 : 1;
    const underPar = cost < par;
    const p = store.progress;
    const prev = p[this.level.id];
    const best = prev?.best !== undefined ? Math.min(prev.best, cost) : cost;
    p[this.level.id] = {
      done: true,
      stars: Math.max(stars, prev?.stars || 0),
      best,
      beat: prev?.beat || underPar,   // a level you have ever beaten par on stays beaten
    };
    store.progress = p;

    confetti(stars);
    sound.victory(stars);
    const wrap = $('#board-wrap');
    wrap.classList.remove('won');
    void wrap.offsetWidth; // restart the flash animation
    wrap.classList.add('won');
    setTimeout(() => wrap.classList.remove('won'), 1100);

    const t = this.level.unlocks ? TYPES[this.level.unlocks] : null;
    const idx = levelIndex(this.level.id);
    const next = LEVELS[idx + 1];
    $('#result-body').innerHTML = `
      <div class="stars">${[0, 1, 2].map(i => `<span class="star ${i < stars ? 'will-pop' : 'empty'}">★</span>`).join('')}</div>
      <h2 class="pop-title">Solved!</h2>
      <p class="result-cost">You used <b>${cost}</b> ${{ ucode: 'microsteps', bytes: `byte${cost === 1 ? '' : 's'} of RAM`, lines: `line${cost === 1 ? '' : 's'} of code`, nand: `NAND${cost === 1 ? '' : 's'}` }[this.scoreKind]} — par is ${par}.${cost > par ? ' Fewer parts, more stars.' : ''}</p>
      ${underPar ? `<div class="medal">⚡ <b>Under par by ${par - cost}!</b><span>You found something better than the reference solution.</span></div>`
        : (cost === par && par > 0) ? `<p class="par-nudge">Dead on par. Some levels can be built cheaper still — beat par for a ⚡.</p>` : ''}
      ${t ? `<div class="unlock-card reveal-wait"><div class="unlock-icon" id="unlock-icon"></div><div><b>${t.name}</b> unlocked<br><span>${t.desc}</span></div></div>` : ''}
      ${!next ? `<p class="finale">That was the last level. An 8-bit computer — sixteen opcodes, byte-wide data, RAM — built from nothing but NAND gates, ${TYPES.CPU8?.cost || 2930} of them. 🏆<br>In the Sandbox, wire a Clock to the CPU-8 chip and run “The Answer (6×7)” — then write your own.</p>` : ''}
      <div class="sheet-actions">
        <button class="btn ghost" id="btn-stay">Keep tinkering</button>
        ${next ? `<button class="btn primary" id="btn-next">Next: ${next.name} →</button>` : `<button class="btn primary" id="btn-next-sandbox">Open Sandbox</button>`}
      </div>`;
    openSheet('#sheet-result');
    if (t) $('#unlock-icon')?.appendChild(paletteIcon(this.level.unlocks, registry));
    // staged celebration: stars pop one by one, each with its chime, then the unlock slides in
    for (let i = 0; i < stars; i++) {
      setTimeout(() => {
        const el = $('#result-body')?.querySelectorAll('.star')[i];
        if (el) { el.classList.add('pop'); sound.star(i); }
      }, 300 + i * 190);
    }
    setTimeout(() => $('#result-body')?.querySelector('.unlock-card')?.classList.add('reveal'), 340 + stars * 190);
    $('#btn-stay').onclick = () => closeSheets();
    $('#btn-next') && ($('#btn-next').onclick = () => { closeSheets(); this.close(); this.open(next.id); });
    $('#btn-next-sandbox') && ($('#btn-next-sandbox').onclick = () => { closeSheets(); this.close(); this.open('sandbox'); });
  }

  onFailed(result) {
    sound.fail();
    const f = result.failures[0];
    const fmt = (obj) => Object.entries(obj).map(([k, v]) => `<b>${k}</b>=${v}`).join('  ');
    let msg;
    if (f.shorted) {
      msg = `<p>With ${fmt(f.inputs)} you have a <b>short circuit</b>: something is pulling a wire up to 1 while something else pulls it down to 0 at the same moment. In a real chip that is a puff of smoke.</p>
        <p class="hint-note">Only one team may conduct at a time — check which transistors are switched on together.</p>`;
    } else if (Object.values(f.actual).some(v => v === 'Z')) {
      msg = `<p>With ${fmt(f.inputs)} the output is <b>floating</b> — every transistor feeding it is switched off, so nothing is driving the wire at all (that is what <b>Z</b> means).</p>
        <p class="hint-note">For every input combination, one team must be conducting.</p>`;
    } else if (f.unstable) {
      msg = `<p>With ${fmt(f.inputs)} the circuit never settles — it oscillates. A feedback loop is fighting itself. Check which outputs loop back into which inputs.</p>`;
    } else {
      msg = `<p>${f.label ? `<b>${f.label}</b>${f.note ? ` — ${f.note}` : ''}<br>` : ''}
        With inputs ${fmt(f.inputs)}:<br>expected ${fmt(f.expected)}, got ${fmt(pick(f.actual, f.expected))}.</p>`;
    }
    const passed = result.total - result.failures.length;
    $('#result-body').innerHTML = `
      <h2>Not yet</h2>
      <p class="result-sub">${passed ? `${passed} of ${result.total} checks pass.` : `${result.total} checks ran.`}</p>
      ${msg}
      <p class="hint-note">The failing inputs are on your switches now — watch the signals flow and find the break.</p>
      <div class="sheet-actions"><button class="btn primary" id="btn-debug">Show me</button></div>`;
    openSheet('#sheet-result');
    $('#btn-debug').onclick = () => {
      closeSheets();
      for (const [id, v] of Object.entries(f.inputs)) this.circuit.setInput(`io_${id}`, v);
      this.settleAndPaint(false);
    };
  }

  // ——— help sheet ———
  showHelp() {
    const l = this.level;
    const spec = levelSpecHtml(l);

    const ch = CHAPTERS.find(c => c.id === l.chapter);
    const firstOfChapter = ch && LEVELS.find(x => x.chapter === ch.id) === l;
    $('#help-body').innerHTML = `
      ${firstOfChapter ? `<div class="chapter-intro"><span class="chapter-tag">New chapter · ${ch.name}</span><p>${ch.story}</p></div>` : ''}
      <h2>${l.name}</h2>
      <p class="help-blurb">${l.blurb}</p>
      <div class="lesson">${l.lesson}</div>
      ${spec}
      ${l.hint ? `<div class="hint-zone">
        <button class="btn ghost" id="btn-hint">💡 Give me a hint</button>
        <p id="hint-text" class="hidden">${l.hint}</p>
      </div>` : ''}
      ${!this.isSandbox && (Object.keys(l.solution?.parts || {}).length || l.solution?.wires?.length || l.solution?.program) ? `
        <button class="btn subtle" id="btn-reveal">Show me the whole solution</button>` : ''}
      ${this.isSandbox ? '' : `<div class="sheet-actions"><button class="btn primary" id="btn-begin">${
        this.scoreKind !== 'nand' ? 'Write it' : 'Build it'}</button></div>`}
    `;
    openSheet('#sheet-help');
    $('#btn-begin') && ($('#btn-begin').onclick = () => closeSheets());
    $('#btn-hint') && ($('#btn-hint').onclick = () => {
      $('#hint-text').classList.remove('hidden');
      $('#btn-hint').style.display = 'none';
    });
    $('#btn-reveal') && ($('#btn-reveal').onclick = () => {
      if (!confirm('Replace your circuit with the reference solution?')) return;
      closeSheets();
      this.loadSolution();
    });
  }

  // ——— program editor (ROM / CPU parts) ———
  showProgramEditor(partId) {
    const part = this.circuit.parts.get(partId);
    if (!part) return;
    const st = this.circuit.state.get(partId);
    st.prog = padProg(st.prog);
    const isCpu = part.type === 'CPU' || part.type === 'CPU8';
    const wide = part.type === 'CPU8' || part.type === 'ROM8';
    const argMax = wide ? 255 : 15;
    const sap = TYPES[part.type]?.isa === 'sap';
    const presets = sap ? PRESET_SAP : (wide ? PRESET_PROGRAMS8 : PRESET_PROGRAMS);

    // CALL/RET/PUSH/POP live behind opcode 0, so the menu index is not the opcode
    const menu = sap ? SAP_OPS : (wide ? MNEMONICS : OPS);
    const argField = (arg, ext) => (wide && !ext)
      ? `<input class="prog-arg" type="number" inputmode="numeric" min="0" max="255" value="${arg}">`
      : `<select class="prog-arg">${Array.from({ length: 16 }, (_, v) => `<option value="${v}" ${v === arg ? 'selected' : ''}>${v}</option>`).join('')}</select>`;
    const rowsHtml = st.prog.map(([op, arg], i) => {
      const idx = wide ? toMenu(op, arg) : op;
      const ext = idx >= OPS.length;
      return `
      <div class="prog-row" data-line="${i}">
        <span class="prog-addr">${i}</span>
        <select class="prog-op">${menu.map((m, v) => `<option value="${v}" ${v === idx ? 'selected' : ''}>${m}</option>`).join('')}</select>
        ${argField(ext ? (arg & 15) : arg, ext)}
      </div>`;
    }).join('');

    $('#prog-body').innerHTML = `
      <h2>${sap ? 'RAM contents' : isCpu ? 'CPU program' : 'ROM contents'}</h2>
      <p class="spec-note">${sap
        ? 'Sixteen bytes: each is an opcode and a 4-bit operand. LDA/ADD/SUB/STA/JMP take an <b>address</b>; LDI takes a literal; JC and JZ jump only when the carry or zero flag is set; data lives in the same RAM (a data byte shows as whatever instruction its bits spell).'
        : `One line runs per clock tick. LDI/ADD/SUB/AND/OR/XOR use arg · LDA/STA use RAM word arg · INC/DEC/SHL/NOT need no arg · JMP/JZ set the next line.${wide ? ' <b>CALL</b> jumps and remembers where it came from; <b>RET</b> goes back.' : ''}`}</p>
      <div class="prog-presets">
        ${presets.map(p => `<button class="btn ghost" data-preset="${p.id}">${p.name}</button>`).join('')}
        <button class="btn ghost" data-preset="__clear">Clear</button>
        ${isCpu ? '<button class="btn ghost" data-restart>⏮ Restart</button>' : ''}
      </div>
      <div class="prog-rows">${rowsHtml}</div>`;
    openSheet('#sheet-prog');

    const apply = (rebuild = false) => {
      st.prog = [...$('#prog-body').querySelectorAll('.prog-row')].map(row => {
        const idx = +row.querySelector('.prog-op').value;
        const raw = Math.max(0, Math.min(argMax, +row.querySelector('.prog-arg').value || 0));
        return wide ? fromMenu(idx, idx >= OPS.length ? (raw & 15) : raw) : [idx, raw];
      });
      this.afterMutation({ render: false });
      if (rebuild) this.showProgramEditor(partId);   // arg field type may have changed
    };
    $('#prog-body').querySelectorAll('.prog-arg').forEach(sel => sel.addEventListener('change', () => apply()));
    // only rebuild when the argument control itself must change (plain <-> extended),
    // otherwise editing one line would scroll the whole list back to the top
    $('#prog-body').querySelectorAll('.prog-op').forEach(sel => {
      const wasExt = +sel.value >= OPS.length;
      sel.addEventListener('change', () => apply(wide && (+sel.value >= OPS.length) !== wasExt));
    });
    $('#prog-body').querySelectorAll('[data-preset]').forEach(btn => btn.onclick = () => {
      const preset = presets.find(p => p.id === btn.dataset.preset);
      st.prog = padProg(preset ? preset.prog : []);
      if (isCpu) { st.pc = 0; st.a = 0; st.o = 0; st.m = [0, 0, 0, 0]; st.stk = []; }
      this.afterMutation({ render: false });
      this.showProgramEditor(partId); // rebuild rows
    });
    const restart = $('#prog-body').querySelector('[data-restart]');
    if (restart) restart.onclick = () => {
      st.pc = 0; st.a = 0; st.o = 0; st.m = [0, 0, 0, 0]; st.stk = [];
      this.settleAndPaint(false);
      toast('CPU reset: line 0, memory cleared.');
    };
  }

  // ——— microcode editor (MCODE parts) ———
  showMicrocodeEditor(partId) {
    const st = this.circuit.state.get(partId);
    if (!st.ucode) st.ucode = emptyUcode();
    // conditional jumps only mean something once the machine has a flags register
    const hasFlags = [...this.circuit.parts.values()].some(p => p.type === 'FLAGS');
    const table = hasFlags ? BEN_UCODE_FLAGS : BEN_UCODE;
    const abbrev = (word) => {
      const lines = CTRL.filter((_, i) => (word >> i) & 1).join(' ');
      const cond = [(word & COND.C) && 'C', (word & COND.Z) && 'Z'].filter(Boolean).join('·');
      return (lines || (cond ? '' : '·')) + (cond ? `<i>if ${cond}</i>` : '');
    };
    const ops = SAP_OPS.map((n, op) => [n, op]).filter(([n]) => n !== '—' && (hasFlags || (n !== 'JC' && n !== 'JZ')));
    $('#prog-body').innerHTML = `
      <h2>Microcode</h2>
      <p class="spec-note">Each cell is one clock tick of one instruction. Tap a cell, then switch on the control lines that should be active during it. Every instruction begins with the same two fetch steps.${hasFlags
        ? ' A cell marked <b>if C</b> or <b>if Z</b> only fires when that flag is set — in the real build the flags are two more address lines into the EEPROM.' : ''}</p>
      <div class="prog-presets">
        <button class="btn ghost" data-uc="fetch">Fetch cycle only</button>
        <button class="btn ghost" data-uc="ben">Ben Eater’s table</button>
        <button class="btn ghost" data-uc="clear">Clear</button>
      </div>
      <div class="uc-grid">
        <span class="uc-op"></span>${[0, 1, 2, 3, 4].map(t => `<span class="uc-head">T${t}</span>`).join('')}
        ${ops.map(([n, op]) => `<span class="uc-op">${n}</span>` +
          [0, 1, 2, 3, 4].map(t => `<button class="uc-cell ${t < 2 ? 'fetch' : ''}" data-op="${op}" data-t="${t}">${abbrev(st.ucode[op][t])}</button>`).join('')).join('')}
      </div>
      <div class="uc-edit" id="uc-edit" hidden>
        <div class="uc-sel" id="uc-sel"></div>
        <div class="uc-toggles">${CTRL.map((n, i) => `<button class="uc-tog" data-bit="${i}" title="${CTRL_DESC[n]}">${n}</button>`).join('')}${hasFlags
          ? `<span class="uc-gap"></span><button class="uc-tog cond" data-bit="16" title="only when the carry flag is set">if C</button><button class="uc-tog cond" data-bit="17" title="only when the zero flag is set">if Z</button>` : ''}</div>
      </div>`;
    openSheet('#sheet-prog');
    let sel = null;
    const refreshToggles = () => {
      if (!sel) return;
      const word = st.ucode[sel.op][sel.t];
      $('#uc-sel').textContent = `${SAP_OPS[sel.op]} · T${sel.t}`;
      $('#prog-body').querySelectorAll('.uc-tog').forEach(b => b.classList.toggle('on', ((word >> +b.dataset.bit) & 1) === 1));
    };
    const repaint = () => {
      $('#prog-body').querySelectorAll('.uc-cell').forEach(c => { c.innerHTML = abbrev(st.ucode[+c.dataset.op][+c.dataset.t]); });
      refreshToggles();
    };
    $('#prog-body').querySelectorAll('.uc-cell').forEach(c => c.onclick = () => {
      $('#prog-body').querySelectorAll('.uc-cell.sel').forEach(x => x.classList.remove('sel'));
      c.classList.add('sel');
      sel = { op: +c.dataset.op, t: +c.dataset.t };
      $('#uc-edit').hidden = false;
      refreshToggles();
    });
    $('#prog-body').querySelectorAll('.uc-tog').forEach(b => b.onclick = () => {
      if (!sel) return;
      st.ucode[sel.op][sel.t] ^= (1 << +b.dataset.bit);
      sound.tick();
      repaint();
      this.afterMutation({ render: false });
    });
    $('#prog-body').querySelectorAll('[data-uc]').forEach(b => b.onclick = () => {
      const fetch = [BEN_UCODE[0][0], BEN_UCODE[0][1]];
      if (b.dataset.uc === 'ben') st.ucode = table.map(r => [...r]);
      else if (b.dataset.uc === 'fetch') st.ucode = Array.from({ length: 16 }, () => [...fetch, 0, 0, 0]);
      else st.ucode = emptyUcode();
      repaint();
      this.afterMutation({ render: false });
    });
  }

  // ——— segment-table editor (SEGROM parts): tap the segments each code should light ———
  showSegmentEditor(partId) {
    const st = this.circuit.state.get(partId);
    if (!st.table) st.table = emptyTable();
    const SHAPE = { a: [24, 16, 56, 16], f: [22, 20, 22, 44], b: [58, 20, 58, 44], g: [24, 48, 56, 48], e: [22, 52, 22, 76], c: [58, 52, 58, 76], d: [24, 80, 56, 80] };
    const digitSvg = (i) => `<svg viewBox="0 0 80 96" class="sg-digit" data-entry="${i}">${Object.entries(SHAPE).map(([n, [x1, y1, x2, y2]]) =>
      `<line class="sg" data-seg="${n}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/><line class="sg-hit" data-seg="${n}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`).join('')}</svg>`;
    $('#prog-body').innerHTML = `
      <h2>Segment table</h2>
      <p class="spec-note">Sixteen entries, one per 4-bit code; each is the pattern of segments to light. Tap segments to toggle them. Codes 0–9 are the digits; Ben’s sign display uses <b>10</b> for a minus sign and <b>15</b> for blank.</p>
      <div class="prog-presets">
        <button class="btn ghost" data-sg="std">Digits 0–9 and minus</button>
        <button class="btn ghost" data-sg="clear">Clear</button>
      </div>
      <div class="sg-grid">${Array.from({ length: 16 }, (_, i) => `<div class="sg-cell"><span class="sg-code">${i}</span>${digitSvg(i)}</div>`).join('')}</div>`;
    openSheet('#sheet-prog');
    const repaint = () => $('#prog-body').querySelectorAll('.sg').forEach(l => {
      l.classList.toggle('lit', (st.table[+l.closest('.sg-digit').dataset.entry] & SEG[l.dataset.seg]) !== 0);
    });
    repaint();
    $('#prog-body').querySelectorAll('.sg-hit').forEach(l => l.onclick = () => {
      st.table[+l.closest('.sg-digit').dataset.entry] ^= SEG[l.dataset.seg];
      sound.tick();
      repaint();
      this.afterMutation({ render: false });
    });
    $('#prog-body').querySelectorAll('[data-sg]').forEach(b => b.onclick = () => {
      st.table = b.dataset.sg === 'std' ? [...SEG_TABLE] : emptyTable();
      repaint();
      this.afterMutation({ render: false });
    });
  }

  loadSolution() {
    for (const p of [...this.circuit.parts.values()]) if (!p.fixed) this.circuit.removePart(p.id);
    for (const w of [...this.circuit.wires.keys()]) {
      const wire = this.circuit.wires.get(w);
      // keep the wiring a software level ships with
      const pre = (this.level.prewired || []).length && this.circuit.parts.get(wire.from.part)?.fixed
        && this.circuit.parts.get(wire.to.part)?.fixed;
      if (!pre) this.circuit.removeWire(w);
    }
    applySolution(this.circuit, this.level, solutionData(this.level));
    this.afterMutation();
    this.editor.fit();
  }

  // ——— static chrome bindings ———
  _bindChrome() {
    $('#btn-back').onclick = () => { this.close(); this.onExit(); };
    $('#btn-verify').onclick = () => this.verify();
    $('#btn-help').onclick = () => this.showHelp();
    $('#btn-spec').onclick = () => this.setSpecOpen($('#spec-overlay').hidden);
    $('#spec-overlay .spec-close').onclick = () => this.setSpecOpen(false);
    $('#spec-overlay .spec-toggle').onclick = () => this.setSpecOpen(true, !$('#spec-overlay').classList.contains('collapsed'));
    // a pressed card stays until you tap anywhere else
    document.addEventListener('pointerdown', (e) => {
      clearTimeout(this.tipTimer);
      if (this.tipMode === 'press' && !e.target.closest('#part-tip')) this.hidePartTip();
    }, true);
    const soundBtn = $('#btn-sound');
    soundBtn.textContent = sound.muted ? '🔇' : '🔊';
    soundBtn.onclick = () => {
      const m = sound.toggleMuted();
      soundBtn.textContent = m ? '🔇' : '🔊';
      if (!m) sound.connect(); // audible confirmation
    };
    document.addEventListener('pointerdown', () => sound.unlockAudio(), { once: true });
    $('#btn-undo').onclick = () => this.undo();
    $('#btn-redo').onclick = () => this.redo();
    $('#btn-delete').onclick = () => this.deleteSelection();
    $('#btn-zoom-in').onclick = () => { const r = $('#board').getBoundingClientRect(); this.editor.zoomAt(r.left + r.width / 2, r.top + r.height / 2, 1.25); };
    $('#btn-zoom-out').onclick = () => { const r = $('#board').getBoundingClientRect(); this.editor.zoomAt(r.left + r.width / 2, r.top + r.height / 2, 0.8); };
    $('#btn-fit').onclick = () => this.editor.fit();
    $('#btn-play').onclick = () => this.toggleRun();
    $('#btn-step').onclick = () => { this.stopRun(); this.tick(true); };
    $('#btn-rewind').onclick = () => this.rewind();
    $('#btn-speed').onclick = () => {
      const steps = [0.5, 1, 2, 4];
      this.speed = steps[(steps.indexOf(this.speed) + 1) % steps.length];
      $('#btn-speed').textContent = `${this.speed}×`;
      if (this.runTimer) { this.stopRun(); this.startRun(); }   // re-time an active run
    };
    document.querySelectorAll('.sheet-close, #scrim').forEach(elm => elm.addEventListener('click', closeSheets));
    window.addEventListener('keydown', (e) => {
      if (!this.level || $('#screen-level').classList.contains('hidden')) return;
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
      if (e.key === 'Delete' || e.key === 'Backspace') { this.deleteSelection(); e.preventDefault(); }
      else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') { e.shiftKey ? this.redo() : this.undo(); e.preventDefault(); }
      else if (e.key === 'Escape') { this.editor.setPendingPin(null); this.editor.select(null); closeSheets(); }
      else if (e.key === ' ' && this.clockId) { this.toggleRun(); e.preventDefault(); }
      else if (e.key === 'ArrowRight' && this.clockId) { this.stopRun(); this.tick(true); e.preventDefault(); }
    });
    window.addEventListener('beforeunload', () => this.saveNow());
  }
}

// ——— tiny UI helpers ———
const pick = (obj, keys) => Object.fromEntries(Object.keys(keys).map(k => [k, obj[k]]));

export function toast(msg, kind = 'info', ms = 2600) {
  const t = $('#toast');
  t.textContent = msg;
  t.className = `show ${kind}`;
  clearTimeout(t._timer);
  t._timer = setTimeout(() => t.classList.remove('show'), ms);
}

export function openSheet(sel) {
  closeSheets();
  $(sel).classList.add('open');
  $('#scrim').classList.add('show');
}
export function closeSheets() {
  document.querySelectorAll('.sheet.open').forEach(s => s.classList.remove('open'));
  $('#scrim').classList.remove('show');
}

function confetti(stars = 2) {
  const holder = document.createElement('div');
  holder.className = 'confetti';
  const colors = stars === 3
    ? ['#facc15', '#fde047', '#22d3ee', '#4ade80', '#f472b6', '#a78bfa']
    : ['#22d3ee', '#4ade80', '#f472b6', '#facc15', '#a78bfa'];
  const count = stars === 3 ? 72 : stars === 2 ? 48 : 30;
  for (let i = 0; i < count; i++) {
    const c = document.createElement('i');
    c.style.left = `${Math.random() * 100}%`;
    c.style.background = colors[i % colors.length];
    c.style.width = `${6 + Math.random() * 6}px`;
    c.style.height = `${9 + Math.random() * 8}px`;
    c.style.setProperty('--sx', `${(Math.random() - 0.5) * 240}px`);
    c.style.animationDelay = `${Math.random() * 0.3}s`;
    c.style.animationDuration = `${1 + Math.random() * 1.1}s`;
    c.style.transform = `rotate(${Math.random() * 360}deg)`;
    holder.appendChild(c);
  }
  document.body.appendChild(holder);
  setTimeout(() => holder.remove(), 2600);
}
