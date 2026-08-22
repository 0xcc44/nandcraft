// sim.js — circuit model + simulation engine. No DOM dependencies (also used by Node tests).

export const mask = (w) => (w >= 32 ? 0xffffffff : (1 << w) - 1);

/**
 * High-impedance: a pin that is connected but driven by nothing (a transistor
 * that is switched off). Distinct from 0, which is "driven low". A plain string
 * so it survives JSON, template literals and comparisons without throwing.
 */
export const Z = 'Z';
export const isZ = (v) => v === Z;

let uid = 1;
export const newId = (prefix = 'p') => `${prefix}${uid++}`;

/**
 * A Circuit holds parts, wires and live signal values.
 * Parts reference component types in a registry (see components.js).
 * Special part types:
 *   IN  — a level input / switch. Its value lives in state {v}. One output pin "out".
 *   OUT — a level output / lamp. One input pin "in".
 * Both use part.width for their pin width.
 */
export class Circuit {
  constructor(registry) {
    this.reg = registry;
    this.parts = new Map(); // id -> {id, type, x, y, fixed, label, width}
    this.wires = new Map(); // id -> {id, from:{part,pin}, to:{part,pin}, width}
    this.state = new Map(); // partId -> mutable state object
    this.out = new Map();   // "partId.pin" -> current value of an output pin
    this.driver = new Map(); // "partId.pin" (input) -> ["partId.pin", ...] source output pins
    this.shorts = new Set();  // input-pin keys where two drivers disagree
    this.stable = true;
  }

  typeOf(part) { return this.reg[part.type]; }

  /** Pin lists for a part: {ins:[{n,w}], outs:[{n,w}]} */
  pinsOf(part) {
    const t = this.typeOf(part);
    if (part.type === 'IN') return { ins: [], outs: [{ n: 'out', w: part.width || 1 }] };
    if (part.type === 'OUT') return { ins: [{ n: 'in', w: part.width || 1 }], outs: [] };
    return { ins: t.ins, outs: t.outs };
  }

  pinDef(partId, pinName) {
    const part = this.parts.get(partId);
    if (!part) return null;
    const pins = this.pinsOf(part);
    return pins.ins.find(p => p.n === pinName) || pins.outs.find(p => p.n === pinName) || null;
  }

  isOutputPin(partId, pinName) {
    const part = this.parts.get(partId);
    if (!part) return false;
    return this.pinsOf(part).outs.some(p => p.n === pinName);
  }

  addPart(type, x, y, opts = {}) {
    const t = this.reg[type];
    if (!t && type !== 'IN' && type !== 'OUT') throw new Error(`unknown type ${type}`);
    const id = opts.id || newId();
    const part = { id, type, x, y, fixed: !!opts.fixed, label: opts.label || null, width: opts.width || 1 };
    this.parts.set(id, part);
    const init = (type === 'IN') ? { v: opts.value || 0 } : (t && t.init ? t.init() : {});
    this.state.set(id, init);
    return part;
  }

  removePart(id) {
    const part = this.parts.get(id);
    if (!part || part.fixed) return false;
    for (const [wid, w] of [...this.wires]) {
      if (w.from.part === id || w.to.part === id) this.wires.delete(wid);
    }
    this.parts.delete(id);
    this.state.delete(id);
    this._rebuildDrivers();
    return true;
  }

