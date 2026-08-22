// components.js — component type registry. No DOM dependencies.
// Costs (in NAND-equivalents) for unlockable parts are computed from their
// level's reference solution by levels.js → computeCosts().

import { Z } from './sim.js';

const bit = (n) => ({ n, w: 1 });
const bus = (n, w = 4) => ({ n, w });
const byte = (n) => ({ n, w: 8 });

// ——— The instruction set (chapters 6–9) ———
// An instruction is an opcode nibble + an argument nibble. All 16 slots used:
// LDA/STA move data between the accumulator and a 4-word RAM (arg = address 0–3).
// AND/OR/XOR combine A with arg bitwise; NOT inverts A (arg ignored).
// INC/DEC add/subtract 1; SHL doubles A (A+A) — no arg, no new ALU hardware.
export const OPS = ['NOP', 'LDI', 'ADD', 'SUB', 'OUT', 'JMP', 'JZ', 'LDA', 'STA', 'AND', 'OR', 'XOR', 'NOT', 'INC', 'DEC', 'SHL'];
export const OP = { NOP: 0, LDI: 1, ADD: 2, SUB: 3, OUT: 4, JMP: 5, JZ: 6, LDA: 7, STA: 8, AND: 9, OR: 10, XOR: 11, NOT: 12, INC: 13, DEC: 14, SHL: 15 };

/** Ops whose arg nibble matters (used by chip status text and docs). */
export const OP_HAS_ARG = new Set([OP.LDI, OP.ADD, OP.SUB, OP.JMP, OP.JZ, OP.LDA, OP.STA, OP.AND, OP.OR, OP.XOR]);

// All 16 opcodes were spoken for, so opcode 0 doubles as an *extension prefix*:
// the argument's high nibble selects a sub-operation and the low nibble is its
// operand. Real instruction sets bought themselves room exactly this way.
export const EXT = { NOP: 0, CALL: 1, RET: 2, PUSH: 3, POP: 4, ADDM: 5, SUBM: 6 };
export const EXT_OPS = ['NOP', 'CALL', 'RET', 'PUSH', 'POP', 'ADDM', 'SUBM'];
export const EXT_HAS_ARG = new Set([EXT.CALL, EXT.ADDM, EXT.SUBM]);

/** Menu of every instruction the editor can offer: 0-15 plain, 16+ extended. */
export const MNEMONICS = [...OPS, ...EXT_OPS.slice(1)];

/** [op, arg] as stored in a ROM  ->  the editor's menu index. */
export const toMenu = (op, arg) => {
  if (op === 0) { const sub = (arg >> 4) & 15; if (sub >= 1 && sub < EXT_OPS.length) return OPS.length + sub - 1; }
  return op;
};
/** Editor menu index + operand  ->  [op, arg] for the ROM. */
export const fromMenu = (idx, operand) =>
  idx < OPS.length ? [idx, operand] : [0, (((idx - OPS.length) + 1) << 4) | (operand & 15)];

/** Human-readable form of a stored instruction, e.g. "CALL 8" or "LDI 200". */
export function mnemonic(op, arg) {
  const idx = toMenu(op, arg);
  const name = MNEMONICS[idx] || '?';
  if (idx >= OPS.length) return EXT_HAS_ARG.has(idx - OPS.length + 1) ? `${name} ${arg & 15}` : name;
  return OP_HAS_ARG.has(op) ? `${name} ${arg}` : name;
}

export const padProg = (rows = []) =>
  Array.from({ length: 16 }, (_, i) => [rows[i]?.[0] ?? 0, rows[i]?.[1] ?? 0]);

export const PRESET_PROGRAMS = [
  {
    id: 'countdown', name: 'Countdown',
    prog: [[OP.LDI, 9], [OP.OUT, 0], [OP.JZ, 5], [OP.SUB, 1], [OP.JMP, 1], [OP.JMP, 0]],
  },
  {
    id: 'count3', name: 'Count by 3',
    prog: [[OP.ADD, 3], [OP.OUT, 0], [OP.JMP, 0]],
  },
  {
    id: 'blink', name: 'Blinker',
    prog: [[OP.LDI, 15], [OP.OUT, 0], [OP.LDI, 0], [OP.OUT, 0], [OP.JMP, 0]],
  },
  {
    // SHL doubles until the 8 shifts out to 0, JZ restarts: 1, 2, 4, 8, 1, 2, …
    id: 'powers', name: 'Powers of Two',
    prog: [[OP.LDI, 1], [OP.OUT, 0], [OP.SHL, 0], [OP.JZ, 0], [OP.JMP, 1]],
  },
  {
    // AND 1 isolates the lowest bit; JZ branches on it — odd shows 15, even shows 0
    id: 'oddeven', name: 'Odd or Even?',
    prog: [
      [OP.LDI, 13],            // ← try changing this number
      [OP.AND, 1],
      [OP.JZ, 6],
      [OP.LDI, 15], [OP.OUT, 0], [OP.JMP, 7],
      [OP.OUT, 0],
      [OP.JMP, 7],             // halt
    ],
  },
  {
    // product += 3, four times, using RAM words as variables — impossible without LDA/STA
    id: 'mult', name: 'Multiply 3×4',
    prog: [
      [OP.LDI, 4], [OP.STA, 0],            // m0 = counter = 4
      [OP.LDI, 0], [OP.STA, 1],            // m1 = product = 0
      [OP.LDA, 0], [OP.JZ, 12], [OP.SUB, 1], [OP.STA, 0], // counter-- (done at 0)
      [OP.LDA, 1], [OP.ADD, 3], [OP.STA, 1],              // product += 3
      [OP.JMP, 4],
      [OP.LDA, 1], [OP.OUT, 0],            // show 12
      [OP.JMP, 14],                        // halt
    ],
  },
];

/** Execute one instruction; mutates {pc, a, o, m}. w = data-word mask (15 or 255). */
export function cpuStep(st, prog, w = 15) {
  const [op, arg] = prog[st.pc & 15] || [0, 0];
  if (!st.m) st.m = [0, 0, 0, 0];
  if (!st.stk) st.stk = [];
  let next = (st.pc + 1) & 15;
  if (op === 0) {
    // extension prefix: the argument's high nibble picks the operation
    const operand = arg & 15;
    switch ((arg >> 4) & 15) {
      case EXT.CALL: st.stk.push(next); next = operand; break;
      case EXT.RET: if (st.stk.length) next = st.stk.pop() & 15; break;
      case EXT.PUSH: if (st.stk.length < 8) st.stk.push(st.a); break;
      case EXT.POP: st.a = st.stk.length ? st.stk.pop() & w : 0; break;
      // ADD and SUB only take a literal, so without these two a program could
      // never combine two *variables* — no Fibonacci, no running totals.
      case EXT.ADDM: st.a = (st.a + st.m[operand & 3]) & w; break;
      case EXT.SUBM: st.a = (st.a - st.m[operand & 3]) & w; break;
      default: break;                       // plain NOP
    }
    st.pc = next;
    return;
  }
  switch (op) {
    case OP.LDI: st.a = arg & w; break;
    case OP.ADD: st.a = (st.a + arg) & w; break;
    case OP.SUB: st.a = (st.a - arg) & w; break;
    case OP.OUT: st.o = st.a; break;
    case OP.JMP: next = arg & 15; break;
    case OP.JZ: if (st.a === 0) next = arg & 15; break;
    case OP.LDA: st.a = st.m[arg & 3]; break;
    case OP.STA: st.m[arg & 3] = st.a; break;
    case OP.AND: st.a = st.a & arg & w; break;
    case OP.OR: st.a = (st.a | arg) & w; break;
    case OP.XOR: st.a = (st.a ^ arg) & w; break;
    case OP.NOT: st.a = (~st.a) & w; break;
    case OP.INC: st.a = (st.a + 1) & w; break;
    case OP.DEC: st.a = (st.a - 1) & w; break;
    case OP.SHL: st.a = (st.a << 1) & w; break;
  }
  st.pc = next;
}

