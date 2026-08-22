// editor.js — touch-first SVG circuit editor: pan/pinch/zoom, tap-or-drag wiring,
// palette placement, selection. Emits events; game.js owns the rules.

import { mnemonicFor } from './components.js';
import { sound } from './sound.js';
import { skin, CHIP, CAT_COLOR, jumperColor } from './skin.js';

const SVGNS = 'http://www.w3.org/2000/svg';
const GRID = 8;
const snap = v => Math.round(v / GRID) * GRID;

function el(tag, attrs = {}, ...children) {
  const node = document.createElementNS(SVGNS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === null || v === undefined) continue;
    node.setAttribute(k, v);
  }
  for (const c of children) if (c) node.appendChild(c);
  return node;
}
const txt = (t) => document.createTextNode(t);

// ——— Geometry ———————————————————————————————————————————————

const GATE_PINS = {
  nand: { ins: [16, 32], out: 24 },
  and: { ins: [16, 32], out: 24 },
  or: { ins: [14, 34], out: 24 },
  xor: { ins: [14, 34], out: 24 },
  not: { ins: [24], out: 24 },
  // relay pins are [coil, in] in the component def: coil low-left, in/out on the through-path
  relay: { ins: [50, 20], out: 20, w: 96, h: 64 },
  fet: { ins: [50, 20], out: 20, w: 96, h: 64 },
  digit: { ins: [48], out: 48, w: 76, h: 96 },
  disp4: { ins: [36, 64], out: 50, w: 312, h: 100 },
  busbar: { ins: [190], out: 190, w: 60, h: 380 },
};

/** Size + local pin positions for a part. */
export function geometry(part, reg) {
  if (part.type === 'IN') {
    const bits = part.width || 1;
    const w = bits > 4 ? 140 : bits > 1 ? 116 : 64;
    const h = bits > 4 ? 84 : bits > 1 ? 60 : 44;
    return { w, h, ins: [], outs: [{ n: 'out', x: w, y: h / 2, w: bits }] };
  }
  if (part.type === 'OUT') {
    const bits = part.width || 1;
    const w = bits > 4 ? 140 : bits > 1 ? 116 : 56;
    const h = bits > 4 ? 84 : bits > 1 ? 60 : 44;
    return { w, h, ins: [{ n: 'in', x: 0, y: h / 2, w: bits }], outs: [] };
  }
  const t = reg[part.type];
  if (t.shape && GATE_PINS[t.shape]) {
    const g = GATE_PINS[t.shape];
    const w = g.w || 64, h = g.h || 48;
    return {
      w, h,
      ins: t.ins.map((p, i) => ({ n: p.n, x: 0, y: g.ins[i], w: p.w })),
      outs: t.outs.map((p) => ({ n: p.n, x: w, y: g.out, w: p.w })),
    };
  }
  const rows = Math.max(t.ins.length, t.outs.length, 1);
  const w = t.slim ? 60 : 84;
  const h = Math.max(48, rows * 24 + 16);
  const spread = (pins, x) => pins.map((p, i) => ({
    n: p.n, x, y: Math.round(h * (i + 1) / (pins.length + 1)), w: p.w,
  }));
  return { w, h, ins: spread(t.ins, 0), outs: spread(t.outs, w) };
}

export function pinPos(part, pinName, reg) {
  const g = geometry(part, reg);
  const p = g.ins.find(p => p.n === pinName) || g.outs.find(p => p.n === pinName);
  if (!p) return { x: part.x, y: part.y, w: 1 };
  const isOut = g.outs.includes(p);
  const stub = 14;
  return { x: part.x + p.x + (isOut ? stub : -stub), y: part.y + p.y, w: p.w };
}

const GATE_PATHS = {
  and: 'M6,5 H32 Q58,5 58,24 Q58,43 32,43 H6 Z',
  nand: 'M4,5 H28 Q52,5 52,24 Q52,43 28,43 H4 Z',
  not: 'M10,7 L42,24 L10,41 Z',
  or: 'M7,5 Q19,24 7,43 Q34,43 47,35 Q57,29 60,24 Q57,19 47,13 Q34,5 7,5 Z',
  xor: 'M13,5 Q25,24 13,43 Q38,43 50,35 Q59,29 62,24 Q59,19 50,13 Q38,5 13,5 Z',
};

function wirePath(x1, y1, x2, y2) {
  const dx = Math.max(36, Math.min(110, Math.abs(x2 - x1) * 0.55, 36 + Math.abs(y2 - y1) * 0.4));
  return `M${x1},${y1} C${x1 + dx},${y1} ${x2 - dx},${y2} ${x2},${y2}`;
}

// ——— Relay glyph: a through-path with a switch blade, and the coil that pulls it ———
// 96×64 box. in → (pivot 36,20) blade → (contact 62,20) → out. Coil sits below at y≈46.
const bladeD = (closed) => (closed ? 'M36,20 L63,20' : 'M36,20 L61,8');

function relayGlyph(g, kind, energized = false) {
  const closed = kind === 'make' ? energized : !energized;
  g.appendChild(el('rect', { width: 96, height: 64, rx: 10, class: 'part-body chip' }));
  const pIn = el('path', { d: 'M6,20 H36', class: 'relay-path' });
  const pOut = el('path', { d: 'M62,20 H90', class: 'relay-path' });
  g.append(pIn, pOut);
  g.appendChild(el('circle', { cx: 36, cy: 20, r: 3, class: 'relay-contact' }));
  g.appendChild(el('circle', { cx: 62, cy: 20, r: 3, class: 'relay-contact' }));
  const blade = el('path', { d: bladeD(closed), class: 'relay-blade' });
  g.appendChild(blade);
  // coil: wire from the coil pin, three loops, a dashed "pull" line up to the blade
  const cw = el('path', { d: 'M6,50 H30', class: 'relay-path coilwire' });
  const coil = el('path', { d: 'M30,50 c0,-10 9,-10 9,0 c0,-10 9,-10 9,0 c0,-10 9,-10 9,0', class: 'relay-coil' });
  const pull = el('path', { d: 'M48,41 V27', class: 'relay-pull' });
  g.append(cw, coil, pull);
  // labels that say what the pins actually are
  const lbl = (x, y, s, anchor = 'start', cls = 'relay-label') => {
    const t = el('text', { x, y, class: cls, 'text-anchor': anchor });
    t.appendChild(txt(s)); g.appendChild(t);
  };
  lbl(8, 13, 'in');
  lbl(88, 13, 'out', 'end');
  lbl(8, 61, 'coil');
  lbl(90, 61, kind === 'make' ? 'MAKE' : 'BREAK', 'end', 'relay-kind');
  g.classList.toggle('energized', energized);
  g._blade = blade; g._pIn = pIn; g._pOut = pOut; g._coilWire = cw; g._relayKind = kind;
}