  /**
   * Connect two pins. Accepts either order; normalizes so `from` is an output pin.
   * Returns {ok, wire?, error?}. If the input pin is already driven, the old wire is replaced.
   */
  connect(a, b) {
    const aOut = this.isOutputPin(a.part, a.pin);
    const bOut = this.isOutputPin(b.part, b.pin);
    if (aOut === bOut) return { ok: false, error: aOut ? 'Both pins are outputs' : 'Both pins are inputs' };
    const from = aOut ? a : b;
    const to = aOut ? b : a;
    const fd = this.pinDef(from.part, from.pin);
    const td = this.pinDef(to.part, to.pin);
    if (!fd || !td) return { ok: false, error: 'Bad pin' };
    if (fd.w !== td.w) return { ok: false, error: `Width mismatch: ${fd.w}-bit → ${td.w}-bit` };
    // Tri-state sources (transistors) may share an input pin — that is how a CMOS
    // output node works. Anything else keeps the friendly replace-the-wire behaviour.
    const isTri = (partId) => !!this.reg[this.parts.get(partId)?.type]?.tri;
    const existing = [...this.wires].filter(([, w]) => w.to.part === to.part && w.to.pin === to.pin);
    const shareable = isTri(from.part) && existing.every(([, w]) => isTri(w.from.part));
    if (!shareable) for (const [wid] of existing) this.wires.delete(wid);
    const id = newId('w');
    const wire = { id, from: { ...from }, to: { ...to }, width: fd.w };
    this.wires.set(id, wire);
    this._rebuildDrivers();
    return { ok: true, wire };
  }

  removeWire(id) {
    const ok = this.wires.delete(id);
    if (ok) this._rebuildDrivers();
    return ok;
  }

  _rebuildDrivers() {
    this.driver.clear();
    for (const w of this.wires.values()) {
      const k = `${w.to.part}.${w.to.pin}`;
      const src = `${w.from.part}.${w.from.pin}`;
      const list = this.driver.get(k);
      if (list) list.push(src); else this.driver.set(k, [src]);
    }
  }

  /**
   * Value on an input pin, resolving every wire feeding it:
   *   nothing wired      -> 0   (an unconnected input reads low)
   *   every driver is Z  -> Z   (a real floating node)
   *   drivers agree      -> that value
   *   drivers disagree   -> short circuit: flagged, resolved as 0
   */
  readInput(partId, pinName) {
    const key = `${partId}.${pinName}`;
    const srcs = this.driver.get(key);
    if (!srcs) return 0;
    if (srcs.length === 1) return this.out.get(srcs[0]) ?? 0;
    let val = Z;
    for (const s of srcs) {
      const v = this.out.get(s) ?? 0;
      if (v === Z) continue;
      if (val === Z) val = v;
      else if (val !== v) { this.shorts.add(key); return 0; }
    }
    return val;
  }

  /** Value on an output pin. */
  readOutput(partId, pinName) {
    return this.out.get(`${partId}.${pinName}`) ?? 0;
  }

  setInput(partId, value) {
    const part = this.parts.get(partId);
    if (!part || part.type !== 'IN') return;
    this.state.get(partId).v = value & mask(part.width || 1);
  }

  getInput(partId) {
    return this.state.get(partId)?.v ?? 0;
  }

  /** Value shown on an OUT part. */
  readOut(partId) { return this.readInput(partId, 'in'); }

  /** Input values for a part; Z is folded to 0 for parts that cannot reason about it. */
  _readIns(part, t) {
    return t.ins.map(p => {
      const v = this.readInput(part.id, p.n);
      return (v === Z && !t.tri) ? 0 : v;
    });
  }

  _writeOuts(part, outs) {
    let changed = false;
    const pins = this.pinsOf(part);
    pins.outs.forEach((p, i) => {
      const k = `${part.id}.${p.n}`;
      const raw = outs[i] ?? 0;
      const v = raw === Z ? Z : raw & mask(p.w);
      if (this.out.get(k) !== v) { this.out.set(k, v); changed = true; }
    });
    return changed;
  }

