// levels.js — level definitions: task, teaching copy, tests, palette, reference solution.
// No DOM dependencies (also used by Node tests).
//
// Solution wire refs: "partKey.pin" for placed parts, or a bare level-IO id ("a", "y")
// which expands to that IO part's single pin.

import { TYPES, OP, padProg, SAP, BEN_UCODE, emptyUcode, BEN_UCODE_FLAGS, ucodeCells, SEG_TABLE } from './components.js';

const IN = (id, w = 1, label) => ({ id, w, label: label || id });
const OUT = (id, w = 1, label) => ({ id, w, label: label || id });

export const CHAPTERS = [
  { id: 'c1', name: 'First Sparks', blurb: 'From humming relays to silicon to one strange little gate — and everything logic can do.' },
  { id: 'c2', name: 'The Adding Machine', blurb: 'Teach your gates to count and do arithmetic.' },
  { id: 'c3', name: 'Traffic Control', blurb: 'Steer signals where you want them to go.' },
  { id: 'c4', name: 'Making Memory', blurb: 'Circuits that remember — the strangest trick of all.' },
  { id: 'c5', name: 'Almost a Computer', blurb: 'An ALU and a RAM. The real deal, just smaller.' },
  { id: 'c6', name: 'The Programmable Computer', blurb: 'Decode instructions, wire up the datapath, and run a real program.' },
  { id: 'c7', name: 'The Memory Machine', blurb: 'Give your computer a RAM: programs that can save and recall.' },
  { id: 'c8', name: 'The Logic Upgrade', blurb: 'Teach the ALU to think in AND, OR and XOR — then give your computer the instructions to match.' },
  { id: 'c9', name: 'Something for Nothing', blurb: 'Three more instructions — INC, DEC and SHL — without one new ALU part. Just clever wiring.' },
  { id: 'c10', name: 'Twice the Bits', blurb: 'Two nibbles make a byte: widen the whole datapath by pairing what you already built.' },
  { id: 'c11', name: 'The Byte Machine', blurb: 'An 8-bit register, counter and RAM — then the byte-wide computer itself.' },
  { id: 'c12', name: 'Doing It Faster', blurb: 'Compare, shift and multiply — the arithmetic a real machine needs.' },
  { id: 'c13', name: 'Seeing Numbers', blurb: 'Stop reading binary. Drive a real digit display.' },
  { id: 'c14', name: 'Sharing the Wires', blurb: 'One wire, several talkers, and the discipline that stops them shouting over each other.' },
  { id: 'c15', name: 'Machines With a Plan', blurb: 'Circuits that know where they are in a sequence — and what comes next.' },
  { id: 'c16', name: 'Calling Yourself', blurb: 'A stack, and the trick that turns a program into something that can call itself.' },
  { id: 'c17', name: 'The Readout', blurb: 'Point your computer at a display and let it show you a number.' },
  { id: 'c18', name: 'Writing Software', blurb: 'The machine is finished. Now make it do things.' },
  { id: 'c19', name: 'Everything on the Bus', blurb: 'Rebuild the computer the way Ben Eater does: one shared bus, and modules that take turns on it.' },
  { id: 'c20', name: 'The Microcoded Machine', blurb: 'SAP-1 itself: a memory address register, an instruction register, a step counter, and microcode that spreads every instruction over several ticks.' },
  { id: 'c21', name: 'Making Decisions', blurb: 'A flags register that remembers what the ALU just did, and two instructions that jump only when it matters. Now the computer can decide.' },
  { id: 'c22', name: 'The Decimal Display', blurb: 'Ben’s output module: an EEPROM full of segment patterns, four displays scanned faster than the eye can follow, and a minus sign for two’s complement.' },
];

// The campaign runs in chapter order, so that every part you build is used by
// something later. Reordering here reorders the game; a solved level never
// re-locks, so existing progress survives.
// The campaign is three stories, told in order. Every part you build is used by
// something later, and every chapter says where it sits in the story.
// Reordering here reorders the game; a solved level never re-locks, so existing
// progress survives.
export const ACTS = [
  { id: 'a1', name: 'Act I · From a Spark to a Computer',
    blurb: 'Relays, gates, adders, memory — and a small computer that runs a program.',
    chapters: ['c1', 'c2', 'c3', 'c4', 'c15', 'c5', 'c6', 'c7', 'c8', 'c9'] },
  { id: 'a2', name: 'Act II · The Byte Machine',
    blurb: 'Everything again, eight bits wide: a real register machine, a display, a stack, and software.',
    chapters: ['c10', 'c11', 'c13', 'c17', 'c16', 'c18', 'c12'] },
  { id: 'a3', name: 'Act III · Ben Eater’s Breadboard Computer',
    blurb: 'Rebuild it the way it is built on a bench: a shared bus, microcode, flags, and a decimal readout.',
    chapters: ['c14', 'c19', 'c20', 'c21', 'c22'] },
];
const CHAPTER_ORDER = ACTS.flatMap(a => a.chapters);
// One line per chapter: where we are in the story, and why this comes next.
const CHAPTER_STORY = {
  c1: 'Everything starts with a switch that another switch can flip. Build one strange gate — NAND — out of relays, then out of silicon, and discover it is the only part you will ever need.',
  c2: 'Gates that add. Two bits, then three, then four at a time — and the trick that makes subtraction free.',
  c3: 'Before a computer can choose, it needs parts that steer a signal down one path or another.',
  c4: 'So far every circuit forgets the moment you let go of the switch. Now: circuits that remember, and a clock that tells them when.',
  c15: 'Memory plus logic gives you a machine with a plan: the step it is on, and a rule for what comes next. Two small machines before the big one.',
  c5: 'The two halves of every computer: an ALU that calculates and a RAM that stores. Small versions, but real.',
  c6: 'Put the pieces together. A counter steps through a program, a decoder reads each instruction, the datapath carries it out. Your first computer.',
  c7: 'Two new instructions let a program save a number and fetch it back.',
  c8: 'The ALU learns AND, OR and XOR, and the computer gets instructions to match.',
  c9: 'Three more instructions with no new hardware — just clever wiring in the decoder.',
  c10: 'Four bits was a toy. Pair everything up and build the byte-wide datapath.',
  c11: 'A byte-wide register, counter and RAM — then the whole computer again, eight bits wide.',
  c13: 'Reading lamps in binary is for machines. Build the parts that turn a byte into decimal digits, and a minus sign.',
  c17: 'Plug the digits into your computer and watch it count in a language you can read.',
  c16: 'A stack — memory with a top — and the CALL instruction that lets a program reuse its own code.',
  c18: 'The hardware is done. Now the puzzles are programs: count, count down, Fibonacci, and a subroutine.',
  c12: 'A bonus for the arithmetically minded: compare, shift and multiply in one step, then a pocket calculator built from them.',
  c14: 'Act III rebuilds the computer the way Ben Eater does on breadboards. First, the idea that makes it possible: a wire several parts can share, if each one knows when to let go.',
  c19: 'Every module hangs off one shared bus and takes turns talking. Rebuild the computer around it.',
  c20: 'SAP-1 itself: a memory address register, an instruction register, a step counter, and a microcode ROM you write by hand.',
  c21: 'A flags register remembers the last sum and two new instructions jump on it. Now the computer can decide — and you write its first real programs.',
  c22: 'The last board: Ben’s four-digit display, scanned faster than the eye can see. The machine finally talks to you in decimal.',
};
for (const ch of CHAPTERS) {
  ch.story = CHAPTER_STORY[ch.id] || ch.blurb;
  ch.act = ACTS.find(a => a.chapters.includes(ch.id))?.id;
}
CHAPTERS.sort((a, b) => CHAPTER_ORDER.indexOf(a.id) - CHAPTER_ORDER.indexOf(b.id));

/** How many program lines are in use (up to the last instruction that does something). */
export function progLength(prog = []) {
  let last = -1;
  prog.forEach(([op, arg], i) => { if (!(op === 0 && ((arg >> 4) & 15) === 0)) last = i; });
  return last + 1;
}

/** How many bytes of a SAP-1 RAM image are in use (anything that is not 0000 0000). */
export const bytesUsed = (prog = []) => prog.filter(([hi, lo]) => hi || lo).length;

/** Build clock-tick steps for a sequential test: one entry per tick. */
function tickSteps(frames) {
  const steps = [{ set: { cl: 0 }, expect: frames[0].expect, note: frames[0].note }];
  for (let i = 1; i < frames.length; i++) {
    steps.push({ set: { cl: 1 }, expect: frames[i].expect, note: frames[i].note });
    steps.push({ set: { cl: 0 }, expect: frames[i].expect });
  }
  return steps;
}

// The byte-workout burned into the Byte Machine ROM: wide immediates, an 8-bit
// carry, wrap-around at 256, and a byte through RAM and back.
const CPU8_LEVEL_PROG = padProg([
  [OP.LDI, 200], [OP.OUT, 0],
  [OP.ADD, 55], [OP.OUT, 0],
  [OP.INC, 0], [OP.JZ, 7],
  [OP.JMP, 6],
  [OP.LDI, 128], [OP.STA, 0], [OP.LDI, 0], [OP.LDA, 0], [OP.OUT, 0],
  [OP.SHL, 0], [OP.OUT, 0],
  [OP.JMP, 14],
]);

const CPU8_TRACE = [
  [1, 200, 0, 'LDI 200 — an immediate no nibble could hold'],
  [2, 200, 200, 'OUT — 200'],
  [3, 255, 200, 'ADD 55 — full byte'],
  [4, 255, 255, 'OUT — all eight lamps'],
  [5, 0, 255, 'INC — 255 wraps to 0'],
  [7, 0, 255, 'JZ 7 — the wrap raised the zero flag'],
  [8, 128, 255, 'LDI 128 — just the top bit'],
  [9, 128, 255, 'STA 0 — saved to RAM'],
  [10, 0, 255, 'LDI 0 — clobbered'],
  [11, 128, 255, 'LDA 0 — the byte comes back'],
  [12, 128, 128, 'OUT — 128'],
  [13, 0, 128, 'SHL — the top bit shifts out'],
  [14, 0, 0, 'OUT — dark'],
  [14, 0, 0, 'JMP 14 — halt'],
  [14, 0, 0, 'still halted'],
];

// The doubling-demo program burned into the Full House ROM.
const CPU4_LEVEL_PROG = padProg([
  [OP.LDI, 1], [OP.OUT, 0],
  [OP.SHL, 0], [OP.OUT, 0],
  [OP.SHL, 0], [OP.OUT, 0],
  [OP.SHL, 0], [OP.OUT, 0],
  [OP.INC, 0], [OP.OUT, 0],
  [OP.DEC, 0], [OP.DEC, 0], [OP.OUT, 0],
  [OP.JMP, 13],
]);

const CPU4_TRACE = [
  [1, 1, 0, 'LDI 1'],
  [2, 1, 1, 'OUT — 1'],
  [3, 2, 1, 'SHL — doubled, no arg needed'],
  [4, 2, 2, 'OUT — 2'],
  [5, 4, 2, 'SHL'],
  [6, 4, 4, 'OUT — 4'],
  [7, 8, 4, 'SHL'],
  [8, 8, 8, 'OUT — 8'],
  [9, 9, 8, 'INC — plus one'],
  [10, 9, 9, 'OUT — 9'],
  [11, 8, 9, 'DEC'],
  [12, 7, 9, 'DEC'],
  [13, 7, 7, 'OUT — 7'],
  [13, 7, 7, 'JMP 13 — halt'],
  [13, 7, 7, 'still halted'],
];

// The logic-demo program burned into the Thinking Machine ROM.
const CPU3_LEVEL_PROG = padProg([
  [OP.LDI, 12], [OP.AND, 10], [OP.OUT, 0],   // 1100 & 1010 = 1000 → 8
  [OP.XOR, 15], [OP.OUT, 0],                 // 8 ^ 1111 = 0111 → 7
  [OP.OR, 8], [OP.OUT, 0],                   // 0111 | 1000 = 1111 → 15
  [OP.NOT, 0], [OP.OUT, 0],                  // ~1111 = 0000 → 0
  [OP.JMP, 9],                               // halt
]);

const CPU3_TRACE = [
  [1, 12, 0, 'LDI 12 — a is 1100'],
  [2, 8, 0, 'AND 10 — 1100 & 1010 = 1000'],
  [3, 8, 8, 'OUT — 8'],
  [4, 7, 8, 'XOR 15 — every bit flips'],
  [5, 7, 7, 'OUT — 7'],
  [6, 15, 7, 'OR 8 — top bit back on'],
  [7, 15, 15, 'OUT — 15, all lamps'],
  [8, 0, 15, 'NOT — 1111 becomes 0000'],
  [9, 0, 0, 'OUT — dark'],
  [9, 0, 0, 'JMP 9 — halt'],
  [9, 0, 0, 'still halted'],
];

// ——— Ben Eater's modular layout ———
// Clock top-left; program counter, A register and ALU down the left; the bus up
// the middle; instruction ROM, control logic and RAM on the right; the output
// register with its display bottom-right. World units.
const BOARDS_COMPUTER = [
  { id: 'clock', label: 'Clock',           x: 0,   y: 0,    w: 300, h: 140 },
  { id: 'pc',    label: 'Program counter', x: 0,   y: 160,  w: 300, h: 240 },
  { id: 'rega',  label: 'Register A',      x: 0,   y: 420,  w: 300, h: 300 },
  { id: 'alu',   label: 'ALU',             x: 0,   y: 740,  w: 300, h: 460 },
  { id: 'bus',   label: 'Bus',             x: 330, y: 0,    w: 70,  h: 1200, kind: 'bus' },
  { id: 'rom',   label: 'Instruction ROM', x: 430, y: 0,    w: 330, h: 180 },
  { id: 'ctl',   label: 'Control logic',   x: 430, y: 200,  w: 330, h: 360 },
  { id: 'ram',   label: 'RAM',             x: 430, y: 580,  w: 330, h: 320 },
  { id: 'out',   label: 'Output',          x: 430, y: 920,  w: 330, h: 280 },
];
const LAYOUT_COMPUTER = {
  inputs: { cl: { x: 40, y: 50 } },
  outputs: { pc: { x: 150, y: 290 }, a: { x: 150, y: 520 }, o: { x: 590, y: 960 } },
};
const BOARDS_BUS = [
  { id: 'clock', label: 'Clock',           x: 0,   y: 0,    w: 300, h: 140 },
  { id: 'pc',    label: 'Program counter', x: 0,   y: 160,  w: 300, h: 240 },
  { id: 'rega',  label: 'Register A',      x: 0,   y: 420,  w: 300, h: 300 },
  { id: 'alu',   label: 'ALU',             x: 0,   y: 740,  w: 300, h: 460 },
  { id: 'bus',   label: 'Bus',             x: 330, y: 0,    w: 70,  h: 1240, kind: 'bus' },
  { id: 'rom',   label: 'Instruction ROM', x: 430, y: 0,    w: 330, h: 180 },
  { id: 'ctl',   label: 'Control logic',   x: 430, y: 200,  w: 330, h: 420 },
  { id: 'ram',   label: 'RAM',             x: 430, y: 640,  w: 330, h: 320 },
  { id: 'out',   label: 'Output',          x: 430, y: 980,  w: 330, h: 260 },
];
const LAYOUT_BUS = {
  inputs: { cl: { x: 40, y: 50 } },
  outputs: { pc: { x: 150, y: 290 }, a: { x: 150, y: 520 }, o: { x: 590, y: 1000 } },
};
// Once the whole machine is a single chip, three boards are enough.
const BOARDS_CHIP = [
  { id: 'clock', label: 'Clock',  x: 0,   y: 0,   w: 300, h: 140 },
  { id: 'cpu',   label: 'CPU',    x: 0,   y: 160, w: 300, h: 220 },
  { id: 'bus',   label: 'Bus',    x: 330, y: 0,   w: 70,  h: 380, kind: 'bus' },
  { id: 'out',   label: 'Output', x: 430, y: 0,   w: 340, h: 380 },
];
const LAYOUT_CHIP = {
  inputs: { cl: { x: 40, y: 50 } },
  outputs: { out: { x: 480, y: 60 }, tens: { x: 480, y: 60 }, units: { x: 480, y: 150 } },
};

// ——— SAP-1 on the bench ———
const BOARDS_SAP = [
  { id: 'clock', label: 'Clock',                 x: 0,   y: 0,    w: 300, h: 140 },
  { id: 'rega',  label: 'Register A',            x: 0,   y: 160,  w: 300, h: 240 },
  { id: 'alu',   label: 'ALU',                   x: 0,   y: 420,  w: 300, h: 220 },
  { id: 'regb',  label: 'Register B',            x: 0,   y: 660,  w: 300, h: 240 },
  { id: 'pc',    label: 'Program counter',       x: 0,   y: 920,  w: 300, h: 340 },
  { id: 'bus',   label: 'Bus',                   x: 330, y: 0,    w: 70,  h: 1260, kind: 'bus' },
  { id: 'mar',   label: 'Memory address & RAM',  x: 430, y: 0,    w: 330, h: 360 },
  { id: 'ir',    label: 'Instruction register',  x: 430, y: 380,  w: 330, h: 200 },
  { id: 'out',   label: 'Output',                x: 430, y: 600,  w: 330, h: 200 },
  { id: 'ctl',   label: 'Step counter & microcode', x: 430, y: 820, w: 330, h: 480 },
];
// …and with the flags register on the ALU board (chapter 21)
const BOARDS_SAPF = [
  { id: 'clock', label: 'Clock',                 x: 0,   y: 0,    w: 300, h: 140 },
  { id: 'rega',  label: 'Register A',            x: 0,   y: 160,  w: 300, h: 240 },
  { id: 'alu',   label: 'ALU & flags',           x: 0,   y: 420,  w: 300, h: 300 },
  { id: 'regb',  label: 'Register B',            x: 0,   y: 740,  w: 300, h: 240 },
  { id: 'pc',    label: 'Program counter',       x: 0,   y: 1000, w: 300, h: 340 },
  { id: 'bus',   label: 'Bus',                   x: 330, y: 0,    w: 70,  h: 1340, kind: 'bus' },
  { id: 'mar',   label: 'Memory address & RAM',  x: 430, y: 0,    w: 330, h: 360 },
  { id: 'ir',    label: 'Instruction register',  x: 430, y: 380,  w: 330, h: 200 },
  { id: 'out',   label: 'Output',                x: 430, y: 600,  w: 330, h: 200 },
  { id: 'ctl',   label: 'Step counter & microcode', x: 430, y: 820, w: 330, h: 480 },
];
const LAYOUT_SAP = {
  inputs: { cl: { x: 40, y: 50 } },
  outputs: { o: { x: 590, y: 640 }, a: { x: 150, y: 260 }, pc: { x: 40, y: 1190 }, step: { x: 470, y: 1180 } },
};
const LAYOUT_SAPF = {
  inputs: { cl: { x: 40, y: 50 } },
  outputs: { o: { x: 590, y: 640 }, a: { x: 150, y: 260 }, pc: { x: 40, y: 1270 }, step: { x: 470, y: 1180 }, cf: { x: 40, y: 650 }, zf: { x: 110, y: 650 } },
};
// …plus Ben's decimal display board, to the right of the output register
const BOARDS_SAPD = [...BOARDS_SAPF, { id: 'disp', label: 'Decimal display', x: 790, y: 600, w: 400, h: 700 }];
const LAYOUT_SAPD = {
  inputs: { cl: { x: 40, y: 50 }, sgn: { x: 820, y: 640 } },
  outputs: LAYOUT_SAPF.outputs,
};
const sapBytes = (rows, data) => { const p = padProg(rows); for (const [a, v] of Object.entries(data)) p[+a] = [(v >> 4) & 15, v & 15]; return p; };
// the classic first program: RAM[14] + RAM[15], shown on the output, then halt
const SAP_PROG_42 = sapBytes([[SAP.LDA, 14], [SAP.ADD, 15], [SAP.OUT, 0], [SAP.HLT, 0]], { 14: 28, 15: 14 });
// a loop that stores, loads, subtracts, adds and jumps: 7, 12, 17, 22, …
const SAP_PROG_LOOP = sapBytes([
  [SAP.LDI, 5], [SAP.STA, 14], [SAP.LDA, 15], [SAP.SUB, 14],
  [SAP.OUT, 0], [SAP.ADD, 14], [SAP.OUT, 0], [SAP.JMP, 4],
], { 15: 12 });
// Ben's demo once the flags exist: count up in 50s until the adder carries, then back down to zero
const SAP_PROG_BOUNCE = sapBytes([
  [SAP.OUT, 0], [SAP.ADD, 15], [SAP.JC, 4], [SAP.JMP, 0],
  [SAP.SUB, 15], [SAP.OUT, 0], [SAP.JZ, 0], [SAP.JMP, 4],
], { 15: 50 });
const SAP_SEQ_BOUNCE = [0, 50, 100, 150, 200, 250, 200, 150, 100, 50, 0, 50];

function sapFixtures(prog, ucode, flags = false) {
  const dy = flags ? 80 : 0;   // the flags register makes the ALU board taller
  return [
    { id: 'nh', type: 'NOT', x: 150, y: 96 }, { id: 'ga', type: 'AND', x: 150, y: 40 },
    { id: 'areg', type: 'REG8', x: 40, y: 220 }, { id: 'dAO', type: 'BUSDRV8', x: 40, y: 330 },
    { id: 'alu', type: 'ALU8', x: 40, y: 480 }, { id: 'dEO', type: 'BUSDRV8', x: 170, y: 480 },
    ...(flags ? [{ id: 'flags', type: 'FLAGS', x: 170, y: 570 }] : []),
    { id: 'breg', type: 'REG8', x: 40, y: 720 + dy },
    { id: 'pc', type: 'PC4', x: 40, y: 980 + dy }, { id: 'mgC', type: 'MERGE84', x: 170, y: 980 + dy }, { id: 'dCO', type: 'BUSDRV8', x: 170, y: 1060 + dy },
    { id: 'bus', type: 'BUS8', x: 335, y: 420 },
    { id: 'mar', type: 'REG4', x: 470, y: 50 }, { id: 'ram', type: 'RAM16', x: 590, y: 50, state: { prog } },
    { id: 'spB', type: 'SPLIT84', x: 470, y: 170 }, { id: 'dRO', type: 'BUSDRV8', x: 590, y: 190 },
    { id: 'ir', type: 'REG8', x: 470, y: 430 }, { id: 'spI', type: 'SPLIT84', x: 590, y: 430 },
    { id: 'mgI', type: 'MERGE84', x: 670, y: 430 }, { id: 'dIO', type: 'BUSDRV8', x: 590, y: 510 },
    { id: 'oreg', type: 'REG8', x: 470, y: 660 },
    { id: 'step', type: 'STEP', x: 470, y: 860 }, { id: 'mc', type: 'MCODE', x: 590, y: 860, state: { ucode } },
  ];
}
const SAP_DATAPATH = [
  ['cl', 'fx_ga.a'], ['fx_nh.y', 'fx_ga.b'],
  ...['pc', 'mar', 'ram', 'ir', 'areg', 'breg', 'oreg', 'step'].map(m => ['fx_ga.y', `fx_${m}.cl`]),
  ['fx_pc.q', 'fx_mgC.lo'], ['fx_mgC.a', 'fx_dCO.d'], ['fx_dCO.y', 'fx_bus.in'],
  ['fx_bus.out', 'fx_spB.a'], ['fx_spB.lo', 'fx_mar.d'], ['fx_spB.lo', 'fx_pc.d'],
  ['fx_mar.q', 'fx_ram.addr'], ['fx_bus.out', 'fx_ram.d'], ['fx_ram.q', 'fx_dRO.d'], ['fx_dRO.y', 'fx_bus.in'],
  ['fx_bus.out', 'fx_ir.d'], ['fx_ir.q', 'fx_spI.a'], ['fx_spI.hi', 'fx_mc.op'],
  ['fx_spI.lo', 'fx_mgI.lo'], ['fx_mgI.a', 'fx_dIO.d'], ['fx_dIO.y', 'fx_bus.in'],
  ['fx_bus.out', 'fx_areg.d'], ['fx_areg.q', 'fx_dAO.d'], ['fx_dAO.y', 'fx_bus.in'], ['fx_areg.q', 'fx_alu.a'],
  ['fx_bus.out', 'fx_breg.d'], ['fx_breg.q', 'fx_alu.b'],
  ['fx_alu.y', 'fx_dEO.d'], ['fx_dEO.y', 'fx_bus.in'],
  ['fx_bus.out', 'fx_oreg.d'], ['fx_oreg.q', 'o'],
  ['fx_step.t', 'fx_mc.t'],
  ['fx_pc.q', 'pc'], ['fx_step.t', 'step'], ['fx_areg.q', 'a'],
];
// the fifteen control lines — the "control word" wiring
const SAP_CONTROL = [
  ['fx_mc.HLT', 'fx_nh.a'], ['fx_mc.MI', 'fx_mar.st'], ['fx_mc.RI', 'fx_ram.st'], ['fx_mc.RO', 'fx_dRO.en'],
  ['fx_mc.IO', 'fx_dIO.en'], ['fx_mc.II', 'fx_ir.st'], ['fx_mc.AI', 'fx_areg.st'], ['fx_mc.AO', 'fx_dAO.en'],
  ['fx_mc.EO', 'fx_dEO.en'], ['fx_mc.SU', 'fx_alu.o0'], ['fx_mc.BI', 'fx_breg.st'], ['fx_mc.OI', 'fx_oreg.st'],
  ['fx_mc.CE', 'fx_pc.ce'], ['fx_mc.CO', 'fx_dCO.en'], ['fx_mc.J', 'fx_pc.j'],
];
// the flags register: fed by the ALU, clocked with everything else, latched by FI, read by the ROM
const SAP_FLAGWIRES = [
  ['fx_alu.c', 'fx_flags.c'], ['fx_alu.z', 'fx_flags.z'], ['fx_ga.y', 'fx_flags.cl'],
  ['fx_mc.FI', 'fx_flags.fi'], ['fx_flags.cf', 'fx_mc.cf'], ['fx_flags.zf', 'fx_mc.zf'],
];
const SAP_FLAGLAMPS = [['fx_flags.cf', 'cf'], ['fx_flags.zf', 'zf']];
const SAP_IO_F = { inputs: [IN('cl')], outputs: [OUT('o', 8), OUT('a', 8), OUT('pc', 4), OUT('step', 4), OUT('cf'), OUT('zf')] };
const SAP_IO_D = { inputs: [IN('cl'), IN('sgn')], outputs: SAP_IO_F.outputs };
// the display board's own parts: a 555 for scanning, the burned segment EEPROM, four displays
const SAP_DISPLAY_FIXTURES = [
  { id: 'clk', type: 'CLOCK', x: 1080, y: 640 },
  { id: 'rom', type: 'SEGROM', x: 1080, y: 980, state: { table: [...SEG_TABLE] } },
  { id: 'disp', type: 'DISP4', x: 830, y: 1150 },
];

// The countdown program burned into the CPU level's ROM (counts 3 → 0, restarts).
const CPU_LEVEL_PROG = padProg([
  [OP.LDI, 3], [OP.OUT, 0], [OP.JZ, 5], [OP.SUB, 1], [OP.JMP, 1], [OP.JMP, 0],
]);

// Expected (pc, a, o) after each rising clock edge while running that program.
const CPU_TRACE = [
  [1, 3, 0, 'fetched line 0: LDI 3 — a is now 3'],
  [2, 3, 3, 'OUT — the o lamps show 3'],
  [3, 3, 3, 'JZ 5 — a isn’t zero, no jump'],
  [4, 2, 3, 'SUB 1'],
  [1, 2, 3, 'JMP 1 — back around the loop'],
  [2, 2, 2, 'OUT — 2'],
  [3, 2, 2, null],
  [4, 1, 2, null],
  [1, 1, 2, null],
  [2, 1, 1, 'OUT — 1'],
  [3, 1, 1, null],
  [4, 0, 1, 'SUB 1 — a just hit zero'],
  [1, 0, 1, null],
  [2, 0, 0, 'OUT — 0'],
  [5, 0, 0, 'JZ 5 — the jump is taken this time!'],
  [0, 0, 0, 'JMP 0 — wrap around…'],
  [1, 3, 0, '…and the program starts over. It runs forever.'],
];

function traceSteps(trace) {
  const steps = [{ set: { cl: 0 }, expect: { pc: 0, a: 0, o: 0 }, note: 'power on' }];
  for (const [pc, a, o, note] of trace) {
    steps.push({ set: { cl: 1 }, expect: { pc, a, o }, note: note || undefined });
    steps.push({ set: { cl: 0 }, expect: { pc, a, o } });
  }
  return steps;
}

// The memory program burned into the Computer II ROM: save 5, clobber a with 9,
// recall the 5 from RAM, add 1, show 6, halt.
const CPU2_LEVEL_PROG = padProg([
  [OP.LDI, 5], [OP.STA, 0], [OP.LDI, 9], [OP.LDA, 0], [OP.ADD, 1], [OP.OUT, 0], [OP.JMP, 6],
]);

const CPU2_TRACE = [
  [1, 5, 0, 'LDI 5'],
  [2, 5, 0, 'STA 0 — the 5 is saved into memory word 0'],
  [3, 9, 0, 'LDI 9 — a is clobbered…'],
  [4, 5, 0, 'LDA 0 — …and the 5 comes back from RAM!'],
  [5, 6, 0, 'ADD 1'],
  [6, 6, 6, 'OUT — 6 on the lamps'],
  [6, 6, 6, 'JMP 6 — halts by jumping to itself'],
  [6, 6, 6, 'still halted'],
];