// ——— Transistor glyph: a channel that current crosses, and the gate that opens it ———
// Same 96x64 footprint and pin placement as the relay, so the wiring habit carries over.
function fetGlyph(g, kind, conducting = false) {
  g.appendChild(el('rect', { width: 96, height: 64, rx: 10, class: 'part-body chip' }));
  const pIn = el('path', { d: 'M6,20 H40', class: 'relay-path' });
  const pOut = el('path', { d: 'M56,20 H90', class: 'relay-path' });
  g.append(pIn, pOut);
  // the channel: solid when the transistor conducts, a dashed gap when it does not
  const chan = el('path', { d: 'M40,20 H56', class: 'fet-channel' });
  g.appendChild(chan);
  g.append(
    el('path', { d: 'M40,12 V28', class: 'fet-plate' }),
    el('path', { d: 'M56,12 V28', class: 'fet-plate' }),
    el('path', { d: 'M40,34 H56', class: 'fet-gate' }),          // gate plate
    el('path', { d: `M6,50 H48 V${kind === 'p' ? 41 : 34}`, class: 'relay-path gatewire' }),
  );
  if (kind === 'p') g.appendChild(el('circle', { cx: 48, cy: 37.5, r: 3.5, class: 'fet-bubble' }));
  const lbl = (x, y, s, anchor = 'start', cls = 'relay-label') => {
    const t = el('text', { x, y, class: cls, 'text-anchor': anchor });
    t.appendChild(txt(s)); g.appendChild(t);
  };
  lbl(8, 13, 'in');
  lbl(88, 13, 'out', 'end');
  lbl(8, 61, 'gate');
  lbl(90, 61, kind === 'p' ? 'P' : 'N', 'end', 'relay-kind');
  g.classList.toggle('conducting', conducting);
  g._chan = chan; g._pIn = pIn; g._pOut = pOut; g._gateWire = g.querySelector('.gatewire'); g._fetKind = kind;
}

// ——— Seven-segment digit display ———
// Segment names are the standard a-g: a top, b top-right, c bottom-right,
// d bottom, e bottom-left, f top-left, g middle.
const SEG_SHAPE = {
  a: [24, 16, 56, 16], f: [22, 20, 22, 44], b: [58, 20, 58, 44],
  g: [24, 48, 56, 48], e: [22, 52, 22, 76], c: [58, 52, 58, 76], d: [24, 80, 56, 80],
};
const SEG_DIGITS = ['abcdef', 'bc', 'abdeg', 'abcdg', 'bcfg', 'acdfg', 'acdefg', 'abc',
  'abcdefg', 'abcdfg', 'abcefg', 'cdefg', 'adef', 'bcdeg', 'adefg', 'aefg'];

function segLines(into) {
  const segs = {};
  for (const [name, [x1, y1, x2, y2]] of Object.entries(SEG_SHAPE)) {
    const s = el('line', { x1, y1, x2, y2, class: 'seg' });
    into.appendChild(s);
    segs[name] = s;
  }
  return segs;
}
function digitGlyph(g, geo) {
  g.appendChild(el('rect', { width: geo.w, height: geo.h, rx: 10, class: 'part-body chip' }));
  g._segs = segLines(g);
}
/** Segment names lit by a raw pattern (a-g in bits 0-6). */
const segNames = (p) => [...'abcdefg'].filter((_, i) => (p >> i) & 1).join('');
/** Four digits on one body — the multiplexed display: sign, hundreds, tens, units. */
function disp4Glyph(g, geo) {
  g.appendChild(el('rect', { width: geo.w, height: geo.h, rx: 10, class: 'part-body chip' }));
  g._disp = [];
  for (let i = 3; i >= 0; i--) {
    const dg = el('g', { transform: `translate(${8 + (3 - i) * 74}, 2)` });
    g.appendChild(dg);
    g._disp[i] = segLines(dg);
  }
}

// ——— The bus: a tall bar with eight LEDs showing the byte on it ———
function busGlyph(g, geo) {
  g.appendChild(el('rect', { width: geo.w, height: geo.h, rx: 8, class: 'part-body chip busbar-body' }));
  const t = el('text', { x: geo.w / 2, y: 20, class: 'chip-name', 'text-anchor': 'middle' });
  t.appendChild(txt('BUS')); g.appendChild(t);
  const leds = [];
  for (let b = 7; b >= 0; b--) {
    const cy = 52 + (7 - b) * 34;
    g.appendChild(el('circle', { cx: geo.w / 2, cy, r: 8, class: 'led led-mini bus-led', 'data-busbit': b }));
    const lbl = el('text', { x: geo.w / 2 + 16, y: cy, class: 'pin-name', dy: 3 });
    lbl.appendChild(txt(String(b))); g.appendChild(lbl);
    leds.push(g.lastChild.previousSibling);
  }
  const v = el('text', { x: geo.w / 2, y: geo.h - 14, class: 'io-value', 'text-anchor': 'middle', dy: 4 });
  v.appendChild(txt('—')); g.appendChild(v);
  g._busLeds = leds; g._busVal = v;
}

// ——— Breadboard edition glyphs ———————————————————————————————
// The same geometry (pins never move), drawn as the physical part.

/** A DIP package: black body, notch, pin-1 dot, family colour band, logo, part number. */
function dipGlyph(g, part, t, geo) {
  const { w, h } = geo;
  g.appendChild(el('rect', { width: w, height: h, rx: 3, class: 'part-body chip dip-body' }));
  g.appendChild(el('rect', { x: 0, y: 0, width: w, height: 3.5, rx: 1, fill: CAT_COLOR[t.cat] || CAT_COLOR.util }));
  g.appendChild(el('circle', { cx: w / 2, cy: 0, r: 4.5, class: 'dip-notch' }));
  g.appendChild(el('circle', { cx: 7, cy: 9, r: 1.8, class: 'dip-pin1' }));
  const gate = t.shape && GATE_PATHS[t.shape];
  if (gate) {
    // the gate symbol printed on the package: instant recognition among identical DIPs
    const lg = el('g', { transform: `translate(${w / 2 - 14},7) scale(0.44)`, class: 'dip-logo' });
    lg.appendChild(el('path', { d: GATE_PATHS[t.shape] }));
    if (t.shape === 'nand') lg.appendChild(el('circle', { cx: 57, cy: 24, r: 5, class: 'dip-logo bubble' }));
    if (t.shape === 'not') lg.appendChild(el('circle', { cx: 47, cy: 24, r: 5, class: 'dip-logo bubble' }));
    if (t.shape === 'xor') lg.appendChild(el('path', { d: 'M6,5 Q18,24 6,43' }));
    g.appendChild(lg);
  }
  const name = (t.short || t.name.toUpperCase()).split('\n')[0];
  const small = name.length > 5 || gate;
  const nameY = gate ? h - 17 : h / 2 - 2;
  const tn = el('text', { x: w / 2, y: nameY, class: `dip-name ${small ? 'small' : ''}`, 'text-anchor': 'middle', dy: 4 });
  tn.appendChild(txt(name)); g.appendChild(tn);
  const num = el('text', { x: w / 2, y: h - 5, class: 'dip-num', 'text-anchor': 'middle' });
  num.appendChild(txt(CHIP[part.type] || '')); g.appendChild(num);
  if (!gate && Math.max(t.ins.length, t.outs.length) > 1) {
    for (const p of geo.ins) { const l = el('text', { x: 5, y: p.y, class: 'pin-name', dy: 3 }); l.appendChild(txt(p.n)); g.appendChild(l); }
    for (const p of geo.outs) { const l = el('text', { x: w - 5, y: p.y, class: 'pin-name', 'text-anchor': 'end', dy: 3 }); l.appendChild(txt(p.n)); g.appendChild(l); }
  }
}