// ——— SAP-1: the microcoded machine (chapter 20) ———
// Ben Eater's 8-bit computer stores program and data in one 16-byte RAM:
// each byte is an opcode nibble and an operand nibble (an address, or for
// LDI a literal). Instructions take several clock ticks, sequenced by a
// step counter and a microcode table.
export const SAP_OPS = ['NOP', 'LDA', 'ADD', 'SUB', 'STA', 'LDI', 'JMP', 'JC', 'JZ', '—', '—', '—', '—', '—', 'OUT', 'HLT'];
export const SAP = { NOP: 0, LDA: 1, ADD: 2, SUB: 3, STA: 4, LDI: 5, JMP: 6, JC: 7, JZ: 8, OUT: 14, HLT: 15 };
export const SAP_HAS_ARG = new Set([SAP.LDA, SAP.ADD, SAP.SUB, SAP.STA, SAP.LDI, SAP.JMP, SAP.JC, SAP.JZ]);

/** The sixteen control lines, in the order they leave the microcode ROM (FI, flags in, is the last one added). */
export const CTRL = ['HLT', 'MI', 'RI', 'RO', 'IO', 'II', 'AI', 'AO', 'EO', 'SU', 'BI', 'OI', 'CE', 'CO', 'J', 'FI'];
export const CTRL_DESC = {
  HLT: 'halt the clock', MI: 'memory address in', RI: 'RAM in', RO: 'RAM out', IO: 'instruction operand out',
  II: 'instruction in', AI: 'A in', AO: 'A out', EO: 'ALU out', SU: 'subtract', BI: 'B in', OI: 'output in',
  CE: 'counter enable', CO: 'counter out', J: 'jump', FI: 'flags in',
};
const cw = (...names) => names.reduce((m, n) => m | (1 << CTRL.indexOf(n)), 0);
// A microcode cell can be conditional: in Ben's build the flags are two more address lines
// into the EEPROM, so the ROM holds four copies of the table that differ only in these cells.
// Here the same thing is written as a condition bit on the cell: it is live only when the flag is set.
export const COND = { C: 1 << 16, Z: 1 << 17 };
export const COND_MASK = COND.C | COND.Z;
const FETCH = [cw('CO', 'MI'), cw('RO', 'II', 'CE')];
/** Ben Eater's microcode: [opcode][step] -> control word. Every opcode starts with the fetch cycle. */
export const BEN_UCODE = Array.from({ length: 16 }, () => [...FETCH, 0, 0, 0]);
BEN_UCODE[SAP.LDA] = [...FETCH, cw('IO', 'MI'), cw('RO', 'AI'), 0];
BEN_UCODE[SAP.ADD] = [...FETCH, cw('IO', 'MI'), cw('RO', 'BI'), cw('EO', 'AI')];
BEN_UCODE[SAP.SUB] = [...FETCH, cw('IO', 'MI'), cw('RO', 'BI'), cw('EO', 'AI', 'SU')];
BEN_UCODE[SAP.STA] = [...FETCH, cw('IO', 'MI'), cw('AO', 'RI'), 0];
BEN_UCODE[SAP.LDI] = [...FETCH, cw('IO', 'AI'), 0, 0];
BEN_UCODE[SAP.JMP] = [...FETCH, cw('IO', 'J'), 0, 0];
BEN_UCODE[SAP.OUT] = [...FETCH, cw('AO', 'OI'), 0, 0];
BEN_UCODE[SAP.HLT] = [...FETCH, cw('HLT'), 0, 0];
/** The same table once the flags register exists: ADD and SUB latch the flags, and JC / JZ jump on them. */
export const BEN_UCODE_FLAGS = BEN_UCODE.map(r => [...r]);
BEN_UCODE_FLAGS[SAP.ADD] = [...FETCH, cw('IO', 'MI'), cw('RO', 'BI'), cw('EO', 'AI', 'FI')];
BEN_UCODE_FLAGS[SAP.SUB] = [...FETCH, cw('IO', 'MI'), cw('RO', 'BI'), cw('EO', 'AI', 'SU', 'FI')];
BEN_UCODE_FLAGS[SAP.JC] = [...FETCH, cw('IO', 'J') | COND.C, 0, 0];
BEN_UCODE_FLAGS[SAP.JZ] = [...FETCH, cw('IO', 'J') | COND.Z, 0, 0];
export const emptyUcode = () => Array.from({ length: 16 }, () => [0, 0, 0, 0, 0]);

// ——— The decimal display (chapter 22): segment patterns, a-g in bits 0-6, the dot in bit 7 ———
export const SEG = { a: 1, b: 2, c: 4, d: 8, e: 16, f: 32, g: 64, dp: 128 };
const segs = (names) => [...names].reduce((m, ch) => m | SEG[ch], 0);
/** Ben's EEPROM table: the ten digits, and a lone middle segment as the minus sign at code 10. */
export const SEG_TABLE = ['abcdef', 'bc', 'abdeg', 'abcdg', 'bcfg', 'acdfg', 'acdefg', 'abc', 'abcdefg', 'abcdfg', 'g', '', '', '', '', ''].map(segs);
export const emptyTable = () => Array(16).fill(0);
/** What a human reads off one seven-segment display. */
export function segChar(pattern) {
  if (!pattern) return ' ';
  const i = SEG_TABLE.indexOf(pattern);
  return i < 0 ? '?' : i === 10 ? '-' : String(i);
}
/** How many microsteps a table uses: a cell counts whether or not it is conditional. */
export const ucodeCells = (u) => (u || []).flat().filter(Boolean).length;

/** Mnemonic for a stored instruction on a given part type (SAP machines have their own set). */
export function mnemonicFor(t, op, arg) {
  if (t?.isa === 'sap') {
    const name = SAP_OPS[op & 15];
    return SAP_HAS_ARG.has(op & 15) ? `${name} ${arg & 15}` : name;
  }
  return mnemonic(op, arg);
}

