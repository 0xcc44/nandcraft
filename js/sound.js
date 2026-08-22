// sound.js — tiny synthesized SFX via Web Audio. No assets; decorative, so every
// call is safe to fail silently (no context, muted, autoplay-blocked, etc).

let ctx = null;
let master = null;
let muted = (() => {
  try { return localStorage.getItem('nandcraft.muted') === '1'; } catch { return false; }
})();

function ac() {
  try {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  } catch { return null; }
}

function note(freq, { at = 0, dur = 0.08, type = 'sine', gain = 0.08, glide = 0 } = {}) {
  if (muted) return;
  const c = ac();
  if (!c) return;
  try {
    const t0 = c.currentTime + at;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (glide) osc.frequency.exponentialRampToValueAtTime(glide, t0 + dur);
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  } catch { /* audio is decorative */ }
}

export const sound = {
  get muted() { return muted; },
  setMuted(m) {
    muted = m;
    try { localStorage.setItem('nandcraft.muted', m ? '1' : '0'); } catch { /* fine */ }
  },
  toggleMuted() { this.setMuted(!muted); return muted; },
  /** Create/resume the context inside a real user gesture (iOS requirement). */
  unlockAudio() { if (!muted) ac(); },

  // editing
  place() { note(320, { dur: 0.06, type: 'triangle', gain: 0.1 }); note(640, { at: 0.03, dur: 0.05, type: 'triangle', gain: 0.05 }); },
  connect() { note(660, { dur: 0.05, gain: 0.09 }); note(990, { at: 0.05, dur: 0.08, gain: 0.09 }); },
  pending() { note(520, { dur: 0.04, gain: 0.05 }); },
  remove() { note(300, { dur: 0.1, type: 'sawtooth', gain: 0.05, glide: 140 }); },
  tick() { note(480, { dur: 0.03, type: 'square', gain: 0.03 }); },

  // interaction
  switchOn() { note(740, { dur: 0.05, type: 'square', gain: 0.045 }); },
  switchOff() { note(420, { dur: 0.05, type: 'square', gain: 0.045 }); },
  error() { note(196, { dur: 0.13, type: 'square', gain: 0.05 }); note(185, { dur: 0.13, type: 'square', gain: 0.045 }); },

  // verdicts
  fail() { note(392, { dur: 0.16, type: 'triangle', gain: 0.09 }); note(311, { at: 0.18, dur: 0.26, type: 'triangle', gain: 0.09 }); },
  star(i) { note([659, 784, 988][i] || 988, { dur: 0.18, type: 'triangle', gain: 0.11 }); },
  victory(stars = 1) {
    [523, 659, 784, 1047].forEach((f, i) => note(f, { at: i * 0.09, dur: 0.14, type: 'triangle', gain: 0.1 }));
    if (stars === 3) {
      note(1319, { at: 0.44, dur: 0.28, type: 'triangle', gain: 0.09 });
      note(1568, { at: 0.54, dur: 0.42, gain: 0.06 });
    }
  },
};