/** One slide switch of a blue DIP-switch block, at (cx, cy). */
function dipSlider(g, cx, cy, cls, attrs) {
  const sw = el('g', { class: cls, ...attrs });
  sw.append(
    el('rect', { x: cx - 5, y: cy - 10, width: 10, height: 20, rx: 2, class: 'dip-track' }),
    el('rect', { x: cx - 4, y: cy + 1, width: 8, height: 8, rx: 1.5, class: 'dip-cap' }),
    el('circle', { cx, cy, r: 13, class: 'bit-hit' }),
  );
  g.appendChild(sw);
  return sw;
}

/** A 5mm LED: dome on a flat base, plus a leg. */
function ledGlyph(g, cx, cy, r, cls, attrs) {
  g.appendChild(el('rect', { x: cx - r - 1, y: cy + r * 0.35, width: 2 * r + 2, height: 3, rx: 1, class: 'led-base' }));
  g.appendChild(el('path', {
    d: `M${cx - r},${cy + r * 0.4} V${cy} A${r},${r} 0 0 1 ${cx + r},${cy} V${cy + r * 0.4} Z`,
    class: cls, ...attrs,
  }));
}

/** Breadboard background: 0.1" hole grid with tie-strip channels and power rails. */
function breadboardPattern() {
  const pat = el('pattern', { id: 'bbholes', width: 10, height: 80, patternUnits: 'userSpaceOnUse' });
  pat.appendChild(el('rect', { width: 10, height: 80, fill: '#efe9db' }));
  pat.appendChild(el('rect', { y: 49, width: 10, height: 12, fill: '#e4ddcd' }));   // centre channel
  for (const y of [5, 15, 25, 35, 45]) pat.appendChild(el('circle', { cx: 5, cy: y, r: 1.7, fill: '#8c8577' }));
  pat.appendChild(el('rect', { y: 63.5, width: 10, height: 1.2, fill: '#d94040' }));  // + rail
  pat.appendChild(el('circle', { cx: 5, cy: 69, r: 1.7, fill: '#8c8577' }));
  pat.appendChild(el('circle', { cx: 5, cy: 76, r: 1.7, fill: '#8c8577' }));
  pat.appendChild(el('rect', { y: 79, width: 10, height: 1.2, fill: '#3d6fd6' }));    // − rail
  return pat;
}

// ——— Editor ————————————————————————————————————————————————

export class Editor {
  /**
   * events: onChange() structure changed, onMove() part moved,
   * onToggle(partId) input tapped, onSelect(sel|null), onPickPin msg
   */
  constructor(svg, circuit, reg, events = {}) {
    this.svg = svg;
    this.c = circuit;
    this.reg = reg;
    this.ev = events;
    this.view = { x: 0, y: 0, scale: 1 };
    this.sel = null;          // {kind:'part'|'wire', id}
    this.pendingPin = null;   // {part, pin}
    this.placing = null;      // {type, ghost} while dragging from palette
    this.pointers = new Map();
    this.gesture = null;      // 'pan' | 'part' | 'wire' | 'pinch'
    this.wireEls = new Map();
    this.partEls = new Map();

    svg.appendChild(this._defs());
    this.bgRect = el('rect', { class: 'board-bg', fill: skin.breadboard ? 'url(#bbholes)' : 'url(#griddots)' });
    svg.classList.toggle('breadboard', skin.breadboard);
    this.boardsLayer = el('g', { class: 'boards' });
    this.wiresLayer = el('g');
    this.partsLayer = el('g');
    this.overlay = el('g');
    this.boards = [];
    svg.append(this.bgRect, this.boardsLayer, this.wiresLayer, this.partsLayer, this.overlay);

    this.autofit = true; // keep content fitted until the user takes over the camera

    svg.addEventListener('pointerdown', e => this._down(e));
    svg.addEventListener('pointermove', e => this._move(e));
    svg.addEventListener('pointerup', e => this._up(e));
    svg.addEventListener('pointercancel', () => { clearTimeout(this._lp); });
    svg.addEventListener('pointerleave', () => this._hover(null));
    svg.addEventListener('pointercancel', e => this._cancel(e));
    svg.addEventListener('wheel', e => this._wheel(e), { passive: false });
    new ResizeObserver(() => (this.autofit ? this.fit() : this._applyView())).observe(svg);
  }

  _defs() {
    const defs = el('defs');
    const pat = el('pattern', { id: 'griddots', width: 32, height: 32, patternUnits: 'userSpaceOnUse' });
    pat.appendChild(el('circle', { cx: 1.2, cy: 1.2, r: 1.2, class: 'grid-dot' }));
    defs.appendChild(pat);
    defs.appendChild(breadboardPattern());
    // the bench the boards sit on: dark wood grain
    const desk = el('pattern', { id: 'desk', width: 160, height: 18, patternUnits: 'userSpaceOnUse' });
    desk.appendChild(el('rect', { width: 160, height: 18, fill: '#3a2f28' }));
    desk.appendChild(el('path', { d: 'M0,4 Q40,2 80,5 T160,4', fill: 'none', stroke: '#433730', 'stroke-width': 2 }));
    desk.appendChild(el('path', { d: 'M0,12 Q50,15 90,11 T160,13', fill: 'none', stroke: '#332923', 'stroke-width': 1.5 }));
    defs.appendChild(desk);
    return defs;
  }

  // ——— view ———
  _applyView() {
    const r = this.svg.getBoundingClientRect();
    if (r.width === 0) return;
    const { x, y, scale } = this.view;
    const w = r.width / scale, h = r.height / scale;
    this.svg.setAttribute('viewBox', `${x} ${y} ${w} ${h}`);
    this.bgRect.setAttribute('x', Math.floor(x / 32) * 32 - 32);
    this.bgRect.setAttribute('y', Math.floor(y / 32) * 32 - 32);
    this.bgRect.setAttribute('width', w + 64);
    this.bgRect.setAttribute('height', h + 64);
  }

  toWorld(clientX, clientY) {
    const r = this.svg.getBoundingClientRect();
    return {
      x: (clientX - r.left) / this.view.scale + this.view.x,
      y: (clientY - r.top) / this.view.scale + this.view.y,
    };
  }

  zoomAt(clientX, clientY, factor) {
    this.autofit = false;
    const before = this.toWorld(clientX, clientY);
    this.view.scale = Math.min(2.5, Math.max(0.25, this.view.scale * factor));
    const after = this.toWorld(clientX, clientY);
    this.view.x += before.x - after.x;
    this.view.y += before.y - after.y;
    this._applyView();
  }