export const TYPES = {
  // ——— Silicon: the transistors a real NAND is etched from ———
  // Same pin shape as the relays (control bottom-left, current path through),
  // but they emit Z when off — nothing at all, rather than a 0.
  NMOS: {
    name: 'N Transistor', short: 'N', cat: 'logic', cost: 0, shape: 'fet', fet: 'n', tri: true,
    desc: 'Conducts when its gate is HIGH. Switched off it emits nothing at all — not a 0, but a disconnection.',
    ins: [bit('g'), bit('i')], outs: [bit('o')],
    eval: ([g, i]) => [g === 1 ? i : Z],
  },
  PMOS: {
    name: 'P Transistor', short: 'P', cat: 'logic', cost: 0, shape: 'fet', fet: 'p', tri: true,
    desc: 'The mirror image: conducts when its gate is LOW. Off, it emits nothing at all.',
    ins: [bit('g'), bit('i')], outs: [bit('o')],
    eval: ([g, i]) => [g === 0 ? i : Z],
  },
  GND: {
    name: 'Ground', short: '0', cat: 'util', cost: 0, slim: true,
    desc: 'The 0 volt rail — a wire soldered to the negative terminal.',
    ins: [], outs: [bit('y')],
    eval: () => [0],
  },

  // ——— Pre-history: the relays NAND is forged from ———
  RELAY_MAKE: {
    name: 'Make Relay', short: 'MAKE\nRELAY', cat: 'logic', cost: 0, shape: 'relay', relay: 'make',
    desc: 'Open at rest. Powering the coil pulls the switch closed, so current flows in → out only while the coil is on.',
    ins: [bit('c'), bit('i')], outs: [bit('o')],
    eval: ([c, i]) => [i & c],
  },
  RELAY_BREAK: {
    name: 'Break Relay', short: 'BREAK\nRELAY', cat: 'logic', cost: 0, shape: 'relay', relay: 'break',
    desc: 'Closed at rest. Powering the coil pulls the switch open, so current flows in → out only while the coil is off.',
    ins: [bit('c'), bit('i')], outs: [bit('o')],
    eval: ([c, i]) => [i & (c ^ 1)],
  },

  // ——— The primitive ———
  NAND: {
    name: 'Nand', cat: 'logic', shape: 'nand', cost: 1,
    desc: 'Output is 0 only when both inputs are 1. Every other part in this game is built from this one.',
    ins: [bit('a'), bit('b')], outs: [bit('y')],
    eval: ([a, b]) => [(a & b) ^ 1],
  },

  // ——— Logic (unlockable) ———
  NOT: {
    name: 'Not', cat: 'logic', shape: 'not',
    desc: 'Inverts its input.',
    ins: [bit('a')], outs: [bit('y')],
    eval: ([a]) => [a ^ 1],
  },
  AND: {
    name: 'And', cat: 'logic', shape: 'and',
    desc: '1 only when both inputs are 1.',
    ins: [bit('a'), bit('b')], outs: [bit('y')],
    eval: ([a, b]) => [a & b],
  },
  OR: {
    name: 'Or', cat: 'logic', shape: 'or',
    desc: '1 when at least one input is 1.',
    ins: [bit('a'), bit('b')], outs: [bit('y')],
    eval: ([a, b]) => [a | b],
  },
  XOR: {
    name: 'Xor', cat: 'logic', shape: 'xor',
    desc: '1 when the inputs differ.',
    ins: [bit('a'), bit('b')], outs: [bit('y')],
    eval: ([a, b]) => [a ^ b],
  },

  // ——— Arithmetic ———
  HALF: {
    name: 'Half Adder', short: 'HALF\nADD', cat: 'arith',
    desc: 'Adds two bits. s = sum bit, c = carry.',
    ins: [bit('a'), bit('b')], outs: [bit('s'), bit('c')],
    eval: ([a, b]) => [a ^ b, a & b],
  },
  FULL: {
    name: 'Full Adder', short: 'FULL\nADD', cat: 'arith',
    desc: 'Adds three bits (two inputs + carry in).',
    ins: [bit('a'), bit('b'), bit('ci')], outs: [bit('s'), bit('co')],
    eval: ([a, b, ci]) => { const t = a + b + ci; return [t & 1, t >> 1]; },
  },
  ADD4: {
    name: 'Adder (4-bit)', short: 'ADD', cat: 'arith',
    desc: 'Adds two 4-bit numbers plus a carry in.',
    ins: [bus('a'), bus('b'), bit('ci')], outs: [bus('s'), bit('co')],
    eval: ([a, b, ci]) => { const t = a + b + ci; return [t & 15, t >> 4]; },
  },
  INC4: {
    name: 'Increment', short: '+1', cat: 'arith',
    desc: 'Adds 1 to a 4-bit number (wraps around at 15).',
    ins: [bus('a')], outs: [bus('s')],
    eval: ([a]) => [(a + 1) & 15],
  },
  SUB4: {
    name: 'Subtract', short: 'SUB', cat: 'arith',
    desc: 'Subtracts two 4-bit numbers using two’s complement.',
    ins: [bus('a'), bus('b')], outs: [bus('d')],
    eval: ([a, b]) => [(a - b) & 15],
  },
  ZERO4: {
    name: 'Is Zero?', short: '=0', cat: 'arith',
    desc: 'Outputs 1 when the 4-bit input is 0000.',
    ins: [bus('a')], outs: [bit('z')],
    eval: ([a]) => [a === 0 ? 1 : 0],
  },
  ALU: {
    name: 'ALU', cat: 'arith',
    desc: 'The arithmetic-logic unit: adds or subtracts based on op, and reports if the result is zero.',
    ins: [bit('op'), bus('a'), bus('b')], outs: [bus('y'), bit('z')],
    eval: ([op, a, b]) => { const y = (op ? a - b : a + b) & 15; return [y, y === 0 ? 1 : 0]; },
  },


  // ——— Chapter 12: sharper arithmetic ———
  CMP4: {
    name: 'Compare', short: 'CMP', cat: 'arith',
    desc: 'Compares two 4-bit numbers: raises lt, eq or gt — exactly one of the three.',
    ins: [bus('a'), bus('b')], outs: [bit('lt'), bit('eq'), bit('gt')],
    eval: ([a, b]) => [a < b ? 1 : 0, a === b ? 1 : 0, a > b ? 1 : 0],
  },
  SHIFT4: {
    name: 'Barrel Shifter', short: 'SHL n', cat: 'arith',
    desc: 'Shifts a 4-bit value left by 0 to 3 places in one go — no repeating needed.',
    ins: [bit('s1'), bit('s0'), bus('a')], outs: [bus('y')],
    eval: ([s1, s0, a]) => [(a << (s1 * 2 + s0)) & 15],
  },
  MUL4: {
    name: 'Multiplier', short: 'MUL', cat: 'arith',
    desc: 'Multiplies two 4-bit numbers into a full 8-bit product. Built from nothing but ands and adders.',
    ins: [bus('a'), bus('b')], outs: [byte('p')],
    eval: ([a, b]) => [(a * b) & 255],
  },

  // ——— Switching ———
  MUX: {
    name: 'Select', short: 'SEL', cat: 'switch',
    desc: 'Chooses one of two inputs: output = a when s is 0, b when s is 1.',
    ins: [bit('s'), bit('a'), bit('b')], outs: [bit('y')],
    eval: ([s, a, b]) => [s ? b : a],
  },
  DEMUX: {
    name: 'Route', short: 'RTE', cat: 'switch',
    desc: 'Routes the input to one of two outputs: to a when s is 0, to b when s is 1.',
    ins: [bit('s'), bit('x')], outs: [bit('a'), bit('b')],
    eval: ([s, x]) => [s ? 0 : x, s ? x : 0],
  },
  MUX4: {
    name: 'Select (4-bit)', short: 'SEL4', cat: 'switch',
    desc: 'Chooses one of two 4-bit inputs.',
    ins: [bit('s'), bus('a'), bus('b')], outs: [bus('y')],
    eval: ([s, a, b]) => [s ? b : a],
  },

  // ——— Memory ———
  SR: {
    name: 'SR Latch', short: 'SR', cat: 'memory', stateful: true,
    desc: 'One remembered bit: s=1 sets it, r=1 resets it, otherwise it holds.',
    ins: [bit('s'), bit('r')], outs: [bit('q')],
    init: () => ({ q: 0 }),
    eval: ([s, r], st) => { if (s && !r) st.q = 1; else if (r && !s) st.q = 0; return [st.q]; },
  },
  LATCH: {
    name: 'D Latch', short: 'LATCH', cat: 'memory', stateful: true,
    desc: 'While st is 1, output follows d. When st drops to 0, the last value is held.',
    ins: [bit('st'), bit('d')], outs: [bit('q')],
    init: () => ({ q: 0 }),
    eval: ([st_, d], st) => { if (st_) st.q = d; return [st.q]; },
  },
  DFF: {
    name: 'Flip-Flop', short: 'DFF', cat: 'memory', stateful: true, edge: true,
    desc: 'Captures d at the instant cl rises from 0 to 1. The heartbeat of every computer.',
    ins: [bit('cl'), bit('d')], outs: [bit('q')],
    init: () => ({ q: 0, lc: 0 }),
    eval: ([cl, d], st) => { if (cl === 1 && st.lc === 0) st.q = d; st.lc = cl; return [st.q]; },
  },
  REGBIT: {
    name: 'Memory Bit', short: 'BIT', cat: 'memory', stateful: true, edge: true,
    desc: 'A flip-flop with an enable: only captures d on a clock tick when st is 1.',
    ins: [bit('st'), bit('d'), bit('cl')], outs: [bit('q')],
    init: () => ({ q: 0, lc: 0 }),
    eval: ([en, d, cl], st) => { if (cl === 1 && st.lc === 0 && en) st.q = d; st.lc = cl; return [st.q]; },
  },
  REG4: {
    name: 'Register', short: 'REG', cat: 'memory', stateful: true, edge: true,
    desc: 'Stores a 4-bit value. Captures d on a clock tick when st is 1.',
    ins: [bit('st'), bus('d'), bit('cl')], outs: [bus('q')],
    init: () => ({ q: 0, lc: 0 }),
    eval: ([en, d, cl], st) => { if (cl === 1 && st.lc === 0 && en) st.q = d; st.lc = cl; return [st.q]; },
  },
  COUNT4: {
    name: 'Counter', short: 'CNT', cat: 'memory', stateful: true, edge: true,
    desc: 'Counts up on every clock tick — or jumps to d when ld is 1. This is a program counter.',
    ins: [bit('ld'), bus('d'), bit('cl')], outs: [bus('q')],
    init: () => ({ q: 0, lc: 0 }),
    eval: ([ld, d, cl], st) => {
      if (cl === 1 && st.lc === 0) st.q = ld ? d : (st.q + 1) & 15;
      st.lc = cl; return [st.q];
    },
  },
  RAM: {
    name: 'RAM (4×4)', short: 'RAM', cat: 'memory', stateful: true, edge: true,
    desc: 'Four 4-bit words. Address picks the word; st writes d into it on a clock tick.',
    ins: [bit('a1'), bit('a0'), bit('st'), bus('d'), bit('cl')], outs: [bus('q')],
    init: () => ({ m: [0, 0, 0, 0], lc: 0 }),
    eval: ([a1, a0, en, d, cl], st) => {
      const addr = a1 * 2 + a0;
      if (cl === 1 && st.lc === 0 && en) st.m[addr] = d;
      st.lc = cl; return [st.m[addr]];
    },
  },

  // ——— CPU parts (chapter 6) ———
  DECODE: {
    name: 'Decoder', short: 'DEC', cat: 'cpu',
    desc: 'Reads an opcode and raises the matching control wires: store-A, immediate, subtract, store-O, jump, jump-if-zero.',
    ins: [bus('op')], outs: [bit('st_a'), bit('imm'), bit('sub'), bit('st_o'), bit('jmp'), bit('jz')],
    eval: ([op]) => [
      op >= OP.LDI && op <= OP.SUB ? 1 : 0,
      op === OP.LDI ? 1 : 0,
      op === OP.SUB ? 1 : 0,
      op === OP.OUT ? 1 : 0,
      op === OP.JMP ? 1 : 0,
      op === OP.JZ ? 1 : 0,
    ],
  },
  JUMPCTL: {
    name: 'Jump?', short: 'JMP?', cat: 'cpu',
    desc: 'Decides whether the program counter jumps: on JMP always, on JZ only when the zero flag is up.',
    ins: [bit('jmp'), bit('jz'), bit('z')], outs: [bit('ld')],
    eval: ([jmp, jz, z]) => [jmp | (jz & z)],
  },
  BITLOGIC: {
    name: 'Logic Bit', short: 'LU1', cat: 'cpu',
    desc: 'One bit of a logic unit: the operation bits pick and (00), or (01), xor (10) or not-a (11).',
    ins: [bit('o1'), bit('o0'), bit('a'), bit('b')], outs: [bit('y')],
    eval: ([o1, o0, a, b]) => [[a & b, a | b, a ^ b, a ^ 1][o1 * 2 + o0]],
  },
  LOGIC4: {
    name: 'Logic Unit', short: 'LU4', cat: 'cpu',
    desc: 'Bitwise and / or / xor / not on 4-bit values, picked by the operation bits.',
    ins: [bit('o1'), bit('o0'), bus('a'), bus('b')], outs: [bus('y')],
    eval: ([o1, o0, a, b]) => [[a & b, a | b, a ^ b, (~a) & 15][o1 * 2 + o0]],
  },
  ALU2: {
    name: 'ALU II', short: 'ALU2', cat: 'cpu',
    desc: 'The full ALU: lg=0 gives add/subtract (o0 picks), lg=1 gives and/or/xor/not (o1,o0 pick). z flags a zero result.',
    ins: [bit('lg'), bit('o1'), bit('o0'), bus('a'), bus('b')], outs: [bus('y'), bit('z')],
    eval: ([lg, o1, o0, a, b]) => {
      const y = (lg ? [a & b, a | b, a ^ b, (~a) & 15][o1 * 2 + o0] : (o0 ? a - b : a + b)) & 15;
      return [y, y === 0 ? 1 : 0];
    },
  },
  DECODE3: {
    name: 'Decoder III', short: 'DEC3', cat: 'cpu',
    desc: 'The complete decoder: 13 opcodes, including the logic instructions AND/OR/XOR/NOT driving the ALU’s lg/o1/o0 lines.',
    ins: [bus('op')],
    outs: [bit('st_a'), bit('imm'), bit('lg'), bit('o1'), bit('o0'), bit('st_o'), bit('jmp'), bit('jz'), bit('mem'), bit('st_m')],
    eval: ([op]) => {
      const lg = op >= OP.AND && op <= OP.NOT ? 1 : 0;
      return [
        (op >= OP.LDI && op <= OP.SUB) || op === OP.LDA || lg ? 1 : 0,
        op === OP.LDI ? 1 : 0,
        lg,
        op === OP.XOR || op === OP.NOT ? 1 : 0,
        op === OP.SUB || op === OP.OR || op === OP.NOT ? 1 : 0,
        op === OP.OUT ? 1 : 0,
        op === OP.JMP ? 1 : 0,
        op === OP.JZ ? 1 : 0,
        op === OP.LDA ? 1 : 0,
        op === OP.STA ? 1 : 0,
      ];
    },
  },
  DECODE4: {
    name: 'Decoder IV', short: 'DEC4', cat: 'cpu',
    desc: 'The finished decoder: all 16 opcodes. Adds one (ALU’s b becomes constant 1, for INC/DEC) and dup (b becomes A itself, for SHL).',
    ins: [bus('op')],
    outs: [bit('st_a'), bit('imm'), bit('lg'), bit('o1'), bit('o0'), bit('one'), bit('dup'), bit('st_o'), bit('jmp'), bit('jz'), bit('mem'), bit('st_m')],
    eval: ([op]) => {
      const lg = op >= OP.AND && op <= OP.NOT ? 1 : 0;
      return [
        (op >= OP.LDI && op <= OP.SUB) || op === OP.LDA || lg || op >= OP.INC ? 1 : 0,
        op === OP.LDI ? 1 : 0,
        lg,
        op === OP.XOR || op === OP.NOT ? 1 : 0,
        op === OP.SUB || op === OP.OR || op === OP.NOT || op === OP.DEC ? 1 : 0,
        op === OP.INC || op === OP.DEC ? 1 : 0,
        op === OP.SHL ? 1 : 0,
        op === OP.OUT ? 1 : 0,
        op === OP.JMP ? 1 : 0,
        op === OP.JZ ? 1 : 0,
        op === OP.LDA ? 1 : 0,
        op === OP.STA ? 1 : 0,
      ];
    },
  },
  DECODE2: {
    name: 'Decoder II', short: 'DEC2', cat: 'cpu',
    desc: 'The full decoder: everything Decoder does, plus mem (LDA reads RAM into A) and st_m (STA writes A into RAM).',
    ins: [bus('op')],
    outs: [bit('st_a'), bit('imm'), bit('sub'), bit('st_o'), bit('jmp'), bit('jz'), bit('mem'), bit('st_m')],
    eval: ([op]) => [
      (op >= OP.LDI && op <= OP.SUB) || op === OP.LDA ? 1 : 0,
      op === OP.LDI ? 1 : 0,
      op === OP.SUB ? 1 : 0,
      op === OP.OUT ? 1 : 0,
      op === OP.JMP ? 1 : 0,
      op === OP.JZ ? 1 : 0,
      op === OP.LDA ? 1 : 0,
      op === OP.STA ? 1 : 0,
    ],
  },
  ROM: {
    name: 'Program ROM', short: 'ROM', cat: 'cpu', cost: 0, persist: ['prog'],
    desc: 'Sixteen lines of program. The address picks a line; op and arg come out. Tap it (when selected) to edit the program.',
    ins: [bus('ad')], outs: [bus('op'), bus('arg')],
    init: () => ({ prog: padProg(PRESET_PROGRAMS[0].prog) }),
    eval: ([ad], st) => { const [op, arg] = st.prog?.[ad & 15] || [0, 0]; return [op, arg]; },
  },
  CPU: {
    name: 'CPU', cat: 'cpu', stateful: true, edge: true, persist: ['prog'],
    desc: 'The whole computer on one chip — including four words of RAM for LDA/STA. Every clock tick it runs one line of its program. Tap it (when selected) to edit the program.',
    ins: [bit('cl')], outs: [bus('pc'), bus('a'), bus('o')],
    init: () => ({ pc: 0, a: 0, o: 0, m: [0, 0, 0, 0], lc: 0, prog: padProg(PRESET_PROGRAMS[0].prog) }),
    eval: ([cl], st) => {
      if (cl === 1 && st.lc === 0) cpuStep(st, st.prog || []);
      st.lc = cl;
      return [st.pc, st.a, st.o];
    },
  },

  // ——— Chapter 16: remembering where you were ———
  UPDOWN8: {
    name: 'Up/Down Counter', short: 'U/D', cat: 'memory', stateful: true, edge: true,
    desc: 'Counts up, or down when dn is 1 — but only on ticks where en is 1. A stack pointer is exactly this.',
    ins: [bit('en'), bit('dn'), bit('cl')], outs: [byte('q')],
    init: () => ({ q: 0, lc: 0 }),
    eval: ([en, dn, cl], st) => {
      if (cl === 1 && st.lc === 0 && en) st.q = (st.q + (dn ? -1 : 1)) & 255;
      st.lc = cl; return [st.q];
    },
  },
  STACK8: {
    name: 'Stack', short: 'STK', cat: 'memory', stateful: true, edge: true,
    desc: 'Last in, first out. push stores a byte on top; pop throws the top one away. top always shows what is up there now.',
    ins: [bit('push'), bit('pop'), byte('d'), bit('cl')], outs: [byte('top')],
    init: () => ({ m: [0, 0, 0, 0], sp: 0, lc: 0 }),
    eval: ([push, pop, d, cl], st) => {
      if (cl === 1 && st.lc === 0) {
        if (push) { st.sp = (st.sp + 1) & 3; st.m[st.sp] = d; }
        else if (pop) { st.sp = (st.sp - 1) & 3; }
      }
      st.lc = cl; return [st.m[st.sp]];
    },
  },

  // ——— SAP-1 modules ———
  RAM16: {
    name: 'RAM (16×8)', short: 'RAM16', cat: 'memory', stateful: true, edge: true, persist: ['prog'], isa: 'sap', addrPin: 'addr',
    desc: 'Sixteen bytes holding both the program and its data, addressed by a 4-bit address. Tap it (when selected) to edit what is in it.',
    ins: [bus('addr'), bit('st'), byte('d'), bit('cl')], outs: [byte('q')],
    init: () => ({ prog: padProg([]), lc: 0 }),
    eval: ([addr, en, d, cl], st) => {
      if (!st.prog) st.prog = padProg([]);
      if (cl === 1 && st.lc === 0 && en) st.prog[addr & 15] = [(d >> 4) & 15, d & 15];
      st.lc = cl;
      const [hi, lo] = st.prog[addr & 15] || [0, 0];
      return [hi * 16 + lo];
    },
  },
  STEP: {
    name: 'Step Counter', short: 'STEP', cat: 'cpu', stateful: true, edge: true,
    desc: 'Counts the microsteps of an instruction: T0, T1, T2, T3, T4, then back to T0. One line per step, plus the count.',
    ins: [bit('cl')], outs: [bus('t'), bit('T0'), bit('T1'), bit('T2'), bit('T3'), bit('T4')],
    init: () => ({ n: 0, lc: 0 }),
    eval: ([cl], st) => {
      if (cl === 1 && st.lc === 0) st.n = (st.n + 1) % 5;
      st.lc = cl;
      return [st.n, st.n === 0 ? 1 : 0, st.n === 1 ? 1 : 0, st.n === 2 ? 1 : 0, st.n === 3 ? 1 : 0, st.n === 4 ? 1 : 0];
    },
  },
  PC4: {
    name: 'Program Counter', short: 'PC', cat: 'memory', stateful: true, edge: true,
    desc: 'A counter that only counts when ce is 1, and jumps to d when j is 1 — so it can sit still while an instruction executes.',
    ins: [bit('ce'), bit('j'), bus('d'), bit('cl')], outs: [bus('q')],
    init: () => ({ q: 0, lc: 0 }),
    eval: ([ce, j, d, cl], st) => {
      if (cl === 1 && st.lc === 0) { if (j) st.q = d & 15; else if (ce) st.q = (st.q + 1) & 15; }
      st.lc = cl; return [st.q];
    },
  },
  // ——— The decimal display ———
  BCD3: {
    name: 'To Decimal (3 digits)', short: 'BCD3', cat: 'arith',
    desc: 'Splits a byte, 0–255, into hundreds, tens and units: three nibbles for three displays.',
    ins: [byte('n')], outs: [bus('h'), bus('t'), bus('u')],
    eval: ([n]) => [Math.floor((n & 255) / 100), Math.floor((n & 255) / 10) % 10, (n & 255) % 10],
  },
  SEG7: {
    name: 'Seven Segments', short: '7SEG', cat: 'io', cost: 0, shape: 'digit', raw: true,
    desc: 'A bare seven-segment display: one wire per segment — a to g on bits 0 to 6, the dot on bit 7. It lights exactly what you send; there is no decoder inside.',
    ins: [byte('seg')], outs: [],
    eval: () => [],
  },
  SEGROM: {
    name: 'Segment ROM', short: 'SEG ROM', cat: 'cpu', cost: 0, persist: ['table'],
    desc: 'An EEPROM used as a lookup table: sixteen entries, one per 4-bit code, each a segment pattern. Tap it (when selected) to burn the table.',
    ins: [bus('n')], outs: [byte('seg')],
    init: () => ({ table: emptyTable() }),
    eval: ([n], st) => [(st.table || [])[n & 15] || 0],
  },
  DIGITMUX: {
    name: 'Digit Scanner', short: 'SCAN', cat: 'switch', stateful: true, edge: true,
    desc: 'Walks the four displays on its clock: units, tens, hundreds, sign, and round again. n is the code for the digit whose turn it is (10 = minus sign, 15 = blank); d says which display is on.',
    ins: [bus('h'), bus('t'), bus('u'), bit('neg'), bit('cl')], outs: [bus('n'), bus('d')],
    init: () => ({ q: 0, lc: 0 }),
    eval: ([h, t, u, neg, cl], st) => {
      if (cl === 1 && st.lc === 0) st.q = (st.q + 1) & 15;
      st.lc = cl;
      return [[u, t, h, neg === 1 ? 10 : 15][st.q & 3], st.q];
    },
  },
  DISP4: {
    name: 'Four Digits', short: 'DISP', cat: 'io', cost: 0, shape: 'disp4', stateful: true,
    desc: 'Four seven-segment displays sharing one set of segment wires. The bottom two bits of d pick which one is lit — 0 units, 1 tens, 2 hundreds, 3 sign. Scan them fast enough and your eye sees all four at once.',
    ins: [byte('seg'), bus('d')], outs: [],
    init: () => ({ digits: [0, 0, 0, 0] }),
    eval: ([seg, d], st) => { if (!st.digits) st.digits = [0, 0, 0, 0]; st.digits[(d === Z ? 0 : d) & 3] = typeof seg === 'number' ? seg : 0; return []; },
  },
  FLAGS: {
    name: 'Flags Register', short: 'FLAGS', cat: 'memory', stateful: true, edge: true,
    desc: 'Remembers the ALU’s carry and zero lines: captures both on a clock tick when fi is 1, and holds them until the next capture.',
    ins: [bit('c'), bit('z'), bit('fi'), bit('cl')], outs: [bit('cf'), bit('zf')],
    init: () => ({ cf: 0, zf: 0, lc: 0 }),
    eval: ([c, z, fi, cl], st) => {
      if (cl === 1 && st.lc === 0 && fi) { st.cf = c; st.zf = z; }
      st.lc = cl; return [st.cf, st.zf];
    },
  },
  MCODE: {
    name: 'Microcode ROM', short: 'µCODE', cat: 'cpu', cost: 0, persist: ['ucode'],
    desc: 'The control EEPROM. Given the opcode, the step and the flags, it says which control lines are on. Tap it (when selected) to write the microcode.',
    ins: [bus('op'), bus('t'), bit('cf'), bit('zf')], outs: CTRL.map(n => bit(n)),
    init: () => ({ ucode: emptyUcode() }),
    eval: ([op, t, cf, zf], st) => {
      let word = (st.ucode?.[op & 15] || [])[t] || 0;
      // a conditional cell is blank unless its flag is set — the flags pick which copy of the table you are in
      if (((word & COND.C) && cf !== 1) || ((word & COND.Z) && zf !== 1)) word = 0;
      return CTRL.map((_, i) => (word >> i) & 1);
    },
  },

  // ——— The bus: one shared byte that every module talks onto and listens from ———
  BUSDRV4: {
    name: 'Bus Driver (4-bit)', short: 'DRV4', cat: 'switch', tri: true,
    desc: 'Four bus drivers in one: puts d on the bus while en is 1, lets go of all four lanes when it is 0.',
    ins: [bit('en'), bus('d')], outs: [bus('y')],
    eval: ([en, d]) => [en === 1 ? (d === Z ? 0 : d) : Z],
  },
  BUSDRV8: {
    name: 'Bus Driver (8-bit)', short: 'DRV8', cat: 'switch', tri: true,
    desc: 'An octal bus transceiver: puts a whole byte on the bus while en is 1, and vanishes from it when en is 0.',
    ins: [bit('en'), byte('d')], outs: [byte('y')],
    eval: ([en, d]) => [en === 1 ? (d === Z ? 0 : d) : Z],
  },
  BUS8: {
    name: 'The Bus', short: 'BUS', cat: 'util', cost: 0, tri: true, shape: 'busbar',
    desc: 'One shared byte. Every driver connects to its in pin; every listener hangs off its out pin. Two drivers on at once is a short.',
    ins: [byte('in')], outs: [byte('out')],
    eval: ([v]) => [v],
  },
  DECODE_BUS: {
    name: 'Bus Control', short: 'CTL', cat: 'cpu',
    desc: 'The decoder for a bus machine: for each opcode, exactly one "out" line picks who talks and the "in" lines pick who listens — plus the ALU operation bits.',
    ins: [bus('op')],
    outs: [bit('IO'), bit('EO'), bit('AO'), bit('RO'), bit('AI'), bit('OI'), bit('RI'), bit('J'), bit('JZ'),
           bit('lg'), bit('o1'), bit('o0'), bit('one'), bit('dup')],
    eval: ([op]) => {
      const lg = op >= OP.AND && op <= OP.NOT ? 1 : 0;
      const imm = op === OP.LDI ? 1 : 0, mem = op === OP.LDA ? 1 : 0;
      const stA = (op >= OP.LDI && op <= OP.SUB) || mem || lg || op >= OP.INC ? 1 : 0;
      const stO = op === OP.OUT ? 1 : 0, stM = op === OP.STA ? 1 : 0;
      const jmp = op === OP.JMP ? 1 : 0, jz = op === OP.JZ ? 1 : 0;
      return [
        imm | jmp | jz,                 // IO: the instruction's argument onto the bus
        stA & (imm ^ 1) & (mem ^ 1),    // EO: the ALU result onto the bus
        stO | stM,                      // AO: register A onto the bus
        mem,                            // RO: RAM onto the bus
        stA, stO, stM, jmp, jz,         // who listens
        lg,
        op === OP.XOR || op === OP.NOT ? 1 : 0,
        op === OP.SUB || op === OP.OR || op === OP.NOT || op === OP.DEC ? 1 : 0,
        op === OP.INC || op === OP.DEC ? 1 : 0,
        op === OP.SHL ? 1 : 0,
      ];
    },
  },

  // ——— Chapter 14: many talkers, one wire ———
  TRIBUF: {
    name: 'Bus Driver', short: 'DRV', cat: 'switch', tri: true,
    desc: 'Passes its input through while en is 1 — and lets go of the wire entirely when en is 0, so someone else can talk.',
    ins: [bit('en'), bit('x')], outs: [bit('y')],
    eval: ([en, x]) => [en === 1 ? x : Z],
  },
  ARB: {
    name: 'Arbiter', short: 'ARB', cat: 'switch',
    desc: 'Three requests in, at most one grant out. The lowest-numbered request always wins.',
    ins: [bit('r1'), bit('r2'), bit('r3')], outs: [bit('g1'), bit('g2'), bit('g3')],
    eval: ([r1, r2, r3]) => [r1, r2 & (r1 ^ 1), r3 & (r1 ^ 1) & (r2 ^ 1)],
  },

  // ——— Chapter 13: showing a number to a human ———
  DIGIT: {
    name: 'Digit Display', short: 'DIGIT', cat: 'io', cost: 0, shape: 'digit',
    desc: 'A seven-segment display. Feed it 4 bits and it shows that digit, 0 to F — the first output in this game that is not a row of lamps.',
    ins: [bus('n')], outs: [],
    eval: () => [],
  },
  BCD: {
    name: 'To Decimal', short: 'BCD', cat: 'arith',
    desc: 'Splits a number from 0 to 99 into its tens and units digits, ready for two displays.',
    ins: [byte('n')], outs: [bus('tens'), bus('units')],
    eval: ([n]) => [Math.floor((n & 255) / 10) & 15, (n & 255) % 10],
  },
  ABS8: {
    name: 'Sign & Size', short: '±', cat: 'arith',
    desc: 'Reads a byte as a signed number: raises neg when it is below zero, and gives the size without the sign.',
    ins: [byte('n')], outs: [bit('neg'), byte('mag')],
    eval: ([n]) => [n >= 128 ? 1 : 0, n >= 128 ? (256 - n) & 255 : n],
  },

  // ——— Plumbing utilities (free) ———
  SPLIT4: {
    name: 'Split', short: '⋔', cat: 'util', cost: 0, slim: true,
    desc: 'Breaks a 4-bit bundle into individual bits. b3 is the top (biggest) bit.',
    ins: [bus('a')], outs: [bit('b3'), bit('b2'), bit('b1'), bit('b0')],
    eval: ([a]) => [(a >> 3) & 1, (a >> 2) & 1, (a >> 1) & 1, a & 1],
  },
  MERGE4: {
    name: 'Bundle', short: '⋈', cat: 'util', cost: 0, slim: true, tri: true,
    desc: 'Bundles four bits into a 4-bit value. b3 is the top (biggest) bit. If every lane is floating, so is the bundle.',
    ins: [bit('b3'), bit('b2'), bit('b1'), bit('b0')], outs: [bus('a')],
    eval: (ins) => ins.every(v => v === Z) ? [Z] : [ins.map(v => (v === Z ? 0 : v)).reduce((n, b) => n * 2 + b, 0)],
  },
  ONE: {
    name: 'Always 1', short: '1', cat: 'util', cost: 0, slim: true,
    desc: 'A constant 1 — like a wire soldered to power.',
    ins: [], outs: [bit('y')],
    eval: () => [1],
  },

  // ——— Sandbox toys ———
  CLOCK: {
    name: 'Clock', short: 'CLK', cat: 'util', cost: 0, stateful: true,
    desc: 'Ticks on its own, twice a second. Feed it into cl pins and watch things run.',
    ins: [], outs: [bit('c')],
    init: () => ({ v: 0 }),
    eval: (_, st) => [st.v],
  },
};