export const LEVELS = [
  // ═══ Chapter 1 — First Sparks ═══
  {
    id: 'wire1', chapter: 'c1', name: 'Make a Connection',
    blurb: 'Wire the input switch to the output lamp.',
    lesson: `A computer is made of millions of tiny wires, and every wire is carrying one of just two things: a signal (<b>1</b> — on, lit) or no signal (<b>0</b> — off, dark). That is all there is. Everything a computer does is built out of wires that are on or off. The switch on the left makes a signal; the lamp on the right shows one. <b>Try it:</b> tap the little circle on the switch (that is a <i>pin</i>), then tap the pin on the lamp — a wire appears between them. Now tap the switch itself to turn it on and off. The lamp copies it: the signal is flowing along your wire.`,
    hint: 'Tap the pin on the switch, then tap the pin on the lamp.',
    inputs: [IN('a')], outputs: [OUT('y')],
    palette: [],
    tests: { kind: 'combo', expect: e => ({ y: e.a }) },
    solution: { parts: {}, wires: [['a', 'y']] },
  },
  {
    id: 'nand', chapter: 'c1', name: 'The First Gate',
    blurb: 'Forge the Nand itself: output 1, except when both a and b are 1. All you have is electricity and two kinds of relay.',
    lesson: `A <b>relay</b> is the oldest way to let electricity control electricity. Inside is a coil of wire; when current flows through the coil it becomes a magnet and pulls a little metal switch, the <i>blade</i>. So a relay has two separate parts. The <b>coil</b> pin at the bottom is the control. The straight path across the top, <b>in → out</b>, is what the blade connects or breaks. There are two kinds. A <b>Make relay</b> is normally open — nothing gets through — and closes when its coil is on. A <b>Break relay</b> is the opposite: normally closed, and it opens when its coil is on. Tap the switches <b>a</b> and <b>b</b> and watch the blades move. Here is the trick that turns switches into thinking: wire one relay’s <i>out</i> into another relay’s <i>coil</i>, and now one signal controls the next. Put two Make relays in a chain and current only gets through when <i>both</i> coils are on — that is AND. Your job is NAND, “not AND”: the lamp should be on <i>unless</i> both switches are on. Open the table (⊞) to see exactly what you are aiming for, row by row.`,
    hint: `Step 1: Always-1 → a Make relay’s in, and switch a → its coil. Step 2: that relay’s out → a second Make relay’s in, with b on its coil. Now current reaches the second out only when a AND b. Step 3: run that out into a Break relay’s coil, with Always-1 on its in, and its out → y. The Break relay conducts exactly when the chain doesn’t — which is NAND.`,
    unlocks: 'NAND',
    inputs: [IN('a'), IN('b')], outputs: [OUT('y')],
    palette: ['RELAY_MAKE', 'RELAY_BREAK', 'ONE'],
    tests: { kind: 'combo', expect: e => ({ y: (e.a & e.b) ^ 1 }) },
    solution: {
      parts: {
        one: ['ONE', 176, 64],
        r1: ['RELAY_MAKE', 296, 48], r2: ['RELAY_MAKE', 440, 48], r3: ['RELAY_BREAK', 440, 216],
      },
      wires: [
        ['one.y', 'r1.i'], ['a', 'r1.c'],
        ['r1.o', 'r2.i'], ['b', 'r2.c'],
        ['one.y', 'r3.i'], ['r2.o', 'r3.c'],
        ['r3.o', 'y'],
      ],
    },
  },
  {
    id: 'cmos', chapter: 'c1', name: 'Silicon',
    blurb: 'Build the same Nand again — but out of four transistors, the way the chip in your phone really does it.',
    lesson: `Relays are slow and clunky and they click. Since the 1960s the switch has been a <b>transistor</b>: a speck of silicon with no moving parts. You already understand it. An <b>N transistor</b> conducts when its gate is <b>1</b> — like your Make relay. A <b>P transistor</b> conducts when its gate is <b>0</b> — like your Break relay. One new thing to get used to: a transistor that is switched off does not send a 0, it sends <i>nothing</i>, like an unplugged wire. So a real gate needs two teams. <b>P</b> transistors on top can connect the output up to 1; <b>N</b> transistors underneath can connect it down to 0 (Ground). For every input, exactly one team is connected. Wire it so both are on at once and you have joined 1 straight to 0 — a short circuit, and the game shows you 💥. This way of building gates is called CMOS, and it is how every chip in your phone is made.`,
    hint: `Pull-up team: two P transistors side by side, each with Always-1 on its in and its out on y — either one alone can lift y to 1. Pull-down team: two N transistors in a chain, Ground → the first one’s in, its out → the second one’s in, the second one’s out → y — current only reaches y through both. Gates: switch a drives one P and one N; switch b drives the other pair.`,
    inputs: [IN('a'), IN('b')], outputs: [OUT('y')],
    palette: ['PMOS', 'NMOS', 'ONE', 'GND'],
    tests: { kind: 'combo', expect: e => ({ y: (e.a & e.b) ^ 1 }) },
    solution: {
      parts: {
        one: ['ONE', 168, 48],
        pa: ['PMOS', 296, 24], pb: ['PMOS', 296, 128],
        na: ['NMOS', 296, 248], nb: ['NMOS', 296, 352],
        gnd: ['GND', 168, 368],
      },
      wires: [
        ['one.y', 'pa.i'], ['a', 'pa.g'], ['pa.o', 'y'],
        ['one.y', 'pb.i'], ['b', 'pb.g'], ['pb.o', 'y'],
        ['a', 'na.g'], ['na.o', 'y'],
        ['b', 'nb.g'], ['nb.o', 'na.i'], ['gnd.y', 'nb.i'],
      ],
    },
  },
  {
    id: 'not', chapter: 'c1', name: 'Opposite Day',
    blurb: 'Output 1 when the input is 0, and 0 when it is 1.',
    lesson: `You have now built NAND twice, so from here on it is just a part in your tray — and, amazingly, it is the only part you need. Everything in this game, all the way up to a working computer, is NANDs plugged into NANDs. NAND means “not AND”: its output is 1 <i>unless</i> both inputs are 1. Tap ⓘ on the NAND in the tray and look at its table. When the two inputs are the same, what comes out? So: what happens if you wire the one input signal into <i>both</i> of its pins?`,
    hint: 'Connect the input to both pins of one Nand.',
    unlocks: 'NOT',
    inputs: [IN('a')], outputs: [OUT('y')],
    palette: ['NAND'],
    tests: { kind: 'combo', expect: e => ({ y: e.a ^ 1 }) },
    solution: {
      parts: { n1: ['NAND', 256, 128] },
      wires: [['a', 'n1.a'], ['a', 'n1.b'], ['n1.y', 'y']],
    },
  },
  {
    id: 'and', chapter: 'c1', name: 'Both, Please',
    blurb: 'Output 1 only when both inputs are 1.',
    lesson: `AND means “both”: the lamp lights only when a <i>and</i> b are on. Put the NAND’s table (ⓘ) next to this level’s table (⊞): every row is the exact opposite. So AND is just a NAND with its answer flipped back — and you built the flipper in the last level. From now on, every level you solve turns into a new part in your tray, and you build the next thing out of it. That is the whole game.`,
    hint: 'Nand, then undo its built-in “not” with your Not.',
    unlocks: 'AND',
    inputs: [IN('a'), IN('b')], outputs: [OUT('y')],
    palette: ['NAND', 'NOT'],
    tests: { kind: 'combo', expect: e => ({ y: e.a & e.b }) },
    solution: {
      parts: { n1: ['NAND', 224, 144], i1: ['NOT', 352, 144] },
      wires: [['a', 'n1.a'], ['b', 'n1.b'], ['n1.y', 'i1.a'], ['i1.y', 'y']],
    },
  },
  {
    id: 'or', chapter: 'c1', name: 'Either Will Do',
    blurb: 'Output 1 when at least one input is 1.',
    lesson: `OR means “at least one”: the lamp lights if a is on, or b is on, or both. The trick is to turn the question round. The lamp is <i>off</i> only when both switches are off. “Both off” is an AND of two flipped inputs — and a NAND flips the answer for you. So: flip a, flip b, and NAND them. Check it against the table one row at a time; the ⊞ panel shows you which rows are right yet.`,
    hint: 'Not each input, then Nand the results.',
    unlocks: 'OR',
    inputs: [IN('a'), IN('b')], outputs: [OUT('y')],
    palette: ['NAND', 'NOT'],
    tests: { kind: 'combo', expect: e => ({ y: e.a | e.b }) },
    solution: {
      parts: { i1: ['NOT', 208, 96], i2: ['NOT', 208, 192], n1: ['NAND', 336, 144] },
      wires: [['a', 'i1.a'], ['b', 'i2.a'], ['i1.y', 'n1.a'], ['i2.y', 'n1.b'], ['n1.y', 'y']],
    },
  },
  {
    id: 'xor', chapter: 'c1', name: 'One or the Other',
    blurb: 'Output 1 when the inputs are different.',
    lesson: `XOR (“exclusive or”) means “one or the other, but not both”: it lights when the two inputs are <i>different</i>. It is the gate that spots a disagreement. Secretly it is also adding: in binary 1 + 1 = 10, and XOR is the 0 that stays behind in that column. You can build it from parts you already have — an OR and a NAND, joined by an AND, works — but there is a beautiful version with just four NANDs. Have a go before peeking at the hint.`,
    hint: `The four-NAND way: n = Nand(a, b). Then Nand(a, n) and Nand(b, n), and Nand those two results together. The plain way: And(Or(a, b), Nand(a, b)).`,
    unlocks: 'XOR',
    inputs: [IN('a'), IN('b')], outputs: [OUT('y')],
    palette: ['NAND', 'NOT', 'AND', 'OR'],
    tests: { kind: 'combo', expect: e => ({ y: e.a ^ e.b }) },
    solution: {
      parts: { n1: ['NAND', 208, 144], n2: ['NAND', 320, 80], n3: ['NAND', 320, 208], n4: ['NAND', 432, 144] },
      wires: [
        ['a', 'n1.a'], ['b', 'n1.b'],
        ['a', 'n2.a'], ['n1.y', 'n2.b'],
        ['n1.y', 'n3.a'], ['b', 'n3.b'],
        ['n2.y', 'n4.a'], ['n3.y', 'n4.b'], ['n4.y', 'y'],
      ],
    },
  },

  // ═══ Chapter 2 — The Adding Machine ═══
  {
    id: 'halfadd', chapter: 'c2', name: 'Half an Adder',
    blurb: 'Add two bits: s is the sum bit, c is the carry.',
    lesson: `Counting in binary: 0, 1, and then you have run out of digits, so two is written <b>10</b> — “one-zero”, a 1 in the twos column and a 0 in the ones column. Add two bits and you can get 0, 1 or 2, so the answer needs two wires: the <b>sum</b> bit (the ones column) and the <b>carry</b> (the twos column). Look at the table: the sum column is a gate you built, and so is the carry column.`,
    hint: 'Sum is Xor, carry is And.',
    unlocks: 'HALF',
    inputs: [IN('a'), IN('b')], outputs: [OUT('s'), OUT('c')],
    palette: ['XOR', 'AND', 'OR', 'NOT', 'NAND'],
    tests: { kind: 'combo', expect: e => ({ s: e.a ^ e.b, c: e.a & e.b }) },
    solution: {
      parts: { x1: ['XOR', 256, 96], a1: ['AND', 256, 208] },
      wires: [['a', 'x1.a'], ['b', 'x1.b'], ['a', 'a1.a'], ['b', 'a1.b'], ['x1.y', 's'], ['a1.y', 'c']],
    },
  },
  {
    id: 'fulladd', chapter: 'c2', name: 'The Full Adder',
    blurb: 'Add three bits: a + b + carry-in. Output the sum bit and carry-out.',
    lesson: `When you add two numbers on paper, each column has three things to add: the top digit, the bottom digit, and whatever was carried in from the column on the right. Binary is the same. So a real adder column takes <b>three</b> bits — a, b and the carry-in — and gives a sum bit and a carry-out. You already have a part that adds two bits. Use two of them: the first adds a and b, the second adds that sum to the carry-in. Two carries come out along the way, but look at the table: they can never both be 1 at the same time, so a single OR is enough to combine them.`,
    hint: `Step 1: a Half Adder on a and b. Step 2: another Half Adder on that sum and ci — its s is your s. Step 3: Or the two carries → co.`,
    unlocks: 'FULL',
    inputs: [IN('a'), IN('b'), IN('ci')], outputs: [OUT('s'), OUT('co')],
    palette: ['HALF', 'XOR', 'AND', 'OR'],
    tests: { kind: 'combo', expect: e => { const t = e.a + e.b + e.ci; return { s: t & 1, co: t >> 1 }; } },
    solution: {
      parts: { h1: ['HALF', 208, 96], h2: ['HALF', 336, 128], o1: ['OR', 336, 240] },
      wires: [
        ['a', 'h1.a'], ['b', 'h1.b'],
        ['h1.s', 'h2.a'], ['ci', 'h2.b'],
        ['h1.c', 'o1.a'], ['h2.c', 'o1.b'],
        ['h2.s', 's'], ['o1.y', 'co'],
      ],
    },
  },
  {
    id: 'add4', chapter: 'c2', name: 'Four Bits at Once',
    blurb: 'Add two 4-bit numbers (plus a carry-in). Output the 4-bit sum and carry-out.',
    lesson: `The thick wires are <b>buses</b>: four wires bundled together, carrying a number from 0 to 15. Two new tray parts handle them. <b>Split</b> fans a bus out into its four separate bits — b3 is the biggest (the eights), b0 is the ones. <b>Bundle</b> gathers four bits back into a bus. Then adding is exactly what you do on paper: one Full Adder per column, each passing its carry to the column on its left. The carry-in goes into the ones column, and the carry-out of the eights column is the answer’s fifth bit. A 64-bit chip does precisely this, sixty-four columns wide.`,
    hint: `Split a and b. Full Adder 0 takes a.b0, b.b0 and ci; its co → Full Adder 1’s ci, and so on up to bit 3. Bundle the four s bits → s; the last co → co.`,
    unlocks: 'ADD4',
    inputs: [IN('a', 4), IN('b', 4), IN('ci')], outputs: [OUT('s', 4), OUT('co')],
    palette: ['FULL', 'SPLIT4', 'MERGE4'],
    tests: { kind: 'combo', expect: e => { const t = e.a + e.b + e.ci; return { s: t & 15, co: t >> 4 }; } },
    samples: [{ a: 3, b: 5, ci: 0 }, { a: 9, b: 9, ci: 0 }, { a: 15, b: 1, ci: 0 }, { a: 7, b: 8, ci: 1 }],
    solution: {
      parts: {
        sa: ['SPLIT4', 176, 96], sb: ['SPLIT4', 176, 240],
        f0: ['FULL', 320, 64], f1: ['FULL', 320, 176], f2: ['FULL', 320, 288], f3: ['FULL', 320, 400],
        m: ['MERGE4', 464, 208],
      },
      wires: [
        ['a', 'sa.a'], ['b', 'sb.a'],
        ['sa.b0', 'f0.a'], ['sb.b0', 'f0.b'], ['ci', 'f0.ci'],
        ['sa.b1', 'f1.a'], ['sb.b1', 'f1.b'], ['f0.co', 'f1.ci'],
        ['sa.b2', 'f2.a'], ['sb.b2', 'f2.b'], ['f1.co', 'f2.ci'],
        ['sa.b3', 'f3.a'], ['sb.b3', 'f3.b'], ['f2.co', 'f3.ci'],
        ['f0.s', 'm.b0'], ['f1.s', 'm.b1'], ['f2.s', 'm.b2'], ['f3.s', 'm.b3'],
        ['m.a', 's'], ['f3.co', 'co'],
      ],
    },
  },
  {
    id: 'inc4', chapter: 'c2', name: 'Count Up One',
    blurb: 'Output a + 1. (15 + 1 wraps around to 0.)',
    lesson: `An easy one, with two secrets you will use forever. Secret one: a pin you leave unconnected simply reads 0. Secret two: the <b>Always-1</b> part is a wire that is permanently on — a constant. To add one you don’t need a whole second number, because your adder’s carry-in pin already adds one.`,
    hint: `Adder: a → a, leave b unconnected (it reads 0), Always-1 → ci. Its s is your answer.`,
    unlocks: 'INC4',
    inputs: [IN('a', 4)], outputs: [OUT('s', 4)],
    palette: ['ADD4', 'ONE', 'SPLIT4', 'MERGE4'],
    tests: { kind: 'combo', expect: e => ({ s: (e.a + 1) & 15 }) },
    samples: [{ a: 0 }, { a: 7 }, { a: 15 }],
    solution: {
      parts: { one: ['ONE', 192, 224], ad: ['ADD4', 320, 128] },
      wires: [['a', 'ad.a'], ['one.y', 'ad.ci'], ['ad.s', 's']],
    },
  },
  {
    id: 'sub4', chapter: 'c2', name: 'Subtraction Trick',
    blurb: 'Output a − b. (Wraps around below 0: 2 − 3 = 15.)',
    lesson: `A surprise: computers never subtract. They add, cleverly. Flip every bit of b (0 becomes 1, 1 becomes 0), then add 1, and what you get behaves exactly like −b. This is called <b>two’s complement</b>. So a − b is really a + (flipped b) + 1 — and your adder already has a +1 pin, the carry-in. Check it: 5 − 3. Flipped 3 is 1100, which is 12; 5 + 12 + 1 = 18; and 18 on four bits wraps round to 2. Every computer on Earth subtracts this way.`,
    hint: `Split b, Not each of its four bits, Bundle them into the adder’s b. a → a, Always-1 → ci. s is the difference.`,
    unlocks: 'SUB4',
    inputs: [IN('a', 4), IN('b', 4)], outputs: [OUT('d', 4)],
    palette: ['ADD4', 'NOT', 'ONE', 'SPLIT4', 'MERGE4'],
    tests: { kind: 'combo', expect: e => ({ d: (e.a - e.b) & 15 }) },
    samples: [{ a: 9, b: 5 }, { a: 5, b: 5 }, { a: 2, b: 3 }],
    solution: {
      parts: {
        sb: ['SPLIT4', 160, 240],
        i3: ['NOT', 288, 192], i2: ['NOT', 288, 256], i1: ['NOT', 288, 320], i0: ['NOT', 288, 384],
        m: ['MERGE4', 400, 272], one: ['ONE', 400, 416], ad: ['ADD4', 512, 128],
      },
      wires: [
        ['a', 'ad.a'], ['b', 'sb.a'],
        ['sb.b3', 'i3.a'], ['sb.b2', 'i2.a'], ['sb.b1', 'i1.a'], ['sb.b0', 'i0.a'],
        ['i3.y', 'm.b3'], ['i2.y', 'm.b2'], ['i1.y', 'm.b1'], ['i0.y', 'm.b0'],
        ['m.a', 'ad.b'], ['one.y', 'ad.ci'], ['ad.s', 'd'],
      ],
    },
  },

  // ═══ Chapter 3 — Traffic Control ═══
  {
    id: 'mux', chapter: 'c3', name: 'The Chooser',
    blurb: 'Output a when s is 0, and b when s is 1.',
    lesson: `A <b>chooser</b> (a multiplexer, or mux for short) is an electronic switch: s decides which input gets through. s = 0 lets a through; s = 1 lets b through. Think of two doors and a guard who only ever opens one. Build each door from an AND: a’s door is open when s is 0 (AND a with Not s), b’s door when s is 1 (AND b with s). Then OR the two doors together — only one is ever open, so what comes out is the chosen one. Every decision a computer makes ends up going through one of these.`,
    hint: `Not s. And(a, Not s) and And(b, s). Or the two results → y.`,
    unlocks: 'MUX',
    inputs: [IN('s'), IN('a'), IN('b')], outputs: [OUT('y')],
    palette: ['AND', 'OR', 'NOT', 'NAND'],
    tests: { kind: 'combo', expect: e => ({ y: e.s ? e.b : e.a }) },
    solution: {
      parts: { i1: ['NOT', 192, 80], a1: ['AND', 320, 112], a2: ['AND', 320, 224], o1: ['OR', 448, 168] },
      wires: [
        ['s', 'i1.a'], ['a', 'a1.a'], ['i1.y', 'a1.b'],
        ['b', 'a2.a'], ['s', 'a2.b'],
        ['a1.y', 'o1.a'], ['a2.y', 'o1.b'], ['o1.y', 'y'],
      ],
    },
  },
  {
    id: 'demux', chapter: 'c3', name: 'The Router',
    blurb: 'Route x to output a when s is 0, or to output b when s is 1. The unused output is 0.',
    lesson: `The chooser backwards: a <b>router</b>. One signal comes in on x, and s decides which way it goes — out of a when s is 0, out of b when s is 1. The road not taken gets 0. Later this is how a “store” signal reaches exactly one slot of memory and leaves all the others alone.`,
    hint: `a = And(x, Not s). b = And(x, s).`,
    unlocks: 'DEMUX',
    inputs: [IN('s'), IN('x')], outputs: [OUT('a'), OUT('b')],
    palette: ['AND', 'NOT'],
    tests: { kind: 'combo', expect: e => ({ a: e.s ? 0 : e.x, b: e.s ? e.x : 0 }) },
    solution: {
      parts: { i1: ['NOT', 192, 80], a1: ['AND', 336, 96], a2: ['AND', 336, 208] },
      wires: [
        ['s', 'i1.a'], ['x', 'a1.a'], ['i1.y', 'a1.b'],
        ['x', 'a2.a'], ['s', 'a2.b'],
        ['a1.y', 'a'], ['a2.y', 'b'],
      ],
    },
  },
  {
    id: 'mux4', chapter: 'c3', name: 'Choosing Buses',
    blurb: 'Output the 4-bit value a when s is 0, and b when s is 1.',
    lesson: `To choose between two whole numbers instead of two bits, choose each bit separately: four little choosers side by side, all listening to the same s. Split both buses; chooser 0 picks between a’s bit 0 and b’s bit 0, and so on; then Bundle the four answers. This “one per lane” pattern is how every 1-bit part in this game grows to the sizes real computers use.`,
    hint: `Split a and b. Four Selects, each with s on s, a’s bit on a, b’s bit on b. Bundle the four y outputs → y.`,
    unlocks: 'MUX4',
    inputs: [IN('s'), IN('a', 4), IN('b', 4)], outputs: [OUT('y', 4)],
    palette: ['MUX', 'SPLIT4', 'MERGE4'],
    tests: { kind: 'combo', expect: e => ({ y: e.s ? e.b : e.a }) },
    samples: [{ s: 0, a: 3, b: 12 }, { s: 1, a: 3, b: 12 }],
    solution: {
      parts: {
        sa: ['SPLIT4', 160, 96], sb: ['SPLIT4', 160, 240],
        m3: ['MUX', 320, 48], m2: ['MUX', 320, 160], m1: ['MUX', 320, 272], m0: ['MUX', 320, 384],
        mg: ['MERGE4', 464, 208],
      },
      wires: [
        ['a', 'sa.a'], ['b', 'sb.a'],
        ['s', 'm3.s'], ['sa.b3', 'm3.a'], ['sb.b3', 'm3.b'],
        ['s', 'm2.s'], ['sa.b2', 'm2.a'], ['sb.b2', 'm2.b'],
        ['s', 'm1.s'], ['sa.b1', 'm1.a'], ['sb.b1', 'm1.b'],
        ['s', 'm0.s'], ['sa.b0', 'm0.a'], ['sb.b0', 'm0.b'],
        ['m3.y', 'mg.b3'], ['m2.y', 'mg.b2'], ['m1.y', 'mg.b1'], ['m0.y', 'mg.b0'],
        ['mg.a', 'y'],
      ],
    },
  },

  // ═══ Chapter 4 — Making Memory ═══
  {
    id: 'srlatch', chapter: 'c4', name: 'The First Memory',
    blurb: 'Build a circuit that remembers: s=1 sets q to 1, r=1 resets it to 0, and when both are 0 it holds its value.',
    lesson: `Until now every circuit forgot everything the moment you moved a switch: the output only ever depended on the inputs right now. Memory needs a new trick — <b>feedback</b>: wiring a gate’s output back round to an input. Two NANDs, each feeding the other, hold themselves in place, like a light switch that stays where you flick it. A pulse on s (set) makes q = 1 and it stays 1; a pulse on r (reset) makes it 0 and it stays 0; with both off it simply remembers. Yes, a wire from an output back towards its own input is allowed here. It is the whole point.`,
    hint: `Not s and Not r. NAND A takes Not s and NAND B’s output; NAND B takes Not r and NAND A’s output. q is NAND A’s output.`,
    unlocks: 'SR',
    inputs: [IN('s'), IN('r')], outputs: [OUT('q')],
    palette: ['NAND', 'NOT'],
    tests: {
      kind: 'seq', steps: [
        { set: { s: 0, r: 1 }, expect: { q: 0 }, note: 'reset' },
        { set: { r: 0 }, expect: { q: 0 }, note: 'hold' },
        { set: { s: 1 }, expect: { q: 1 }, note: 'set' },
        { set: { s: 0 }, expect: { q: 1 }, note: 'hold — it remembers!' },
        { set: { r: 1 }, expect: { q: 0 }, note: 'reset' },
        { set: { r: 0 }, expect: { q: 0 }, note: 'hold' },
        { set: { s: 1 }, expect: { q: 1 }, note: 'set again' },
      ],
    },
    solution: {
      parts: { i1: ['NOT', 192, 96], i2: ['NOT', 192, 240], n1: ['NAND', 352, 112], n2: ['NAND', 352, 224] },
      wires: [
        ['s', 'i1.a'], ['r', 'i2.a'],
        ['i1.y', 'n1.a'], ['n2.y', 'n1.b'],
        ['i2.y', 'n2.b'], ['n1.y', 'n2.a'],
        ['n1.y', 'q'],
      ],
    },
  },
  {
    id: 'dlatch', chapter: 'c4', name: 'Data on Demand',
    blurb: 'While st is 1, q follows d. When st is 0, q holds whatever it had.',
    lesson: `The latch you just built wants two separate signals, set and reset, which must never both be on. What a computer really wants is simpler: one wire carrying the <b>data</b> (d) and one wire saying <b>store it now</b> (st). While st is 1, q copies d; when st drops to 0, q freezes and keeps the last value. Build it by turning st and d into set and reset pulses for your latch: set when st and d are both 1, reset when st is 1 and d is 0.`,
    hint: `set = And(st, d). reset = And(st, Not d). Feed them to the Latch; its q is q.`,
    unlocks: 'LATCH',
    inputs: [IN('st'), IN('d')], outputs: [OUT('q')],
    palette: ['SR', 'AND', 'NOT'],
    tests: {
      kind: 'seq', steps: [
        { set: { st: 1, d: 0 }, expect: { q: 0 }, note: 'store 0' },
        { set: { st: 0 }, expect: { q: 0 }, note: 'closed' },
        { set: { d: 1 }, expect: { q: 0 }, note: 'd changes, q doesn’t' },
        { set: { st: 1 }, expect: { q: 1 }, note: 'store 1' },
        { set: { st: 0 }, expect: { q: 1 }, note: 'closed' },
        { set: { d: 0 }, expect: { q: 1 }, note: 'still holding' },
        { set: { st: 1 }, expect: { q: 0 }, note: 'store 0' },
      ],
    },
    solution: {
      parts: { i1: ['NOT', 176, 224], a1: ['AND', 304, 96], a2: ['AND', 304, 224], sr: ['SR', 448, 152] },
      wires: [
        ['st', 'a1.a'], ['d', 'a1.b'],
        ['st', 'a2.a'], ['d', 'i1.a'], ['i1.y', 'a2.b'],
        ['a1.y', 'sr.s'], ['a2.y', 'sr.r'], ['sr.q', 'q'],
      ],
    },
  },
  {
    id: 'dff', chapter: 'c4', name: 'The Heartbeat',
    blurb: 'Capture d only at the instant cl rises from 0 to 1.',
    lesson: `A latch is open the whole time st is 1, so q keeps changing while the door is open. A computer needs something stricter: take exactly <b>one</b> snapshot, at the instant the clock ticks, and ignore everything else. The trick is two latches in a row — the <b>master</b> and the <b>slave</b> — opened on opposite halves of the clock. While cl is 0 the master is open and drinks in d (the slave is shut, so nobody sees it yet). The moment cl rises to 1 the master shuts, holding its snapshot, and the slave opens to pass it on. So q changes only on the rising edge. This is a <b>flip-flop</b>, and every register, counter and memory in a CPU is made of them.`,
    hint: `Master Latch: st = Not cl, d = d. Slave Latch: st = cl, d = the master’s q. The slave’s q is q.`,
    unlocks: 'DFF',
    inputs: [IN('cl'), IN('d')], outputs: [OUT('q')],
    palette: ['LATCH', 'NOT'],
    tests: {
      kind: 'seq', steps: [
        { set: { cl: 0, d: 1 }, expect: { q: 0 }, note: 'clock low: nothing yet' },
        { set: { cl: 1 }, expect: { q: 1 }, note: 'tick! captured d=1' },
        { set: { d: 0 }, expect: { q: 1 }, note: 'd changes mid-tick: ignored' },
        { set: { cl: 0 }, expect: { q: 1 }, note: 'clock falls: still held' },
        { set: { cl: 1 }, expect: { q: 0 }, note: 'tick! captured d=0' },
      ],
    },
    solution: {
      parts: { i1: ['NOT', 176, 96], m: ['LATCH', 320, 128], s: ['LATCH', 464, 128] },
      wires: [
        ['cl', 'i1.a'], ['i1.y', 'm.st'], ['d', 'm.d'],
        ['cl', 's.st'], ['m.q', 's.d'], ['s.q', 'q'],
      ],
    },
  },
  {
    id: 'regbit', chapter: 'c4', name: 'A Polite Bit',
    blurb: 'On a clock tick: if st is 1, capture d. If st is 0, keep the old value.',
    lesson: `A flip-flop grabs d on <i>every</i> tick. A useful memory bit should only take new data when asked, and otherwise keep what it has. Feedback again: put a chooser in front of the flip-flop’s d. When st is 1 the chooser passes the new d; when st is 0 it passes the flip-flop’s own q back round, so on a quiet tick it simply re-stores what it already had.`,
    hint: `Select: s = st, a = the flip-flop’s q, b = d; its y → the flip-flop’s d. cl → the flip-flop’s cl. q is the flip-flop’s q.`,
    unlocks: 'REGBIT',
    inputs: [IN('st'), IN('d'), IN('cl')], outputs: [OUT('q')],
    palette: ['DFF', 'MUX'],
    tests: {
      kind: 'seq', steps: [
        { set: { st: 0, d: 1, cl: 0 }, expect: { q: 0 } },
        { set: { cl: 1 }, expect: { q: 0 }, note: 'tick with st=0: ignored' },
        { set: { cl: 0, st: 1 }, expect: { q: 0 } },
        { set: { cl: 1 }, expect: { q: 1 }, note: 'tick with st=1: stored' },
        { set: { cl: 0, st: 0, d: 0 }, expect: { q: 1 } },
        { set: { cl: 1 }, expect: { q: 1 }, note: 'holds while st=0' },
      ],
    },
    solution: {
      parts: { mx: ['MUX', 256, 128], ff: ['DFF', 416, 128] },
      wires: [
        ['st', 'mx.s'], ['ff.q', 'mx.a'], ['d', 'mx.b'],
        ['mx.y', 'ff.d'], ['cl', 'ff.cl'], ['ff.q', 'q'],
      ],
    },
  },
  {
    id: 'reg4', chapter: 'c4', name: 'The Register',
    blurb: 'A 4-bit memory: on a clock tick with st=1, store d. Output the stored value.',
    lesson: `Four memory bits side by side, sharing one store wire and one clock: that is a <b>register</b>. When people say a chip “has registers”, this is exactly the thing they mean. You are now building parts that appear on real datasheets.`,
    hint: `Split d. Four Memory Bits, each taking its own bit on d, all sharing st and cl. Bundle the four q outputs → q.`,
    unlocks: 'REG4',
    inputs: [IN('st'), IN('d', 4), IN('cl')], outputs: [OUT('q', 4)],
    palette: ['REGBIT', 'SPLIT4', 'MERGE4'],
    tests: {
      kind: 'seq', steps: [
        { set: { st: 1, d: 5, cl: 0 }, expect: { q: 0 } },
        { set: { cl: 1 }, expect: { q: 5 }, note: 'stored 5' },
        { set: { cl: 0, st: 0, d: 9 }, expect: { q: 5 } },
        { set: { cl: 1 }, expect: { q: 5 }, note: 'st=0: 9 not stored' },
        { set: { cl: 0, st: 1 }, expect: { q: 5 } },
        { set: { cl: 1 }, expect: { q: 9 }, note: 'stored 9' },
      ],
    },
    solution: {
      parts: {
        sd: ['SPLIT4', 160, 176],
        r3: ['REGBIT', 320, 48], r2: ['REGBIT', 320, 160], r1: ['REGBIT', 320, 272], r0: ['REGBIT', 320, 384],
        mg: ['MERGE4', 480, 208],
      },
      wires: [
        ['d', 'sd.a'],
        ['st', 'r3.st'], ['sd.b3', 'r3.d'], ['cl', 'r3.cl'],
        ['st', 'r2.st'], ['sd.b2', 'r2.d'], ['cl', 'r2.cl'],
        ['st', 'r1.st'], ['sd.b1', 'r1.d'], ['cl', 'r1.cl'],
        ['st', 'r0.st'], ['sd.b0', 'r0.d'], ['cl', 'r0.cl'],
        ['r3.q', 'mg.b3'], ['r2.q', 'mg.b2'], ['r1.q', 'mg.b1'], ['r0.q', 'mg.b0'],
        ['mg.a', 'q'],
      ],
    },
  },
  {
    id: 'count4', chapter: 'c4', name: 'The Counter',
    blurb: 'On every clock tick, count up by 1 — unless ld is 1, in which case jump to d.',
    lesson: `A counter is a register that feeds itself: every tick it stores “what I had, plus one”. Wire the register’s output through your Increment and back round to its input, with st permanently on. Then add a chooser so it can be made to <b>jump</b>: when ld is 1 the register takes d instead of the next count. Press ▶ and watch it go. In a real CPU this exact circuit is the <b>program counter</b> — the thing that steps through a program line by line, and jumps when the program says so.`,
    hint: `Register: st = Always-1, cl = cl; its q → q and → Increment. Select-4: s = ld, a = Increment’s s, b = d; its y → the register’s d.`,
    unlocks: 'COUNT4',
    inputs: [IN('ld'), IN('d', 4), IN('cl')], outputs: [OUT('q', 4)],
    palette: ['REG4', 'INC4', 'MUX4', 'ONE'],
    tests: {
      kind: 'seq', steps: [
        { set: { ld: 0, d: 0, cl: 0 }, expect: { q: 0 } },
        { set: { cl: 1 }, expect: { q: 1 }, note: 'tick: 1' },
        { set: { cl: 0 }, expect: { q: 1 } },
        { set: { cl: 1 }, expect: { q: 2 }, note: 'tick: 2' },
        { set: { cl: 0, ld: 1, d: 9 }, expect: { q: 2 } },
        { set: { cl: 1 }, expect: { q: 9 }, note: 'jump to 9' },
        { set: { cl: 0, ld: 0 }, expect: { q: 9 } },
        { set: { cl: 1 }, expect: { q: 10 }, note: 'counting on from 9' },
      ],
    },
    solution: {
      parts: {
        inc: ['INC4', 208, 288], mx: ['MUX4', 352, 128], one: ['ONE', 352, 320], rg: ['REG4', 496, 128],
      },
      wires: [
        ['ld', 'mx.s'], ['inc.s', 'mx.a'], ['d', 'mx.b'],
        ['one.y', 'rg.st'], ['mx.y', 'rg.d'], ['cl', 'rg.cl'],
        ['rg.q', 'inc.a'], ['rg.q', 'q'],
      ],
    },
  },

  // ═══ Chapter 5 — Almost a Computer ═══
  {
    id: 'zero4', chapter: 'c5', name: 'Nothing to See',
    blurb: 'Output 1 when the 4-bit input is exactly 0.',
    lesson: `Computers ask “was that zero?” all the time — it is how “if” and “repeat until” work at the level of wires. A number is zero when none of its bits is 1. So OR all the bits together (that answers “is any bit on?”) and flip the answer.`,
    hint: `Split a. Or(b3, b2) and Or(b1, b0), then Or those two. Not the result → z.`,
    unlocks: 'ZERO4',
    inputs: [IN('a', 4)], outputs: [OUT('z')],
    palette: ['OR', 'NOT', 'SPLIT4'],
    tests: { kind: 'combo', expect: e => ({ z: e.a === 0 ? 1 : 0 }) },
    samples: [{ a: 0 }, { a: 1 }, { a: 8 }],
    solution: {
      parts: {
        sp: ['SPLIT4', 160, 144], o1: ['OR', 288, 96], o2: ['OR', 288, 208], o3: ['OR', 400, 152], i1: ['NOT', 512, 152],
      },
      wires: [
        ['a', 'sp.a'],
        ['sp.b3', 'o1.a'], ['sp.b2', 'o1.b'], ['sp.b1', 'o2.a'], ['sp.b0', 'o2.b'],
        ['o1.y', 'o3.a'], ['o2.y', 'o3.b'], ['o3.y', 'i1.a'], ['i1.y', 'z'],
      ],
    },
  },
  {
    id: 'alu', chapter: 'c5', name: 'The ALU',
    blurb: 'When op is 0, output a + b. When op is 1, output a − b. Also output z = 1 if the result is zero.',
    lesson: `The <b>ALU</b> — arithmetic logic unit — is the part of a computer that actually does the sums. Yours has one op bit: 0 means add, 1 means subtract; and it raises z when the answer is zero. The easy way to build it: compute <i>both</i> answers at once, the sum and the difference, and let a chooser pick the one op asks for. The ALU in a laptop is the same skeleton, with more operations and wider buses.`,
    hint: `Adder and Subtract both take a and b. Select-4: s = op, a = the sum, b = the difference; y → y. Is-Zero on y → z.`,
    unlocks: 'ALU',
    inputs: [IN('op'), IN('a', 4), IN('b', 4)], outputs: [OUT('y', 4), OUT('z')],
    palette: ['ADD4', 'SUB4', 'MUX4', 'ZERO4'],
    tests: { kind: 'combo', expect: e => { const y = (e.op ? e.a - e.b : e.a + e.b) & 15; return { y, z: y === 0 ? 1 : 0 }; } },
    samples: [{ op: 0, a: 3, b: 4 }, { op: 1, a: 9, b: 5 }, { op: 1, a: 5, b: 5 }],
    solution: {
      parts: { ad: ['ADD4', 208, 96], sb: ['SUB4', 208, 256], mx: ['MUX4', 384, 160], zr: ['ZERO4', 528, 288] },
      wires: [
        ['a', 'ad.a'], ['b', 'ad.b'],
        ['a', 'sb.a'], ['b', 'sb.b'],
        ['op', 'mx.s'], ['ad.s', 'mx.a'], ['sb.d', 'mx.b'],
        ['mx.y', 'y'], ['mx.y', 'zr.a'], ['zr.z', 'z'],
      ],
    },
  },
  {
    id: 'ram', chapter: 'c5', name: 'Random Access',
    blurb: 'Four 4-bit words of memory. The address bits (a1, a0) pick a word; q shows it. On a clock tick with st=1, store d into the addressed word.',
    lesson: `Memory with addresses: <b>RAM</b>. Four registers, numbered 0 to 3, and the two address bits say which one you mean. <b>Writing:</b> all four registers see d and the clock, but only the addressed one may store — so send st through a tree of Routers, steered by the address bits, and it reaches exactly one register. <b>Reading:</b> a tree of Choosers, steered by the same bits, picks that register’s output. That is genuinely all RAM is. This circuit, repeated a few billion times, is the memory in your phone.`,
    hint: `A Router steered by a1 splits st into two lines; a Router on each of those, steered by a0, gives four store lines, one per Register. All four Registers share d and cl. Reading: Select-4 by a0 between registers 0 and 1, another between 2 and 3, then Select-4 by a1 between those → q.`,
    unlocks: 'RAM',
    inputs: [IN('a1'), IN('a0'), IN('st'), IN('d', 4), IN('cl')], outputs: [OUT('q', 4)],
    palette: ['DEMUX', 'REG4', 'MUX4'],
    tests: {
      kind: 'seq', steps: [
        { set: { a1: 0, a0: 0, st: 1, d: 5, cl: 0 }, expect: { q: 0 } },
        { set: { cl: 1 }, expect: { q: 5 }, note: 'wrote 5 → word 0' },
        { set: { cl: 0, a0: 1, d: 9 }, expect: { q: 0 } },
        { set: { cl: 1 }, expect: { q: 9 }, note: 'wrote 9 → word 1' },
        { set: { cl: 0, st: 0, a0: 0 }, expect: { q: 5 }, note: 'word 0 still there' },
        { set: { d: 12, cl: 1 }, expect: { q: 5 }, note: 'st=0: write ignored' },
        { set: { cl: 0, a1: 1, a0: 1, st: 1, d: 3 }, expect: { q: 0 } },
        { set: { cl: 1 }, expect: { q: 3 }, note: 'wrote 3 → word 3' },
        { set: { cl: 0, st: 0, a1: 0, a0: 1 }, expect: { q: 9 }, note: 'word 1 survived it all' },
      ],
    },
    solution: {
      parts: {
        d1: ['DEMUX', 144, 96], d2: ['DEMUX', 272, 48], d3: ['DEMUX', 272, 176],
        r0: ['REG4', 432, 32], r1: ['REG4', 432, 176], r2: ['REG4', 432, 320], r3: ['REG4', 432, 464],
        m1: ['MUX4', 608, 96], m2: ['MUX4', 608, 336], m3: ['MUX4', 752, 208],
      },
      wires: [
        ['a1', 'd1.s'], ['st', 'd1.x'],
        ['a0', 'd2.s'], ['d1.a', 'd2.x'],
        ['a0', 'd3.s'], ['d1.b', 'd3.x'],
        ['d2.a', 'r0.st'], ['d2.b', 'r1.st'], ['d3.a', 'r2.st'], ['d3.b', 'r3.st'],
        ['d', 'r0.d'], ['d', 'r1.d'], ['d', 'r2.d'], ['d', 'r3.d'],
        ['cl', 'r0.cl'], ['cl', 'r1.cl'], ['cl', 'r2.cl'], ['cl', 'r3.cl'],
        ['a0', 'm1.s'], ['r0.q', 'm1.a'], ['r1.q', 'm1.b'],
        ['a0', 'm2.s'], ['r2.q', 'm2.a'], ['r3.q', 'm2.b'],
        ['a1', 'm3.s'], ['m1.y', 'm3.a'], ['m2.y', 'm3.b'],
        ['m3.y', 'q'],
      ],
    },
  },

  // ═══ Chapter 6 — The Programmable Computer ═══
  {
    id: 'decode', chapter: 'c6', name: 'The Instruction Decoder',
    blurb: 'Read a 4-bit opcode and raise the matching control wire(s). Unknown opcodes must raise nothing.',
    lesson: `A program is just a list of numbers sitting in memory. This part gives the numbers meaning. Each instruction has a 4-bit <b>opcode</b>, and for each one the decoder must switch on the right control wires and nothing else: <b>1 LDI</b> — put the argument straight into A (st_a and imm) · <b>2 ADD</b> — A gets a sum (st_a) · <b>3 SUB</b> — A gets a difference (st_a and sub) · <b>4 OUT</b> — copy A to the output (st_o) · <b>5 JMP</b> — jump (jmp) · <b>6 JZ</b> — jump if zero (jz). Opcode 0, and anything above 6, switches on nothing. The neat way is <b>one-hot</b> decoding: a single 1 that lands on line number n when the opcode is n, made with a tree of Routers — exactly how you steered the store signal in your RAM.`,
    hint: `Not(b3) into a Router steered by b2; a Router on each output steered by b1; one more layer steered by b0. Now line n is 1 exactly when the opcode is n. imm = line 1, sub = line 3, st_o = line 4, jmp = line 5, jz = line 6, and st_a = Or(line 1, line 2, line 3).`,
    unlocks: 'DECODE',
    inputs: [IN('op', 4)], outputs: [OUT('st_a'), OUT('imm'), OUT('sub'), OUT('st_o'), OUT('jmp'), OUT('jz')],
    palette: ['DEMUX', 'NOT', 'OR', 'AND', 'SPLIT4'],
    tests: {
      kind: 'combo', expect: e => ({
        st_a: e.op >= 1 && e.op <= 3 ? 1 : 0,
        imm: e.op === 1 ? 1 : 0,
        sub: e.op === 3 ? 1 : 0,
        st_o: e.op === 4 ? 1 : 0,
        jmp: e.op === 5 ? 1 : 0,
        jz: e.op === 6 ? 1 : 0,
      }),
    },
    solution: {
      parts: {
        sp: ['SPLIT4', 128, 144], n: ['NOT', 256, 64],
        d0: ['DEMUX', 256, 208], d1: ['DEMUX', 384, 128], d2: ['DEMUX', 384, 304],
        d3: ['DEMUX', 512, 64], d4: ['DEMUX', 512, 192], d5: ['DEMUX', 512, 320], d6: ['DEMUX', 512, 448],
        o1: ['OR', 640, 128], o2: ['OR', 640, 240],
      },
      wires: [
        ['op', 'sp.a'],
        ['sp.b3', 'n.a'],
        ['n.y', 'd0.x'], ['sp.b2', 'd0.s'],
        ['d0.a', 'd1.x'], ['sp.b1', 'd1.s'],
        ['d0.b', 'd2.x'], ['sp.b1', 'd2.s'],
        ['d1.a', 'd3.x'], ['sp.b0', 'd3.s'],
        ['d1.b', 'd4.x'], ['sp.b0', 'd4.s'],
        ['d2.a', 'd5.x'], ['sp.b0', 'd5.s'],
        ['d2.b', 'd6.x'], ['sp.b0', 'd6.s'],
        ['d3.b', 'o1.a'], ['d4.a', 'o1.b'],
        ['o1.y', 'o2.a'], ['d4.b', 'o2.b'],
        ['o2.y', 'st_a'], ['d3.b', 'imm'], ['d4.b', 'sub'],
        ['d5.a', 'st_o'], ['d5.b', 'jmp'], ['d6.a', 'jz'],
      ],
    },
  },
  {
    id: 'jumpctl', chapter: 'c6', name: 'The Decision',
    blurb: 'Should the program counter jump? Output 1 on jmp always — or on jz when the zero flag z is up.',
    lesson: `Two gates — but they are the two gates that turn a calculator into a computer. The program counter should jump when the instruction says JMP, always; or when it says JZ <i>and</i> the zero flag z is up. Every “if” and every loop in every program you will ever write ends up as a circuit just like this one, deciding whether the counter loads a new line number.`,
    hint: `ld = Or(jmp, And(jz, z)).`,
    unlocks: 'JUMPCTL',
    inputs: [IN('jmp'), IN('jz'), IN('z')], outputs: [OUT('ld')],
    palette: ['AND', 'OR', 'NOT', 'NAND'],
    tests: { kind: 'combo', expect: e => ({ ld: e.jmp | (e.jz & e.z) }) },
    solution: {
      parts: { a1: ['AND', 224, 208], o1: ['OR', 368, 128] },
      wires: [['jz', 'a1.a'], ['z', 'a1.b'], ['jmp', 'o1.a'], ['a1.y', 'o1.b'], ['o1.y', 'ld']],
    },
  },
  {
    id: 'cpu', chapter: 'c6', name: 'The Computer',
    blurb: 'Wire up a machine that runs the program in the ROM. Every clock tick: fetch the line at pc, decode it, execute it.',
    lesson: `Everything you have built comes together here. The ROM on the board holds a little program — the table below, a countdown from 3. Every clock tick your machine must <b>fetch</b> the line the Counter points at, <b>decode</b> its opcode, and <b>execute</b> it: the Decoder’s control wires steer the ALU, the A register, the output register and the jump. This loop — fetch, decode, execute — is the loop inside every processor ever made. Wire it up, then tap the cl switch on and off to hand-crank your computer one instruction at a time and watch pc, a and o change. Or press ▶ and let it run.
      <table class="truth"><thead><tr><th>line</th><th>instr</th><th></th></tr></thead><tbody>
      <tr><td>0</td><td>LDI 3</td><td class="note">a ← 3</td></tr>
      <tr><td>1</td><td>OUT</td><td class="note">o ← a</td></tr>
      <tr><td>2</td><td>JZ 5</td><td class="note">if a=0 jump to 5</td></tr>
      <tr><td>3</td><td>SUB 1</td><td class="note">a ← a−1</td></tr>
      <tr><td>4</td><td>JMP 1</td><td class="note">loop</td></tr>
      <tr><td>5</td><td>JMP 0</td><td class="note">start over</td></tr>
      </tbody></table>`,
    hint: `Step 1: Counter.q → ROM.ad, and ROM.op → the Decoder. Step 2: ALU: op = the Decoder’s sub, a = the A register’s q, b = ROM.arg. Step 3: Select-4 (s = imm) picks ALU.y (a) or ROM.arg (b) → A.d, with st = st_a. Step 4: O register: d = A.q, st = st_o, q → o. Step 5: Is-Zero on A.q → Jump?’s z, with jmp and jz from the Decoder → Counter.ld, and ROM.arg → Counter.d. Step 6: one clock wire to all three cl pins; Counter.q → pc, A.q → a.`,
    unlocks: 'CPU',
    inputs: [IN('cl')], outputs: [OUT('pc', 4), OUT('a', 4), OUT('o', 4)],
    palette: ['COUNT4', 'DECODE', 'JUMPCTL', 'REG4', 'ALU', 'MUX4', 'ZERO4'],
    boards: BOARDS_COMPUTER, layout: LAYOUT_COMPUTER,
    fixtures: [{ id: 'rom', type: 'ROM', x: 470, y: 60, state: { prog: CPU_LEVEL_PROG } }],
    tests: { kind: 'seq', steps: traceSteps(CPU_TRACE) },
    solution: {
      parts: {
        pc: ['COUNT4', 40, 220], dec: ['DECODE', 470, 240], jc: ['JUMPCTL', 600, 240],
        alu: ['ALU', 40, 800], mx: ['MUX4', 170, 800], zr: ['ZERO4', 40, 920],
        areg: ['REG4', 40, 480], oreg: ['REG4', 470, 980],
      },
      wires: [
        ['pc.q', 'fx_rom.ad'],
        ['fx_rom.op', 'dec.op'],
        ['dec.sub', 'alu.op'], ['areg.q', 'alu.a'], ['fx_rom.arg', 'alu.b'],
        ['dec.imm', 'mx.s'], ['alu.y', 'mx.a'], ['fx_rom.arg', 'mx.b'],
        ['dec.st_a', 'areg.st'], ['mx.y', 'areg.d'], ['cl', 'areg.cl'],
        ['areg.q', 'zr.a'], ['dec.jmp', 'jc.jmp'], ['dec.jz', 'jc.jz'], ['zr.z', 'jc.z'],
        ['jc.ld', 'pc.ld'], ['fx_rom.arg', 'pc.d'], ['cl', 'pc.cl'],
        ['areg.q', 'oreg.d'], ['dec.st_o', 'oreg.st'], ['cl', 'oreg.cl'],
        ['pc.q', 'pc'], ['areg.q', 'a'], ['oreg.q', 'o'],
      ],
    },
  },

  // ═══ Chapter 7 — The Memory Machine ═══
  {
    id: 'decode2', chapter: 'c7', name: 'Two New Instructions',
    blurb: 'Extend the decoder with LDA (opcode 7: read RAM into A) and STA (opcode 8: write A into RAM). Everything else must still work.',
    lesson: `Your computer can calculate, but it can only remember one number: whatever is in A. Two new instructions fix that. <b>7 LDA</b> (load from memory): A takes its value from the RAM instead of the ALU — raise mem and st_a. <b>8 STA</b> (store to memory): the RAM stores what is in A — raise st_m. You don’t start again: your old Decoder already handles opcodes 0 to 6 and stays quiet for 7 and 8, so build just two new detectors beside it and join them in. Look at the bit patterns: 7 is 0111 and 8 is 1000, so each is one four-way AND with a few Nots.`,
    hint: `LDA line = And of Not b3, b2, b1, b0. STA line = And of b3, Not b2, Not b1, Not b0. mem = the LDA line, st_m = the STA line, and the new st_a = Or(the old Decoder’s st_a, the LDA line). Every other control passes straight through from the old Decoder.`,
    unlocks: 'DECODE2',
    inputs: [IN('op', 4)],
    outputs: [OUT('st_a'), OUT('imm'), OUT('sub'), OUT('st_o'), OUT('jmp'), OUT('jz'), OUT('mem'), OUT('st_m')],
    palette: ['DECODE', 'SPLIT4', 'NOT', 'AND', 'OR', 'DEMUX'],
    tests: {
      kind: 'combo', expect: e => ({
        st_a: (e.op >= 1 && e.op <= 3) || e.op === 7 ? 1 : 0,
        imm: e.op === 1 ? 1 : 0,
        sub: e.op === 3 ? 1 : 0,
        st_o: e.op === 4 ? 1 : 0,
        jmp: e.op === 5 ? 1 : 0,
        jz: e.op === 6 ? 1 : 0,
        mem: e.op === 7 ? 1 : 0,
        st_m: e.op === 8 ? 1 : 0,
      }),
    },
    solution: {
      parts: {
        dec: ['DECODE', 176, 48], sp: ['SPLIT4', 176, 288],
        n3: ['NOT', 320, 240], a1: ['AND', 320, 320], a2: ['AND', 448, 288], lda: ['AND', 576, 256],
        n2: ['NOT', 320, 432], n1: ['NOT', 320, 496], n0: ['NOT', 320, 560],
        s1: ['AND', 448, 432], s2: ['AND', 576, 464], sta: ['AND', 704, 432],
        stor: ['OR', 704, 96],
      },
      wires: [
        ['op', 'dec.op'], ['op', 'sp.a'],
        // LDA = !b3 & b2 & b1 & b0
        ['sp.b3', 'n3.a'], ['sp.b2', 'a1.a'], ['sp.b1', 'a1.b'],
        ['a1.y', 'a2.a'], ['sp.b0', 'a2.b'],
        ['n3.y', 'lda.a'], ['a2.y', 'lda.b'],
        // STA = b3 & !b2 & !b1 & !b0
        ['sp.b2', 'n2.a'], ['sp.b1', 'n1.a'], ['sp.b0', 'n0.a'],
        ['n2.y', 's1.a'], ['n1.y', 's1.b'],
        ['s1.y', 's2.a'], ['n0.y', 's2.b'],
        ['sp.b3', 'sta.a'], ['s2.y', 'sta.b'],
        // st_a now includes LDA
        ['dec.st_a', 'stor.a'], ['lda.y', 'stor.b'],
        ['stor.y', 'st_a'], ['dec.imm', 'imm'], ['dec.sub', 'sub'], ['dec.st_o', 'st_o'],
        ['dec.jmp', 'jmp'], ['dec.jz', 'jz'], ['lda.y', 'mem'], ['sta.y', 'st_m'],
      ],
    },
  },
  {
    id: 'cpu2', chapter: 'c7', name: 'Total Recall',
    blurb: 'The full machine: your computer, now with a RAM. Run the program — it saves a number, loses it, and gets it back.',
    lesson: `With load and store, one accumulator turns into as many variables as you have memory. Start from the wiring of your Computer and add three things. One: the instruction’s argument doubles as the RAM address, so split off its two low bits. Two: STA stores A into the RAM. Three: LDA slips the RAM’s output into A through one more chooser. The program saves a number, loses it, and gets it back:
      <table class="truth"><thead><tr><th>line</th><th>instr</th><th></th></tr></thead><tbody>
      <tr><td>0</td><td>LDI 5</td><td class="note">a ← 5</td></tr>
      <tr><td>1</td><td>STA 0</td><td class="note">RAM[0] ← a</td></tr>
      <tr><td>2</td><td>LDI 9</td><td class="note">a ← 9 (5 is “lost”)</td></tr>
      <tr><td>3</td><td>LDA 0</td><td class="note">a ← RAM[0] — recall!</td></tr>
      <tr><td>4</td><td>ADD 1</td><td class="note">a ← 6</td></tr>
      <tr><td>5</td><td>OUT</td><td class="note">o ← a</td></tr>
      <tr><td>6</td><td>JMP 6</td><td class="note">halt</td></tr>
      </tbody></table>`,
    hint: `Your Computer wiring, with Decoder II in place of the Decoder. Add: Split the arg → RAM a1, a0. RAM: st = st_m, d = A.q, cl shared. A new Select-4 (s = mem): a = whatever used to feed A, b = RAM.q; its y → A.d.`,
    inputs: [IN('cl')], outputs: [OUT('pc', 4), OUT('a', 4), OUT('o', 4)],
    palette: ['COUNT4', 'DECODE2', 'JUMPCTL', 'REG4', 'ALU', 'MUX4', 'ZERO4', 'RAM', 'SPLIT4'],
    boards: BOARDS_COMPUTER, layout: LAYOUT_COMPUTER,
    fixtures: [{ id: 'rom', type: 'ROM', x: 470, y: 60, state: { prog: CPU2_LEVEL_PROG } }],
    tests: { kind: 'seq', steps: traceSteps(CPU2_TRACE) },
    solution: {
      parts: {
        pc: ['COUNT4', 40, 220], dec: ['DECODE2', 470, 240], jc: ['JUMPCTL', 600, 240],
        alu: ['ALU', 40, 800], mx: ['MUX4', 170, 800], mm: ['MUX4', 40, 590],
        zr: ['ZERO4', 40, 920], areg: ['REG4', 40, 480], oreg: ['REG4', 470, 980],
        spa: ['SPLIT4', 470, 640], ram: ['RAM', 590, 640],
      },
      wires: [
        ['pc.q', 'fx_rom.ad'],
        ['fx_rom.op', 'dec.op'],
        ['dec.sub', 'alu.op'], ['areg.q', 'alu.a'], ['fx_rom.arg', 'alu.b'],
        ['dec.imm', 'mx.s'], ['alu.y', 'mx.a'], ['fx_rom.arg', 'mx.b'],
        ['dec.mem', 'mm.s'], ['mx.y', 'mm.a'], ['ram.q', 'mm.b'],
        ['dec.st_a', 'areg.st'], ['mm.y', 'areg.d'], ['cl', 'areg.cl'],
        ['fx_rom.arg', 'spa.a'], ['spa.b1', 'ram.a1'], ['spa.b0', 'ram.a0'],
        ['dec.st_m', 'ram.st'], ['areg.q', 'ram.d'], ['cl', 'ram.cl'],
        ['areg.q', 'zr.a'], ['dec.jmp', 'jc.jmp'], ['dec.jz', 'jc.jz'], ['zr.z', 'jc.z'],
        ['jc.ld', 'pc.ld'], ['fx_rom.arg', 'pc.d'], ['cl', 'pc.cl'],
        ['areg.q', 'oreg.d'], ['dec.st_o', 'oreg.st'], ['cl', 'oreg.cl'],
        ['pc.q', 'pc'], ['areg.q', 'a'], ['oreg.q', 'o'],
      ],
    },
  },

  // ═══ Chapter 8 — The Logic Upgrade ═══
  {
    id: 'bitlogic', chapter: 'c8', name: 'Pick an Operation',
    blurb: 'One bit of a logic unit: output a AND b, a OR b, a XOR b, or NOT a — chosen by the operation bits o1,o0.',
    lesson: `Inside a real ALU nothing “wakes up” when you ask for AND. Every operation is computed all the time, and a tree of choosers picks which answer leaves the building. Two operation bits give four operations: 00 AND, 01 OR, 10 XOR, 11 NOT. So build all four gates on a and b, then choose twice — first by o0, then by o1.`,
    hint: `Select (s = o0) between And and Or; Select (s = o0) between Xor and Not a; then Select (s = o1) between those two winners → y.`,
    unlocks: 'BITLOGIC',
    inputs: [IN('o1'), IN('o0'), IN('a'), IN('b')], outputs: [OUT('y')],
    palette: ['AND', 'OR', 'XOR', 'NOT', 'MUX'],
    tests: { kind: 'combo', expect: e => ({ y: [e.a & e.b, e.a | e.b, e.a ^ e.b, e.a ^ 1][e.o1 * 2 + e.o0] }) },
    solution: {
      parts: {
        g1: ['AND', 208, 64], g2: ['OR', 208, 160], g3: ['XOR', 208, 256], g4: ['NOT', 208, 352],
        m1: ['MUX', 368, 96], m2: ['MUX', 368, 288], m3: ['MUX', 528, 192],
      },
      wires: [
        ['a', 'g1.a'], ['b', 'g1.b'], ['a', 'g2.a'], ['b', 'g2.b'],
        ['a', 'g3.a'], ['b', 'g3.b'], ['a', 'g4.a'],
        ['o0', 'm1.s'], ['g1.y', 'm1.a'], ['g2.y', 'm1.b'],
        ['o0', 'm2.s'], ['g3.y', 'm2.a'], ['g4.y', 'm2.b'],
        ['o1', 'm3.s'], ['m1.y', 'm3.a'], ['m2.y', 'm3.b'],
        ['m3.y', 'y'],
      ],
    },
  },
  {
    id: 'logic4', chapter: 'c8', name: 'Four Lanes of Logic',
    blurb: 'The 4-bit logic unit: bitwise and / or / xor / not on whole buses, picked by o1,o0.',
    lesson: `The same move as every other 4-bit part: one Logic Bit per lane, all listening to the same two operation bits. “Bitwise” just means the lanes never talk to each other — unlike adding, nothing carries across.`,
    hint: `Split a and b. Four Logic Bits, each with its own pair of bits, all sharing o1 and o0. Bundle the four y outputs → y.`,
    unlocks: 'LOGIC4',
    inputs: [IN('o1'), IN('o0'), IN('a', 4), IN('b', 4)], outputs: [OUT('y', 4)],
    palette: ['BITLOGIC', 'SPLIT4', 'MERGE4'],
    tests: { kind: 'combo', expect: e => ({ y: [e.a & e.b, e.a | e.b, e.a ^ e.b, (~e.a) & 15][e.o1 * 2 + e.o0] }) },
    samples: [
      { o1: 0, o0: 0, a: 12, b: 10 }, { o1: 0, o0: 1, a: 12, b: 10 },
      { o1: 1, o0: 0, a: 12, b: 10 }, { o1: 1, o0: 1, a: 12, b: 10 },
    ],
    solution: {
      parts: {
        sa: ['SPLIT4', 160, 96], sb: ['SPLIT4', 160, 256],
        u3: ['BITLOGIC', 336, 32], u2: ['BITLOGIC', 336, 176], u1: ['BITLOGIC', 336, 320], u0: ['BITLOGIC', 336, 464],
        mg: ['MERGE4', 512, 224],
      },
      wires: [
        ['a', 'sa.a'], ['b', 'sb.a'],
        ['o1', 'u3.o1'], ['o0', 'u3.o0'], ['sa.b3', 'u3.a'], ['sb.b3', 'u3.b'],
        ['o1', 'u2.o1'], ['o0', 'u2.o0'], ['sa.b2', 'u2.a'], ['sb.b2', 'u2.b'],
        ['o1', 'u1.o1'], ['o0', 'u1.o0'], ['sa.b1', 'u1.a'], ['sb.b1', 'u1.b'],
        ['o1', 'u0.o1'], ['o0', 'u0.o0'], ['sa.b0', 'u0.a'], ['sb.b0', 'u0.b'],
        ['u3.y', 'mg.b3'], ['u2.y', 'mg.b2'], ['u1.y', 'mg.b1'], ['u0.y', 'mg.b0'],
        ['mg.a', 'y'],
      ],
    },
  },
  {
    id: 'alu2', chapter: 'c8', name: 'The Full ALU',
    blurb: 'Marry arithmetic and logic: lg=0 → add/subtract (o0 picks), lg=1 → and/or/xor/not (o1,o0 pick). Flag zero results on z.',
    lesson: `Your ALU adds and subtracts; your Logic Unit does AND, OR, XOR and NOT. Put them side by side, let both compute all the time, and use lg (“logic?”) to choose whose answer counts: lg = 0 is arithmetic (o0 picks add or subtract), lg = 1 is logic (o1 and o0 pick which). Then Is-Zero on the winner. This compute-everything-then-choose shape is exactly how the ALU in a real chip is organised — it just has more contestants.`,
    hint: `ALU (op = o0) and Logic Unit (o1, o0) both take a and b. Select-4: s = lg, a = the ALU’s y, b = the Logic Unit’s y; its y → y. Is-Zero on y → z.`,
    unlocks: 'ALU2',
    inputs: [IN('lg'), IN('o1'), IN('o0'), IN('a', 4), IN('b', 4)], outputs: [OUT('y', 4), OUT('z')],
    palette: ['ALU', 'LOGIC4', 'MUX4', 'ZERO4'],
    tests: {
      kind: 'combo', expect: e => {
        const y = (e.lg ? [e.a & e.b, e.a | e.b, e.a ^ e.b, (~e.a) & 15][e.o1 * 2 + e.o0] : (e.o0 ? e.a - e.b : e.a + e.b)) & 15;
        return { y, z: y === 0 ? 1 : 0 };
      },
    },
    samples: [
      { lg: 0, o1: 0, o0: 0, a: 9, b: 5 }, { lg: 0, o1: 0, o0: 1, a: 9, b: 5 },
      { lg: 1, o1: 0, o0: 0, a: 12, b: 10 }, { lg: 1, o1: 1, o0: 0, a: 12, b: 10 },
    ],
    solution: {
      parts: {
        alu: ['ALU', 224, 96], lu: ['LOGIC4', 224, 272], mx: ['MUX4', 432, 176], zr: ['ZERO4', 592, 304],
      },
      wires: [
        ['o0', 'alu.op'], ['a', 'alu.a'], ['b', 'alu.b'],
        ['o1', 'lu.o1'], ['o0', 'lu.o0'], ['a', 'lu.a'], ['b', 'lu.b'],
        ['lg', 'mx.s'], ['alu.y', 'mx.a'], ['lu.y', 'mx.b'],
        ['mx.y', 'y'], ['mx.y', 'zr.a'], ['zr.z', 'z'],
      ],
    },
  },
  {
    id: 'decode3', chapter: 'c8', name: 'Opcodes Nine to Twelve',
    blurb: 'The final decoder: add AND (9), OR (10), XOR (11) and NOT (12), driving the new lg/o1/o0 lines. o0 replaces sub.',
    lesson: `Four new opcodes: <b>9 AND</b>, <b>10 OR</b>, <b>11 XOR</b>, <b>12 NOT</b>. All of them raise lg (use the logic side) and set o1, o0 to say which. One subtlety: the o0 line is shared. To the arithmetic side o0 means “subtract”; to the logic side it means “OR, or NOT”; lg decides who is listening. Spot the pattern in the codes: 9, 10 and 11 are 10xx, so one shared AND gets you most of the way. Decoder II still handles 0 to 8 and stays quiet above.`,
    hint: `t = And(b3, Not b2) catches 9, 10 and 11; 12 = And(b3, b2, Not b1, Not b0). lg = Or of the four new lines. o1 = 11 Or 12. o0 = the old sub Or 10 Or 12. st_a = the old st_a Or lg. Everything else passes through from Decoder II.`,
    unlocks: 'DECODE3',
    inputs: [IN('op', 4)],
    outputs: [OUT('st_a'), OUT('imm'), OUT('lg'), OUT('o1'), OUT('o0'), OUT('st_o'), OUT('jmp'), OUT('jz'), OUT('mem'), OUT('st_m')],
    palette: ['DECODE2', 'SPLIT4', 'NOT', 'AND', 'OR'],
    tests: {
      kind: 'combo', expect: e => {
        const lg = e.op >= 9 && e.op <= 12 ? 1 : 0;
        return {
          st_a: (e.op >= 1 && e.op <= 3) || e.op === 7 || lg ? 1 : 0,
          imm: e.op === 1 ? 1 : 0,
          lg,
          o1: e.op === 11 || e.op === 12 ? 1 : 0,
          o0: e.op === 3 || e.op === 10 || e.op === 12 ? 1 : 0,
          st_o: e.op === 4 ? 1 : 0,
          jmp: e.op === 5 ? 1 : 0,
          jz: e.op === 6 ? 1 : 0,
          mem: e.op === 7 ? 1 : 0,
          st_m: e.op === 8 ? 1 : 0,
        };
      },
    },
    solution: {
      parts: {
        dec2: ['DECODE2', 176, 32], sp: ['SPLIT4', 176, 336],
        n2: ['NOT', 320, 272], n1: ['NOT', 320, 336], n0: ['NOT', 320, 400],
        thi: ['AND', 448, 240],
        p9: ['AND', 448, 320], det9: ['AND', 576, 272],
        p10: ['AND', 448, 400], det10: ['AND', 576, 368],
        p11: ['AND', 448, 480], det11: ['AND', 576, 464],
        t12: ['AND', 448, 560], p12: ['AND', 448, 640], det12: ['AND', 576, 576],
        lg1: ['OR', 704, 304], lg2: ['OR', 704, 432], lgo: ['OR', 816, 352],
        sta2: ['OR', 816, 64],
        o0a: ['OR', 704, 576], o0o: ['OR', 816, 512],
      },
      wires: [
        ['op', 'dec2.op'], ['op', 'sp.a'],
        ['sp.b2', 'n2.a'], ['sp.b1', 'n1.a'], ['sp.b0', 'n0.a'],
        ['sp.b3', 'thi.a'], ['n2.y', 'thi.b'],
        ['n1.y', 'p9.a'], ['sp.b0', 'p9.b'], ['thi.y', 'det9.a'], ['p9.y', 'det9.b'],
        ['sp.b1', 'p10.a'], ['n0.y', 'p10.b'], ['thi.y', 'det10.a'], ['p10.y', 'det10.b'],
        ['sp.b1', 'p11.a'], ['sp.b0', 'p11.b'], ['thi.y', 'det11.a'], ['p11.y', 'det11.b'],
        ['sp.b3', 't12.a'], ['sp.b2', 't12.b'], ['n1.y', 'p12.a'], ['n0.y', 'p12.b'],
        ['t12.y', 'det12.a'], ['p12.y', 'det12.b'],
        ['det9.y', 'lg1.a'], ['det10.y', 'lg1.b'],
        ['det11.y', 'lg2.a'], ['det12.y', 'lg2.b'],
        ['lg1.y', 'lgo.a'], ['lg2.y', 'lgo.b'],
        ['dec2.st_a', 'sta2.a'], ['lgo.y', 'sta2.b'],
        ['det10.y', 'o0a.a'], ['det12.y', 'o0a.b'],
        ['dec2.sub', 'o0o.a'], ['o0a.y', 'o0o.b'],
        ['sta2.y', 'st_a'], ['dec2.imm', 'imm'], ['lgo.y', 'lg'], ['lg2.y', 'o1'], ['o0o.y', 'o0'],
        ['dec2.st_o', 'st_o'], ['dec2.jmp', 'jmp'], ['dec2.jz', 'jz'], ['dec2.mem', 'mem'], ['dec2.st_m', 'st_m'],
      ],
    },
  },
  {
    id: 'cpu3', chapter: 'c8', name: 'The Thinking Machine',
    blurb: 'The complete computer: arithmetic, logic, memory, jumps. Run the program and watch it mask, flip and combine bits.',
    lesson: `Same skeleton as Total Recall. Swap in Decoder III and ALU II, run three control wires across — lg, o1, o0 — and your machine understands all thirteen instructions. The program in the ROM is pure bit-play: it masks, flips and sets bits, and you can watch each one happen on the lamps.
      <table class="truth"><thead><tr><th>line</th><th>instr</th><th></th></tr></thead><tbody>
      <tr><td>0</td><td>LDI 12</td><td class="note">a = 1100</td></tr>
      <tr><td>1</td><td>AND 10</td><td class="note">mask → 1000</td></tr>
      <tr><td>2</td><td>OUT</td><td class="note">8</td></tr>
      <tr><td>3</td><td>XOR 15</td><td class="note">flip all → 0111</td></tr>
      <tr><td>4</td><td>OUT</td><td class="note">7</td></tr>
      <tr><td>5</td><td>OR 8</td><td class="note">set top → 1111</td></tr>
      <tr><td>6</td><td>OUT</td><td class="note">15</td></tr>
      <tr><td>7</td><td>NOT</td><td class="note">invert → 0000</td></tr>
      <tr><td>8</td><td>OUT</td><td class="note">0</td></tr>
      <tr><td>9</td><td>JMP 9</td><td class="note">halt</td></tr>
      </tbody></table>`,
    hint: `Copy the Total Recall wiring, with Decoder III in place of Decoder II and ALU II in place of the ALU, plus three wires: the Decoder’s lg → the ALU’s lg, o1 → o1, o0 → o0.`,
    inputs: [IN('cl')], outputs: [OUT('pc', 4), OUT('a', 4), OUT('o', 4)],
    palette: ['COUNT4', 'DECODE3', 'JUMPCTL', 'REG4', 'ALU2', 'MUX4', 'ZERO4', 'RAM', 'SPLIT4'],
    boards: BOARDS_COMPUTER, layout: LAYOUT_COMPUTER,
    fixtures: [{ id: 'rom', type: 'ROM', x: 470, y: 60, state: { prog: CPU3_LEVEL_PROG } }],
    tests: { kind: 'seq', steps: traceSteps(CPU3_TRACE) },
    solution: {
      parts: {
        pc: ['COUNT4', 40, 220], dec: ['DECODE3', 470, 240], jc: ['JUMPCTL', 600, 240],
        alu: ['ALU2', 40, 800], mx: ['MUX4', 170, 800], mm: ['MUX4', 40, 590],
        zr: ['ZERO4', 40, 920], areg: ['REG4', 40, 480], oreg: ['REG4', 470, 980],
        spa: ['SPLIT4', 470, 640], ram: ['RAM', 590, 640],
      },
      wires: [
        ['pc.q', 'fx_rom.ad'],
        ['fx_rom.op', 'dec.op'],
        ['dec.lg', 'alu.lg'], ['dec.o1', 'alu.o1'], ['dec.o0', 'alu.o0'],
        ['areg.q', 'alu.a'], ['fx_rom.arg', 'alu.b'],
        ['dec.imm', 'mx.s'], ['alu.y', 'mx.a'], ['fx_rom.arg', 'mx.b'],
        ['dec.mem', 'mm.s'], ['mx.y', 'mm.a'], ['ram.q', 'mm.b'],
        ['dec.st_a', 'areg.st'], ['mm.y', 'areg.d'], ['cl', 'areg.cl'],
        ['fx_rom.arg', 'spa.a'], ['spa.b1', 'ram.a1'], ['spa.b0', 'ram.a0'],
        ['dec.st_m', 'ram.st'], ['areg.q', 'ram.d'], ['cl', 'ram.cl'],
        ['areg.q', 'zr.a'], ['dec.jmp', 'jc.jmp'], ['dec.jz', 'jc.jz'], ['zr.z', 'jc.z'],
        ['jc.ld', 'pc.ld'], ['fx_rom.arg', 'pc.d'], ['cl', 'pc.cl'],
        ['areg.q', 'oreg.d'], ['dec.st_o', 'oreg.st'], ['cl', 'oreg.cl'],
        ['pc.q', 'pc'], ['areg.q', 'a'], ['oreg.q', 'o'],
      ],
    },
  },

  // ═══ Chapter 9 — Something for Nothing ═══
  {
    id: 'decode4', chapter: 'c9', name: 'The Last Three Opcodes',
    blurb: 'Fill the map: INC (13), DEC (14), SHL (15). Two new control lines: one (ALU’s b becomes constant 1) and dup (b becomes A itself).',
    lesson: `The secret of this chapter: INC and DEC are just add and subtract where the other number happens to be 1, and SHL (shift left, which doubles) is A added to itself. So the ALU does not change at all — the decoder only has to say what goes into its b input. Two new control lines: <b>one</b> (b becomes the constant 1) and <b>dup</b> (b becomes A itself). The codes are 13 = 1101, 14 = 1110 and 15 = 1111. They all start with 11 — but so does NOT at 1100, so look at the bottom two bits too. Decoder III handles 0 to 12 and stays quiet above.`,
    hint: `t = And(b3, b2). 13 = And(t, Not b1, b0). 14 = And(t, b1, Not b0). 15 = And(t, b1, b0). one = Or(13, 14). dup = 15. o0 = the old o0 Or 14 (DEC subtracts). st_a = the old st_a Or 13 Or 14 Or 15.`,
    unlocks: 'DECODE4',
    inputs: [IN('op', 4)],
    outputs: [
      OUT('st_a'), OUT('imm'), OUT('lg'), OUT('o1'), OUT('o0'), OUT('one'), OUT('dup'),
      OUT('st_o'), OUT('jmp'), OUT('jz'), OUT('mem'), OUT('st_m'),
    ],
    palette: ['DECODE3', 'SPLIT4', 'NOT', 'AND', 'OR'],
    tests: {
      kind: 'combo', expect: e => {
        const lg = e.op >= 9 && e.op <= 12 ? 1 : 0;
        return {
          st_a: (e.op >= 1 && e.op <= 3) || e.op === 7 || lg || e.op >= 13 ? 1 : 0,
          imm: e.op === 1 ? 1 : 0,
          lg,
          o1: e.op === 11 || e.op === 12 ? 1 : 0,
          o0: e.op === 3 || e.op === 10 || e.op === 12 || e.op === 14 ? 1 : 0,
          one: e.op === 13 || e.op === 14 ? 1 : 0,
          dup: e.op === 15 ? 1 : 0,
          st_o: e.op === 4 ? 1 : 0,
          jmp: e.op === 5 ? 1 : 0,
          jz: e.op === 6 ? 1 : 0,
          mem: e.op === 7 ? 1 : 0,
          st_m: e.op === 8 ? 1 : 0,
        };
      },
    },
    solution: {
      parts: {
        dec3: ['DECODE3', 176, 32], sp: ['SPLIT4', 176, 400],
        n1: ['NOT', 320, 368], n0: ['NOT', 320, 432],
        thi2: ['AND', 448, 304],
        p13: ['AND', 448, 384], det13: ['AND', 576, 336],
        p14: ['AND', 448, 464], det14: ['AND', 576, 432],
        p15: ['AND', 448, 544], det15: ['AND', 576, 528],
        oneg: ['OR', 704, 384], sta1: ['OR', 704, 496], sta2: ['OR', 816, 64],
        o0o: ['OR', 816, 448],
      },
      wires: [
        ['op', 'dec3.op'], ['op', 'sp.a'],
        ['sp.b1', 'n1.a'], ['sp.b0', 'n0.a'],
        ['sp.b3', 'thi2.a'], ['sp.b2', 'thi2.b'],
        ['n1.y', 'p13.a'], ['sp.b0', 'p13.b'], ['thi2.y', 'det13.a'], ['p13.y', 'det13.b'],
        ['sp.b1', 'p14.a'], ['n0.y', 'p14.b'], ['thi2.y', 'det14.a'], ['p14.y', 'det14.b'],
        ['sp.b1', 'p15.a'], ['sp.b0', 'p15.b'], ['thi2.y', 'det15.a'], ['p15.y', 'det15.b'],
        ['det13.y', 'oneg.a'], ['det14.y', 'oneg.b'],
        ['oneg.y', 'sta1.a'], ['det15.y', 'sta1.b'],
        ['dec3.st_a', 'sta2.a'], ['sta1.y', 'sta2.b'],
        ['dec3.o0', 'o0o.a'], ['det14.y', 'o0o.b'],
        ['sta2.y', 'st_a'], ['dec3.imm', 'imm'], ['dec3.lg', 'lg'], ['dec3.o1', 'o1'], ['o0o.y', 'o0'],
        ['oneg.y', 'one'], ['det15.y', 'dup'],
        ['dec3.st_o', 'st_o'], ['dec3.jmp', 'jmp'], ['dec3.jz', 'jz'], ['dec3.mem', 'mem'], ['dec3.st_m', 'st_m'],
      ],
    },
  },
  {
    id: 'cpu4', chapter: 'c9', name: 'Full House',
    blurb: 'All sixteen opcodes. Add the b-operand selector — arg, constant 1, or A itself — and run the doubling program.',
    lesson: `The last trick for the small machine: the ALU never changes, only what is fed into its b input. Two choosers in a row decide. Normally b is the instruction’s argument. When <b>one</b> is up, b is the constant 1 — make it by Bundling an Always-1 into bit 0. When <b>dup</b> is up, b is A itself, so ADD becomes “double”. Run it and watch the lamps count 1, 2, 4, 8: binary made visible.
      <table class="truth"><thead><tr><th>line</th><th>instr</th><th></th></tr></thead><tbody>
      <tr><td>0</td><td>LDI 1</td><td class="note">a = 0001</td></tr>
      <tr><td>1</td><td>OUT</td><td class="note">1</td></tr>
      <tr><td>2–7</td><td>SHL · OUT ×3</td><td class="note">2, 4, 8</td></tr>
      <tr><td>8</td><td>INC · OUT</td><td class="note">9</td></tr>
      <tr><td>10</td><td>DEC · DEC · OUT</td><td class="note">7</td></tr>
      <tr><td>13</td><td>JMP 13</td><td class="note">halt</td></tr>
      </tbody></table>`,
    hint: `Copy the Thinking Machine and swap in Decoder IV. Then the b path: Select-4 (s = one): a = the arg, b = a Bundled constant 1. Select-4 (s = dup): a = that, b = A.q. Its y → the ALU’s b.`,
    inputs: [IN('cl')], outputs: [OUT('pc', 4), OUT('a', 4), OUT('o', 4)],
    palette: ['COUNT4', 'DECODE4', 'JUMPCTL', 'REG4', 'ALU2', 'MUX4', 'ZERO4', 'RAM', 'SPLIT4', 'MERGE4', 'ONE'],
    boards: BOARDS_COMPUTER, layout: LAYOUT_COMPUTER,
    fixtures: [{ id: 'rom', type: 'ROM', x: 470, y: 60, state: { prog: CPU4_LEVEL_PROG } }],
    tests: { kind: 'seq', steps: traceSteps(CPU4_TRACE) },
    solution: {
      parts: {
        pc: ['COUNT4', 40, 220], dec: ['DECODE4', 470, 240], jc: ['JUMPCTL', 600, 240],
        one: ['ONE', 40, 1040], mg: ['MERGE4', 110, 1040], bm1: ['MUX4', 40, 920], bm2: ['MUX4', 170, 920],
        alu: ['ALU2', 40, 800], mx: ['MUX4', 170, 800], mm: ['MUX4', 40, 590],
        zr: ['ZERO4', 40, 1110], areg: ['REG4', 40, 480], oreg: ['REG4', 470, 980],
        spa: ['SPLIT4', 470, 640], ram: ['RAM', 590, 640],
      },
      wires: [
        ['pc.q', 'fx_rom.ad'],
        ['fx_rom.op', 'dec.op'],
        ['dec.lg', 'alu.lg'], ['dec.o1', 'alu.o1'], ['dec.o0', 'alu.o0'],
        ['areg.q', 'alu.a'],
        ['one.y', 'mg.b0'],
        ['dec.one', 'bm1.s'], ['fx_rom.arg', 'bm1.a'], ['mg.a', 'bm1.b'],
        ['dec.dup', 'bm2.s'], ['bm1.y', 'bm2.a'], ['areg.q', 'bm2.b'],
        ['bm2.y', 'alu.b'],
        ['dec.imm', 'mx.s'], ['alu.y', 'mx.a'], ['fx_rom.arg', 'mx.b'],
        ['dec.mem', 'mm.s'], ['mx.y', 'mm.a'], ['ram.q', 'mm.b'],
        ['dec.st_a', 'areg.st'], ['mm.y', 'areg.d'], ['cl', 'areg.cl'],
        ['fx_rom.arg', 'spa.a'], ['spa.b1', 'ram.a1'], ['spa.b0', 'ram.a0'],
        ['dec.st_m', 'ram.st'], ['areg.q', 'ram.d'], ['cl', 'ram.cl'],
        ['areg.q', 'zr.a'], ['dec.jmp', 'jc.jmp'], ['dec.jz', 'jc.jz'], ['zr.z', 'jc.z'],
        ['jc.ld', 'pc.ld'], ['fx_rom.arg', 'pc.d'], ['cl', 'pc.cl'],
        ['areg.q', 'oreg.d'], ['dec.st_o', 'oreg.st'], ['cl', 'oreg.cl'],
        ['pc.q', 'pc'], ['areg.q', 'a'], ['oreg.q', 'o'],
      ],
    },
  },

  // ═══ Chapter 10 — Twice the Bits ═══
  {
    id: 'add8', chapter: 'c10', name: 'Two Nibbles Make a Byte',
    blurb: 'Add two 8-bit numbers. Thick wires now carry 0–255; Split Byte / Bundle Byte break a byte into two nibbles.',
    lesson: `A <b>byte</b> is eight bits, 0 to 255 — two 4-bit halves called nibbles. The thick wires now carry bytes, and two new tray parts handle them: <b>Split Byte</b> breaks a byte into its high and low nibbles, <b>Bundle Byte</b> joins two nibbles back up. Here is the whole secret of building bigger hardware: you never start over. An 8-bit adder is two 4-bit adders — the low nibbles add, and their carry rides into the high nibbles — exactly as the full adders inside them were chained one bit at a time. It is carries all the way down.`,
    hint: `Split Byte a and b. Low nibbles → one Adder, with ci on its ci. Its co → the high Adder’s ci. Bundle Byte the two sums → s; the high Adder’s co → co.`,
    unlocks: 'ADD8',
    inputs: [IN('a', 8), IN('b', 8), IN('ci')], outputs: [OUT('s', 8), OUT('co')],
    palette: ['ADD4', 'SPLIT84', 'MERGE84'],
    tests: { kind: 'combo', expect: e => { const t = e.a + e.b + e.ci; return { s: t & 255, co: t >> 8 }; } },
    samples: [{ a: 100, b: 100, ci: 0 }, { a: 200, b: 55, ci: 1 }, { a: 255, b: 1, ci: 0 }],
    solution: {
      parts: {
        sa: ['SPLIT84', 176, 96], sb: ['SPLIT84', 176, 256],
        lo: ['ADD4', 352, 240], hi: ['ADD4', 352, 64], mg: ['MERGE84', 528, 160],
      },
      wires: [
        ['a', 'sa.a'], ['b', 'sb.a'],
        ['sa.lo', 'lo.a'], ['sb.lo', 'lo.b'], ['ci', 'lo.ci'],
        ['sa.hi', 'hi.a'], ['sb.hi', 'hi.b'], ['lo.co', 'hi.ci'],
        ['hi.s', 'mg.hi'], ['lo.s', 'mg.lo'],
        ['mg.a', 's'], ['hi.co', 'co'],
      ],
    },
  },
  {
    id: 'mux8', chapter: 'c10', name: 'Choosing Bytes',
    blurb: 'Output byte a when s is 0, byte b when s is 1.',
    lesson: `Same pairing trick, and nothing carries across this time: one chooser per nibble, both listening to the same s.`,
    hint: `Split Byte a and b. Two Select-4s sharing s: one for the low nibbles, one for the high. Bundle Byte → y.`,
    unlocks: 'MUX8',
    inputs: [IN('s'), IN('a', 8), IN('b', 8)], outputs: [OUT('y', 8)],
    palette: ['MUX4', 'SPLIT84', 'MERGE84'],
    tests: { kind: 'combo', expect: e => ({ y: e.s ? e.b : e.a }) },
    samples: [{ s: 0, a: 170, b: 85 }, { s: 1, a: 170, b: 85 }],
    solution: {
      parts: {
        sa: ['SPLIT84', 176, 96], sb: ['SPLIT84', 176, 256],
        mh: ['MUX4', 352, 64], ml: ['MUX4', 352, 240], mg: ['MERGE84', 528, 160],
      },
      wires: [
        ['a', 'sa.a'], ['b', 'sb.a'],
        ['s', 'mh.s'], ['sa.hi', 'mh.a'], ['sb.hi', 'mh.b'],
        ['s', 'ml.s'], ['sa.lo', 'ml.a'], ['sb.lo', 'ml.b'],
        ['mh.y', 'mg.hi'], ['ml.y', 'mg.lo'], ['mg.a', 'y'],
      ],
    },
  },
  {
    id: 'logic8', chapter: 'c10', name: 'Wide Logic',
    blurb: 'The byte-wide logic unit: bitwise and / or / xor / not, picked by o1,o0.',
    lesson: `Bitwise operations never carry between lanes, so making them wider is pure pairing: two Logic Units, the same operation bits, and not a single wire between the two halves.`,
    hint: `Split Byte a and b. Two Logic Units sharing o1 and o0, one on the low nibbles, one on the high. Bundle Byte → y.`,
    unlocks: 'LOGIC8',
    inputs: [IN('o1'), IN('o0'), IN('a', 8), IN('b', 8)], outputs: [OUT('y', 8)],
    palette: ['LOGIC4', 'SPLIT84', 'MERGE84'],
    tests: { kind: 'combo', expect: e => ({ y: [e.a & e.b, e.a | e.b, e.a ^ e.b, (~e.a) & 255][e.o1 * 2 + e.o0] }) },
    samples: [
      { o1: 0, o0: 0, a: 204, b: 170 }, { o1: 0, o0: 1, a: 204, b: 170 },
      { o1: 1, o0: 0, a: 204, b: 170 }, { o1: 1, o0: 1, a: 204, b: 170 },
    ],
    solution: {
      parts: {
        sa: ['SPLIT84', 176, 96], sb: ['SPLIT84', 176, 256],
        lh: ['LOGIC4', 352, 48], ll: ['LOGIC4', 352, 240], mg: ['MERGE84', 544, 160],
      },
      wires: [
        ['a', 'sa.a'], ['b', 'sb.a'],
        ['o1', 'lh.o1'], ['o0', 'lh.o0'], ['sa.hi', 'lh.a'], ['sb.hi', 'lh.b'],
        ['o1', 'll.o1'], ['o0', 'll.o0'], ['sa.lo', 'll.a'], ['sb.lo', 'll.b'],
        ['lh.y', 'mg.hi'], ['ll.y', 'mg.lo'], ['mg.a', 'y'],
      ],
    },
  },
  {
    id: 'zero8', chapter: 'c10', name: 'A Whole Byte of Nothing',
    blurb: 'Output 1 when the byte is exactly 0.',
    lesson: `A byte is zero when both its nibbles are zero: two zero-detectors and an AND. Short and sweet — the jump logic will thank you.`,
    hint: `Split Byte a. Is-Zero on each nibble. And the two answers → z.`,
    unlocks: 'ZERO8',
    inputs: [IN('a', 8)], outputs: [OUT('z')],
    palette: ['ZERO4', 'AND', 'SPLIT84'],
    tests: { kind: 'combo', expect: e => ({ z: e.a === 0 ? 1 : 0 }) },
    samples: [{ a: 0 }, { a: 16 }, { a: 1 }],
    solution: {
      parts: {
        sp: ['SPLIT84', 176, 128], zh: ['ZERO4', 336, 64], zl: ['ZERO4', 336, 208], an: ['AND', 496, 136],
      },
      wires: [
        ['a', 'sp.a'],
        ['sp.hi', 'zh.a'], ['sp.lo', 'zl.a'],
        ['zh.z', 'an.a'], ['zl.z', 'an.b'], ['an.y', 'z'],
      ],
    },
  },
  {
    id: 'alu8', chapter: 'c10', name: 'The Wide ALU',
    blurb: 'The full 8-bit ALU: add/subtract (lg=0, o0 picks) or and/or/xor/not (lg=1). Zero flag on z, and the adder’s carry out on c.',
    lesson: `One new idea hides in here. With 4 bits you had a ready-made Subtract chip. This time you build subtraction the way real ALUs do it: feed the adder either b or NOT b — your Wide Logic pinned to not-mode does the flipping — and let o0 double as the +1 carry-in. That is two’s complement, hand-wired, inside your own ALU. A second Wide Logic does the logic side; lg picks the winner; Is-Zero-8 flags it; and the adder’s carry-out comes out on c.`,
    hint: `Wide Logic A in not-mode (Always-1 into both o1 and o0) with a = b: that is NOT b. Select-8 (s = o0): a = b, b = NOT b → the Adder-8’s b; a → its a; o0 → its ci. Wide Logic B (o1, o0, a, b) is the logic side. Select-8 (s = lg): a = the Adder’s s, b = Logic B’s y → y. Is-Zero-8 on y → z. The Adder’s co → c.`,
    unlocks: 'ALU8',
    inputs: [IN('lg'), IN('o1'), IN('o0'), IN('a', 8), IN('b', 8)], outputs: [OUT('y', 8), OUT('z'), OUT('c')],
    palette: ['ADD8', 'LOGIC8', 'MUX8', 'ZERO8', 'ONE'],
    tests: {
      kind: 'combo', expect: e => {
        const sum = e.a + (e.o0 ? (~e.b) & 255 : e.b) + e.o0;
        const y = (e.lg ? [e.a & e.b, e.a | e.b, e.a ^ e.b, (~e.a) & 255][e.o1 * 2 + e.o0] : sum) & 255;
        return { y, z: y === 0 ? 1 : 0, c: sum >> 8 };
      },
    },
    samples: [
      { lg: 0, o1: 0, o0: 0, a: 200, b: 55 }, { lg: 0, o1: 0, o0: 1, a: 200, b: 55 },
      { lg: 1, o1: 0, o0: 0, a: 204, b: 170 }, { lg: 1, o1: 1, o0: 1, a: 204, b: 170 },
    ],
    solution: {
      parts: {
        one: ['ONE', 176, 96], inv: ['LOGIC8', 304, 64], bsel: ['MUX8', 496, 96],
        ar: ['ADD8', 672, 64], lu: ['LOGIC8', 304, 288], ymx: ['MUX8', 672, 272], zr: ['ZERO8', 848, 400],
      },
      wires: [
        ['one.y', 'inv.o1'], ['one.y', 'inv.o0'], ['b', 'inv.a'],
        ['o0', 'bsel.s'], ['b', 'bsel.a'], ['inv.y', 'bsel.b'],
        ['a', 'ar.a'], ['bsel.y', 'ar.b'], ['o0', 'ar.ci'],
        ['o1', 'lu.o1'], ['o0', 'lu.o0'], ['a', 'lu.a'], ['b', 'lu.b'],
        ['lg', 'ymx.s'], ['ar.s', 'ymx.a'], ['lu.y', 'ymx.b'],
        ['ymx.y', 'y'], ['ymx.y', 'zr.a'], ['zr.z', 'z'],
        ['ar.co', 'c'],
      ],
    },
  },

  // ═══ Chapter 11 — The Byte Machine ═══
  {
    id: 'reg8', chapter: 'c11', name: 'The Wide Register',
    blurb: 'Store a whole byte: on a clock tick with st=1, capture d.',
    lesson: `Two 4-bit registers side by side, one shared store wire, one shared clock. From here on, everything in your machine holds bytes.`,
    hint: `Split Byte d. Two Registers sharing st and cl. Bundle Byte their q outputs → q.`,
    unlocks: 'REG8',
    inputs: [IN('st'), IN('d', 8), IN('cl')], outputs: [OUT('q', 8)],
    palette: ['REG4', 'SPLIT84', 'MERGE84'],
    tests: {
      kind: 'seq', steps: [
        { set: { st: 1, d: 200, cl: 0 }, expect: { q: 0 } },
        { set: { cl: 1 }, expect: { q: 200 }, note: 'stored a full byte' },
        { set: { cl: 0, st: 0, d: 99 }, expect: { q: 200 } },
        { set: { cl: 1 }, expect: { q: 200 }, note: 'st=0: ignored' },
        { set: { cl: 0, st: 1 }, expect: { q: 200 } },
        { set: { cl: 1 }, expect: { q: 99 }, note: 'stored 99' },
      ],
    },
    solution: {
      parts: {
        sd: ['SPLIT84', 176, 128], rh: ['REG4', 352, 48], rl: ['REG4', 352, 224], mg: ['MERGE84', 528, 144],
      },
      wires: [
        ['d', 'sd.a'],
        ['st', 'rh.st'], ['sd.hi', 'rh.d'], ['cl', 'rh.cl'],
        ['st', 'rl.st'], ['sd.lo', 'rl.d'], ['cl', 'rl.cl'],
        ['rh.q', 'mg.hi'], ['rl.q', 'mg.lo'], ['mg.a', 'q'],
      ],
    },
  },
  {
    id: 'count8', chapter: 'c11', name: 'The Long Count',
    blurb: 'Count 0 to 255 — or jump to d when ld is 1.',
    lesson: `Your 4-bit Counter came as a sealed chip. This time build the loop yourself, out in the open: a Wide Register that always stores, fed by its own value plus one. The Adder’s carry-in is the “+1”, so b can stay unconnected. A chooser on ld lets it jump to d instead.`,
    hint: `Wide Register: st = Always-1, cl = cl; its q → q and → Adder-8 a. Adder-8: ci = Always-1, b unconnected. Select-8 (s = ld): a = the sum, b = d; its y → the register’s d.`,
    unlocks: 'COUNT8',
    inputs: [IN('ld'), IN('d', 8), IN('cl')], outputs: [OUT('q', 8)],
    palette: ['REG8', 'ADD8', 'MUX8', 'ONE'],
    tests: {
      kind: 'seq', steps: [
        { set: { ld: 0, d: 0, cl: 0 }, expect: { q: 0 } },
        { set: { cl: 1 }, expect: { q: 1 }, note: 'tick' },
        { set: { cl: 0 }, expect: { q: 1 } },
        { set: { cl: 1 }, expect: { q: 2 } },
        { set: { cl: 0, ld: 1, d: 254 }, expect: { q: 2 } },
        { set: { cl: 1 }, expect: { q: 254 }, note: 'jump high' },
        { set: { cl: 0, ld: 0 }, expect: { q: 254 } },
        { set: { cl: 1 }, expect: { q: 255 } },
        { set: { cl: 0 }, expect: { q: 255 } },
        { set: { cl: 1 }, expect: { q: 0 }, note: '255 wraps to 0' },
      ],
    },
    solution: {
      parts: {
        one: ['ONE', 176, 352], ad: ['ADD8', 304, 288], mx: ['MUX8', 496, 128], rg: ['REG8', 672, 128],
      },
      wires: [
        ['one.y', 'rg.st'], ['one.y', 'ad.ci'],
        ['rg.q', 'ad.a'],
        ['ld', 'mx.s'], ['ad.s', 'mx.a'], ['d', 'mx.b'],
        ['mx.y', 'rg.d'], ['cl', 'rg.cl'],
        ['rg.q', 'q'],
      ],
    },
  },
  {
    id: 'ram8', chapter: 'c11', name: 'Four Bytes Deep',
    blurb: 'Four bytes of RAM: address picks the word, st writes d on a clock tick.',
    lesson: `The same two routing trees as your 4-bit RAM, with byte-wide registers in the middle. Notice what did not change: the Routers steering the store signal are still one bit wide. Control wires never got wider — only the data did.`,
    hint: `A Router steered by a1, then a Router on each of its outputs steered by a0 → four store lines. Four Wide Registers share d and cl. Reading: Select-8 by a0 between registers 0 and 1, another between 2 and 3, then Select-8 by a1 between those → q.`,
    unlocks: 'RAM8',
    inputs: [IN('a1'), IN('a0'), IN('st'), IN('d', 8), IN('cl')], outputs: [OUT('q', 8)],
    palette: ['DEMUX', 'REG8', 'MUX8'],
    tests: {
      kind: 'seq', steps: [
        { set: { a1: 0, a0: 0, st: 1, d: 200, cl: 0 }, expect: { q: 0 } },
        { set: { cl: 1 }, expect: { q: 200 }, note: 'wrote 200 → word 0' },
        { set: { cl: 0, a0: 1, d: 137 }, expect: { q: 0 } },
        { set: { cl: 1 }, expect: { q: 137 }, note: 'wrote 137 → word 1' },
        { set: { cl: 0, st: 0, a0: 0 }, expect: { q: 200 }, note: 'word 0 intact' },
        { set: { d: 66, cl: 1 }, expect: { q: 200 }, note: 'st=0: write ignored' },
        { set: { cl: 0, a1: 1, a0: 1, st: 1, d: 250 }, expect: { q: 0 } },
        { set: { cl: 1 }, expect: { q: 250 }, note: 'wrote 250 → word 3' },
        { set: { cl: 0, st: 0, a1: 0, a0: 1 }, expect: { q: 137 }, note: 'word 1 survived' },
      ],
    },
    solution: {
      parts: {
        d1: ['DEMUX', 144, 96], d2: ['DEMUX', 272, 48], d3: ['DEMUX', 272, 176],
        r0: ['REG8', 432, 32], r1: ['REG8', 432, 176], r2: ['REG8', 432, 320], r3: ['REG8', 432, 464],
        m1: ['MUX8', 608, 96], m2: ['MUX8', 608, 336], m3: ['MUX8', 752, 208],
      },
      wires: [
        ['a1', 'd1.s'], ['st', 'd1.x'],
        ['a0', 'd2.s'], ['d1.a', 'd2.x'],
        ['a0', 'd3.s'], ['d1.b', 'd3.x'],
        ['d2.a', 'r0.st'], ['d2.b', 'r1.st'], ['d3.a', 'r2.st'], ['d3.b', 'r3.st'],
        ['d', 'r0.d'], ['d', 'r1.d'], ['d', 'r2.d'], ['d', 'r3.d'],
        ['cl', 'r0.cl'], ['cl', 'r1.cl'], ['cl', 'r2.cl'], ['cl', 'r3.cl'],
        ['a0', 'm1.s'], ['r0.q', 'm1.a'], ['r1.q', 'm1.b'],
        ['a0', 'm2.s'], ['r2.q', 'm2.a'], ['r3.q', 'm2.b'],
        ['a1', 'm3.s'], ['m1.y', 'm3.a'], ['m2.y', 'm3.b'],
        ['m3.y', 'q'],
      ],
    },
  },
  {
    id: 'cpu8', chapter: 'c11', name: 'The Byte Machine',
    blurb: 'The 8-bit computer. Same 16 opcodes, same decoder — but the data is bytes: 0 to 255.',
    lesson: `Your computer, rebuilt byte-wide. Look at what carries over unchanged: the program counter is still 4 bits (16 lines is 16 lines), and Decoder IV works as it is — opcodes never got wider, only data did. The argument is now a byte: its low nibble still feeds jump targets and RAM addresses (Split Byte, then Split), while the whole byte flows to the ALU. Run it and watch 200, then 255, a wrap round to zero, and a byte going into the RAM and coming back out.
      <table class="truth"><thead><tr><th>line</th><th>instr</th><th></th></tr></thead><tbody>
      <tr><td>0</td><td>LDI 200</td><td class="note">only a byte can hold it</td></tr>
      <tr><td>2</td><td>ADD 55</td><td class="note">255 — all lamps</td></tr>
      <tr><td>4</td><td>INC</td><td class="note">wraps to 0 → z flag</td></tr>
      <tr><td>5</td><td>JZ 7</td><td class="note">jump taken</td></tr>
      <tr><td>7–11</td><td>LDI 128 · STA · LDI 0 · LDA · OUT</td><td class="note">a byte through RAM</td></tr>
      <tr><td>12</td><td>SHL</td><td class="note">the top bit shifts out</td></tr>
      <tr><td>14</td><td>JMP 14</td><td class="note">halt</td></tr>
      </tbody></table>`,
    hint: `The Thinking Machine wiring, made wide: ALU-8, Select-8s, Wide Registers, RAM-8. Split Byte the arg: the low nibble → Counter.d and, via Split, the RAM’s a1 and a0; the whole byte → the ALU path. The constant 1 as a byte: Always-1 → Bundle (bit 0) → Bundle Byte (low nibble).`,
    unlocks: 'CPU8',
    inputs: [IN('cl')], outputs: [OUT('pc', 4), OUT('a', 8), OUT('o', 8)],
    palette: ['COUNT4', 'DECODE4', 'JUMPCTL', 'REG8', 'ALU8', 'MUX8', 'ZERO8', 'RAM8', 'SPLIT84', 'SPLIT4', 'MERGE4', 'MERGE84', 'ONE'],
    boards: BOARDS_COMPUTER, layout: LAYOUT_COMPUTER,
    fixtures: [{ id: 'rom', type: 'ROM8', x: 470, y: 60, state: { prog: CPU8_LEVEL_PROG } }],
    tests: { kind: 'seq', steps: traceSteps(CPU8_TRACE) },
    solution: {
      parts: {
        pc: ['COUNT4', 40, 220], dec: ['DECODE4', 470, 240], jc: ['JUMPCTL', 600, 240],
        one: ['ONE', 40, 1040], m4: ['MERGE4', 110, 1040], m8: ['MERGE84', 180, 1040],
        bm1: ['MUX8', 40, 920], bm2: ['MUX8', 170, 920],
        alu: ['ALU8', 40, 800], mx: ['MUX8', 170, 800], mm: ['MUX8', 40, 590],
        zr: ['ZERO8', 40, 1110], areg: ['REG8', 40, 480], oreg: ['REG8', 470, 980],
        spa: ['SPLIT84', 470, 640], spl: ['SPLIT4', 470, 730], ram: ['RAM8', 590, 640],
      },
      wires: [
        ['pc.q', 'fx_rom.ad'],
        ['fx_rom.op', 'dec.op'],
        ['dec.lg', 'alu.lg'], ['dec.o1', 'alu.o1'], ['dec.o0', 'alu.o0'],
        ['areg.q', 'alu.a'],
        ['one.y', 'm4.b0'], ['m4.a', 'm8.lo'],
        ['dec.one', 'bm1.s'], ['fx_rom.arg', 'bm1.a'], ['m8.a', 'bm1.b'],
        ['dec.dup', 'bm2.s'], ['bm1.y', 'bm2.a'], ['areg.q', 'bm2.b'],
        ['bm2.y', 'alu.b'],
        ['dec.imm', 'mx.s'], ['alu.y', 'mx.a'], ['fx_rom.arg', 'mx.b'],
        ['dec.mem', 'mm.s'], ['mx.y', 'mm.a'], ['ram.q', 'mm.b'],
        ['dec.st_a', 'areg.st'], ['mm.y', 'areg.d'], ['cl', 'areg.cl'],
        ['fx_rom.arg', 'spa.a'], ['spa.lo', 'pc.d'], ['spa.lo', 'spl.a'],
        ['spl.b1', 'ram.a1'], ['spl.b0', 'ram.a0'],
        ['dec.st_m', 'ram.st'], ['areg.q', 'ram.d'], ['cl', 'ram.cl'],
        ['areg.q', 'zr.a'], ['dec.jmp', 'jc.jmp'], ['dec.jz', 'jc.jz'], ['zr.z', 'jc.z'],
        ['jc.ld', 'pc.ld'], ['cl', 'pc.cl'],
        ['areg.q', 'oreg.d'], ['dec.st_o', 'oreg.st'], ['cl', 'oreg.cl'],
        ['pc.q', 'pc'], ['areg.q', 'a'], ['oreg.q', 'o'],
      ],
    },
  },
  // ═══ Chapter 12 — Doing It Faster ═══
  {
    id: 'cmp4', chapter: 'c12', name: 'Which Is Bigger?',
    blurb: 'Compare two 4-bit numbers: raise lt when a < b, eq when they match, gt when a > b.',
    lesson: `Computers don’t really compare — they subtract and look at what is left. Work out a − b the way your subtractor does (flip b, add, carry-in 1) and two facts fall out for free: the adder’s <b>carry-out</b> is 1 exactly when a ≥ b (nothing had to be borrowed), and the result is <b>zero</b> exactly when they are equal. Every “is it bigger?” you have ever asked a computer ends up here.`,
    hint: `Split b, Not each bit, Bundle them back. Adder: a = a, b = that, ci = Always-1. eq = Is-Zero of the sum. lt = Not(co). gt = And(co, Not eq).`,
    unlocks: 'CMP4',
    inputs: [IN('a', 4), IN('b', 4)], outputs: [OUT('lt'), OUT('eq'), OUT('gt')],
    palette: ['ADD4', 'ZERO4', 'NOT', 'AND', 'SPLIT4', 'MERGE4', 'ONE'],
    tests: { kind: 'combo', expect: e => ({ lt: e.a < e.b ? 1 : 0, eq: e.a === e.b ? 1 : 0, gt: e.a > e.b ? 1 : 0 }) },
    samples: [{ a: 3, b: 5 }, { a: 5, b: 5 }, { a: 9, b: 2 }],
    solution: {
      parts: {
        sb: ['SPLIT4', 160, 232],
        i3: ['NOT', 296, 184], i2: ['NOT', 296, 248], i1: ['NOT', 296, 312], i0: ['NOT', 296, 376],
        mg: ['MERGE4', 408, 264], one: ['ONE', 408, 400], ad: ['ADD4', 536, 120],
        zr: ['ZERO4', 688, 96], nlt: ['NOT', 688, 232], neq: ['NOT', 688, 320], agt: ['AND', 816, 264],
      },
      wires: [
        ['a', 'ad.a'], ['b', 'sb.a'],
        ['sb.b3', 'i3.a'], ['sb.b2', 'i2.a'], ['sb.b1', 'i1.a'], ['sb.b0', 'i0.a'],
        ['i3.y', 'mg.b3'], ['i2.y', 'mg.b2'], ['i1.y', 'mg.b1'], ['i0.y', 'mg.b0'],
        ['mg.a', 'ad.b'], ['one.y', 'ad.ci'],
        ['ad.s', 'zr.a'], ['zr.z', 'eq'],
        ['ad.co', 'nlt.a'], ['nlt.y', 'lt'],
        ['zr.z', 'neq.a'], ['ad.co', 'agt.a'], ['neq.y', 'agt.b'], ['agt.y', 'gt'],
      ],
    },
  },
  {
    id: 'shift4', chapter: 'c12', name: 'The Barrel Shifter',
    blurb: 'Shift a 4-bit value left by 0, 1, 2 or 3 places — in one step, not one place at a time.',
    lesson: `Your SHL instruction shifts by one place. Shifting by three means running it three times — three clock ticks. A <b>barrel shifter</b> does any distance in one go, and the trick is binary: a shift of 3 is a shift of 2 followed by a shift of 1. So you need only two layers of choosers: one that shifts by 1 or not (controlled by s0), one that shifts by 2 or not (controlled by s1). Bits pushed off the top are gone; zeros come in at the bottom.`,
    hint: `Layer one, steered by s0: each output bit is a Select between its own bit (a) and the bit one below (b). Layer two, steered by s1: a Select between its own bit and the bit two below. Unconnected inputs read 0, which is exactly the zero-fill you want at the bottom.`,
    unlocks: 'SHIFT4',
    inputs: [IN('s1'), IN('s0'), IN('a', 4)], outputs: [OUT('y', 4)],
    palette: ['MUX', 'SPLIT4', 'MERGE4'],
    tests: { kind: 'combo', expect: e => ({ y: (e.a << (e.s1 * 2 + e.s0)) & 15 }) },
    samples: [{ s1: 0, s0: 1, a: 3 }, { s1: 1, s0: 0, a: 3 }, { s1: 1, s0: 1, a: 1 }],
    solution: {
      parts: {
        sp: ['SPLIT4', 152, 232],
        a3: ['MUX', 304, 40], a2: ['MUX', 304, 168], a1: ['MUX', 304, 296], a0: ['MUX', 304, 424],
        b3: ['MUX', 472, 40], b2: ['MUX', 472, 168], b1: ['MUX', 472, 296], b0: ['MUX', 472, 424],
        mg: ['MERGE4', 640, 232],
      },
      wires: [
        ['a', 'sp.a'],
        // layer 1: shift by one when s0
        ['s0', 'a3.s'], ['sp.b3', 'a3.a'], ['sp.b2', 'a3.b'],
        ['s0', 'a2.s'], ['sp.b2', 'a2.a'], ['sp.b1', 'a2.b'],
        ['s0', 'a1.s'], ['sp.b1', 'a1.a'], ['sp.b0', 'a1.b'],
        ['s0', 'a0.s'], ['sp.b0', 'a0.a'],
        // layer 2: shift by two when s1
        ['s1', 'b3.s'], ['a3.y', 'b3.a'], ['a1.y', 'b3.b'],
        ['s1', 'b2.s'], ['a2.y', 'b2.a'], ['a0.y', 'b2.b'],
        ['s1', 'b1.s'], ['a1.y', 'b1.a'],
        ['s1', 'b0.s'], ['a0.y', 'b0.a'],
        ['b3.y', 'mg.b3'], ['b2.y', 'mg.b2'], ['b1.y', 'mg.b1'], ['b0.y', 'mg.b0'],
        ['mg.a', 'y'],
      ],
    },
  },
  {
    id: 'mul4', chapter: 'c12', name: 'The Multiplier',
    blurb: 'Multiply two 4-bit numbers into a full 8-bit product. 15 × 15 = 225.',
    lesson: `Long multiplication, exactly as you learned it at school — except in binary every digit is 0 or 1, so “multiply by this digit” is just AND, and “move one column left” is doubling. Start from the top bit of b and repeat: <i>double the total, then add a if this bit of b is 1</i>. Doubling costs nothing new: adding a number to itself is a shift, the trick behind SHL. 15 × 15 = 225, so the answer needs a whole byte.`,
    hint: `For each bit of b: Bundle four copies of it to make a mask, then a Logic Unit in and-mode (a And mask) gives a or 0; widen it to a byte with Bundle Byte. Then chain: double the running total with an Adder-8 (both inputs the same), add the next partial product with another, working from b3 down to b0.`,
    unlocks: 'MUL4',
    inputs: [IN('a', 4), IN('b', 4)], outputs: [OUT('p', 8)],
    palette: ['ADD8', 'LOGIC4', 'MERGE4', 'MERGE84', 'SPLIT4'],
    tests: { kind: 'combo', expect: e => ({ p: (e.a * e.b) & 255 }) },
    samples: [{ a: 3, b: 4 }, { a: 15, b: 15 }, { a: 7, b: 0 }],
    solution: {
      parts: {
        sb: ['SPLIT4', 120, 264],
        k3: ['MERGE4', 256, 24], k2: ['MERGE4', 256, 168], k1: ['MERGE4', 256, 312], k0: ['MERGE4', 256, 456],
        p3: ['LOGIC4', 392, 24], p2: ['LOGIC4', 392, 168], p1: ['LOGIC4', 392, 312], p0: ['LOGIC4', 392, 456],
        e3: ['MERGE84', 552, 24], e2: ['MERGE84', 552, 168], e1: ['MERGE84', 552, 312], e0: ['MERGE84', 552, 456],
        d1: ['ADD8', 696, 24], s1: ['ADD8', 840, 96],
        d2: ['ADD8', 696, 224], s2: ['ADD8', 840, 296],
        d3: ['ADD8', 696, 424], s3: ['ADD8', 840, 496],
      },
      wires: [
        ['b', 'sb.a'],
        // replicate each bit of b into a 4-bit mask, then AND it with a
        ['sb.b3', 'k3.b3'], ['sb.b3', 'k3.b2'], ['sb.b3', 'k3.b1'], ['sb.b3', 'k3.b0'],
        ['sb.b2', 'k2.b3'], ['sb.b2', 'k2.b2'], ['sb.b2', 'k2.b1'], ['sb.b2', 'k2.b0'],
        ['sb.b1', 'k1.b3'], ['sb.b1', 'k1.b2'], ['sb.b1', 'k1.b1'], ['sb.b1', 'k1.b0'],
        ['sb.b0', 'k0.b3'], ['sb.b0', 'k0.b2'], ['sb.b0', 'k0.b1'], ['sb.b0', 'k0.b0'],
        ['a', 'p3.a'], ['k3.a', 'p3.b'], ['a', 'p2.a'], ['k2.a', 'p2.b'],
        ['a', 'p1.a'], ['k1.a', 'p1.b'], ['a', 'p0.a'], ['k0.a', 'p0.b'],
        // widen each partial product to a byte (high nibble left at 0)
        ['p3.y', 'e3.lo'], ['p2.y', 'e2.lo'], ['p1.y', 'e1.lo'], ['p0.y', 'e0.lo'],
        // Horner: (((e3*2 + e2)*2 + e1)*2 + e0)
        ['e3.a', 'd1.a'], ['e3.a', 'd1.b'],
        ['d1.s', 's1.a'], ['e2.a', 's1.b'],
        ['s1.s', 'd2.a'], ['s1.s', 'd2.b'],
        ['d2.s', 's2.a'], ['e1.a', 's2.b'],
        ['s2.s', 'd3.a'], ['s2.s', 'd3.b'],
        ['d3.s', 's3.a'], ['e0.a', 's3.b'],
        ['s3.s', 'p'],
      ],
    },
  },

  // ═══ Chapter 13 — Seeing Numbers ═══
  {
    id: 'bcd', chapter: 'c13', name: 'Tens and Units',
    blurb: 'Split a number from 0 to 99 into its two decimal digits. 42 comes out as 4 and 2.',
    lesson: `Your machine thinks in binary; people read decimal. Turning one into the other means dividing by ten, and hardware divides by <b>guessing in halves</b>. Ask: is it at least 80? If yes, take 80 away and remember that the tens digit has an 8 in it. Then ask 40, then 20, then 10. Four questions, and the four yes/no answers, in order, <i>are</i> the tens digit in binary. Whatever is left over is the units. Hang a Digit Display on each output so you can watch it work.`,
    hint: `Taking K away is adding 256 − K, and the adder’s carry-out tells you whether it fitted. Build each constant with Always-1 into Bundle and Bundle Byte: 256 − 80 = 176, then 216, 236, 246. Each stage: Add-8, then Select-8 on the carry (keep the old value, or take the reduced one). Bundle the four carries, the 80s one on top, to make the tens digit; the last stage’s low nibble is the units.`,
    unlocks: 'BCD',
    inputs: [IN('n', 8)], outputs: [OUT('tens', 4), OUT('units', 4)],
    palette: ['ADD8', 'MUX8', 'MERGE4', 'MERGE84', 'ONE', 'DIGIT', 'SPLIT84'],
    tests: {
      kind: 'combo',
      cases: Array.from({ length: 100 }, (_, n) => ({ n })),
      expect: e => ({ tens: Math.floor(e.n / 10), units: e.n % 10 }),
    },
    samples: [{ n: 0 }, { n: 42 }, { n: 99 }],
    solution: {
      parts: {
        one: ['ONE', 96, 560],
        h8: ['MERGE4', 216, 24], l8: ['MERGE4', 216, 168], c8: ['MERGE84', 344, 88],
        a8: ['ADD8', 480, 40], m8: ['MUX8', 624, 40],
        h4: ['MERGE4', 216, 320], l4: ['MERGE4', 216, 464], c4: ['MERGE84', 344, 384],
        a4: ['ADD8', 480, 240], m4: ['MUX8', 624, 240],
        h2: ['MERGE4', 216, 616], l2: ['MERGE4', 216, 760], c2: ['MERGE84', 344, 680],
        a2: ['ADD8', 480, 440], m2: ['MUX8', 624, 440],
        h1: ['MERGE4', 216, 912], l1: ['MERGE4', 216, 1056], c1: ['MERGE84', 344, 976],
        a1: ['ADD8', 480, 640], m1: ['MUX8', 624, 640],
        tn: ['MERGE4', 800, 320], su: ['SPLIT84', 800, 640],
      },
      wires: [
        // 256-80 = 176 = 1011 0000
        ['one.y', 'h8.b3'], ['one.y', 'h8.b1'], ['one.y', 'h8.b0'],
        ['h8.a', 'c8.hi'], ['l8.a', 'c8.lo'],
        // 256-40 = 216 = 1101 1000
        ['one.y', 'h4.b3'], ['one.y', 'h4.b2'], ['one.y', 'h4.b0'], ['one.y', 'l4.b3'],
        ['h4.a', 'c4.hi'], ['l4.a', 'c4.lo'],
        // 256-20 = 236 = 1110 1100
        ['one.y', 'h2.b3'], ['one.y', 'h2.b2'], ['one.y', 'h2.b1'],
        ['one.y', 'l2.b3'], ['one.y', 'l2.b2'],
        ['h2.a', 'c2.hi'], ['l2.a', 'c2.lo'],
        // 256-10 = 246 = 1111 0110
        ['one.y', 'h1.b3'], ['one.y', 'h1.b2'], ['one.y', 'h1.b1'], ['one.y', 'h1.b0'],
        ['one.y', 'l1.b2'], ['one.y', 'l1.b1'],
        ['h1.a', 'c1.hi'], ['l1.a', 'c1.lo'],
        // four halving questions, each keeping the remainder if the subtraction fitted
        ['n', 'a8.a'], ['c8.a', 'a8.b'],
        ['a8.co', 'm8.s'], ['n', 'm8.a'], ['a8.s', 'm8.b'],
        ['m8.y', 'a4.a'], ['c4.a', 'a4.b'],
        ['a4.co', 'm4.s'], ['m8.y', 'm4.a'], ['a4.s', 'm4.b'],
        ['m4.y', 'a2.a'], ['c2.a', 'a2.b'],
        ['a2.co', 'm2.s'], ['m4.y', 'm2.a'], ['a2.s', 'm2.b'],
        ['m2.y', 'a1.a'], ['c1.a', 'a1.b'],
        ['a1.co', 'm1.s'], ['m2.y', 'm1.a'], ['a1.s', 'm1.b'],
        // the four answers, read as binary, are the tens digit
        ['a8.co', 'tn.b3'], ['a4.co', 'tn.b2'], ['a2.co', 'tn.b1'], ['a1.co', 'tn.b0'],
        ['tn.a', 'tens'],
        ['m1.y', 'su.a'], ['su.lo', 'units'],
      ],
    },
  },
  {
    id: 'neg', chapter: 'c13', name: 'Below Zero',
    blurb: 'Read a byte as a signed number: raise neg when it is negative, and output its size without the sign.',
    lesson: `A byte is only a number once you decide how to read it. Read it as unsigned and it runs 0 to 255. Read it as <b>two’s complement</b> and it runs −128 to 127, with the top bit as the sign: 1 means negative. To get the size of a negative number back, use the trick that made subtraction work — negating is subtracting from zero. So work out 0 − n, and let the sign bit choose whether to show n or 0 − n.`,
    hint: `Split Byte then Split to reach bit 7: that is neg. ALU-8 in subtract mode (lg unconnected, o0 = Always-1) with a unconnected (it reads 0) and b = n gives 0 − n. Select-8 (s = bit 7): a = n, b = 0 − n → mag.`,
    unlocks: 'ABS8',
    inputs: [IN('n', 8)], outputs: [OUT('neg'), OUT('mag', 8)],
    palette: ['ALU8', 'MUX8', 'SPLIT84', 'SPLIT4', 'ONE', 'BCD', 'DIGIT'],
    tests: {
      kind: 'combo',
      expect: e => ({ neg: e.n >= 128 ? 1 : 0, mag: e.n >= 128 ? (256 - e.n) & 255 : e.n }),
    },
    samples: [{ n: 5 }, { n: 251 }, { n: 128 }],
    solution: {
      parts: {
        sp8: ['SPLIT84', 160, 120], sp4: ['SPLIT4', 296, 96],
        one: ['ONE', 296, 320], alu: ['ALU8', 440, 264], mx: ['MUX8', 616, 152],
      },
      wires: [
        ['n', 'sp8.a'], ['sp8.hi', 'sp4.a'],
        ['sp4.b3', 'neg'],
        ['one.y', 'alu.o0'], ['n', 'alu.b'],
        ['sp4.b3', 'mx.s'], ['n', 'mx.a'], ['alu.y', 'mx.b'],
        ['mx.y', 'mag'],
      ],
    },
  },

  // ═══ Chapter 14 — Sharing the Wires ═══
  {
    id: 'tribuf', chapter: 'c14', name: 'Letting Go',
    blurb: 'Build a switch that passes a signal through when en is 1 — and lets go of the wire completely when en is 0.',
    lesson: `Every part you have built so far is a bully: it pushes its output onto its wire all the time, so only one thing may ever feed a wire. To let several parts <i>share</i> one wire, a part needs a third thing it can do besides 0 and 1 — <b>let go</b>, as if it had been unplugged. Your transistors already know how: switched off, they send nothing at all. Put an N and a P side by side across the same path, switched on together and off together, and you get a gate that passes a clean 0 or 1 when en says so and vanishes from the wire when it does not. Its table has a new symbol, <b>Z</b>: it means “nobody is driving this wire”.`,
    hint: `Both transistors take x on their in and both drive y. The N wants en on its gate. The P conducts when its gate is 0, so give it Not(en). Now both are on together, or both are gone together.`,
    unlocks: 'TRIBUF',
    inputs: [IN('en'), IN('x')], outputs: [OUT('y')],
    palette: ['NMOS', 'PMOS', 'NOT'],
    tests: { kind: 'combo', expect: e => ({ y: e.en ? e.x : 'Z' }) },
    solution: {
      parts: { inv: ['NOT', 208, 216], n: ['NMOS', 368, 56], p: ['PMOS', 368, 216] },
      wires: [
        ['en', 'inv.a'],
        ['en', 'n.g'], ['x', 'n.i'], ['n.o', 'y'],
        ['inv.y', 'p.g'], ['x', 'p.i'], ['p.o', 'y'],
      ],
    },
  },
  {
    id: 'bus', chapter: 'c14', name: 'Taking Turns',
    blurb: 'Three talkers, one wire. The 2-bit address picks who speaks: 0 → x1, 1 → x2, 2 → x3. On 3, nobody speaks and the wire floats.',
    lesson: `This is a <b>bus</b>: one shared wire that several parts take turns talking on — the shape of every real computer’s insides. Instead of separate wires from the memory, the registers and the ports to the processor, they all hang off the same line, and a decoder makes sure exactly one of them is driving it at a time. Look at what you are building: a chooser with no chooser in it. The choosing happens on the wire itself. Address 3 means nobody speaks, and the wire floats (Z).`,
    hint: `Turn the address into one-hot lines, as your instruction decoder did: Always-1 into a Router steered by s1, then a Router on each half steered by s0. Three of the four lines enable three Bus Drivers (x1, x2, x3 on their x pins) — and all three driver outputs go to the same y pin. That is allowed now.`,
    unlocks: null,
    inputs: [IN('s1'), IN('s0'), IN('x1'), IN('x2'), IN('x3')], outputs: [OUT('y')],
    palette: ['TRIBUF', 'DEMUX', 'ONE', 'NOT', 'AND'],
    tests: {
      kind: 'combo',
      expect: e => { const sel = e.s1 * 2 + e.s0; return { y: sel === 0 ? e.x1 : sel === 1 ? e.x2 : sel === 2 ? e.x3 : 'Z' }; },
    },
    solution: {
      parts: {
        one: ['ONE', 128, 200],
        d1: ['DEMUX', 256, 176], d2: ['DEMUX', 400, 72], d3: ['DEMUX', 400, 288],
        t1: ['TRIBUF', 576, 40], t2: ['TRIBUF', 576, 184], t3: ['TRIBUF', 576, 328],
      },
      wires: [
        ['one.y', 'd1.x'], ['s1', 'd1.s'],
        ['d1.a', 'd2.x'], ['s0', 'd2.s'],
        ['d1.b', 'd3.x'], ['s0', 'd3.s'],
        ['d2.a', 't1.en'], ['x1', 't1.x'], ['t1.y', 'y'],
        ['d2.b', 't2.en'], ['x2', 't2.x'], ['t2.y', 'y'],
        ['d3.a', 't3.en'], ['x3', 't3.x'], ['t3.y', 'y'],
      ],
    },
  },
  {
    id: 'arbiter', chapter: 'c14', name: 'Who Goes First',
    blurb: 'Three parts all want the bus at once. Grant it to exactly one — the lowest-numbered request wins.',
    lesson: `A shared wire needs a referee. If two drivers ever switch on at the same moment you get a <b>short circuit</b> — in real hardware that is smoke, not a wrong answer. A <b>priority arbiter</b> makes it impossible: each request is granted only if nobody more important is asking. Request 1 always wins; 2 wins if 1 is quiet; 3 only if both are. Real machines use exactly this to decide which device gets the bus, and the unfairness is on purpose — a tie must never happen.`,
    hint: `g1 = r1. g2 = And(r2, Not r1). g3 = And(r3, Not r1, Not r2).`,
    unlocks: 'ARB',
    inputs: [IN('r1'), IN('r2'), IN('r3')], outputs: [OUT('g1'), OUT('g2'), OUT('g3')],
    palette: ['AND', 'OR', 'NOT', 'NAND'],
    tests: {
      kind: 'combo',
      expect: e => ({ g1: e.r1, g2: e.r2 & (e.r1 ^ 1), g3: e.r3 & (e.r1 ^ 1) & (e.r2 ^ 1) }),
    },
    solution: {
      parts: {
        n1: ['NOT', 208, 96], n2: ['NOT', 208, 216],
        a2: ['AND', 368, 160], a3: ['AND', 368, 312], b3: ['AND', 520, 264],
      },
      wires: [
        ['r1', 'g1'],
        ['r1', 'n1.a'], ['r2', 'n2.a'],
        ['r2', 'a2.a'], ['n1.y', 'a2.b'], ['a2.y', 'g2'],
        ['r3', 'a3.a'], ['n1.y', 'a3.b'],
        ['a3.y', 'b3.a'], ['n2.y', 'b3.b'], ['b3.y', 'g3'],
      ],
    },
  },

  // ═══ Chapter 15 — Machines With a Plan ═══
  {
    id: 'traffic', chapter: 'c15', name: 'Traffic Lights',
    blurb: 'Cycle a set of traffic lights on every clock tick: red, red+amber, green, amber, and round again.',
    lesson: `You have been building circuits that step through time for a while without naming the idea. Here it is. A <b>state machine</b> has a register that remembers “where am I” (the state), some logic that decides “where next”, and some logic that decides “what do I do here”. Traffic lights are the simplest kind: the next state is always just the one after, so a counter does that job, and all the work is turning the two state bits into three lamps. State 0: red. State 1: red and amber. State 2: green. State 3: amber. Press ▶ and watch it run.`,
    hint: `A Counter with ld unconnected just counts. Split its q and use only b1 and b0 as the state. Red is on in states 0 and 1: that is Not b1. Amber is on in states 1 and 3: that is b0 itself. Green is state 2 alone: And(b1, Not b0).`,
    inputs: [IN('cl')], outputs: [OUT('r'), OUT('a'), OUT('g')],
    palette: ['COUNT4', 'SPLIT4', 'NOT', 'AND', 'OR'],
    tests: {
      kind: 'seq',
      steps: [
        { set: { cl: 0 }, expect: { r: 1, a: 0, g: 0 }, note: 'state 0 — stop' },
        { set: { cl: 1 }, expect: { r: 1, a: 1, g: 0 }, note: 'state 1 — get ready' },
        { set: { cl: 0 }, expect: { r: 1, a: 1, g: 0 } },
        { set: { cl: 1 }, expect: { r: 0, a: 0, g: 1 }, note: 'state 2 — go' },
        { set: { cl: 0 }, expect: { r: 0, a: 0, g: 1 } },
        { set: { cl: 1 }, expect: { r: 0, a: 1, g: 0 }, note: 'state 3 — slow down' },
        { set: { cl: 0 }, expect: { r: 0, a: 1, g: 0 } },
        { set: { cl: 1 }, expect: { r: 1, a: 0, g: 0 }, note: 'back to red — it loops forever' },
      ],
    },
    solution: {
      parts: {
        cnt: ['COUNT4', 208, 64], sp: ['SPLIT4', 384, 88],
        nb1: ['NOT', 536, 40], nb0: ['NOT', 536, 216], ag: ['AND', 688, 168],
      },
      wires: [
        ['cl', 'cnt.cl'], ['cnt.q', 'sp.a'],
        ['sp.b1', 'nb1.a'], ['nb1.y', 'r'],
        ['sp.b0', 'a'],
        ['sp.b0', 'nb0.a'], ['sp.b1', 'ag.a'], ['nb0.y', 'ag.b'], ['ag.y', 'g'],
      ],
    },
  },
  {
    id: 'lock', chapter: 'c15', name: 'The Combination Lock',
    blurb: 'Open only when the last three inputs were 1, then 0, then 1. Anything else and you start again.',
    lesson: `A counter always knows what comes next. A real state machine <b>chooses</b>, depending on what it sees. This lock has four states: nothing yet, saw a 1, saw 1 then 0, open. Every tick the next-state logic looks at the state and at x and decides where to go — a wrong digit sends you back to the start. Two flip-flops hold the state as two bits. Work out the table of “state and x → next state” on paper before you wire anything. This is how a lift controller, a vending machine and the decoder in your future CPU all work.`,
    hint: `State bits s1 s0 in two flip-flops: 00 start, 01 saw 1, 10 saw 1-0, 11 open. next s0 = x Or (s1 And s0). next s1 = (s1 And s0) Or (Not s1 And s0 And Not x) Or (s1 And Not s0 And x). open = And(s1, s0).`,
    inputs: [IN('x'), IN('cl')], outputs: [OUT('open')],
    palette: ['DFF', 'AND', 'OR', 'NOT'],
    tests: {
      kind: 'seq',
      steps: [
        { set: { x: 0, cl: 0 }, expect: { open: 0 }, note: 'locked' },
        { set: { cl: 1 }, expect: { open: 0 }, note: 'a 0 gets you nowhere' },
        { set: { cl: 0, x: 1 } , expect: { open: 0 } },
        { set: { cl: 1 }, expect: { open: 0 }, note: 'saw the first 1' },
        { set: { cl: 0 }, expect: { open: 0 } },
        { set: { cl: 1 }, expect: { open: 0 }, note: 'another 1 — still just "saw a 1"' },
        { set: { cl: 0, x: 0 }, expect: { open: 0 } },
        { set: { cl: 1 }, expect: { open: 0 }, note: 'saw 1 then 0' },
        { set: { cl: 0, x: 1 }, expect: { open: 0 } },
        { set: { cl: 1 }, expect: { open: 1 }, note: '1-0-1 — open!' },
        { set: { cl: 0 }, expect: { open: 1 } },
        { set: { cl: 1 }, expect: { open: 1 }, note: 'stays open' },
      ],
    },
    solution: {
      parts: {
        ns1: ['NOT', 176, 456], ns0: ['NOT', 176, 536], nx: ['NOT', 176, 616],
        both: ['AND', 336, 296],
        t1: ['AND', 336, 424], t1b: ['AND', 480, 456],
        t2: ['AND', 336, 576], t2b: ['AND', 480, 608],
        o1: ['OR', 624, 528], o2: ['OR', 768, 416],
        o0: ['OR', 624, 232],
        ff1: ['DFF', 928, 400], ff0: ['DFF', 928, 216],
      },
      wires: [
        ['ff1.q', 'ns1.a'], ['ff0.q', 'ns0.a'], ['x', 'nx.a'],
        ['ff1.q', 'both.a'], ['ff0.q', 'both.b'],
        // next s0 = x OR (s1 AND s0)
        ['x', 'o0.a'], ['both.y', 'o0.b'], ['o0.y', 'ff0.d'], ['cl', 'ff0.cl'],
        // next s1 = (s1 AND s0) OR (!s1 AND s0 AND !x) OR (s1 AND !s0 AND x)
        ['ns1.y', 't1.a'], ['ff0.q', 't1.b'], ['t1.y', 't1b.a'], ['nx.y', 't1b.b'],
        ['ff1.q', 't2.a'], ['ns0.y', 't2.b'], ['t2.y', 't2b.a'], ['x', 't2b.b'],
        ['t1b.y', 'o1.a'], ['t2b.y', 'o1.b'],
        ['both.y', 'o2.a'], ['o1.y', 'o2.b'], ['o2.y', 'ff1.d'], ['cl', 'ff1.cl'],
        ['both.y', 'open'],
      ],
    },
  },

  // ═══ Chapter 16 — Calling Yourself ═══
  {
    id: 'updown', chapter: 'c16', name: 'Counting Both Ways',
    blurb: 'A counter that goes backwards too: on a tick with en set, count up — or down when dn is 1.',
    lesson: `Every counter you have built only knew one direction. A stack needs one that goes both ways, because things are added and taken away at the same end. You already own the part that adds <i>or</i> subtracts on demand — the ALU — so the job is feeding it a constant 1 and letting dn choose the operation. en says whether to move at all.`,
    hint: `Build the byte 1: Always-1 → Bundle (bit 0) → Bundle Byte (low nibble). ALU-8 in arithmetic mode (lg unconnected) with o0 = dn, a = the register’s q, b = 1: that gives q + 1 or q − 1. Select-8 (s = en): a = the register’s q, b = the ALU’s y → the register’s d. The register always stores (st = Always-1).`,
    unlocks: 'UPDOWN8',
    inputs: [IN('en'), IN('dn'), IN('cl')], outputs: [OUT('q', 8)],
    palette: ['REG8', 'ALU8', 'MUX8', 'MERGE4', 'MERGE84', 'ONE'],
    tests: {
      kind: 'seq',
      steps: [
        { set: { en: 1, dn: 0, cl: 0 }, expect: { q: 0 } },
        { set: { cl: 1 }, expect: { q: 1 }, note: 'up' },
        { set: { cl: 0 }, expect: { q: 1 } },
        { set: { cl: 1 }, expect: { q: 2 } },
        { set: { cl: 0, en: 0 }, expect: { q: 2 } },
        { set: { cl: 1 }, expect: { q: 2 }, note: 'en is 0 — nothing moves' },
        { set: { cl: 0, en: 1, dn: 1 }, expect: { q: 2 } },
        { set: { cl: 1 }, expect: { q: 1 }, note: 'down' },
        { set: { cl: 0 }, expect: { q: 1 } },
        { set: { cl: 1 }, expect: { q: 0 } },
        { set: { cl: 0 }, expect: { q: 0 } },
        { set: { cl: 1 }, expect: { q: 255 }, note: 'below zero wraps to 255' },
      ],
    },
    solution: {
      parts: {
        one: ['ONE', 128, 344], m4: ['MERGE4', 248, 312], m8: ['MERGE84', 384, 336],
        alu: ['ALU8', 528, 232], mx: ['MUX8', 704, 128], rg: ['REG8', 872, 96],
      },
      wires: [
        ['one.y', 'm4.b0'], ['m4.a', 'm8.lo'],
        ['dn', 'alu.o0'], ['rg.q', 'alu.a'], ['m8.a', 'alu.b'],
        ['en', 'mx.s'], ['rg.q', 'mx.a'], ['alu.y', 'mx.b'],
        ['one.y', 'rg.st'], ['mx.y', 'rg.d'], ['cl', 'rg.cl'],
        ['rg.q', 'q'],
      ],
    },
  },
  {
    id: 'stack', chapter: 'c16', name: 'Last In, First Out',
    blurb: 'Build a stack: pulse push to put a byte on top, pulse pop to take one off. Between operations, top shows what is up there.',
    lesson: `A <b>stack</b> is a pile you only touch at the top: push puts a byte on, pop takes the last one off. In hardware it is a counter and a memory that agree on where the top is. Push and pop are <b>pulses</b>: raise one, tick the clock, lower it. The pointer goes up as you push and down as you pop, and the RAM is always addressed by wherever it is now — so read top between operations, when the address lines are free. Brackets, undo, and (next level) function calls all have this shape.`,
    hint: `The Up/Down counter is the pointer: en = push Or pop, dn = pop. Its q addresses the RAM (Split Byte, then Split, for the two address bits). A push writes one slot <i>above</i> the pointer: Adder-8 (the pointer + 1, ci = Always-1) and a Select-8 (s = push) picks that address while pushing. RAM: st = push, d = d, cl = cl; its q → top.`,
    unlocks: 'STACK8',
    inputs: [IN('push'), IN('pop'), IN('d', 8), IN('cl')], outputs: [OUT('top', 8)],
    palette: ['UPDOWN8', 'RAM8', 'ADD8', 'MUX8', 'OR', 'SPLIT84', 'SPLIT4', 'MERGE4', 'MERGE84', 'ONE'],
    tests: {
      kind: 'seq',
      steps: [
        { set: { push: 0, pop: 0, d: 77, cl: 0 }, expect: { top: 0 }, note: 'empty' },
        { set: { push: 1 }, expect: {}, note: 'ask to push 77' },
        { set: { cl: 1 }, expect: {}, note: 'tick — the write happens' },
        { set: { cl: 0, push: 0 }, expect: { top: 77 }, note: 'let go: 77 is on top' },
        { set: { d: 200, push: 1 }, expect: {}, note: 'ask to push 200' },
        { set: { cl: 1 }, expect: {} },
        { set: { cl: 0, push: 0 }, expect: { top: 200 }, note: '200 sits on top of 77' },
        { set: { pop: 1 }, expect: {}, note: 'ask to pop' },
        { set: { cl: 1 }, expect: {} },
        { set: { cl: 0, pop: 0 }, expect: { top: 77 }, note: 'popped — 77 is back' },
      ],
    },
    solution: {
      parts: {
        one: ['ONE', 96, 528], m4: ['MERGE4', 216, 496], m8: ['MERGE84', 352, 520],
        oe: ['OR', 216, 88], ud: ['UPDOWN8', 376, 56],
        ad: ['ADD8', 552, 264], mx: ['MUX8', 720, 120],
        s8: ['SPLIT84', 880, 144], s4: ['SPLIT4', 1000, 120],
        ram: ['RAM8', 1152, 96],
      },
      wires: [
        ['one.y', 'm4.b0'], ['m4.a', 'm8.lo'],
        ['push', 'oe.a'], ['pop', 'oe.b'],
        ['oe.y', 'ud.en'], ['pop', 'ud.dn'], ['cl', 'ud.cl'],
        ['ud.q', 'ad.a'], ['m8.a', 'ad.b'],
        ['push', 'mx.s'], ['ud.q', 'mx.a'], ['ad.s', 'mx.b'],
        ['mx.y', 's8.a'], ['s8.lo', 's4.a'],
        ['s4.b1', 'ram.a1'], ['s4.b0', 'ram.a0'],
        ['push', 'ram.st'], ['d', 'ram.d'], ['cl', 'ram.cl'],
        ['ram.q', 'top'],
      ],
    },
  },
  {
    id: 'calladdr', chapter: 'c16', name: 'Where Was I?',
    blurb: 'The heart of a function call: on call, remember the line to come back to. On ret, hand it back — even when calls are nested.',
    lesson: `Every function you will ever write rests on this. <b>CALL</b> is not magic: it is “push the line after me, then jump”. <b>RET</b> is “pop, then jump back there”. Because it is a stack, calls nest for free — a function can call a function can call a function, and each one finds its own way home. The part you build here remembers the return line on call and hands it back on ret.`,
    hint: `Increment pc to get the line to come back to. Widen it to a byte with Bundle Byte (low nibble) and push it on the Stack when call is set; pop on ret. Split Byte the Stack’s top, and its low nibble → ret_addr.`,
    inputs: [IN('call'), IN('ret'), IN('pc', 4), IN('cl')], outputs: [OUT('ret_addr', 4)],
    palette: ['STACK8', 'INC4', 'MERGE84', 'SPLIT84', 'ADD4', 'ONE'],
    tests: {
      kind: 'seq',
      steps: [
        { set: { call: 0, ret: 0, pc: 3, cl: 0 }, expect: { ret_addr: 0 } },
        { set: { call: 1, cl: 1 }, expect: { ret_addr: 4 }, note: 'called from line 3 — come back to 4' },
        { set: { cl: 0, call: 0, pc: 9 }, expect: { ret_addr: 4 } },
        { set: { call: 1, cl: 1 }, expect: { ret_addr: 10 }, note: 'a nested call from line 9' },
        { set: { cl: 0, call: 0, ret: 1 }, expect: { ret_addr: 10 } },
        { set: { cl: 1 }, expect: { ret_addr: 4 }, note: 'returned from the inner one — 4 is waiting' },
        { set: { cl: 0 }, expect: { ret_addr: 4 } },
        { set: { cl: 1 }, expect: { ret_addr: 0 }, note: 'and back out of the outer one' },
      ],
    },
    solution: {
      parts: {
        inc: ['INC4', 208, 168], wide: ['MERGE84', 360, 192],
        stk: ['STACK8', 520, 96], narrow: ['SPLIT84', 704, 120],
      },
      wires: [
        ['pc', 'inc.a'], ['inc.s', 'wide.lo'],
        ['call', 'stk.push'], ['ret', 'stk.pop'], ['wide.a', 'stk.d'], ['cl', 'stk.cl'],
        ['stk.top', 'narrow.a'], ['narrow.lo', 'ret_addr'],
      ],
    },
  },



  // ═══ Chapter 12 capstone — everything the arithmetic chapter built ═══
  {
    id: 'calc', chapter: 'c12', name: 'The Calculator',
    blurb: 'Four functions in one box. op picks: 0 add, 1 subtract, 2 multiply, 3 is a bigger than b.',
    lesson: `You have built four different answers to “what can you do with two numbers?”. A calculator is not four machines — it is all four running at once with a chooser on the end, exactly like the ALU. Wire them side by side, widen the narrow answers to a byte, and let op pick the winner: 0 add, 1 subtract, 2 multiply, 3 is a bigger than b.`,
    hint: `Add and Subtract give 4 bits: widen them with Bundle Byte (put the adder’s carry-out in the high nibble via Bundle, so 9 + 9 does not wrap). Multiply is already a byte. For compare, Bundle the gt bit into a nibble and Bundle Byte it. Then two Select-8s steered by op0 (add/subtract, multiply/compare) and a third steered by op1.`,
    inputs: [IN('op1'), IN('op0'), IN('a', 4), IN('b', 4)], outputs: [OUT('y', 8)],
    palette: ['ADD4', 'SUB4', 'MUL4', 'CMP4', 'MUX8', 'MERGE4', 'MERGE84'],
    tests: {
      kind: 'combo',
      expect: e => {
        const op = e.op1 * 2 + e.op0;
        const y = op === 0 ? e.a + e.b : op === 1 ? (e.a - e.b) & 15 : op === 2 ? e.a * e.b : (e.a > e.b ? 1 : 0);
        return { y: y & 255 };
      },
    },
    samples: [{ op1: 0, op0: 0, a: 9, b: 9 }, { op1: 0, op0: 1, a: 3, b: 5 }, { op1: 1, op0: 0, a: 7, b: 6 }, { op1: 1, op0: 1, a: 7, b: 6 }],
    solution: {
      parts: {
        ad: ['ADD4', 176, 40], sb: ['SUB4', 176, 200], ml: ['MUL4', 176, 360], cp: ['CMP4', 176, 520],
        ch: ['MERGE4', 336, 24], wa: ['MERGE84', 472, 48],
        wb: ['MERGE84', 472, 208],
        cg: ['MERGE4', 336, 504], wg: ['MERGE84', 472, 528],
        m1: ['MUX8', 640, 120], m2: ['MUX8', 640, 424], m3: ['MUX8', 816, 264],
      },
      wires: [
        ['a', 'ad.a'], ['b', 'ad.b'], ['a', 'sb.a'], ['b', 'sb.b'],
        ['a', 'ml.a'], ['b', 'ml.b'], ['a', 'cp.a'], ['b', 'cp.b'],
        ['ad.co', 'ch.b0'], ['ch.a', 'wa.hi'], ['ad.s', 'wa.lo'],
        ['sb.d', 'wb.lo'],
        ['cp.gt', 'cg.b0'], ['cg.a', 'wg.lo'],
        ['op0', 'm1.s'], ['wa.a', 'm1.a'], ['wb.a', 'm1.b'],
        ['op0', 'm2.s'], ['ml.p', 'm2.a'], ['wg.a', 'm2.b'],
        ['op1', 'm3.s'], ['m1.y', 'm3.a'], ['m2.y', 'm3.b'],
        ['m3.y', 'y'],
      ],
    },
  },

  // ═══ Chapter 17 — The Readout ═══
  {
    id: 'readout', chapter: 'c17', name: 'Show Me',
    blurb: 'Your computer is running a program that counts in sevens. Put the answer on two digit displays, in decimal.',
    lesson: `Every level so far ended in a row of lamps, and you have been reading binary in your head. No more. The machine on this board is the computer you built, and its output register already holds a number. Send that byte through your decimal converter and into two displays, and the thing finally talks to a human. Press ▶ and watch it count 0, 7, 14, 21…`,
    hint: `The CPU’s o pin is a byte. Feed it to To Decimal. Wire tens → tens and units → units — and to a pair of Digit Displays so you can actually see it.`,
    inputs: [IN('cl')], outputs: [OUT('tens', 4), OUT('units', 4)],
    palette: ['BCD', 'DIGIT'],
    boards: BOARDS_CHIP, layout: LAYOUT_CHIP,
    fixtures: [{ id: 'cpu', type: 'CPU8', x: 40, y: 210, state: { prog: padProg([[OP.LDI, 0], [OP.OUT, 0], [OP.ADD, 7], [OP.JMP, 1]]) } }],
    prewired: [['cl', 'fx_cpu.cl']],
    tests: {
      kind: 'seq',
      steps: tickSteps([
        { expect: { tens: 0, units: 0 }, note: 'power on' },
        { expect: { tens: 0, units: 0 }, note: 'LDI 0' },
        { expect: { tens: 0, units: 0 }, note: 'OUT — showing 0' },
        { expect: { tens: 0, units: 0 }, note: 'ADD 7' },
        { expect: { tens: 0, units: 0 }, note: 'JMP' },
        { expect: { tens: 0, units: 7 }, note: 'OUT — showing 7' },
        { expect: { tens: 0, units: 7 } },
        { expect: { tens: 0, units: 7 } },
        { expect: { tens: 1, units: 4 }, note: 'OUT — showing 14' },
        { expect: { tens: 1, units: 4 } },
        { expect: { tens: 1, units: 4 } },
        { expect: { tens: 2, units: 1 }, note: 'OUT — showing 21' },
      ]),
    },
    solution: {
      parts: { bc: ['BCD', 480, 250], d1: ['DIGIT', 600, 60], d2: ['DIGIT', 690, 60] },
      wires: [
        ['fx_cpu.o', 'bc.n'],
        ['bc.tens', 'tens'], ['bc.units', 'units'],
        ['bc.tens', 'd1.n'], ['bc.units', 'd2.n'],
      ],
    },
  },

  // ═══ Chapter 18 — Writing Software ═══
  // These levels ship fully wired. The puzzle is the program, not the circuit:
  // select the CPU, tap Program, and write it. Par is measured in lines of code.
  {
    id: 'sw_count', chapter: 'c18', name: 'Your First Program',
    blurb: 'The wiring is done. Write a program that makes the output count 1, 2, 3, 4, 5 — and keep going.',
    lesson: `Everything up to here was hardware. This is the other half of computing. The board is already wired — a computer, a clock, a lamp on its output register — and now the puzzle is the <b>program</b>. Select the CPU and tap <b>Program</b>. Four instructions will do: put 0 in the accumulator, add one, show it, and jump back to the adding. Press ▶ and watch your own machine run your own code.`,
    hint: `Line 0: LDI 0. Line 1: INC. Line 2: OUT. Line 3: JMP 1. The jump goes back to line 1, not line 0 — otherwise you would reset to zero every time round.`,
    inputs: [IN('cl')], outputs: [OUT('out', 8)],
    palette: [],
    boards: BOARDS_CHIP, layout: LAYOUT_CHIP,
    fixtures: [{ id: 'cpu', type: 'CPU8', x: 40, y: 210, state: { prog: padProg([]) } }],
    prewired: [['cl', 'fx_cpu.cl'], ['fx_cpu.o', 'out']],
    tests: { kind: 'program', ticks: 48, expectSeq: [1, 2, 3, 4, 5, 6, 7, 8] },
    solution: { parts: {}, wires: [], program: [[OP.LDI, 0], [OP.INC, 0], [OP.OUT, 0], [OP.JMP, 1]] },
  },
  {
    id: 'sw_down', chapter: 'c18', name: 'Blast Off',
    blurb: 'Count down from 10 to 0 — then stop. Once it reaches zero it must stay there.',
    lesson: `A loop that never ends is easy. A loop that <i>knows when to stop</i> needs a decision, and your machine has exactly one: <b>JZ</b>, which jumps only when the accumulator is zero. Every while-loop, every for-loop and every “stop here” in every language you will ever use comes down to a conditional jump like this one. To halt, jump a line to itself: the machine keeps ticking but never moves on.`,
    hint: `LDI 10 · OUT · JZ (to the halt line) · DEC · JMP back to the OUT · and the halt line itself: a JMP to its own line number.`,
    inputs: [IN('cl')], outputs: [OUT('out', 8)],
    palette: [],
    boards: BOARDS_CHIP, layout: LAYOUT_CHIP,
    fixtures: [{ id: 'cpu', type: 'CPU8', x: 40, y: 210, state: { prog: padProg([]) } }],
    prewired: [['cl', 'fx_cpu.cl'], ['fx_cpu.o', 'out']],
    tests: { kind: 'program', ticks: 90, expectSeq: [10, 9, 8, 7, 6, 5, 4, 3, 2, 1, 0] },
    solution: {
      parts: {}, wires: [],
      program: [[OP.LDI, 10], [OP.OUT, 0], [OP.JZ, 5], [OP.DEC, 0], [OP.JMP, 1], [OP.JMP, 5]],
    },
  },
  {
    id: 'sw_fib', chapter: 'c18', name: 'Rabbits',
    blurb: 'Output the Fibonacci numbers: 1, 2, 3, 5, 8, 13, 21, 34 … each one the sum of the two before it.',
    lesson: `Now you need <b>variables</b>. ADD only adds a number written in the instruction, so to add two numbers that both keep changing you use the RAM: <b>STA</b> puts the accumulator into a memory word, <b>LDA</b> gets it back, and <b>ADDM</b> adds a memory word to the accumulator. Three words of RAM are enough: the two numbers and a spare. That is exactly how you would write this in any language — just with less comfort.`,
    hint: `Keep a in word 0 and b in word 1. Each time round: LDA 0 and OUT to show a; ADDM 1 and STA 2 to work out a + b into word 2; LDA 0 and STA 1 to copy a into b; LDA 2 and STA 0 to copy word 2 into a; JMP back.`,
    inputs: [IN('cl')], outputs: [OUT('out', 8)],
    palette: [],
    boards: BOARDS_CHIP, layout: LAYOUT_CHIP,
    fixtures: [{ id: 'cpu', type: 'CPU8', x: 40, y: 210, state: { prog: padProg([]) } }],
    prewired: [['cl', 'fx_cpu.cl'], ['fx_cpu.o', 'out']],
    tests: { kind: 'program', ticks: 200, expectSeq: [1, 2, 3, 5, 8, 13, 21, 34, 55, 89] },
    solution: {
      parts: {}, wires: [],
      program: [
        [OP.LDI, 1], [OP.STA, 0],
        [OP.LDI, 1], [OP.STA, 1],
        [OP.LDA, 0], [OP.OUT, 0],
        [0, (5 << 4) | 1],              // ADDM 1  — a + b
        [OP.STA, 2],
        [OP.LDA, 0], [OP.STA, 1],       // b = a
        [OP.LDA, 2], [OP.STA, 0],       // a = t
        [OP.JMP, 4],
      ],
    },
  },
  {
    id: 'sw_call', chapter: 'c18', name: 'Write It Once',
    blurb: 'Output 3, 6, 12, 24, 48, 96, 192 — doubling every time — using a subroutine to do the doubling.',
    lesson: `The last idea. You could write this out longhand, and it would fit — just. But a <b>subroutine</b> lets you write “double it” once and use it as often as you like: <b>CALL</b> jumps to it and remembers where you were, <b>RET</b> comes back. That is a function. You built the stack that makes it possible two chapters ago; now you are using it as a programmer instead of an engineer.
      <p class="spec-note">Par is measured in lines of code here — the shortest program wins.</p>`,
    hint: `Put SHL then RET at the end of the program: that is your “double it” routine. The main loop is LDI 3, then OUT, CALL the routine, JMP back to the OUT.`,
    inputs: [IN('cl')], outputs: [OUT('out', 8)],
    palette: [],
    boards: BOARDS_CHIP, layout: LAYOUT_CHIP,
    fixtures: [{ id: 'cpu', type: 'CPU8', x: 40, y: 210, state: { prog: padProg([]) } }],
    prewired: [['cl', 'fx_cpu.cl'], ['fx_cpu.o', 'out']],
    tests: { kind: 'program', ticks: 140, expectSeq: [3, 6, 12, 24, 48, 96, 192] },
    solution: {
      parts: {}, wires: [],
      program: [
        [OP.LDI, 3],
        [OP.OUT, 0],
        [0, (1 << 4) | 6],              // CALL 6 — double it
        [OP.JMP, 1],
        [0, 0], [0, 0],
        [OP.SHL, 0],                    // the subroutine
        [0, (2 << 4)],                  // RET
      ],
    },
  },
  // ═══ Chapter 19 — Everything on the Bus ═══
  {
    id: 'busdrv4', chapter: 'c19', name: 'Four Lanes, One Switch',
    blurb: 'A 4-bit bus driver: put d on the bus while en is 1, and let go of all four lanes when it is 0.',
    lesson: `A bus driver is just four of the switches you built, sharing one enable. The only new idea is in the Bundle: when every lane has let go, the bundle has let go too — it does not turn into 0000. That difference is the whole difference between “nobody is talking” and “somebody said zero”.`,
    hint: `Split d. One Bus Driver (1-bit) per lane, all sharing en. Bundle the four outputs → y.`,
    unlocks: 'BUSDRV4',
    inputs: [IN('en'), IN('d', 4)], outputs: [OUT('y', 4)],
    palette: ['TRIBUF', 'SPLIT4', 'MERGE4'],
    tests: { kind: 'combo', expect: e => ({ y: e.en ? e.d : 'Z' }) },
    samples: [{ en: 1, d: 9 }, { en: 0, d: 9 }],
    solution: {
      parts: { sp: ['SPLIT4', 176, 120], t3: ['TRIBUF', 320, 40], t2: ['TRIBUF', 320, 140], t1: ['TRIBUF', 320, 240], t0: ['TRIBUF', 320, 340], mg: ['MERGE4', 480, 160] },
      wires: [
        ['d', 'sp.a'],
        ['en', 't3.en'], ['sp.b3', 't3.x'], ['t3.y', 'mg.b3'],
        ['en', 't2.en'], ['sp.b2', 't2.x'], ['t2.y', 'mg.b2'],
        ['en', 't1.en'], ['sp.b1', 't1.x'], ['t1.y', 'mg.b1'],
        ['en', 't0.en'], ['sp.b0', 't0.x'], ['t0.y', 'mg.b0'],
        ['mg.a', 'y'],
      ],
    },
  },
  {
    id: 'busdrv8', chapter: 'c19', name: 'A Byte on the Bus',
    blurb: 'The octal bus transceiver: a whole byte onto the bus, or nothing at all.',
    lesson: `Two nibbles make a byte, one more time. This part is a real chip, the 74LS245 — the one Ben Eater puts next to every register, because on a bus machine nothing may speak unless it has one of these in front of it.`,
    hint: `Split Byte d. Two 4-bit Bus Drivers sharing en. Bundle Byte → y.`,
    unlocks: 'BUSDRV8',
    inputs: [IN('en'), IN('d', 8)], outputs: [OUT('y', 8)],
    palette: ['BUSDRV4', 'SPLIT84', 'MERGE84'],
    tests: { kind: 'combo', expect: e => ({ y: e.en ? e.d : 'Z' }) },
    samples: [{ en: 1, d: 200 }, { en: 0, d: 200 }],
    solution: {
      parts: { sp: ['SPLIT84', 176, 120], dh: ['BUSDRV4', 320, 60], dl: ['BUSDRV4', 320, 200], mg: ['MERGE84', 480, 130] },
      wires: [
        ['d', 'sp.a'],
        ['en', 'dh.en'], ['sp.hi', 'dh.d'], ['dh.y', 'mg.hi'],
        ['en', 'dl.en'], ['sp.lo', 'dl.d'], ['dl.y', 'mg.lo'],
        ['mg.a', 'y'],
      ],
    },
  },
  {
    id: 'decode_bus', chapter: 'c19', name: 'Who Talks, Who Listens',
    blurb: 'Turn Decoder IV’s controls into bus controls: for every opcode, exactly one “out” line says who drives the bus, and the “in” lines say who loads from it.',
    lesson: `Here is the idea that makes a bus work: <b>every instruction is one transfer</b> — somebody talks, somebody listens. LDI: the instruction talks, A listens. ADD: the ALU talks, A listens. OUT: A talks, the output listens. STA: A talks, the RAM listens. LDA: the RAM talks, A listens. Ben names the talking lines IO, EO, AO and RO, and the listening lines AI, OI, RI and J. Your Decoder IV already knows the listeners; this level works out the talkers from its controls. The golden rule: at most one talker at a time. Two talkers is a short circuit, not a wrong answer.`,
    hint: `IO = Or(imm, jmp, jz). EO = And(st_a, Not imm, Not mem). AO = Or(st_o, st_m). RO = mem. The listeners and the ALU bits pass straight through from Decoder IV.`,
    unlocks: 'DECODE_BUS',
    inputs: [IN('op', 4)],
    outputs: [OUT('IO'), OUT('EO'), OUT('AO'), OUT('RO'), OUT('AI'), OUT('OI'), OUT('RI'), OUT('J'), OUT('JZ'),
              OUT('lg'), OUT('o1'), OUT('o0'), OUT('one'), OUT('dup')],
    palette: ['DECODE4', 'NOT', 'AND', 'OR'],
    tests: {
      kind: 'combo', expect: e => {
        const op = e.op;
        const lg = op >= 9 && op <= 12 ? 1 : 0, imm = op === 1 ? 1 : 0, mem = op === 7 ? 1 : 0;
        const stA = (op >= 1 && op <= 3) || mem || lg || op >= 13 ? 1 : 0;
        const stO = op === 4 ? 1 : 0, stM = op === 8 ? 1 : 0, jmp = op === 5 ? 1 : 0, jz = op === 6 ? 1 : 0;
        return { IO: imm | jmp | jz, EO: stA & (imm ^ 1) & (mem ^ 1), AO: stO | stM, RO: mem,
          AI: stA, OI: stO, RI: stM, J: jmp, JZ: jz, lg,
          o1: op === 11 || op === 12 ? 1 : 0, o0: op === 3 || op === 10 || op === 12 || op === 14 ? 1 : 0,
          one: op === 13 || op === 14 ? 1 : 0, dup: op === 15 ? 1 : 0 };
      },
    },
    solution: {
      parts: {
        dec4: ['DECODE4', 176, 32],
        io1: ['OR', 448, 80], io: ['OR', 576, 100], ao: ['OR', 448, 200],
        nimm: ['NOT', 320, 380], nmem: ['NOT', 320, 460], e1: ['AND', 448, 400], eo: ['AND', 576, 420],
      },
      wires: [
        ['op', 'dec4.op'],
        ['dec4.imm', 'io1.a'], ['dec4.jmp', 'io1.b'], ['io1.y', 'io.a'], ['dec4.jz', 'io.b'], ['io.y', 'IO'],
        ['dec4.imm', 'nimm.a'], ['dec4.mem', 'nmem.a'],
        ['dec4.st_a', 'e1.a'], ['nimm.y', 'e1.b'], ['e1.y', 'eo.a'], ['nmem.y', 'eo.b'], ['eo.y', 'EO'],
        ['dec4.st_o', 'ao.a'], ['dec4.st_m', 'ao.b'], ['ao.y', 'AO'],
        ['dec4.mem', 'RO'], ['dec4.st_a', 'AI'], ['dec4.st_o', 'OI'], ['dec4.st_m', 'RI'],
        ['dec4.jmp', 'J'], ['dec4.jz', 'JZ'],
        ['dec4.lg', 'lg'], ['dec4.o1', 'o1'], ['dec4.o0', 'o0'], ['dec4.one', 'one'], ['dec4.dup', 'dup'],
      ],
    },
  },
  {
    id: 'cpu_bus', chapter: 'c19', name: 'Everything on the Bus',
    blurb: 'The Byte Machine, rebuilt Ben Eater’s way: one shared bus, four drivers that take turns on it, and registers that listen.',
    lesson: `No more private wires from the ALU to A, from A to the output, from the RAM to A. There is <b>one bus</b>. Four modules can talk onto it — the instruction’s argument, the ALU, register A and the RAM — each behind a bus driver, and Bus Control switches on one at a time. Everyone who needs a byte listens to the bus and loads from it when its “in” line says so. Watch the bus LEDs as it runs: every tick, exactly one value crosses. Switch two drivers on at once and the 💥 badge will tell you — that is the bus teaching you its one rule.
      <table class="truth"><thead><tr><th>instr</th><th>talks</th><th>listens</th></tr></thead><tbody>
      <tr><td>LDI</td><td>instruction (IO)</td><td>A (AI)</td></tr>
      <tr><td>ADD … SHL</td><td>ALU (EO)</td><td>A (AI)</td></tr>
      <tr><td>OUT</td><td>A (AO)</td><td>output (OI)</td></tr>
      <tr><td>STA</td><td>A (AO)</td><td>RAM (RI)</td></tr>
      <tr><td>LDA</td><td>RAM (RO)</td><td>A (AI)</td></tr>
      <tr><td>JMP / JZ</td><td>instruction (IO)</td><td>program counter (J)</td></tr>
      </tbody></table>`,
    hint: `Four Bus Drivers — d = the arg, ALU.y, A.q, RAM.q — each with its “out” line on en, and all four y outputs → the Bus’s in pin. Bus.out → A.d, O.d, RAM.d and, via Split Byte, the Counter’s d. The RAM’s address still comes straight from the argument. The ALU and its b-operand chooser are wired exactly as in Full House.`,
    inputs: [IN('cl')], outputs: [OUT('pc', 4), OUT('a', 8), OUT('o', 8)],
    palette: ['COUNT4', 'DECODE_BUS', 'JUMPCTL', 'REG8', 'ALU8', 'BUSDRV8', 'BUS8', 'MUX8', 'ZERO8', 'RAM8', 'SPLIT84', 'SPLIT4', 'MERGE4', 'MERGE84', 'ONE'],
    boards: BOARDS_BUS, layout: LAYOUT_BUS,
    fixtures: [{ id: 'rom', type: 'ROM8', x: 470, y: 60, state: { prog: CPU8_LEVEL_PROG } }],
    tests: { kind: 'seq', steps: traceSteps(CPU8_TRACE) },
    solution: {
      parts: {
        pc: ['COUNT4', 40, 220], spb: ['SPLIT84', 40, 330],
        dec: ['DECODE_BUS', 470, 240], jc: ['JUMPCTL', 610, 240],
        drvI: ['BUSDRV8', 600, 60],
        areg: ['REG8', 40, 480], drvA: ['BUSDRV8', 40, 600],
        alu: ['ALU8', 40, 800], bm1: ['MUX8', 170, 800], bm2: ['MUX8', 170, 900], drvE: ['BUSDRV8', 40, 950],
        one: ['ONE', 40, 1040], m4: ['MERGE4', 110, 1040], m8: ['MERGE84', 180, 1040], zr: ['ZERO8', 40, 1110],
        bus: ['BUS8', 335, 430],
        spa: ['SPLIT84', 470, 680], spl: ['SPLIT4', 470, 760], ram: ['RAM8', 590, 680], drvR: ['BUSDRV8', 590, 840],
        oreg: ['REG8', 470, 1020],
      },
      wires: [
        ['pc.q', 'fx_rom.ad'], ['fx_rom.op', 'dec.op'],
        // the four talkers
        ['fx_rom.arg', 'drvI.d'], ['dec.IO', 'drvI.en'], ['drvI.y', 'bus.in'],
        ['alu.y', 'drvE.d'], ['dec.EO', 'drvE.en'], ['drvE.y', 'bus.in'],
        ['areg.q', 'drvA.d'], ['dec.AO', 'drvA.en'], ['drvA.y', 'bus.in'],
        ['ram.q', 'drvR.d'], ['dec.RO', 'drvR.en'], ['drvR.y', 'bus.in'],
        // the listeners
        ['bus.out', 'areg.d'], ['dec.AI', 'areg.st'], ['cl', 'areg.cl'],
        ['bus.out', 'oreg.d'], ['dec.OI', 'oreg.st'], ['cl', 'oreg.cl'],
        ['bus.out', 'ram.d'], ['dec.RI', 'ram.st'], ['cl', 'ram.cl'],
        ['bus.out', 'spb.a'], ['spb.lo', 'pc.d'],
        // RAM is addressed by the instruction, not the bus
        ['fx_rom.arg', 'spa.a'], ['spa.lo', 'spl.a'], ['spl.b1', 'ram.a1'], ['spl.b0', 'ram.a0'],
        // ALU and its b operand, exactly as before
        ['dec.lg', 'alu.lg'], ['dec.o1', 'alu.o1'], ['dec.o0', 'alu.o0'], ['areg.q', 'alu.a'],
        ['one.y', 'm4.b0'], ['m4.a', 'm8.lo'],
        ['dec.one', 'bm1.s'], ['fx_rom.arg', 'bm1.a'], ['m8.a', 'bm1.b'],
        ['dec.dup', 'bm2.s'], ['bm1.y', 'bm2.a'], ['areg.q', 'bm2.b'], ['bm2.y', 'alu.b'],
        // jumps
        ['areg.q', 'zr.a'], ['zr.z', 'jc.z'], ['dec.J', 'jc.jmp'], ['dec.JZ', 'jc.jz'], ['jc.ld', 'pc.ld'], ['cl', 'pc.cl'],
        ['pc.q', 'pc'], ['areg.q', 'a'], ['oreg.q', 'o'],
      ],
    },
  },

  // ═══ Chapter 20 — The Microcoded Machine ═══
  {
    id: 'ram16', chapter: 'c20', name: 'Sixteen Bytes',
    blurb: 'A 16-byte RAM with a 4-bit address. Same routing trees as before — twice as deep.',
    lesson: `Ben Eater’s computer keeps its program and its data in one memory: sixteen bytes, addressed by four bits. You built the four-byte version in Four Bytes Deep; now use four of those. The top two address bits choose which of the four to talk to; the bottom two do what they did before. The same routing trees as ever, one level deeper.`,
    hint: `Split the address. b3 and b2 steer the Routers for st (a Router by b3, then one on each half by b2) and the Select-8s for q (by b2 twice, then by b3). b1 and b0 go to every RAM-8’s a1 and a0. All four share d and cl.`,
    unlocks: 'RAM16',
    inputs: [IN('addr', 4), IN('st'), IN('d', 8), IN('cl')], outputs: [OUT('q', 8)],
    palette: ['RAM8', 'DEMUX', 'MUX8', 'SPLIT4'],
    tests: {
      kind: 'seq', steps: [
        { set: { addr: 0, st: 1, d: 200, cl: 0 }, expect: { q: 0 } },
        { set: { cl: 1 }, expect: { q: 200 }, note: 'wrote 200 → byte 0' },
        { set: { cl: 0, addr: 5, d: 137 }, expect: { q: 0 } },
        { set: { cl: 1 }, expect: { q: 137 }, note: 'wrote 137 → byte 5' },
        { set: { cl: 0, addr: 14, d: 77 }, expect: { q: 0 } },
        { set: { cl: 1 }, expect: { q: 77 }, note: 'wrote 77 → byte 14' },
        { set: { cl: 0, addr: 15, d: 9 }, expect: { q: 0 } },
        { set: { cl: 1 }, expect: { q: 9 }, note: 'wrote 9 → byte 15' },
        { set: { cl: 0, st: 0, addr: 0 }, expect: { q: 200 }, note: 'byte 0 still there' },
        { set: { addr: 5 }, expect: { q: 137 } },
        { set: { addr: 14 }, expect: { q: 77 } },
      ],
    },
    solution: {
      parts: {
        sp: ['SPLIT4', 112, 224],
        d1: ['DEMUX', 256, 96], d2: ['DEMUX', 400, 48], d3: ['DEMUX', 400, 176],
        r0: ['RAM8', 560, 24], r1: ['RAM8', 560, 184], r2: ['RAM8', 560, 344], r3: ['RAM8', 560, 504],
        m1: ['MUX8', 736, 104], m2: ['MUX8', 736, 424], m3: ['MUX8', 880, 264],
      },
      wires: [
        ['addr', 'sp.a'],
        ['sp.b3', 'd1.s'], ['st', 'd1.x'], ['sp.b2', 'd2.s'], ['d1.a', 'd2.x'], ['sp.b2', 'd3.s'], ['d1.b', 'd3.x'],
        ['d2.a', 'r0.st'], ['d2.b', 'r1.st'], ['d3.a', 'r2.st'], ['d3.b', 'r3.st'],
        ...['r0', 'r1', 'r2', 'r3'].flatMap(r => [['sp.b1', `${r}.a1`], ['sp.b0', `${r}.a0`], ['d', `${r}.d`], ['cl', `${r}.cl`]]),
        ['sp.b2', 'm1.s'], ['r0.q', 'm1.a'], ['r1.q', 'm1.b'],
        ['sp.b2', 'm2.s'], ['r2.q', 'm2.a'], ['r3.q', 'm2.b'],
        ['sp.b3', 'm3.s'], ['m1.y', 'm3.a'], ['m2.y', 'm3.b'],
        ['m3.y', 'q'],
      ],
    },
  },
  {
    id: 'step', chapter: 'c20', name: 'Step by Step',
    blurb: 'The step counter: every clock tick move to the next of T0, T1, T2, T3, T4, then back to T0. Output the count and one line per step.',
    lesson: `A microcoded machine takes several ticks to do one instruction, so something has to know which tick this is. The <b>step counter</b> is a counter that goes T0, T1, T2, T3, T4 and then starts again — plus a decoder that lights one line at a time, so the microcode can ask “is it T2?” with a single wire. Press ▶ and watch the lit line walk along.`,
    hint: `A Counter whose ld is its own bit 2: the moment it reaches 4 (100), the next tick loads 0 (d unconnected reads 0). One-hot lines: T4 is bit 2; T0 to T3 are Not(bit 2) And each of the four patterns of bits 1 and 0.`,
    unlocks: 'STEP',
    inputs: [IN('cl')], outputs: [OUT('t', 4), OUT('T0'), OUT('T1'), OUT('T2'), OUT('T3'), OUT('T4')],
    palette: ['COUNT4', 'SPLIT4', 'NOT', 'AND', 'DEMUX', 'ONE'],
    tests: {
      kind: 'seq', steps: tickSteps([
        { expect: { t: 0, T0: 1, T1: 0, T4: 0 }, note: 'T0' },
        { expect: { t: 1, T0: 0, T1: 1 }, note: 'T1' },
        { expect: { t: 2, T2: 1, T1: 0 }, note: 'T2' },
        { expect: { t: 3, T3: 1, T2: 0 }, note: 'T3' },
        { expect: { t: 4, T4: 1, T3: 0 }, note: 'T4' },
        { expect: { t: 0, T0: 1, T4: 0 }, note: 'back to T0' },
        { expect: { t: 1, T1: 1 } },
      ]),
    },
    solution: {
      parts: {
        cnt: ['COUNT4', 176, 64], sp: ['SPLIT4', 352, 88],
        n2: ['NOT', 496, 40], n1: ['NOT', 496, 120], n0: ['NOT', 496, 200],
        p00: ['AND', 640, 40], p01: ['AND', 640, 140], p10: ['AND', 640, 240], p11: ['AND', 640, 340],
        t0: ['AND', 784, 40], t1: ['AND', 784, 140], t2: ['AND', 784, 240], t3: ['AND', 784, 340],
      },
      wires: [
        ['cl', 'cnt.cl'], ['cnt.q', 'sp.a'], ['sp.b2', 'cnt.ld'], ['cnt.q', 't'],
        ['sp.b2', 'n2.a'], ['sp.b1', 'n1.a'], ['sp.b0', 'n0.a'],
        ['n1.y', 'p00.a'], ['n0.y', 'p00.b'], ['n1.y', 'p01.a'], ['sp.b0', 'p01.b'],
        ['sp.b1', 'p10.a'], ['n0.y', 'p10.b'], ['sp.b1', 'p11.a'], ['sp.b0', 'p11.b'],
        ['n2.y', 't0.a'], ['p00.y', 't0.b'], ['n2.y', 't1.a'], ['p01.y', 't1.b'],
        ['n2.y', 't2.a'], ['p10.y', 't2.b'], ['n2.y', 't3.a'], ['p11.y', 't3.b'],
        ['t0.y', 'T0'], ['t1.y', 'T1'], ['t2.y', 'T2'], ['t3.y', 'T3'], ['sp.b2', 'T4'],
      ],
    },
  },
  {
    id: 'pc4', chapter: 'c20', name: 'Count Only When Told',
    blurb: 'A program counter that sits still unless ce is 1 — and jumps to d when j is 1.',
    lesson: `In your earlier machines the counter moved on every clock tick. Now an instruction takes five ticks, so the counter must move only once — during the fetch step that says so — and sit still the rest of the time. Your Counter never stops on its own, but it will happily load its own value back, which looks exactly like standing still.`,
    hint: `ld = Or(Not ce, j). What it loads: Select-4 (s = j): a = the counter’s own q, b = d. So a hold is “load what you already have”, and a jump loads d.`,
    unlocks: 'PC4',
    inputs: [IN('ce'), IN('j'), IN('d', 4), IN('cl')], outputs: [OUT('q', 4)],
    palette: ['COUNT4', 'MUX4', 'NOT', 'OR'],
    tests: {
      kind: 'seq', steps: [
        { set: { ce: 1, j: 0, d: 0, cl: 0 }, expect: { q: 0 } },
        { set: { cl: 1 }, expect: { q: 1 }, note: 'ce=1: count' },
        { set: { cl: 0 }, expect: { q: 1 } },
        { set: { cl: 1 }, expect: { q: 2 } },
        { set: { cl: 0, ce: 0 }, expect: { q: 2 } },
        { set: { cl: 1 }, expect: { q: 2 }, note: 'ce=0: hold' },
        { set: { cl: 0, j: 1, d: 9 }, expect: { q: 2 } },
        { set: { cl: 1 }, expect: { q: 9 }, note: 'j=1: jump' },
        { set: { cl: 0, j: 0, ce: 1 }, expect: { q: 9 } },
        { set: { cl: 1 }, expect: { q: 10 }, note: 'counting on' },
      ],
    },
    solution: {
      parts: { nce: ['NOT', 176, 96], ld: ['OR', 320, 128], mx: ['MUX4', 320, 240], cnt: ['COUNT4', 496, 160] },
      wires: [
        ['ce', 'nce.a'], ['nce.y', 'ld.a'], ['j', 'ld.b'], ['ld.y', 'cnt.ld'],
        ['j', 'mx.s'], ['cnt.q', 'mx.a'], ['d', 'mx.b'], ['mx.y', 'cnt.d'],
        ['cl', 'cnt.cl'], ['cnt.q', 'q'],
      ],
    },
  },
  {
    id: 'ucode', chapter: 'c20', name: 'Write the Microcode',
    blurb: 'The whole SAP-1 is wired. Its microcode ROM is blank. Fill in the table so the program in RAM runs: load 28, add 14, show 42, halt.',
    lesson: `Every instruction is now a little program of its own. The step counter ticks T0 to T4, and for each pair (instruction, step) the microcode ROM says which control lines are on. The first two steps are the same for everyone — <b>fetch</b>: at T0 the counter goes on the bus and the address register takes it (CO, MI); at T1 that byte of RAM goes on the bus, the instruction register takes it, and the counter steps on (RO, II, CE). After that each instruction does its own thing. LDA: its operand to the address register (IO, MI), then RAM to A (RO, AI). ADD: the same, but into B (RO, BI), then ALU to A (EO, AI). OUT: A to the output (AO, OI). HLT: stop the clock. Select the ROM, tap Microcode, and fill in the cells; par is the number of cells you use.`,
    hint: `Press “Fetch cycle only” to fill T0 and T1 for every row. Then: LDA T2 = IO MI, T3 = RO AI · ADD T2 = IO MI, T3 = RO BI, T4 = EO AI · OUT T2 = AO OI · HLT T2 = HLT.`,
    cost: 'ucode',
    inputs: [IN('cl')], outputs: [OUT('o', 8), OUT('a', 8), OUT('pc', 4), OUT('step', 4)],
    palette: [],
    boards: BOARDS_SAP, layout: LAYOUT_SAP,
    fixtures: sapFixtures(SAP_PROG_42, emptyUcode()),
    prewired: [...SAP_DATAPATH, ...SAP_CONTROL],
    tests: { kind: 'program', ticks: 40, expectFinal: 42, note: 'LDA 14 · ADD 15 · OUT · HLT with 28 and 14 in memory should end with 42 on the output and the clock halted.' },
    solution: { parts: {}, wires: [], ucode: BEN_UCODE },
  },
  {
    id: 'ctlword', chapter: 'c20', name: 'Hooking Up the Control Word',
    blurb: 'The microcode is written and the datapath is built. Sixteen control lines leave the ROM; fifteen have a home on this machine — wire each one to the module it commands.',
    lesson: `This is the episode where Ben finally connects the EEPROMs to everything and the machine comes alive. Each control line has exactly one home: the “in” lines go to a register’s store pin, the “out” lines to a bus driver’s enable, CE and J to the program counter, SU to the ALU, and HLT to the clock gate. Get one wrong and you will see the bus carry the wrong byte, or two drivers fight. FI has nowhere to go yet — it waits for the flags register in the next chapter. Press ▶ when it is wired and watch it count.`,
    hint: 'MI→MAR.st · RI→RAM.st · RO→RAM driver en · IO→instruction driver en · II→IR.st · AI→A.st · AO→A driver en · EO→ALU driver en · SU→ALU o0 · BI→B.st · OI→Out.st · CE→PC.ce · CO→PC driver en · J→PC.j · HLT→the Not feeding the clock And.',
    inputs: [IN('cl')], outputs: [OUT('o', 8), OUT('a', 8), OUT('pc', 4), OUT('step', 4)],
    palette: [],
    boards: BOARDS_SAP, layout: LAYOUT_SAP,
    fixtures: sapFixtures(SAP_PROG_LOOP, BEN_UCODE.map(r => [...r])),
    prewired: SAP_DATAPATH,
    tests: { kind: 'program', ticks: 150, expectSeq: [7, 12, 17, 22, 27, 32], note: 'the loop stores 5, loads 12, subtracts, then keeps adding 5' },
    solution: { parts: {}, wires: SAP_CONTROL },
  },

  // ═══ Chapter 22 — The Decimal Display ═══
  {
    id: 'hundreds', chapter: 'c22', name: 'Hundreds, Tens and Units',
    blurb: 'Split a whole byte, 0 to 255, into three decimal digits. 156 comes out as 1, 5 and 6.',
    lesson: `Tens and Units stopped at 99; a byte goes up to 255. The trick is the one a shopkeeper uses: take away a hundred while you can, and count how many times you did it. Adding 156 to a byte is the same as taking 100 away (156 + 100 = 256, which wraps to nothing), and the adder’s carry-out tells you whether there was a hundred to take. Do it twice, count the carries, and what is left is a number your To Decimal already knows how to split.`,
    hint: 'Build the constant 156 (1001 1100) from Bundles and an Always-1. Adder: n + 156 → carry c1 means n ≥ 100; Select-8 keeps n or the sum. Repeat for c2 (n ≥ 200). Hundreds = Bundle(b1 = c2, b0 = c1 Xor c2). To Decimal on what remains.',
    unlocks: 'BCD3',
    inputs: [IN('n', 8)], outputs: [OUT('h', 4), OUT('t', 4), OUT('u', 4)],
    palette: ['ADD8', 'MUX8', 'BCD', 'XOR', 'MERGE4', 'MERGE84', 'ONE', 'SPLIT84'],
    tests: { kind: 'combo', expect: e => ({ h: Math.floor(e.n / 100), t: Math.floor(e.n / 10) % 10, u: e.n % 10 }) },
    samples: [{ n: 42 }, { n: 156 }, { n: 200 }, { n: 255 }],
    solution: {
      parts: {
        one: ['ONE', 96, 320], khi: ['MERGE4', 224, 280], klo: ['MERGE4', 224, 380], k: ['MERGE84', 352, 330],
        a1: ['ADD8', 480, 40], m1: ['MUX8', 640, 80], a2: ['ADD8', 800, 40], m2: ['MUX8', 960, 80],
        bc: ['BCD', 1120, 120], hx: ['XOR', 960, 280], hm: ['MERGE4', 1120, 280],
      },
      wires: [
        ['one.y', 'khi.b3'], ['one.y', 'khi.b0'], ['one.y', 'klo.b3'], ['one.y', 'klo.b2'], ['khi.a', 'k.hi'], ['klo.a', 'k.lo'],
        ['n', 'a1.a'], ['k.a', 'a1.b'], ['a1.co', 'm1.s'], ['n', 'm1.a'], ['a1.s', 'm1.b'],
        ['m1.y', 'a2.a'], ['k.a', 'a2.b'], ['a2.co', 'm2.s'], ['m1.y', 'm2.a'], ['a2.s', 'm2.b'],
        ['m2.y', 'bc.n'], ['bc.tens', 't'], ['bc.units', 'u'],
        ['a1.co', 'hx.a'], ['a2.co', 'hx.b'], ['a2.co', 'hm.b1'], ['hx.y', 'hm.b0'], ['hm.a', 'h'],
      ],
    },
  },
  {
    id: 'segrom', chapter: 'c22', name: 'Burn the Segment Table',
    blurb: 'A bare seven-segment display has no decoder — so burn one into an EEPROM. For each code 0 to 9, light the segments that draw that digit; make 10 a minus sign.',
    lesson: `A bare seven-segment display has no decoder inside: seven wires, one per segment, and it lights exactly what you send. Ben does not use a decoder chip; he programs an EEPROM so that each address holds the pattern for one digit. Sixteen entries are enough. The segments are named a to g — a is the top bar, then b, c, d, e, f clockwise, with g in the middle — and each is one bit of the output. Place the ROM, wire it between n and seg, hang a Seven Segments off it so you can see what you are doing, then select the ROM and tap <b>Burn</b>.`,
    hint: `Select the Segment ROM, tap Burn, then tap segments. 0 is everything but the middle; 1 is the two on the right; 8 is everything; the minus sign (code 10) is the middle alone. Check each against the display as you go.`,
    unlocks: 'SEGROM',
    inputs: [IN('n', 4)], outputs: [OUT('seg', 8)],
    palette: ['SEGROM', 'SEG7'],
    tests: { kind: 'combo', cases: Array.from({ length: 11 }, (_, n) => ({ n })), expect: e => ({ seg: SEG_TABLE[e.n] }) },
    samples: [{ n: 0 }, { n: 4 }, { n: 8 }, { n: 10 }],
    solution: {
      parts: { rom: ['SEGROM', 224, 64], d: ['SEG7', 432, 40] },
      wires: [['n', 'rom.n'], ['rom.seg', 'seg'], ['rom.seg', 'd.seg']],
      table: SEG_TABLE,
    },
  },
  {
    id: 'segmux', chapter: 'c22', name: 'One Digit at a Time',
    blurb: 'Four displays, one set of segment wires. On each clock tick move to the next digit — units, tens, hundreds, sign — putting its code on n and its number on d.',
    lesson: `Four displays would need twenty-eight segment wires and four ROMs. Ben uses one of each and takes turns: a counter picks a digit, a chooser puts that digit’s code on the ROM, and only the display with that number is switched on. Cycle fast enough and your eye cannot tell. The sign digit is a code too: 10 draws a minus, 15 draws nothing — so build its nibble from neg: 1 0 1 0 when negative, 1 1 1 1 when not.`,
    hint: 'A Counter on cl; its q is d. Split q: bit 0 and bit 1 steer three Select-4s — (u, t) and (h, sign) by bit 0, then between those by bit 1. Sign nibble: Bundle(b3 = Always-1, b2 = Not neg, b1 = Always-1, b0 = Not neg).',
    unlocks: 'DIGITMUX',
    inputs: [IN('h', 4), IN('t', 4), IN('u', 4), IN('neg'), IN('cl')], outputs: [OUT('n', 4), OUT('d', 4)],
    palette: ['COUNT4', 'SPLIT4', 'MUX4', 'MERGE4', 'NOT', 'ONE'],
    tests: {
      kind: 'seq', steps: [
        { set: { h: 1, t: 4, u: 2, neg: 1, cl: 0 }, expect: { n: 2, d: 0 }, note: 'digit 0: units' },
        { set: { cl: 1 }, expect: { n: 4, d: 1 }, note: 'digit 1: tens' },
        { set: { cl: 0 }, expect: { n: 4, d: 1 } },
        { set: { cl: 1 }, expect: { n: 1, d: 2 }, note: 'digit 2: hundreds' },
        { set: { cl: 0 }, expect: { n: 1, d: 2 } },
        { set: { cl: 1 }, expect: { n: 10, d: 3 }, note: 'digit 3: the sign — code 10 is a minus' },
        { set: { cl: 0 }, expect: { n: 10, d: 3 } },
        { set: { cl: 1 }, expect: { n: 2, d: 4 }, note: 'round again (the display only reads the bottom two bits of d)' },
        { set: { cl: 0, neg: 0, u: 9 }, expect: { n: 9, d: 4 } },
        { set: { cl: 1 }, expect: { n: 4, d: 5 } },
        { set: { cl: 0 }, expect: { n: 4, d: 5 } },
        { set: { cl: 1 }, expect: { n: 1, d: 6 } },
        { set: { cl: 0 }, expect: { n: 1, d: 6 } },
        { set: { cl: 1 }, expect: { n: 15, d: 7 }, note: 'not negative: the sign digit is blank, code 15' },
      ],
    },
    solution: {
      parts: {
        cnt: ['COUNT4', 160, 400], sp: ['SPLIT4', 320, 400], one: ['ONE', 160, 520], nn: ['NOT', 160, 600], sg: ['MERGE4', 320, 540],
        m0: ['MUX4', 480, 40], m1: ['MUX4', 480, 200], m2: ['MUX4', 640, 120],
      },
      wires: [
        ['cl', 'cnt.cl'], ['cnt.q', 'd'], ['cnt.q', 'sp.a'],
        ['neg', 'nn.a'], ['one.y', 'sg.b3'], ['nn.y', 'sg.b2'], ['one.y', 'sg.b1'], ['nn.y', 'sg.b0'],
        ['sp.b0', 'm0.s'], ['u', 'm0.a'], ['t', 'm0.b'],
        ['sp.b0', 'm1.s'], ['h', 'm1.a'], ['sg.a', 'm1.b'],
        ['sp.b1', 'm2.s'], ['m0.y', 'm2.a'], ['m1.y', 'm2.b'], ['m2.y', 'n'],
      ],
    },
  },
  {
    id: 'disp4', chapter: 'c22', name: 'Decimal, At Last',
    blurb: 'The display board is on the bench: its own clock, the burned ROM, four digits. Build the rest: signed or not (the sgn switch), three decimal digits, the scanner. The program computes 5 − 12.',
    lesson: `This is the last board of Ben Eater’s computer, and the first time it can talk to you in decimal. The output register feeds the display chain. Sign & Size reads the byte as two’s complement, and the sgn switch says whether you want that or the raw value (Ben uses a jumper on the EEPROM’s top address line for this). Then hundreds, tens and units; the scanner walks the four digits on the 555 that lives on this board; the ROM turns each code into segments; the four displays share the wires. Ben shows leading zeros, so a signed −7 reads −007. Once it works, load the Fibonacci preset into the RAM and press ▶.`,
    hint: `Step 1: output q → Sign & Size n, and → Select-8 a. Step 2: Select-8: s = sgn, b = Sign & Size’s mag; its y → To Decimal (3 digits). Step 3: And(sgn, Sign & Size’s neg) → the scanner’s neg. Step 4: h, t, u → the scanner’s h, t, u; the Clock’s c → the scanner’s cl. Step 5: scanner n → ROM n; ROM seg → display seg; scanner d → display d.`,
    ...SAP_IO_D,
    palette: ['ABS8', 'MUX8', 'AND', 'BCD3', 'DIGITMUX'],
    boards: BOARDS_SAPD, layout: LAYOUT_SAPD,
    fixtures: [...sapFixtures(sapBytes([[SAP.LDA, 14], [SAP.SUB, 15], [SAP.OUT, 0], [SAP.HLT, 0]], { 14: 5, 15: 12 }), BEN_UCODE_FLAGS.map(r => [...r]), true), ...SAP_DISPLAY_FIXTURES],
    prewired: [...SAP_DATAPATH, ...SAP_CONTROL, ...SAP_FLAGWIRES, ...SAP_FLAGLAMPS],
    tests: {
      kind: 'program', ticks: 40, runs: [
        { inputs: { sgn: 0 }, expectShown: '249', note: '5 − 12 wraps round to 249 when the byte is read unsigned' },
        { inputs: { sgn: 1 }, expectShown: '-007', note: 'in signed mode the same byte reads −7 (Ben shows the leading zeros)' },
      ],
    },
    solution: {
      parts: { abs: ['ABS8', 830, 720], mx: ['MUX8', 960, 700], an: ['AND', 1080, 780], bcd: ['BCD3', 830, 860], sc: ['DIGITMUX', 960, 860] },
      wires: [
        ['fx_oreg.q', 'abs.n'], ['fx_oreg.q', 'mx.a'], ['abs.mag', 'mx.b'], ['sgn', 'mx.s'],
        ['abs.neg', 'an.a'], ['sgn', 'an.b'],
        ['mx.y', 'bcd.n'], ['bcd.h', 'sc.h'], ['bcd.t', 'sc.t'], ['bcd.u', 'sc.u'], ['an.y', 'sc.neg'], ['fx_clk.c', 'sc.cl'],
        ['sc.n', 'fx_rom.n'], ['fx_rom.seg', 'fx_disp.seg'], ['sc.d', 'fx_disp.d'],
      ],
    },
  },

  // ═══ Chapter 21 — Making Decisions ═══
  {
    id: 'flags', chapter: 'c21', name: 'Carry and Zero',
    blurb: 'The flags register: on a clock tick with fi=1, remember the ALU’s carry (c) and zero (z) lines as cf and zf. Otherwise hold them.',
    lesson: `The ALU is pure logic: its carry and zero lines describe whatever is on its inputs <i>right now</i>. The moment A takes the sum, the ALU is already working out something new — so if a later instruction wants to ask “did that overflow?” or “was that zero?”, somebody has to have written the answer down. The <b>flags register</b> captures both lines at the very instant A captures the sum, and holds them until the next ADD or SUB. Two bits, one store wire: you have built this shape before.`,
    hint: `Two Memory Bits sharing fi as their st and cl as their clock: one with c on d (its q → cf), one with z on d (its q → zf).`,
    unlocks: 'FLAGS',
    inputs: [IN('c'), IN('z'), IN('fi'), IN('cl')], outputs: [OUT('cf'), OUT('zf')],
    palette: ['REGBIT', 'DFF', 'AND', 'MUX'],
    tests: {
      kind: 'seq', steps: [
        { set: { c: 1, z: 0, fi: 1, cl: 0 }, expect: { cf: 0, zf: 0 } },
        { set: { cl: 1 }, expect: { cf: 1, zf: 0 }, note: 'fi=1: captured the carry' },
        { set: { cl: 0, c: 0, z: 1, fi: 0 }, expect: { cf: 1, zf: 0 } },
        { set: { cl: 1 }, expect: { cf: 1, zf: 0 }, note: 'fi=0: the ALU moved on, the flags did not' },
        { set: { cl: 0, fi: 1 }, expect: { cf: 1, zf: 0 } },
        { set: { cl: 1 }, expect: { cf: 0, zf: 1 }, note: 'captured again' },
        { set: { cl: 0, c: 1, z: 0, fi: 0 }, expect: { cf: 0, zf: 1 } },
        { set: { cl: 1 }, expect: { cf: 0, zf: 1 }, note: 'still holding' },
      ],
    },
    solution: {
      parts: { rc: ['REGBIT', 240, 64], rz: ['REGBIT', 240, 200] },
      wires: [
        ['c', 'rc.d'], ['fi', 'rc.st'], ['cl', 'rc.cl'], ['rc.q', 'cf'],
        ['z', 'rz.d'], ['fi', 'rz.st'], ['cl', 'rz.cl'], ['rz.q', 'zf'],
      ],
    },
  },
  {
    id: 'flagwire', chapter: 'c21', name: 'Wire In the Flags',
    blurb: 'The flags register sits on the ALU board, and the ROM already knows about JC and JZ. Six wires connect them: feed the register, clock it, latch it with FI, and give the ROM both flags.',
    lesson: `In the videos this is the moment the computer stops being a calculator. The flags register hangs off the ALU’s carry and zero lines and captures them when the control word says FI — which Ben adds to the last step of ADD and SUB. Its two outputs go back into the microcode ROM as two more address lines, so the ROM can answer “jump?” differently depending on what the last sum looked like. Six wires do it. The program in RAM counts up in 50s; when the adder carries it turns round and counts down; when it hits zero it turns round again.`,
    hint: 'ALU c → Flags c · ALU z → Flags z · the clock gate’s output → Flags cl · ROM FI → Flags fi · Flags cf → ROM cf · Flags zf → ROM zf.',
    ...SAP_IO_F,
    palette: [],
    boards: BOARDS_SAPF, layout: LAYOUT_SAPF,
    fixtures: sapFixtures(SAP_PROG_BOUNCE, BEN_UCODE_FLAGS.map(r => [...r]), true),
    prewired: [...SAP_DATAPATH, ...SAP_CONTROL, ...SAP_FLAGLAMPS],
    tests: { kind: 'program', ticks: 270, expectSeq: SAP_SEQ_BOUNCE, note: 'count up by 50 until the carry, then down by 50 until zero, then up again' },
    solution: { parts: {}, wires: SAP_FLAGWIRES },
  },
  {
    id: 'condjump', chapter: 'c21', name: 'Jump If',
    blurb: 'The flags are wired. The ROM has last chapter’s table — which never latches the flags and knows no conditional jumps. Add FI where it belongs, then write JC and JZ.',
    lesson: `Two changes to the table. First, ADD and SUB must <b>latch the flags</b> on the step where the ALU result goes into A — add FI to that cell, and the flags capture the carry and zero of that exact sum. Second, the jumps. JC is “put the operand in the counter (IO, J) — but only if the carry flag is set”: tap the cell, switch on IO and J, then mark it <b>if C</b>. JZ is the same with <b>if Z</b>. In the real hardware the condition is not a mark on the cell: the flags are extra address lines, and the EEPROM holds four copies of the whole table that differ only in these cells. Same idea, fewer taps.`,
    hint: 'ADD T4 = EO AI FI · SUB T4 = EO AI SU FI · JC T2 = IO J, if C · JZ T2 = IO J, if Z.',
    cost: 'ucode',
    ...SAP_IO_F,
    palette: [],
    boards: BOARDS_SAPF, layout: LAYOUT_SAPF,
    fixtures: sapFixtures(SAP_PROG_BOUNCE, BEN_UCODE.map(r => [...r]), true),
    prewired: [...SAP_DATAPATH, ...SAP_CONTROL, ...SAP_FLAGWIRES, ...SAP_FLAGLAMPS],
    tests: { kind: 'program', ticks: 270, expectSeq: SAP_SEQ_BOUNCE, note: 'count up by 50 until the carry, then down by 50 until zero, then up again' },
    solution: { parts: {}, wires: [], ucode: BEN_UCODE_FLAGS },
  },
  {
    id: 'sapdown', chapter: 'c21', name: 'Countdown',
    blurb: 'Write a program for the finished machine: show 5, 4, 3, 2, 1, 0 on the output — and then halt. Scored in bytes of RAM.',
    lesson: `Your first program with a decision in it. Count down with SUB, and after each step ask JZ whether you have reached zero. One trap: JZ reads the <b>flags register</b>, which only changes when ADD or SUB latches it — LDI, LDA and OUT leave it alone. A data byte can live anywhere in the sixteen; it counts as a byte whether it is code or a number, and that is the score.`,
    hint: `Line 0: LDI 5. Line 1: OUT. Line 2: JZ 5. Line 3: SUB 14. Line 4: JMP 1. Line 5: HLT. Byte 14: 1 (it shows as “NOP 1”). Seven bytes, including the 1.`,
    cost: 'bytes',
    ...SAP_IO_F,
    palette: [],
    boards: BOARDS_SAPF, layout: LAYOUT_SAPF,
    fixtures: sapFixtures(padProg([]), BEN_UCODE_FLAGS.map(r => [...r]), true),
    prewired: [...SAP_DATAPATH, ...SAP_CONTROL, ...SAP_FLAGWIRES, ...SAP_FLAGLAMPS],
    tests: { kind: 'program', ticks: 140, expectSeq: [5, 4, 3, 2, 1, 0], note: 'the output should show 5, 4, 3, 2, 1, 0 and then the clock should halt' },
    solution: { parts: {}, wires: [], program: sapBytes([[SAP.LDI, 5], [SAP.OUT, 0], [SAP.JZ, 5], [SAP.SUB, 14], [SAP.JMP, 1], [SAP.HLT, 0]], { 14: 1 }) },
  },
  {
    id: 'sapmul', chapter: 'c21', name: 'Multiply',
    blurb: 'SAP-1 has no multiply instruction. Byte 14 holds 12 and byte 15 holds 13: write a program that shows their product, 156, and halts.',
    lesson: `This is the program Ben writes to show the machine is a real computer: multiplication by repeated addition, with a loop that runs until a counter hits zero. Keep the running product in a spare byte with STA, and keep the count in another. Sixteen bytes is tight — a straight line of twelve ADDs will not fit — so you need the loop. The product byte starts at 0 for free.`,
    hint: `Loop, from line 0: LDA 14 · SUB 12 (byte 12 holds 1) · JC 6 · LDA 13 · OUT · HLT. Add-part, from line 6: STA 14 · LDA 13 · ADD 15 · STA 13 · JMP 0. Byte 13 is the product, 14 the count.`,
    cost: 'bytes',
    ...SAP_IO_F,
    palette: [],
    boards: BOARDS_SAPF, layout: LAYOUT_SAPF,
    fixtures: sapFixtures(sapBytes([], { 14: 12, 15: 13 }), BEN_UCODE_FLAGS.map(r => [...r]), true),
    prewired: [...SAP_DATAPATH, ...SAP_CONTROL, ...SAP_FLAGWIRES, ...SAP_FLAGLAMPS],
    tests: { kind: 'program', ticks: 560, expectFinal: 156, note: '12 × 13 = 156 should be on the output when the clock halts' },
    solution: { parts: {}, wires: [], program: sapBytes([
      [SAP.LDA, 14], [SAP.SUB, 12], [SAP.JC, 6], [SAP.LDA, 13], [SAP.OUT, 0], [SAP.HLT, 0],
      [SAP.STA, 14], [SAP.LDA, 13], [SAP.ADD, 15], [SAP.STA, 13], [SAP.JMP, 0],
    ], { 12: 1, 14: 12, 15: 13 }) },
  },

];
LEVELS.sort((a, b) => CHAPTER_ORDER.indexOf(a.chapter) - CHAPTER_ORDER.indexOf(b.chapter));