  /**
   * Iterate evaluation until signals stop changing (or give up → oscillation).
   * Wire values persist between calls, which is what makes latch feedback work.
   *
   * Phase 1 gives synchronous semantics to edge-triggered parts (type.edge):
   * they all read the pre-settle network and commit together, so registers
   * clocked by the same edge can never race each other, whatever the wiring
   * order. Ripple-clocked parts (clock derived from another register's output)
   * still fire naturally in phase 2.
   */
  settle(maxPasses = 256) {
    this.shorts.clear();
    // Phase 0 — refresh the sources: switches, constants and the clock. Without
    // this the edge parts below would still see the *previous* clock level and
    // never detect the edge here, falling through to phase 2 where the network
    // has already moved on. That is precisely the race phase 1 exists to stop.
    for (const part of this.parts.values()) {
      if (part.type === 'OUT') continue;
      if (part.type === 'IN') { this._writeOuts(part, [this.state.get(part.id).v]); continue; }
      const t = this.reg[part.type];
      if (t && t.ins.length === 0) this._writeOuts(part, t.eval([], this.state.get(part.id)));
    }
    const buffered = [];
    for (const part of this.parts.values()) {
      const t = this.reg[part.type];
      if (!t?.edge) continue;
      buffered.push([part, t.eval(this._readIns(part, t), this.state.get(part.id))]);
    }
    for (const [part, outs] of buffered) this._writeOuts(part, outs);

    for (let pass = 0; pass < maxPasses; pass++) {
      let changed = false;
      // Edge parts go first, as one buffered batch. A clock that arrives through a
      // gate (SAP-1's HLT gate) only rises during these passes, and every register
      // on it must capture the same pre-edge picture of the network — otherwise
      // whichever register happens to be evaluated later sees its neighbours'
      // new values (the flags register would latch the sum *after* A took it).
      const batch = [];
      for (const part of this.parts.values()) {
        const t = this.reg[part.type];
        if (t?.edge) batch.push([part, t.eval(this._readIns(part, t), this.state.get(part.id))]);
      }
      for (const [part, outs] of batch) if (this._writeOuts(part, outs)) changed = true;
      for (const part of this.parts.values()) {
        if (part.type === 'OUT') continue;
        let outs;
        if (part.type === 'IN') {
          outs = [this.state.get(part.id).v];
        } else {
          const t = this.typeOf(part);
          if (t.edge) continue;   // captured in the batch above
          outs = t.eval(this._readIns(part, t), this.state.get(part.id));
        }
        if (this._writeOuts(part, outs)) changed = true;
      }
      if (!changed) {
        // OUT parts are skipped by the loop above, so their input nodes have not
        // been resolved yet — touch them so shorts on an output node are caught here
        // rather than later by whoever happens to read the value first.
        for (const p of this.parts.values()) if (p.type === 'OUT') this.readInput(p.id, 'in');
        this.stable = true;
        return true;
      }
    }
    this.stable = false;
    return false;
  }

  /** Reset all signal values and stateful parts (used before running tests). */
  reset() {
    this.out.clear();
    for (const part of this.parts.values()) {
      if (part.type === 'IN') { this.state.set(part.id, { v: 0 }); continue; }
      if (part.type === 'OUT') continue;
      const t = this.typeOf(part);
      const prev = this.state.get(part.id) || {};
      const st = t.init ? t.init() : {};
      // fixtures (e.g. a level's ROM program) keep their configured state
      if (part.stateInit) Object.assign(st, JSON.parse(JSON.stringify(part.stateInit)));
      for (const k of (t.persist || [])) if (k in prev) st[k] = prev[k];
      this.state.set(part.id, st);
    }
  }

  /**
   * Reset simulation state for a re-run, keeping authored content: a ROM or CPU
   * program (type.persist) and level fixtures survive, switch positions are left
   * alone, but registers, counters and RAM go back to zero.
   */
  resetRuntime() {
    this.out.clear();
    this.shorts.clear();
    for (const part of this.parts.values()) {
      if (part.type === 'IN' || part.type === 'OUT') continue;
      const t = this.typeOf(part);
      if (!t) continue;
      const prev = this.state.get(part.id) || {};
      const fresh = t.init ? t.init() : {};
      if (part.stateInit) Object.assign(fresh, JSON.parse(JSON.stringify(part.stateInit)));
      // authored content wins over the fixture default: rewinding a machine must
      // not erase the program someone just wrote into it
      for (const k of (t.persist || [])) if (k in prev) fresh[k] = prev[k];
      this.state.set(part.id, fresh);
    }
  }

  /** Snapshot / restore live state (so tests don't clobber interactive play). */
  snapshot() {
    return {
      out: new Map(this.out),
      state: new Map([...this.state].map(([k, v]) => [k, JSON.parse(JSON.stringify(v))])),
    };
  }
  restore(snap) {
    this.out = new Map(snap.out);
    this.state = new Map([...snap.state].map(([k, v]) => [k, JSON.parse(JSON.stringify(v))]));
  }