// Fill in defaults
for (const [id, t] of Object.entries(TYPES)) {
  t.id = id;
  if (t.cost === undefined) t.cost = null; // computed later from level solutions
}

// ——— 8-bit presets (byte-sized CPU) ———
export const PRESET_PROGRAMS8 = [
  {
    // SHL doubles until 128 shifts out to 0: 1, 2, 4, …, 128, restart
    id: 'powers8', name: 'Powers of Two',
    prog: [[OP.LDI, 1], [OP.OUT, 0], [OP.SHL, 0], [OP.JZ, 0], [OP.JMP, 1]],
  },
  {
    // 6×7 by repeated addition, counter and product living in RAM
    id: 'answer', name: 'The Answer (6×7)',
    prog: [
      [OP.LDI, 7], [OP.STA, 0],
      [OP.LDI, 0], [OP.STA, 1],
      [OP.LDA, 0], [OP.JZ, 12], [OP.DEC, 0], [OP.STA, 0],
      [OP.LDA, 1], [OP.ADD, 6], [OP.STA, 1],
      [OP.JMP, 4],
      [OP.LDA, 1], [OP.OUT, 0],
      [OP.JMP, 14],
    ],
  },
  {
    // a real subroutine: 'double it' lives at line 8 and is called from two places
    id: 'subs', name: 'Call a Function',
    prog: [
      [OP.LDI, 3],
      [0, (1 << 4) | 8],        // CALL 8  — double it
      [OP.OUT, 0],              // 6
      [0, (1 << 4) | 8],        // CALL 8  — again
      [OP.OUT, 0],              // 12
      [OP.JMP, 5],              // halt
      [0, 0], [0, 0],
      [OP.SHL, 0],              // ← the function: double the accumulator
      [0, (2 << 4)],            // RET — back to whoever called
    ],
  },
  {
    id: 'blink8', name: 'Blinker',
    prog: [[OP.LDI, 255], [OP.OUT, 0], [OP.LDI, 0], [OP.OUT, 0], [OP.JMP, 0]],
  },
];