export const SANDBOX = {
  id: 'sandbox', name: 'Sandbox',
  blurb: 'Free play: every part you have unlocked, plus switches, lamps and a self-ticking clock.',
  lesson: 'Build whatever you like. Wire a Clock into your Counter and watch it run — or place a CPU chip, select it, tap “Program”, and write your own program.',
  inputs: [], outputs: [],
  palette: null, // filled at runtime from unlocked parts
  tests: null,
};

/** Expand a level's reference solution into Circuit.load() format. */
export function solutionData(level) {
  const sol = level.solution;
  const parts = Object.entries(sol.parts).map(([key, [type, x, y]]) => [key, type, x, y]);
  const ioRef = (ref) => {
    if (ref.includes('.')) return ref;
    if (level.inputs.some(i => i.id === ref)) return `io_${ref}.out`;
    if (level.outputs.some(o => o.id === ref)) return `io_${ref}.in`;
    throw new Error(`bad solution ref "${ref}" in level ${level.id}`);
  };
  const wires = sol.wires.map(([a, b]) => [ioRef(a), ioRef(b)]);
  return { parts, wires };
}

/**
 * Compute NAND-equivalent costs for unlockable parts from their level's
 * reference solution, and a par score for every level.
 */
export function computeCosts() {
  for (const level of LEVELS) {
    let par = 0;
    for (const [type] of Object.values(level.solution.parts)) {
      const c = TYPES[type].cost;
      if (c === null || c === undefined) throw new Error(`cost of ${type} unknown at level ${level.id}`);
      par += c;
    }
    level.par = level.solution.ucode ? ucodeCells(level.solution.ucode)
      : level.solution.program ? (level.cost === 'bytes' ? bytesUsed(level.solution.program) : progLength(level.solution.program)) : par;
    // A part's cost derives from the level that builds it — unless it has an
    // axiomatic cost already (NAND is 1 by definition; relays live before the currency).
    if (level.unlocks && TYPES[level.unlocks].cost === null) TYPES[level.unlocks].cost = par;
  }
  // the sandbox CPU chip is the full machine, so it costs what the final CPU level costs
  const full = LEVELS.find(l => l.id === 'cpu4') || LEVELS.find(l => l.id === 'cpu3') || LEVELS.find(l => l.id === 'cpu2');
  if (full) TYPES.CPU.cost = full.par;
}

