// skin.js — the "Breadboard edition": same game, same levels, same scores, but every
// part is drawn as the physical component you would buy, sitting on a breadboard.
// The goal it points at is Ben Eater's 8-bit breadboard computer; the machine this
// campaign ends on (accumulator, ALU, RAM, program counter, output register,
// 7-segment readout) is the same SAP-1 architecture he builds.

const KEY = 'nandcraft.skin';

function readPref() {
  try {
    const q = new URLSearchParams(location.search).get('skin');
    if (q === 'breadboard' || q === 'circuit') { localStorage.setItem(KEY, q); return q; }
    return localStorage.getItem(KEY) || 'circuit';
  } catch { return 'circuit'; }
}

let current = readPref();

export const skin = {
  get name() { return current; },
  get breadboard() { return current === 'breadboard'; },
  set(name) {
    current = name === 'breadboard' ? 'breadboard' : 'circuit';
    try { localStorage.setItem(KEY, current); } catch { /* fine */ }
    this.apply();
  },
  apply() { document.body.classList.toggle('skin-breadboard', current === 'breadboard'); },
};

// Real part numbers wherever a real chip does the job. Where our part is a
// fraction of a package (one gate of a quad NAND), say so — that is what you'd
// actually plug in. Where no single chip exists, name the closest real build.
export const CHIP = {
  NMOS: '2N7000', PMOS: 'BS250', GND: 'GND rail',
  RELAY_MAKE: 'SRD-05VDC', RELAY_BREAK: 'SRD-05VDC',
  NAND: '¼ 74LS00', NOT: '⅙ 74LS04', AND: '¼ 74LS08', OR: '¼ 74LS32', XOR: '¼ 74LS86',
  HALF: '74LS86+08', FULL: '½ 74LS283', ADD4: '74LS283', INC4: '74LS283', SUB4: '74LS283+86',
  ZERO4: '74LS260', ALU: '74LS181',
  MUX: '¼ 74LS157', DEMUX: '½ 74LS139', MUX4: '74LS157',
  SR: '¼ 74LS279', LATCH: '¼ 74LS75', DFF: '½ 74LS74', REGBIT: '¼ 74LS173',
  REG4: '74LS173', COUNT4: '74LS161', RAM: '74LS189',
  DECODE: 'AT28C16', DECODE2: 'AT28C16', DECODE3: 'AT28C16', DECODE4: 'AT28C16',
  JUMPCTL: '74LS08+32', ROM: 'AT28C16', CPU: 'SAP-1',
  SPLIT4: 'header', MERGE4: 'header', SPLIT84: 'header', MERGE84: 'header',
  ONE: 'VCC', CLOCK: 'NE555',
  CMP4: '74LS85', SHIFT4: '74LS350', MUL4: '74LS284',
  DIGIT: '7-seg', BCD: 'AT28C16', ABS8: '74LS283+86',
  TRIBUF: '¼ 74LS125', ARB: '74LS148',
  BUSDRV4: '½ 74LS245', BUSDRV8: '74LS245', BUS8: 'bus', DECODE_BUS: 'AT28C16',
  RAM16: '74LS189 ×2', STEP: '74LS161+138', PC4: '74LS161', MCODE: 'AT28C16 ×2', FLAGS: '74LS173',
  BCD3: 'AT28C16', SEGROM: 'AT28C16', DIGITMUX: '74LS76+139', SEG7: '7-seg', DISP4: '4× 7-seg',
  UPDOWN8: '2× 74LS193', STACK8: '74LS189+193',
  ADD8: '2× 74LS283', MUX8: '2× 74LS157', LOGIC8: '2× 74LS181', ZERO8: '74LS260',
  ALU8: '2× 74LS181', REG8: '74LS273', COUNT8: '2× 74LS161', RAM8: '2× 74LS189',
  ROM8: 'AT28C16', CPU8: 'SAP-1',
};

// One colour band per family — the cue that stops a tray of black DIPs looking identical.
export const CAT_COLOR = {
  logic: '#4f8cff', arith: '#ff9f43', switch: '#b47cff', memory: '#3ddc84',
  cpu: '#ff5c5c', util: '#9aa5b1', io: '#f6c945',
};

// Jumper-wire colours, assigned per wire and kept stable across re-renders.
const JUMPERS = ['#e63946', '#ff8c42', '#ffd23f', '#43c465', '#2d8cff', '#8e5cff', '#ff6bd6', '#20c4c4'];
export function jumperColor(id) {
  let h = 0;
  for (const ch of String(id)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return JUMPERS[h % JUMPERS.length];
}

skin.apply();