  /** Total NAND-equivalent cost of user-placed parts. */
  /** NAND-equivalent cost of what the player placed (level fixtures and IO parts are free). */
  nandCost() {
    let sum = 0;
    for (const part of this.parts.values()) {
      if (part.type === 'IN' || part.type === 'OUT' || part.fixed) continue;
      sum += this.reg[part.type].cost ?? 0;
    }
    return sum;
  }

  /** Serialize user-placed parts + all wires (level IO parts are recreated from the level def). */
  serialize() {
    const parts = [];
    const keyOf = new Map(); // partId -> serialized key
    for (const part of this.parts.values()) {
      if (part.fixed) { keyOf.set(part.id, part.id); continue; }
      const key = `p${parts.length}`;
      keyOf.set(part.id, key);
      const entry = [key, part.type, part.x, part.y];
      const t = this.reg[part.type];
      if ((part.width || 1) !== 1 || part.type === 'IN' || part.type === 'OUT' || t?.persist) {
        entry.push(part.width || 1);
        entry.push(part.type === 'IN' ? (this.state.get(part.id)?.v ?? 0) : 0);
      }
      if (t?.persist) {
        const extra = {};
        const st = this.state.get(part.id) || {};
        for (const k of t.persist) extra[k] = st[k];
        entry.push(JSON.parse(JSON.stringify(extra)));
      }
      parts.push(entry);
    }
    const wires = [];
    for (const w of this.wires.values()) {
      wires.push([`${keyOf.get(w.from.part)}.${w.from.pin}`, `${keyOf.get(w.to.part)}.${w.to.pin}`]);
    }
    // fixed parts are not serialised, but a program written into one must survive
    const fixtures = [];
    for (const part of this.parts.values()) {
      const t = this.reg[part.type];
      if (!part.fixed || !t?.persist) continue;
      const extra = {};
      const st = this.state.get(part.id) || {};
      for (const k of t.persist) extra[k] = st[k];
      fixtures.push([part.id, JSON.parse(JSON.stringify(extra))]);
    }
    return { parts, wires, fixtures };
  }

  /**
   * Load serialized parts/wires into this circuit (which should already contain
   * the fixed level IO parts). Refs to fixed parts use their real ids.
   */
  load(data) {
    const idOf = new Map();
    for (const p of this.parts.values()) idOf.set(p.id, p.id);
    for (const [key, type, x, y, width, value, extra] of data.parts || []) {
      if (!this.reg[type] && type !== 'IN' && type !== 'OUT') continue; // drop unknown types
      const part = this.addPart(type, x, y, { width: width || 1, value: value || 0 });
      if (extra && typeof extra === 'object') Object.assign(this.state.get(part.id), JSON.parse(JSON.stringify(extra)));
      idOf.set(key, part.id);
    }
    // a rejected wire (width mismatch, bad pin) is silent during play — the editor
    // reports it — but silence hides typos in authored solutions, so record them
    this.loadErrors = [];
    for (const [fromRef, toRef] of data.wires || []) {
      const from = parseRef(fromRef, idOf);
      const to = parseRef(toRef, idOf);
      if (!from || !to) { this.loadErrors.push(`unresolved wire ${fromRef} -> ${toRef}`); continue; }
      const res = this.connect(from, to);
      if (!res.ok) this.loadErrors.push(`${fromRef} -> ${toRef}: ${res.error}`);
    }
    for (const [id, extra] of data.fixtures || []) {
      if (this.parts.has(id)) Object.assign(this.state.get(id), JSON.parse(JSON.stringify(extra)));
    }
  }
}

export function parseRef(ref, idOf) {
  const dot = ref.lastIndexOf('.');
  if (dot < 0) return null;
  const key = ref.slice(0, dot);
  const pin = ref.slice(dot + 1);
  const part = idOf ? idOf.get(key) : key;
  if (!part) return null;
  return { part, pin };
}
