// main.js — boot, home screen, routing.

import { computeCosts, LEVELS, CHAPTERS, ACTS } from './levels.js';
import { Game, progressOf, isUnlocked, doneCount, store, toast } from './game.js';
import { skin } from './skin.js';

computeCosts();

const $home = (sel) => document.querySelector(sel);

const game = new Game({ onExit: () => showHome() });
window.__game = game; // debug/testing hook

function showHome() {
  $home('#screen-level').classList.add('hidden');
  $home('#screen-home').classList.remove('hidden');
  renderHome();
  history.replaceState(null, '', '#');
}

function openLevel(id, force = false) {
  if (!force && id !== 'sandbox' && !isUnlocked(id)) { toast('Solve the previous level first.', 'warn'); return; }
  $home('#screen-home').classList.add('hidden');
  $home('#screen-level').classList.remove('hidden');
  game.open(id);
  history.replaceState(null, '', `#level/${id}`);
}

function renderHome() {
  const done = doneCount();
  const total = LEVELS.length;
  const stars = LEVELS.reduce((n, l) => n + (progressOf(l.id)?.stars || 0), 0);
  const beaten = LEVELS.filter(l => progressOf(l.id)?.beat).length;
  $home('#home-progress').innerHTML = done === 0
    ? `Build a working computer, one wire at a time — starting from a single gate.`
    : `<b>${done}</b>/${total} levels · <b>${stars}</b>★ collected` +
      (beaten ? ` · <b>${beaten}</b>⚡ under par` : '') +
      (done === total ? ' · complete! 🏆' : '');

  // continue button
  const next = LEVELS.find(l => !progressOf(l.id)?.done && isUnlocked(l.id));
  const btn = $home('#btn-continue');
  if (next) {
    btn.textContent = done === 0 ? '▶  Start' : `▶  Continue: ${next.name}`;
    btn.onclick = () => openLevel(next.id);
    btn.style.display = '';
  } else {
    btn.style.display = 'none';
  }

  const wrap = $home('#chapters');
  wrap.textContent = '';
  for (const ch of CHAPTERS) {
    const levels = LEVELS.filter(l => l.chapter === ch.id);
    // an act heading above its first chapter: the story in three parts
    const act = ACTS.find(a => a.chapters[0] === ch.id);
    if (act) {
      const head = document.createElement('div');
      head.className = 'act-head';
      head.innerHTML = `<h2>${act.name}</h2><p>${act.blurb}</p>`;
      wrap.appendChild(head);
    }
    const sec = document.createElement('section');
    sec.className = 'chapter';
    sec.innerHTML = `<h2>${ch.name}</h2><p class="ch-blurb">${ch.story}</p>`;
    const grid = document.createElement('div');
    grid.className = 'level-grid';
    for (const l of levels) {
      const p = progressOf(l.id);
      const unlocked = isUnlocked(l.id);
      const card = document.createElement('button');
      card.type = 'button';
      card.className = `level-card ${p?.done ? 'done' : ''} ${unlocked ? '' : 'locked'}`;
      const num = LEVELS.indexOf(l) + 1;
      // once solved, show what it cost and what there is to beat
      const score = p?.done && l.par > 0
        ? `<span class="lv-cost${p.beat ? ' beat' : ''}">${p.beat ? '⚡ ' : ''}${p.best}<i> / ${l.par}</i></span>`
        : '';
      card.innerHTML = `
        <span class="lv-num">${unlocked ? num : '🔒'}</span>
        <span class="lv-name">${l.name}</span>
        <span class="lv-foot">
          <span class="lv-stars">${p?.done ? '★'.repeat(p.stars) + '<i>' + '★'.repeat(3 - p.stars) + '</i>' : ''}</span>
          ${score}
        </span>`;
      if (unlocked) card.onclick = () => openLevel(l.id);
      grid.appendChild(card);
    }
    sec.appendChild(grid);
    wrap.appendChild(sec);
  }

  // sandbox card
  const sand = $home('#card-sandbox');
  sand.onclick = () => openLevel('sandbox');
}

// ——— edition toggle: Circuit (schematic) or Breadboard (real parts) ———
function renderSkinToggle() {
  for (const b of document.querySelectorAll('.skin-toggle button')) {
    b.classList.toggle('active', b.dataset.skin === skin.name);
  }
  const note = $home('#edition-note');
  if (note) note.innerHTML = skin.breadboard
    ? 'Every part drawn as the real component, on a breadboard — working your way to <b>Ben Eater’s 8-bit computer</b>.'
    : 'Clean schematic symbols. Switch to Breadboard to see the real chips.';
}
for (const b of document.querySelectorAll('.skin-toggle button')) {
  b.onclick = () => { skin.set(b.dataset.skin); renderSkinToggle(); toast(skin.breadboard ? 'Breadboard edition' : 'Circuit edition'); };
}
renderSkinToggle();

$home('#btn-reset').onclick = () => {
  if (!confirm('Erase all progress and circuits?')) return;
  store.resetAll();
  renderHome();
  toast('Progress reset.');
};

// ——— testing shortcuts ———
// Jump straight to any level: append ?dev to the URL, or use nc.go('levelId').
const DEV = new URLSearchParams(location.search).has('dev');
window.nc = {
  /** Open any level immediately, locked or not. */
  go: (id) => { openLevel(id, true); return id; },
  /** Every level id, in play order. */
  levels: () => LEVELS.map((l, i) => `${i + 1}. ${l.id}${progressOf(l.id)?.done ? ' ✓' : ''}`),
  /** Mark everything solved (3 stars) so all parts are in the tray. */
  unlockAll: () => {
    const p = store.progress;
    for (const l of LEVELS) p[l.id] = p[l.id] || { done: true, stars: 3, best: l.par };
    p.__seenIntro = true;
    store.progress = p;
    renderHome();
    return doneCount() + '/' + LEVELS.length;
  },
  /** Wipe all progress and saved circuits. */
  reset: () => { store.resetAll(); renderHome(); return 'cleared'; },
  /** Load the reference solution for the level that is open. */
  solve: () => { game.loadSolution(); return 'loaded'; },
  home: () => showHome(),
};
if (DEV) console.info('[nandcraft] dev mode: nc.go(id) · nc.levels() · nc.unlockAll() · nc.solve() · nc.reset()');

// deep link — ?dev lets a hash link open a level that is still locked
const m = location.hash.match(/^#level\/([\w-]+)$/);
if (m && (m[1] === 'sandbox' || DEV || isUnlocked(m[1]))) openLevel(m[1], DEV);
else showHome();

// PWA (skipped on localhost so development always serves fresh files)
const isLocalDev = ['localhost', '127.0.0.1'].includes(location.hostname);
if ('serviceWorker' in navigator && location.protocol !== 'file:' && !isLocalDev) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