  fit() {
    const parts = [...this.c.parts.values()];
    const r = this.svg.getBoundingClientRect();
    if (!parts.length || !r.width) return;
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const p of parts) {
      const g = geometry(p, this.reg);
      x0 = Math.min(x0, p.x - 24); y0 = Math.min(y0, p.y - 28);
      x1 = Math.max(x1, p.x + g.w + 24); y1 = Math.max(y1, p.y + g.h + 24);
    }
    for (const b of this.boards || []) {
      x0 = Math.min(x0, b.x - 16); y0 = Math.min(y0, b.y - 16);
      x1 = Math.max(x1, b.x + b.w + 16); y1 = Math.max(y1, b.y + b.h + 16);
    }
    const pad = 28;
    const scale = Math.min(1.6, (r.width - pad) / (x1 - x0), (r.height - pad) / (y1 - y0));
    this.view.scale = Math.max(0.25, scale);
    this.view.x = x0 - ((r.width / this.view.scale) - (x1 - x0)) / 2;
    this.view.y = y0 - ((r.height / this.view.scale) - (y1 - y0)) / 2;
    this._applyView();
  }

  /** Ben-Eater-style modular boards: [{id, label, x, y, w, h, kind?}] in world units. */
  setBoards(boards) {
    this.boards = boards || [];
    const modular = this.boards.length > 0;
    // with separate boards, the page behind them is the bench, not one endless breadboard
    this.bgRect.setAttribute('fill', skin.breadboard ? (modular ? 'url(#desk)' : 'url(#bbholes)') : 'url(#griddots)');
    this._renderBoards();
  }

  _renderBoards() {
    this.boardsLayer.textContent = '';
    for (const b of this.boards) {
      const g = el('g', { class: `board ${b.kind || ''}`, transform: `translate(${b.x},${b.y})` });
      if (skin.breadboard) {
        g.appendChild(el('rect', { width: b.w, height: b.h, rx: 6, class: 'board-shadow' }));
        g.appendChild(el('rect', { width: b.w, height: b.h, rx: 6, fill: b.kind === 'bus' ? '#efe9db' : 'url(#bbholes)', class: 'board-face' }));
        if (b.kind === 'bus') {
          // eight traces running the length of the bus strip
          for (let i = 0; i < 8; i++) {
            const x = 10 + i * ((b.w - 20) / 7);
            g.appendChild(el('line', { x1: x, y1: 28, x2: x, y2: b.h - 10, class: 'bus-trace' }));
          }
        }
      } else {
        g.appendChild(el('rect', { width: b.w, height: b.h, rx: 10, class: 'board-outline' }));
      }
      // a printed label in the corner, the way the real boards are tagged
      const tag = el('g', { class: 'board-tag', transform: 'translate(8,8)' });
      const tw = b.label.length * 7.6 + 16;   // monospace-ish upper-case at 9px
      tag.appendChild(el('rect', { width: tw, height: 16, rx: 3 }));
      const t = el('text', { x: 7, y: 11.5 }); t.appendChild(txt(b.label.toUpperCase()));
      tag.appendChild(t);
      g.appendChild(tag);
      this.boardsLayer.appendChild(g);
    }
  }

  // ——— rendering ———
  render() {
    this.wiresLayer.textContent = '';
    this.partsLayer.textContent = '';
    this.wireEls.clear();
    this.partEls.clear();
    for (const w of this.c.wires.values()) this._renderWire(w);
    for (const p of this.c.parts.values()) this._renderPart(p);
    this.updateSignals();
    this._applySelection();
  }

  _renderWire(w) {
    const a = pinPos(this.c.parts.get(w.from.part), w.from.pin, this.reg);
    const b = pinPos(this.c.parts.get(w.to.part), w.to.pin, this.reg);
    const d = wirePath(a.x, a.y, b.x, b.y);
    const g = el('g', { class: `wire ${w.width > 1 ? 'bus' : ''} ${w.width > 4 ? 'bus8' : ''}`, 'data-wire': w.id });
    const hit = el('path', { d, class: 'wire-hit' });
    if (skin.breadboard) {
      g.style.setProperty('--jc', jumperColor(w.id));
      g.append(hit, el('path', { d, class: 'wire-outline' }));
    } else g.append(hit);
    const line = el('path', { d, class: 'wire-line' });
    g.appendChild(line);
    if (w.width > 1) {
      const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      const lbl = el('g', { class: 'bus-badge', transform: `translate(${mx},${my})` });
      const bw = w.width > 4 ? 32 : 22;
      lbl.append(el('rect', { x: -bw / 2, y: -9, width: bw, height: 18, rx: 5 }));
      const t = el('text', { 'text-anchor': 'middle', dy: 3.5 }); t.appendChild(txt('0'));
      lbl.appendChild(t);
      g.appendChild(lbl);
      g._busText = t;
    }
    this.wiresLayer.appendChild(g);
    this.wireEls.set(w.id, g);
  }

  _renderPart(part) {
    const g = el('g', {
      class: `part type-${part.type.toLowerCase()} ${part.fixed ? 'fixed' : ''}`,
      transform: `translate(${part.x},${part.y})`, 'data-part': part.id,
    });
    const geo = geometry(part, this.reg);

    if (part.type === 'IN') this._renderIN(g, part, geo);
    else if (part.type === 'OUT') this._renderOUT(g, part, geo);
    else this._renderChip(g, part, geo);

    // pins (stubs + touch targets)
    for (const list of [geo.ins, geo.outs]) {
      const isOut = list === geo.outs;
      for (const p of list) {
        const px = p.x + (isOut ? 14 : -14);
        const pin = el('g', { class: `pin ${isOut ? 'out' : 'in'} ${p.w > 1 ? 'bus' : ''}`, 'data-pin': `${part.id}:${p.n}` });
        pin.append(
          el('line', { x1: p.x, y1: p.y, x2: px, y2: p.y, class: 'pin-stub' }),
          el('circle', { cx: px, cy: p.y, r: p.w > 1 ? 5.5 : 4.5, class: 'pin-dot' }),
          el('circle', { cx: px, cy: p.y, r: 17, class: 'pin-hit' }),
        );
        g.appendChild(pin);
      }
    }
    this.partsLayer.appendChild(g);
    this.partEls.set(part.id, g);
  }

  _renderChip(g, part, geo) {
    const t = this.reg[part.type];
    const partNum = () => {
      if (!skin.breadboard) return;
      const n = el('text', { x: geo.w / 2, y: geo.h - 4, class: 'part-num', 'text-anchor': 'middle' });
      n.appendChild(txt(CHIP[part.type] || '')); g.appendChild(n);
    };
    if (t.shape === 'relay') { relayGlyph(g, t.relay, false); g.querySelector('.part-body')?.classList.add('relay-body'); partNum(); return; }
    if (t.shape === 'fet') { fetGlyph(g, t.fet, false); g.querySelector('.part-body')?.classList.add('fet-body'); partNum(); return; }
    if (t.shape === 'digit') { digitGlyph(g, geo); if (t.raw) g._rawSeg = true; return; }
    if (t.shape === 'disp4') { disp4Glyph(g, geo); return; }
    if (t.shape === 'busbar') { busGlyph(g, geo); return; }
    if (skin.breadboard) {
      dipGlyph(g, part, t, geo);
      if (['ROM', 'CPU', 'ROM8', 'CPU8', 'RAM16'].includes(part.type)) {
        const s = el('text', { x: geo.w / 2, y: geo.h - 14, class: 'chip-status', 'text-anchor': 'middle' });
        s.appendChild(txt('')); g.appendChild(s); g._status = s;
      }
      return;
    }
    if (t.shape && GATE_PATHS[t.shape]) {
      g.appendChild(el('path', { d: GATE_PATHS[t.shape], class: 'part-body gate' }));
      if (t.shape === 'nand') g.appendChild(el('circle', { cx: 57, cy: 24, r: 4.5, class: 'gate-bubble' }));
      if (t.shape === 'not') g.appendChild(el('circle', { cx: 47, cy: 24, r: 4.5, class: 'gate-bubble' }));
      if (t.shape === 'xor') g.appendChild(el('path', { d: 'M6,5 Q18,24 6,43', class: 'xor-arc' }));
      const name = el('text', { x: t.shape === 'not' ? 20 : 27, y: 24, class: 'gate-name', 'text-anchor': 'middle', dy: 3.5 });
      name.appendChild(txt(t.name.toUpperCase()));
      if (t.shape !== 'not') g.appendChild(name);
      return;
    }
    g.appendChild(el('rect', { width: geo.w, height: geo.h, rx: 10, class: 'part-body chip' }));
    const lines = (t.short || t.name.toUpperCase()).split('\n');
    const cy = geo.h / 2 - (lines.length - 1) * 6;
    lines.forEach((line, i) => {
      const name = el('text', { x: geo.w / 2, y: cy + i * 13, class: 'chip-name', 'text-anchor': 'middle', dy: 4 });
      name.appendChild(txt(line));
      g.appendChild(name);
    });
    const showLabels = Math.max(t.ins.length, t.outs.length) > 1;
    if (showLabels) {
      for (const p of geo.ins) {
        const l = el('text', { x: 6, y: p.y, class: 'pin-name', dy: 3 }); l.appendChild(txt(p.n)); g.appendChild(l);
      }
      for (const p of geo.outs) {
        const l = el('text', { x: geo.w - 6, y: p.y, class: 'pin-name', 'text-anchor': 'end', dy: 3 }); l.appendChild(txt(p.n)); g.appendChild(l);
      }
    }
    if (['ROM', 'CPU', 'ROM8', 'CPU8', 'RAM16'].includes(part.type)) {
      const s = el('text', { x: geo.w / 2, y: geo.h - 7, class: 'chip-status', 'text-anchor': 'middle' });
      s.appendChild(txt(''));
      g.appendChild(s);
      g._status = s;
    }
  }

  _renderIN(g, part, geo) {
    g.appendChild(el('rect', { width: geo.w, height: geo.h, rx: 14, class: 'part-body io in-body', 'data-toggle': part.id }));
    const lbl = el('text', { x: geo.w / 2, y: -8, class: 'io-label', 'text-anchor': 'middle' });
    lbl.appendChild(txt(part.label || 'in'));
    g.appendChild(lbl);
    if (skin.breadboard) {
      const bits = part.width || 1;
      if (bits === 1) {
        const knob = dipSlider(g, 20, 22, 'sw-knob', { 'data-toggle': part.id });
        g._knob = knob;
      } else {
        for (let b = bits - 1; b >= 0; b--) {
          const idx = bits - 1 - b;
          const cx = 18 + (idx % 4) * 22;
          const cy = bits > 4 ? 18 + Math.floor(idx / 4) * 24 : 22;
          dipSlider(g, cx, cy, 'bit-dot', { 'data-bitof': part.id, 'data-bit': b });
        }
        const bin = el('text', { x: geo.w / 2, y: geo.h - 12, class: 'io-sub', 'text-anchor': 'middle' });
        bin.appendChild(txt('0'.repeat(bits))); g.appendChild(bin); g._binText = bin;
      }
      const on = el('text', { x: 7, y: 9, class: 'dip-on' }); on.appendChild(txt('ON')); g.appendChild(on);
      const val = el('text', { x: geo.w - 8, y: bits > 4 ? 27 : 22, class: 'io-value', 'text-anchor': 'end', dy: 4 });
      val.appendChild(txt('0')); g.appendChild(val); g._valText = val;
      return;
    }
    if ((part.width || 1) === 1) {
      const knob = el('g', { class: 'sw-knob', 'data-toggle': part.id });
      knob.append(
        el('rect', { x: 8, y: 12, width: 40, height: 20, rx: 10, class: 'sw-track' }),
        el('circle', { cx: 18, cy: 22, r: 7.5, class: 'sw-dot' }),
      );
      g.appendChild(knob);
      const val = el('text', { x: geo.w - 8, y: 22, class: 'io-value', 'text-anchor': 'end', dy: 4 });
      val.appendChild(txt('0'));
      g.appendChild(val);
      g._valText = val; g._knob = knob;
    } else {
      const bits = part.width;
      for (let b = bits - 1; b >= 0; b--) {
        const idx = bits - 1 - b;
        const cx = 18 + (idx % 4) * 22;
        const cy = bits > 4 ? 16 + Math.floor(idx / 4) * 22 : 20;
        const dot = el('g', { class: 'bit-dot', 'data-bitof': part.id, 'data-bit': b });
        dot.append(
          el('circle', { cx, cy, r: 8.5, class: 'bit-circle' }),
          el('circle', { cx, cy, r: bits > 4 ? 11 : 15, class: 'bit-hit' }),
        );
        g.appendChild(dot);
      }
      const val = el('text', { x: geo.w - 10, y: bits > 4 ? 27 : 20, class: 'io-value', 'text-anchor': 'end', dy: 4 });
      val.appendChild(txt('0'));
      g.appendChild(val);
      const bin = el('text', { x: geo.w / 2, y: geo.h - 14, class: 'io-sub', 'text-anchor': 'middle' });
      bin.appendChild(txt('0'.repeat(bits)));
      g.appendChild(bin);
      g._valText = val; g._binText = bin;
    }
  }

  _renderOUT(g, part, geo) {
    g.appendChild(el('rect', { width: geo.w, height: geo.h, rx: 14, class: 'part-body io out-body' }));
    const lbl = el('text', { x: geo.w / 2, y: -8, class: 'io-label', 'text-anchor': 'middle' });
    lbl.appendChild(txt(part.label || 'out'));
    g.appendChild(lbl);
    if (skin.breadboard) {
      const bits = part.width || 1;
      if (bits === 1) {
        ledGlyph(g, geo.w / 2, geo.h / 2 - 2, 10, 'led');
        const d = el('text', { x: geo.w / 2, y: geo.h / 2 + 1, class: 'led-digit', 'text-anchor': 'middle', dy: 4 });
        d.appendChild(txt('0')); g.appendChild(d); g._ledDigit = d;
      } else {
        for (let b = bits - 1; b >= 0; b--) {
          const idx = bits - 1 - b;
          ledGlyph(g, 18 + (idx % 4) * 22, (bits > 4 ? 16 + Math.floor(idx / 4) * 22 : 20) - 2, 7.5, 'led led-mini', { 'data-ledbit': b });
        }
        const val = el('text', { x: geo.w - 10, y: bits > 4 ? 27 : 20, class: 'io-value', 'text-anchor': 'end', dy: 4 });
        val.appendChild(txt('0')); g.appendChild(val);
        const bin = el('text', { x: geo.w / 2, y: geo.h - 14, class: 'io-sub', 'text-anchor': 'middle' });
        bin.appendChild(txt('0'.repeat(bits))); g.appendChild(bin);
        g._valText = val; g._binText = bin;
      }
      return;
    }
    if ((part.width || 1) === 1) {
      g.appendChild(el('circle', { cx: geo.w / 2, cy: geo.h / 2, r: 11, class: 'led' }));
      // the digit is the non-colour cue: readable without seeing green vs grey
      const d = el('text', { x: geo.w / 2, y: geo.h / 2, class: 'led-digit', 'text-anchor': 'middle', dy: 4 });
      d.appendChild(txt('0'));
      g.appendChild(d);
      g._ledDigit = d;
    } else {
      const bits = part.width;
      for (let b = bits - 1; b >= 0; b--) {
        const idx = bits - 1 - b;
        const cx = 18 + (idx % 4) * 22;
        const cy = bits > 4 ? 16 + Math.floor(idx / 4) * 22 : 20;
        g.appendChild(el('circle', { cx, cy, r: 8.5, class: 'led led-mini', 'data-ledbit': b }));
      }
      const val = el('text', { x: geo.w - 10, y: bits > 4 ? 27 : 20, class: 'io-value', 'text-anchor': 'end', dy: 4 });
      val.appendChild(txt('0'));
      g.appendChild(val);
      const bin = el('text', { x: geo.w / 2, y: geo.h - 14, class: 'io-sub', 'text-anchor': 'middle' });
      bin.appendChild(txt('0'.repeat(bits)));
      g.appendChild(bin);
      g._valText = val; g._binText = bin;
    }
  }

  /** Cheap pass: update wire colors, IO displays, pin dots. */
  updateSignals() {
    for (const [id, gEl] of this.wireEls) {
      const w = this.c.wires.get(id);
      if (!w) continue;
      const v = this.c.readOutput(w.from.part, w.from.pin);
      gEl.classList.toggle('on', v > 0);
      gEl.classList.toggle('floating', v === 'Z');
      if (gEl._busText) gEl._busText.textContent = String(v);
    }
    for (const [id, gEl] of this.partEls) {
      const part = this.c.parts.get(id);
      if (!part) continue;
      if (part.type === 'IN') {
        const v = this.c.getInput(id);
        gEl.classList.toggle('on', v > 0);
        if ((part.width || 1) === 1) {
          if (gEl._valText) gEl._valText.textContent = String(v);
          if (gEl._knob) gEl._knob.classList.toggle('on', v === 1);
        } else {
          if (gEl._valText) gEl._valText.textContent = String(v);
          if (gEl._binText) gEl._binText.textContent = v.toString(2).padStart(part.width || 1, '0');
          gEl.querySelectorAll('.bit-dot').forEach(d => {
            const b = +d.dataset.bit;
            d.classList.toggle('on', ((v >> b) & 1) === 1);
          });
        }
      } else if (part.type === 'OUT') {
        const v = this.c.readOut(id);
        gEl.classList.toggle('on', v > 0);
        if ((part.width || 1) === 1) {
          gEl.querySelector('.led')?.classList.toggle('lit', v === 1);
          if (gEl._ledDigit) gEl._ledDigit.textContent = v === 'Z' ? 'Z' : String(v);
        } else {
          gEl.querySelectorAll('.led-mini').forEach(d => {
            const b = +d.dataset.ledbit;
            d.classList.toggle('lit', ((v >> b) & 1) === 1);
          });
          if (gEl._valText) gEl._valText.textContent = String(v);
          if (gEl._binText) gEl._binText.textContent = v.toString(2).padStart(part.width || 1, '0');
        }
      }
      if (gEl._blade) {
        const energized = this.c.readInput(id, 'c') === 1;
        const closed = gEl._relayKind === 'make' ? energized : !energized;
        gEl._blade.setAttribute('d', bladeD(closed));
        gEl.classList.toggle('energized', energized);
        gEl._pIn.classList.toggle('on', this.c.readInput(id, 'i') === 1);
        gEl._pOut.classList.toggle('on', this.c.readOutput(id, 'o') === 1);
        gEl._coilWire.classList.toggle('on', energized);
      }
      if (gEl._busLeds) {
        const v = this.c.readOutput(id, 'out');
        const floating = v === 'Z';
        gEl.classList.toggle('floating', floating);
        for (const led of gEl._busLeds) led.classList.toggle('lit', !floating && ((v >> +led.dataset.busbit) & 1) === 1);
        gEl._busVal.textContent = floating ? '—' : String(v);
      }
      if (gEl._segs) {
        const v = this.c.readInput(id, gEl._rawSeg ? 'seg' : 'n');
        const n = typeof v === 'number' ? v : 0;
        const lit = gEl._rawSeg ? segNames(n) : SEG_DIGITS[n & 15];
        for (const [name, node] of Object.entries(gEl._segs)) node.classList.toggle('lit', lit.includes(name));
      }
      if (gEl._disp) {
        const digits = this.c.state.get(id)?.digits || [0, 0, 0, 0];
        gEl._disp.forEach((segs, i) => {
          const lit = segNames(digits[i] || 0);
          for (const [name, node] of Object.entries(segs)) node.classList.toggle('lit', lit.includes(name));
        });
      }
      if (gEl._chan) {
        const gate = this.c.readInput(id, 'g');
        const conducting = gEl._fetKind === 'p' ? gate === 0 : gate === 1;
        gEl.classList.toggle('conducting', conducting);
        gEl._pIn.classList.toggle('on', this.c.readInput(id, 'i') === 1);
        gEl._pOut.classList.toggle('on', this.c.readOutput(id, 'o') === 1);
        gEl._gateWire?.classList.toggle('on', gate === 1);
      }
      if (gEl._status) {
        const st = this.c.state.get(id) || {};
        const t = this.reg[part.type];
        const isRom = part.type === 'ROM' || part.type === 'ROM8' || part.type === 'RAM16';
        const line = isRom ? (this.c.readInput(id, t.addrPin || 'ad') & 15) : (st.pc & 15);
        if (isRom || part.type === 'CPU' || part.type === 'CPU8') {
          const [op, arg] = st.prog?.[line] || [0, 0];
          gEl._status.textContent = `${line}: ${mnemonicFor(t, op, arg)}`;
        }
      }
      // pin dots
      gEl.querySelectorAll('.pin').forEach(pinEl => {
        const [pid, pname] = pinEl.dataset.pin.split(':');
        const isOut = pinEl.classList.contains('out');
        const v = isOut ? this.c.readOutput(pid, pname) : this.c.readInput(pid, pname);
        pinEl.classList.toggle('on', v > 0);
      });
    }
  }

  // ——— selection ———
  select(sel) {
    this.sel = sel;
    this._applySelection();
    this.ev.onSelect?.(sel);
  }

  _applySelection() {
    this.svg.querySelectorAll('.selected').forEach(n => n.classList.remove('selected'));
    if (!this.sel) return;
    const map = this.sel.kind === 'part' ? this.partEls : this.wireEls;
    map.get(this.sel.id)?.classList.add('selected');
  }

  setPendingPin(pin) {
    this.pendingPin = pin;
    this.svg.querySelectorAll('.pin.pending').forEach(n => n.classList.remove('pending'));
    if (pin) {
      const gEl = this.partEls.get(pin.part);
      gEl?.querySelector(`[data-pin="${pin.part}:${pin.pin}"]`)?.classList.add('pending');
    }
    this.ev.onPickPin?.(pin);
  }

  // ——— pointer handling ———
  _hit(e) {
    let n = e.target;
    while (n && n !== this.svg) {
      if (n.dataset) {
        if (n.dataset.bitof) return { kind: 'bit', part: n.dataset.bitof, bit: +n.dataset.bit };
        if (n.dataset.pin) { const [part, pin] = n.dataset.pin.split(':'); return { kind: 'pin', part, pin }; }
        if (n.dataset.toggle) return { kind: 'toggle', part: n.dataset.toggle };
        if (n.dataset.part) return { kind: 'part', part: n.dataset.part };
        if (n.dataset.wire) return { kind: 'wire', wire: n.dataset.wire };
      }
      n = n.parentNode;
    }
    return { kind: 'bg' };
  }

  /** Mouse hover over a part (or nothing): tell the game so it can show the part's card. */
  _hover(id, e) {
    if (id === this._hoverId) return;
    this._hoverId = id;
    this.ev.onHover?.(id, e);
  }

  _down(e) {
    this._hover(null);
    clearTimeout(this._lp);
    try { this.svg.setPointerCapture(e.pointerId); } catch { /* synthetic events */ }
    const world = this.toWorld(e.clientX, e.clientY);
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (this.pointers.size === 2) {
      this.autofit = false;
      const [p1, p2] = [...this.pointers.values()];
      this.gesture = {
        kind: 'pinch',
        d0: Math.hypot(p1.x - p2.x, p1.y - p2.y),
        scale0: this.view.scale,
        mid: { x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2 },
      };
      this.overlay.textContent = '';
      return;
    }
    const hit = this._hit(e);
    this.gesture = {
      kind: 'maybe', hit, id: e.pointerId, moved: false,
      startClient: { x: e.clientX, y: e.clientY }, startWorld: world,
      view0: { ...this.view },
    };
    if (hit.kind === 'part') {
      const part = this.c.parts.get(hit.part);
      if (part && !part.fixed) this.gesture.partOffset = { x: world.x - part.x, y: world.y - part.y };
    }
    if (hit.kind === 'toggle' || hit.kind === 'bit') {
      const part = this.c.parts.get(hit.part);
      if (part && !part.fixed) this.gesture.partOffset = { x: world.x - part.x, y: world.y - part.y };
    }
    // press and hold a part (without moving) for its card — the touch version of hover
    if (hit.kind === 'part' || hit.kind === 'toggle' || hit.kind === 'bit' || hit.kind === 'pin') {
      const g = this.gesture;
      this._lp = setTimeout(() => { if (this.gesture === g && !g.moved) this.ev.onLongPress?.(hit.part, e); }, 550);
    }
  }

  _move(e) {
    const pt = this.pointers.get(e.pointerId);
    if (pt) { pt.x = e.clientX; pt.y = e.clientY; }
    const g = this.gesture;
    if (!g) {
      if (e.pointerType === 'mouse') {
        const hit = this._hit(e);
        this._hover(['part', 'pin', 'toggle', 'bit'].includes(hit.kind) ? hit.part : null, e);
      }
      return;
    }

    if (g.kind === 'pinch') {
      const [p1, p2] = [...this.pointers.values()];
      if (!p2) return;
      const d = Math.hypot(p1.x - p2.x, p1.y - p2.y);
      const mid = { x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2 };
      const before = this.toWorld(mid.x, mid.y);
      this.view.scale = Math.min(2.5, Math.max(0.25, g.scale0 * d / g.d0));
      const after = this.toWorld(mid.x, mid.y);
      this.view.x += before.x - after.x;
      this.view.y += before.y - after.y;
      this._applyView();
      return;
    }
    if (g.id !== e.pointerId) return;

    const dx = e.clientX - g.startClient.x, dy = e.clientY - g.startClient.y;
    if (g.kind === 'maybe') {
      if (Math.hypot(dx, dy) < 7) return;
      g.moved = true;
      clearTimeout(this._lp);
      const h = g.hit;
      if (h.kind === 'pin') g.kind = 'wire';
      else if ((h.kind === 'part' || h.kind === 'toggle' || h.kind === 'bit') && g.partOffset) g.kind = 'drag';
      else { g.kind = 'pan'; this.autofit = false; }
    }

    const world = this.toWorld(e.clientX, e.clientY);
    if (g.kind === 'pan') {
      this.view.x = g.view0.x - dx / this.view.scale;
      this.view.y = g.view0.y - dy / this.view.scale;
      this._applyView();
    } else if (g.kind === 'drag') {
      const part = this.c.parts.get(g.hit.part);
      if (!part) return;
      part.x = snap(world.x - g.partOffset.x);
      part.y = snap(world.y - g.partOffset.y);
      this.partEls.get(part.id)?.setAttribute('transform', `translate(${part.x},${part.y})`);
      this._redrawWiresFor(part.id);
      g.didDrag = true;
    } else if (g.kind === 'wire') {
      const from = pinPos(this.c.parts.get(g.hit.part), g.hit.pin, this.reg);
      const target = this._nearestPin(world, g.hit);
      this.overlay.textContent = '';
      const end = target ? pinPos(this.c.parts.get(target.part), target.pin, this.reg) : world;
      this.overlay.appendChild(el('path', {
        d: wirePath(from.x, from.y, end.x, end.y),
        class: `wire-rubber ${target ? 'snappable' : ''}`,
      }));
      if (target) {
        this.overlay.appendChild(el('circle', { cx: end.x, cy: end.y, r: 12, class: 'snap-ring' }));
      }
      g.snapTarget = target;
    }
  }

  _redrawWiresFor(partId) {
    for (const w of this.c.wires.values()) {
      if (w.from.part !== partId && w.to.part !== partId) continue;
      const gEl = this.wireEls.get(w.id);
      if (!gEl) continue;
      const a = pinPos(this.c.parts.get(w.from.part), w.from.pin, this.reg);
      const b = pinPos(this.c.parts.get(w.to.part), w.to.pin, this.reg);
      const d = wirePath(a.x, a.y, b.x, b.y);
      gEl.querySelectorAll('path').forEach(p => p.setAttribute('d', d));
      const badge = gEl.querySelector('.bus-badge');
      badge?.setAttribute('transform', `translate(${(a.x + b.x) / 2},${(a.y + b.y) / 2})`);
    }
  }

  /** Nearest compatible pin within touch range, excluding the origin pin. */
  _nearestPin(world, origin) {
    const originIsOut = this.c.isOutputPin(origin.part, origin.pin);
    const originDef = this.c.pinDef(origin.part, origin.pin);
    let best = null, bestD = 34 / Math.min(1, this.view.scale);
    for (const part of this.c.parts.values()) {
      const pins = this.c.pinsOf(part);
      for (const list of [pins.ins, pins.outs]) {
        const isOut = list === pins.outs;
        if (isOut === originIsOut) continue;
        for (const p of list) {
          if (part.id === origin.part && p.n === origin.pin) continue;
          if (p.w !== originDef.w) continue;
          const pos = pinPos(part, p.n, this.reg);
          const d = Math.hypot(pos.x - world.x, pos.y - world.y);
          if (d < bestD) { bestD = d; best = { part: part.id, pin: p.n }; }
        }
      }
    }
    return best;
  }

  _up(e) {
    clearTimeout(this._lp);
    const g = this.gesture;
    this.pointers.delete(e.pointerId);
    if (!g) return;
    if (g.kind === 'pinch') { if (this.pointers.size < 2) this.gesture = null; return; }
    if (g.id !== e.pointerId) return;
    this.gesture = null;
    this.overlay.textContent = '';

    if (g.kind === 'maybe' && !g.moved) { this._tap(g.hit); return; }
    if (g.kind === 'drag' && g.didDrag) { this.ev.onMove?.(); return; }
    if (g.kind === 'wire') {
      const target = g.snapTarget;
      if (target) {
        const res = this.c.connect({ part: g.hit.part, pin: g.hit.pin }, { part: target.part, pin: target.pin });
        if (res.ok) { sound.connect(); this.setPendingPin(null); this.ev.onChange?.(); }
        else this.ev.onError?.(res.error);
      }
      // released on empty space: arm tap-to-finish from the origin pin
      else { sound.pending(); this.setPendingPin({ part: g.hit.part, pin: g.hit.pin }); }
    }
  }

  _cancel(e) {
    this.pointers.delete(e.pointerId);
    this.gesture = null;
    this.overlay.textContent = '';
  }

  _tap(hit) {
    switch (hit.kind) {
      case 'pin': {
        if (this.pendingPin) {
          if (this.pendingPin.part === hit.part && this.pendingPin.pin === hit.pin) { this.setPendingPin(null); return; }
          const res = this.c.connect(this.pendingPin, { part: hit.part, pin: hit.pin });
          if (res.ok) { sound.connect(); this.setPendingPin(null); this.ev.onChange?.(); }
          else this.ev.onError?.(res.error);
        } else {
          sound.pending();
          this.setPendingPin({ part: hit.part, pin: hit.pin });
        }
        return;
      }
      case 'toggle': this.ev.onToggle?.(hit.part, null); return;
      case 'bit': this.ev.onToggle?.(hit.part, hit.bit); return;
      case 'part': {
        this.setPendingPin(null);
        this.select({ kind: 'part', id: hit.part });
        return;
      }
      case 'wire': {
        this.setPendingPin(null);
        this.select({ kind: 'wire', id: hit.wire });
        return;
      }
      default:
        this.setPendingPin(null);
        this.select(null);
    }
  }

  _wheel(e) {
    e.preventDefault();
    this.autofit = false;
    if (e.ctrlKey || e.metaKey) {
      this.zoomAt(e.clientX, e.clientY, Math.exp(-e.deltaY * 0.01));
    } else {
      this.view.x += e.deltaX / this.view.scale;
      this.view.y += e.deltaY / this.view.scale;
      this._applyView();
    }
  }

  /** Place a part at the center of the current view (tap-to-add fallback). */
  placeAtCenter(type, opts = {}) {
    const r = this.svg.getBoundingClientRect();
    const c = this.toWorld(r.left + r.width / 2, r.top + r.height / 2);
    return this._place(type, c.x, c.y, opts);
  }

  _place(type, wx, wy, opts = {}) {
    const fake = { type, width: opts.width || 1 };
    const geo = geometry(fake, this.reg);
    const part = this.c.addPart(type, snap(wx - geo.w / 2), snap(wy - geo.h / 2), opts);
    sound.place();
    this.ev.onChange?.();
    this.select({ kind: 'part', id: part.id });
    return part;
  }

  /**
   * Begin drag-placement from a palette pointerdown. Follows the pointer on
   * document level; drops on canvas; a no-move release places at view center.
   */
  startPalettePlace(type, e, opts = {}) {
    const startX = e.clientX, startY = e.clientY;
    let ghost = null, moved = false;
    const svgRect = () => this.svg.getBoundingClientRect();
    const onMove = (ev) => {
      if (!moved && Math.hypot(ev.clientX - startX, ev.clientY - startY) < 7) return;
      moved = true;
      const r = svgRect();
      const over = ev.clientX > r.left && ev.clientX < r.right && ev.clientY > r.top && ev.clientY < r.bottom;
      if (!ghost) {
        ghost = el('g', { class: 'ghost' });
        const fake = { type, width: opts.width || 1 };
        const geo = geometry(fake, this.reg);
        ghost.appendChild(el('rect', { width: geo.w, height: geo.h, rx: 10 }));
        ghost._geo = geo;
        this.overlay.appendChild(ghost);
      }
      const w = this.toWorld(ev.clientX, ev.clientY);
      ghost.setAttribute('transform', `translate(${snap(w.x - ghost._geo.w / 2)},${snap(w.y - ghost._geo.h / 2)})`);
      ghost.style.opacity = over ? 1 : 0.35;
    };
    const onUp = (ev) => {
      document.removeEventListener('pointermove', onMove);
      document.removeEventListener('pointerup', onUp);
      this.overlay.textContent = '';
      const r = svgRect();
      const over = ev.clientX > r.left && ev.clientX < r.right && ev.clientY > r.top && ev.clientY < r.bottom;
      if (moved && over) {
        const w = this.toWorld(ev.clientX, ev.clientY);
        this._place(type, w.x, w.y, opts);
      } else if (!moved && (opts.canTapPlace ? opts.canTapPlace() : true)) {
        this.placeAtCenter(type, opts);   // a plain tap drops the part in the middle of the board
      }
    };
    document.addEventListener('pointermove', onMove);
    document.addEventListener('pointerup', onUp);
  }
}