// ——— 8-bit parts (chapters 10–11): pairs of 4-bit parts, one level deeper ———

Object.assign(TYPES, {
  SPLIT84: {
    name: 'Split Byte', short: '⋔8', cat: 'util', cost: 0, slim: true,
    desc: 'Breaks a byte into its two nibbles: hi is bits 7–4, lo is bits 3–0.',
    ins: [byte('a')], outs: [bus('hi'), bus('lo')],
    eval: ([a]) => [(a >> 4) & 15, a & 15],
  },
  MERGE84: {
    name: 'Bundle Byte', short: '⋈8', cat: 'util', cost: 0, slim: true, tri: true,
    desc: 'Joins two nibbles into a byte: hi becomes bits 7–4, lo bits 3–0. If both halves are floating, so is the byte.',
    ins: [bus('hi'), bus('lo')], outs: [byte('a')],
    eval: ([hi, lo]) => (hi === Z && lo === Z) ? [Z] : [(hi === Z ? 0 : hi) * 16 + (lo === Z ? 0 : lo)],
  },
  ADD8: {
    name: 'Adder (8-bit)', short: 'ADD8', cat: 'arith',
    desc: 'Adds two bytes plus a carry in. Two 4-bit adders chained by their carry.',
    ins: [byte('a'), byte('b'), bit('ci')], outs: [byte('s'), bit('co')],
    eval: ([a, b, ci]) => { const t = a + b + ci; return [t & 255, t >> 8]; },
  },
  MUX8: {
    name: 'Select (8-bit)', short: 'SEL8', cat: 'switch',
    desc: 'Chooses one of two bytes.',
    ins: [bit('s'), byte('a'), byte('b')], outs: [byte('y')],
    eval: ([s, a, b]) => [s ? b : a],
  },
  LOGIC8: {
    name: 'Logic Unit (8-bit)', short: 'LU8', cat: 'cpu',
    desc: 'Bitwise and / or / xor / not on bytes, picked by the operation bits.',
    ins: [bit('o1'), bit('o0'), byte('a'), byte('b')], outs: [byte('y')],
    eval: ([o1, o0, a, b]) => [[a & b, a | b, a ^ b, (~a) & 255][o1 * 2 + o0]],
  },
  ZERO8: {
    name: 'Is Zero? (8-bit)', short: '=0·8', cat: 'arith',
    desc: 'Outputs 1 when the byte is 00000000 — both nibbles zero.',
    ins: [byte('a')], outs: [bit('z')],
    eval: ([a]) => [a === 0 ? 1 : 0],
  },
  ALU8: {
    name: 'ALU (8-bit)', short: 'ALU8', cat: 'cpu',
    desc: 'The wide ALU: add/subtract or and/or/xor/not on bytes, with a zero flag and the adder’s carry out.',
    ins: [bit('lg'), bit('o1'), bit('o0'), byte('a'), byte('b')], outs: [byte('y'), bit('z'), bit('c')],
    eval: ([lg, o1, o0, a, b]) => {
      const sum = a + (o0 ? (~b) & 255 : b) + o0;   // subtract = add the complement, carry in the +1
      const y = (lg ? [a & b, a | b, a ^ b, (~a) & 255][o1 * 2 + o0] : sum) & 255;
      return [y, y === 0 ? 1 : 0, sum >> 8];   // the adder keeps adding in logic mode; c is its carry either way
    },
  },
  REG8: {
    name: 'Register (8-bit)', short: 'REG8', cat: 'memory', stateful: true, edge: true,
    desc: 'Stores a whole byte. Captures d on a clock tick when st is 1.',
    ins: [bit('st'), byte('d'), bit('cl')], outs: [byte('q')],
    init: () => ({ q: 0, lc: 0 }),
    eval: ([en, d, cl], st) => { if (cl === 1 && st.lc === 0 && en) st.q = d; st.lc = cl; return [st.q]; },
  },
  COUNT8: {
    name: 'Counter (8-bit)', short: 'CNT8', cat: 'memory', stateful: true, edge: true,
    desc: 'Counts 0–255, or jumps to d when ld is 1.',
    ins: [bit('ld'), byte('d'), bit('cl')], outs: [byte('q')],
    init: () => ({ q: 0, lc: 0 }),
    eval: ([ld, d, cl], st) => {
      if (cl === 1 && st.lc === 0) st.q = ld ? d : (st.q + 1) & 255;
      st.lc = cl; return [st.q];
    },
  },
  RAM8: {
    name: 'RAM (4×8)', short: 'RAM8', cat: 'memory', stateful: true, edge: true,
    desc: 'Four bytes of memory. Address picks the word; st writes d on a clock tick.',
    ins: [bit('a1'), bit('a0'), bit('st'), byte('d'), bit('cl')], outs: [byte('q')],
    init: () => ({ m: [0, 0, 0, 0], lc: 0 }),
    eval: ([a1, a0, en, d, cl], st) => {
      const addr = a1 * 2 + a0;
      if (cl === 1 && st.lc === 0 && en) st.m[addr] = d;
      st.lc = cl; return [st.m[addr]];
    },
  },
  ROM8: {
    name: 'Program ROM (8-bit)', short: 'ROM8', cat: 'cpu', cost: 0, persist: ['prog'],
    desc: 'Sixteen lines of program with byte-sized arguments. Tap it (when selected) to edit.',
    ins: [bus('ad')], outs: [bus('op'), byte('arg')],
    init: () => ({ prog: padProg(PRESET_PROGRAMS8[0].prog) }),
    eval: ([ad], st) => { const [op, arg] = st.prog?.[ad & 15] || [0, 0]; return [op, arg]; },
  },
  CPU8: {
    name: 'CPU (8-bit)', short: 'CPU8', cat: 'cpu', stateful: true, edge: true, persist: ['prog'],
    desc: 'The byte machine on one chip: 16 opcodes, 8-bit data, four bytes of RAM. Tap it (when selected) to edit the program.',
    ins: [bit('cl')], outs: [bus('pc'), byte('a'), byte('o')],
    init: () => ({ pc: 0, a: 0, o: 0, m: [0, 0, 0, 0], lc: 0, prog: padProg(PRESET_PROGRAMS8[0].prog) }),
    eval: ([cl], st) => {
      if (cl === 1 && st.lc === 0) cpuStep(st, st.prog || [], 255);
      st.lc = cl;
      return [st.pc, st.a, st.o];
    },
  },
});

// Fill in defaults for the late additions too
for (const [id, t] of Object.entries(TYPES)) {
  t.id = id;
  if (t.cost === undefined) t.cost = null;
}

/** Registry passed to Circuit — plain object, may be extended later. */
export function makeRegistry() { return TYPES; }