export function levelById(id) {
  if (id === 'sandbox') return SANDBOX;
  return LEVELS.find(l => l.id === id);
}

export function levelIndex(id) { return LEVELS.findIndex(l => l.id === id); }

/**
 * Input combinations for a combo test. Exhaustive up to 12 total bits;
 * beyond that, corner patterns plus a deterministic LCG sample (reproducible
 * in both Node tests and the in-game verifier).
 */
export function comboCases(level) {
  // a level may restrict its own domain (e.g. "only 0-99 is meaningful here")
  if (level.tests?.cases) return level.tests.cases;
  const bits = level.inputs.reduce((n, i) => n + i.w, 0);
  const envFrom = (v) => {
    const env = {};
    let shift = 0;
    for (const inp of level.inputs) {
      env[inp.id] = (v >>> shift) & ((1 << inp.w) - 1);
      shift += inp.w;
    }
    return env;
  };
  if (bits <= 12) {
    return Array.from({ length: 1 << bits }, (_, v) => envFrom(v));
  }
  const m = (1 << bits) - 1;
  const seen = new Set([0, m, 0x555555 & m, 0xAAAAAA & m]);
  let seed = 0x12345678;
  while (seen.size < 1024) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    seen.add(seed & m);
  }
  return [...seen].map(envFrom);
}