// ——— palette icons (mini previews reusing gate paths) ———
export function paletteIcon(typeId, reg) {
  const t = reg[typeId];
  if (t.shape === 'digit' || t.shape === 'disp4') {
    const svg = el('svg', { viewBox: '-2 -2 80 100', class: 'pal-icon' });
    const g = el('g');
    digitGlyph(g, { w: 76, h: 96 });
    Object.entries(g._segs).forEach(([n, node]) => { if ('abcdefg'.includes(n)) node.classList.add('lit'); });
    svg.appendChild(g);
    return svg;
  }
  if (t.shape === 'relay' || t.shape === 'fet') {
    const svg = el('svg', { viewBox: '-2 -2 100 68', class: 'pal-icon' });
    const g = el('g');
    if (t.shape === 'relay') relayGlyph(g, t.relay, false); else fetGlyph(g, t.fet, false);
    svg.appendChild(g);
    return svg;
  }
  if (t.shape === 'busbar') {
    const svg = el('svg', { viewBox: '-2 -2 64 384', class: 'pal-icon' });
    const g = el('g'); busGlyph(g, { w: 60, h: 380 }); svg.appendChild(g);
    return svg;
  }
  if (skin.breadboard) {
    const geo = geometry({ type: typeId, width: 1 }, reg);
    const svg = el('svg', { viewBox: `-2 -2 ${geo.w + 4} ${geo.h + 4}`, class: 'pal-icon' });
    const g = el('g');
    dipGlyph(g, { type: typeId }, t, geo);
    svg.appendChild(g);
    return svg;
  }
  const svg = el('svg', { viewBox: '-2 -2 68 52', class: 'pal-icon' });
  if (t.shape && GATE_PATHS[t.shape]) {
    svg.appendChild(el('path', { d: GATE_PATHS[t.shape], class: 'part-body gate' }));
    if (t.shape === 'nand') svg.appendChild(el('circle', { cx: 57, cy: 24, r: 5, class: 'gate-bubble' }));
    if (t.shape === 'not') svg.appendChild(el('circle', { cx: 47, cy: 24, r: 5, class: 'gate-bubble' }));
    if (t.shape === 'xor') svg.appendChild(el('path', { d: 'M6,5 Q18,24 6,43', class: 'xor-arc' }));
  } else {
    svg.appendChild(el('rect', { x: 6, y: 2, width: 52, height: 44, rx: 9, class: 'part-body chip' }));
    const label = el('text', { x: 32, y: 24, class: 'chip-name', 'text-anchor': 'middle', dy: 4, 'font-size': 13 });
    label.appendChild(txt((t.short || t.name).split('\n')[0].slice(0, 5)));
    svg.appendChild(label);
  }
  return svg;
}
