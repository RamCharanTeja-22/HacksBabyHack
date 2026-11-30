/* =========================================================================
   DEFRAG.404 — the 404 page
   intro → BIOS boot → error → defrag → recovered

   The host serves this file with a real HTTP 404 status for every missing
   route. This script only reads location.pathname to tell the story.
   ========================================================================= */

import {
  $, $$, initShell, introDone, sound, session, lostLog, timeStamp,
  reducedMotion, mobileQuery, go, isControl, isTyping, shake, activity,
} from './core.js';
import { createHDD } from './hdd.js';

const N = 240;
const STEP_MS = 38;

/* ---------------------------------------------------------------------- */
/* 1. What did the visitor ask for?                                        */
/* ---------------------------------------------------------------------- */

function safeDecode(s) { try { return decodeURIComponent(s); } catch { return s; } }
const rawPath = (() => {
  let p = safeDecode(location.pathname || '/');
  if (p.length > 140) p = p.slice(0, 140) + '...';
  return p;
})();

/* Old DOS only understood 8.3 names: LONGFILENAME.HTML → LONGFI~1.HTM */
const DOS_BAD = /[^A-Z0-9_\-~!#$%&'()@^{}]/g;
function short83(name, isFile) {
  let base = name, ext = '';
  const dot = name.lastIndexOf('.');
  if (isFile && dot > 0) { base = name.slice(0, dot); ext = name.slice(dot + 1); }
  base = base.toUpperCase().replace(DOS_BAD, '');
  ext = ext.toUpperCase().replace(DOS_BAD, '').slice(0, 3);
  if (!base) base = 'NONAME';
  if (base.length > 8) base = base.slice(0, 6) + '~1';
  if (isFile && !ext) ext = 'HTM';
  return ext ? `${base}.${ext}` : base;
}
function toDos(path) {
  const segs = path.split('/').filter(Boolean);
  if (!segs.length) return { dos: 'C:\\INDEX.HTM', file: 'INDEX.HTM' };
  const trailing = path.endsWith('/');
  const dirs = trailing ? segs : segs.slice(0, -1);
  const file = short83(trailing ? 'index' : segs[segs.length - 1], true);
  let parts = dirs.map((d) => short83(d, false));
  if (parts.length > 5) parts = [...parts.slice(0, 2), '...', ...parts.slice(-2)];
  return { dos: 'C:\\' + [...parts, file].join('\\'), file };
}
const { dos: dosPath, file: fileName } = toDos(rawPath);

/* ---------------------------------------------------------------------- */
/* 2. "It knows the way back": guess the page they meant                   */
/* ---------------------------------------------------------------------- */

const ROUTES = {
  archive: {
    word: '/ARCHIVE', href: '/archive', label: 'Archive',
    keys: ['archive', 'archives', 'old', 'files', 'file', 'history', 'blog', 'posts', 'post', 'news',
      'articles', 'article', 'downloads', 'download', 'records', 'backup', 'backups', 'projects', 'work', 'portfolio'],
    msg: 'The page you were looking for now lives in the archive.',
  },
  about: {
    word: '/ABOUT', href: '/about', label: 'About',
    keys: ['about', 'aboutus', 'info', 'me', 'team', 'who', 'contact', 'faq', 'company', 'story', 'bio', 'whoami'],
    msg: "Closest match on this disk: the about page. That's probably what you meant.",
  },
  home: {
    word: '/HOME', href: '/', label: 'Home',
    keys: ['home', 'index', 'start', 'main', 'welcome', 'default', 'homepage', 'root', 'dashboard', 'desktop'],
    msg: 'That address points home. The home directory has been rebuilt.',
  },
};
const ARCHIVE_FILES = [
  { id: 'readme', name: 'README.TXT', keys: ['readme', 'read', 'intro'] },
  { id: 'howto', name: 'HOWTO.TXT', keys: ['howto', 'how', 'guide', 'docs', 'doc', 'documentation', 'manual', 'tutorial', 'help'] },
  { id: 'keys', name: 'KEYS.TXT', keys: ['keys', 'keyboard', 'shortcuts', 'controls', 'hotkeys'] },
  { id: 'credits', name: 'CREDITS.TXT', keys: ['credits', 'credit', 'thanks', 'license', 'licenses', 'attribution'] },
  { id: 'lostfnd', name: 'LOSTFND.LOG', keys: ['lostfound', 'lostandfound', 'lostfnd', 'guestbook'] },
];

function lev(a, b) {
  if (a === b) return 0;
  const m = a.length, n = b.length;
  if (!m) return n;
  if (!n) return m;
  let prev = Array.from({ length: n + 1 }, (_, i) => i);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[n];
}
function similarity(s, key, prefix = true) {
  if (!s || !key) return 0;
  if (s === key) return 1;
  let sim = 1 - lev(s, key) / Math.max(s.length, key.length);
  if (prefix && ((s.length >= 3 && key.startsWith(s)) || (key.length >= 4 && s.startsWith(key)))) sim = Math.max(sim, 0.82);
  return sim;
}
function guess(path) {
  const clean = (s) => s.toLowerCase().replace(/\.(html?|php|aspx?|jsp|txt|md)$/, '').replace(/[^a-z0-9]/g, '');
  const segs = path.split('/').map(clean).filter(Boolean);
  const candidates = [...segs];
  if (segs.length > 1) candidates.push(segs.join(''));
  let best = { score: 0 };
  const consider = (score, hit) => { if (score > best.score) best = { score, ...hit }; };
  candidates.forEach((c, idx) => {
    const weight = idx === segs.length - 1 ? 0.03 : 0;
    for (const f of ARCHIVE_FILES) for (const k of f.keys) consider(similarity(c, k, false) + weight + 0.01, { route: 'archive', file: f });
    for (const [id, r] of Object.entries(ROUTES)) for (const k of r.keys) consider(similarity(c, k) + weight, { route: id });
  });
  if (best.score >= 0.62) return best;
  return { score: 0, route: 'archive', file: { id: 'page', name: 'PAGE.HTM' }, fallback: true };
}
const result = (() => {
  const g = guess(rawPath);
  const r = ROUTES[g.route];
  let href = r.href, msg = r.msg;
  let openLabel = g.route === 'home' ? 'Open home' : `Open ${r.href}`;
  if (g.fallback) {
    href = '/archive#page';
    msg = 'No exact match on this disk, so the pieces were filed in the archive as PAGE.HTM, next to a map of every real page.';
    openLabel = 'Open /archive';
  } else if (g.file) {
    href = `/archive#${g.file.id}`;
    msg = `${g.file.name} turned up in the archive. That's the closest thing to what you asked for.`;
    openLabel = `Open ${g.file.name}`;
  }
  return { id: g.route, word: r.word, href, msg, openLabel, file: g.file };
})();
const WORD = result.word;

/* ---------------------------------------------------------------------- */
/* 3. The disk                                                             */
/* ---------------------------------------------------------------------- */

function hash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return ((h >>> 0) % 2147483646) + 1;
}
function rng(seed) { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; }

lostLog.add(rawPath);
const lostCount = lostLog.all().length;
const seed = hash(rawPath);
const badRatio = 0.1 + Math.min(0.1, (lostCount - 1) * 0.015);

let L = null;
function buildLayout() {
  const cols = mobileQuery.matches ? 12 : 24;
  const rows = N / cols;
  const len = WORD.length;
  const tgt = Math.floor(rows / 2) * cols + Math.floor((cols - len) / 2);
  const r = rng(seed);
  for (let i = 0; i < 5; i++) r();
  const base = [];
  for (let i = 0; i < N; i++) { const x = r(); base.push(x < 0.32 ? 1 : x < 0.32 + badRatio ? 2 : 0); }
  let secret = -1;
  for (let j = N - 1; j > tgt + len + cols; j--) if (base[j] === 2) { secret = j; break; }
  if (secret < 0) { secret = N - cols + 3; base[secret] = 2; }
  const usedTotal = base.filter((v, j) => v && j !== secret).length;
  const used = Math.min(usedTotal, tgt - 2);
  const orig = [];
  let guard = 0;
  while (orig.length < len && guard++ < 5000) {
    const i = Math.floor(r() * N);
    if (orig.includes(i) || i === secret || (i >= tgt - 2 && i < tgt + len + 2)) continue;
    orig.push(i);
  }
  return { cols, rows, len, tgt, base, used, orig, secret };
}
function lettersAt(k) {
  const map = new Map();
  let placed = 0;
  for (let i = 0; i < L.len; i++) {
    const t = L.tgt + i;
    const p = k > 0 && (t < k || L.orig[i] < k);
    if (p) placed++;
    map.set(p ? t : L.orig[i], { ch: WORD[i], p, i });
  }
  return { map, placed };
}
function cellView(j, k, map) {
  const lt = map.get(j);
  if (lt) return [lt.p ? 'c c--ok' : 'c c--frag', lt.ch];
  const isHead = k > 0 && k < N && j === k;
  if (j === L.secret && !isHead) return ['c c--bad c--secret', ''];
  if (isHead) return ['c c--head', ''];
  const v = j < k ? (j < L.used ? 1 : 0) : L.base[j];
  return [v === 1 ? 'c c--used' : v === 2 ? 'c c--bad' : 'c', ''];
}

/* ---------------------------------------------------------------------- */
/* 4. DOM                                                                  */
/* ---------------------------------------------------------------------- */

const disk = $('#disk');
const split = $('#main');
const viewport = $('#viewport');
const screenEl = $('.screen');
const panes = Object.fromEntries($$('.pane').map((p) => [p.dataset.screen, p]));
const announcer = $('#announcer');
const cells = [];
let prevKey = [];

const setText = (sel, text) => $$(sel).forEach((el) => { el.textContent = text; });
function announce(text) { announcer.textContent = ''; setTimeout(() => { announcer.textContent = text; }, 60); }

function ensureCells() {
  if (cells.length) return;
  const frag = document.createDocumentFragment();
  for (let i = 0; i < N; i++) { const d = document.createElement('div'); d.className = 'c'; frag.appendChild(d); cells.push(d); }
  disk.appendChild(frag);
}
function paint(k) {
  const { map, placed } = lettersAt(k);
  for (let j = 0; j < N; j++) {
    const [cls, ch] = cellView(j, k, map);
    const key = cls + '|' + ch;
    if (prevKey[j] !== key) { cells[j].className = cls; cells[j].textContent = ch; prevKey[j] = key; }
  }
  return placed;
}

/* The hard drive and its readouts */
const hdd = createHDD($('.js-hdd'));
const fragAngle = (i) => (L.orig[i] * 137.508) % 360;
function hddFragments() { hdd.setFragments(L.orig.map((o, i) => ({ f: o / N, a: fragAngle(i) }))); }
function readout({ status, k = 0, rpm, frags }) {
  if (status) setText('.js-r-status', status);
  setText('.js-r-track', String(Math.floor((k / N) * 47)).padStart(2, '0'));
  setText('.js-r-sector', '0x' + ((k * 17) % 4096).toString(16).toUpperCase().padStart(3, '0'));
  if (rpm != null) setText('.js-r-rpm', `${rpm} RPM`);
  if (frags) setText('.js-r-frags', frags);
}

/* ---------------------------------------------------------------------- */
/* 5. Motion helpers                                                       */
/* ---------------------------------------------------------------------- */

const flights = new Set();
function fly(i, onLand) {
  const from = cells[L.orig[i]], to = cells[L.tgt + i];
  const ra = from.getBoundingClientRect(), b = to.getBoundingClientRect();
  const a = { left: ra.left + ra.width / 2 - b.width / 2, top: ra.top + ra.height / 2 - b.height / 2, width: b.width, height: b.height };

  const ghost = document.createElement('div');
  ghost.className = 'ghost';
  ghost.style.cssText = `left:${a.left}px;top:${a.top}px;width:${a.width}px;height:${a.height}px`;
  document.body.appendChild(ghost);
  setTimeout(() => ghost.remove(), 520);

  const f = document.createElement('div');
  f.className = 'fly';
  f.textContent = WORD[i];
  f.style.cssText = `left:${a.left}px;top:${a.top}px;width:${a.width}px;height:${a.height}px;font-size:${getComputedStyle(to).fontSize}`;
  document.body.appendChild(f);
  flights.add(f);

  const dx = b.left - a.left, dy = b.top - a.top;
  const lift = -Math.max(36, Math.abs(dx) * 0.22);
  const anim = f.animate([
    { transform: 'translate(0,0) scale(1) rotate(0deg)', backgroundColor: '#ffcf7b', borderColor: '#ffcf7b' },
    { transform: `translate(${dx * 0.5}px, ${dy * 0.5 + lift}px) scale(1.75) rotate(${dx > 0 ? 9 : -9}deg)`, offset: 0.5 },
    { transform: `translate(${dx}px, ${dy}px) scale(1) rotate(0deg)`, backgroundColor: '#9dff7a', borderColor: '#9dff7a' },
  ], { duration: 600, easing: 'cubic-bezier(.45,.05,.35,1)' });
  anim.onfinish = () => { if (!flights.has(f)) return; flights.delete(f); f.remove(); onLand(); };
  anim.oncancel = () => { flights.delete(f); f.remove(); };
}
function cancelFlights() { flights.forEach((f) => f.remove()); flights.clear(); $$('.ghost').forEach((g) => g.remove()); }

function scanIn() {
  if (reducedMotion()) return;
  const r = rng(seed ^ 0x5bd1);
  cells.forEach((c) => c.style.setProperty('--d', `${Math.floor(r() * 520)}ms`));
  disk.classList.remove('is-ripple', 'is-scan-in'); void disk.offsetWidth; disk.classList.add('is-scan-in');
  setTimeout(() => disk.classList.remove('is-scan-in'), 1100);
}
function ripple() {
  if (reducedMotion()) return;
  const cx = (L.tgt % L.cols) + L.len / 2, cy = Math.floor(L.tgt / L.cols);
  cells.forEach((c, j) => {
    const x = j % L.cols, y = Math.floor(j / L.cols);
    c.style.setProperty('--d', `${Math.round(Math.hypot(x - cx, (y - cy) * 1.1) * 26)}ms`);
  });
  disk.classList.remove('is-scan-in', 'is-ripple'); void disk.offsetWidth; disk.classList.add('is-ripple');
  setTimeout(() => disk.classList.remove('is-ripple'), 1500);
}
function glitch(el) {
  if (reducedMotion() || !el) return;
  el.classList.remove('glitch'); void el.offsetWidth; el.classList.add('glitch');
  setTimeout(() => el.classList.remove('glitch'), 700);
}
function drawPanels() {
  if (reducedMotion()) return;
  $$('.nc', split).forEach((p, i) => {
    p.classList.remove('is-drawing'); void p.offsetWidth;
    p.style.animationDelay = `${i * 120}ms`;
    p.classList.add('is-drawing');
    setTimeout(() => p.classList.remove('is-drawing'), 900);
  });
}

/* ---------------------------------------------------------------------- */
/* 6. Screens                                                              */
/* ---------------------------------------------------------------------- */

let screen = null;
let bootTimer = 0;
let raf = 0;
let kNow = 0;

const STATUS_PATH = {
  boot: () => 'C:\\> BOOT',
  error: () => `C:\\> TYPE ${dosPath} · <span class="t-bad">FILE NOT FOUND</span>`,
  defrag: () => 'C:\\> DEFRAG C: /REBUILD',
  recovered: () => `C:\\> DEFRAG C: · <span class="t-ok">${fileName} RELOCATED TO ${WORD}</span>`,
};

function stopEverything() {
  clearInterval(bootTimer); clearTimeout(bootTimer);
  cancelAnimationFrame(raf);
  cancelFlights();
  delete document.body.dataset.busy;
}

function show(name, { focus = true, silent = false } = {}) {
  stopEverything();
  const changed = screen !== name;
  const fromBoot = screen === 'boot';
  screen = name;
  for (const [id, p] of Object.entries(panes)) {
    const on = id === name;
    p.classList.toggle('is-active', on);
    if (on && changed && !reducedMotion() && id !== 'boot') {
      p.classList.remove('is-entering'); void p.offsetWidth; p.classList.add('is-entering');
    }
  }
  screenEl.classList.toggle('is-booting', name === 'boot');
  split.dataset.screen = name;
  $('.js-pathbar').innerHTML = STATUS_PATH[name]();
  if (changed && name !== 'boot') {
    if (mobileQuery.matches) { if (window.scrollY > 0) window.scrollTo({ top: 0, behavior: reducedMotion() ? 'auto' : 'smooth' }); }
    else viewport.scrollTo({ top: 0, behavior: reducedMotion() ? 'auto' : 'smooth' });
  }
  if (!silent) sound.beep(name === 'recovered' ? 880 : 520);
  if (fromBoot && name !== 'boot') drawPanels();

  if (name === 'error') enterError();
  if (name === 'recovered') enterRecovered();

  if (focus) {
    const h = $('[tabindex="-1"]', panes[name]);
    if (h) h.focus({ preventScroll: true });
  }
}

/* --- BOOT --- */
function biosLogo() {
  const pattern = ['aoaoaaaoaoa', 'aoaoaoaoaoa', 'aaaoaraoaaa', 'ooaoaoaoooa', 'ooaoaaaoooa'];
  const host = $('.js-bios-logo');
  host.innerHTML = '';
  pattern.join('').split('').forEach((c, i) => {
    const d = document.createElement('i');
    d.className = c;
    host.appendChild(d);
  });
}

function runBoot() {
  show('boot', { focus: false, silent: true });
  session.set('booted', true);
  const log = $('#bootLog');
  log.innerHTML = '';
  const lines = [
    ['CPU 80486DX 33 MHZ', 'OK'],
    ['MEMORY TEST {n}K BASE', 'OK', 640],
    ['MEMORY TEST {n}K EXTENDED', 'OK', 3072],
    ['DRIVE A: 1.44 MB FLOPPY', 'OK'],
    ['DRIVE C: 40 MB FIXED DISK', 'OK'],
    ['SPINNING UP DRIVE C: · 3600 RPM', 'OK'],
    ['MOUNTING DRIVE C:', 'OK'],
  ];
  if (lostCount > 1) lines.push([`SMART: ${lostCount} LOST FILES LOGGED ON THIS MACHINE`, 'WARN']);
  lines.push([`OPENING ${dosPath}`, 'NOT FOUND']);

  hdd.spin(true, false);
  let i = 0;
  const addLine = () => {
    if (i >= lines.length) {
      clearInterval(bootTimer);
      bootTimer = setTimeout(() => { if (screen === 'boot') show('error'); }, 1100);
      return;
    }
    const [text, st, count] = lines[i++];
    const li = document.createElement('li');
    const t = document.createElement('span');
    const s = document.createElement('span');
    s.textContent = st;
    s.className = st === 'OK' ? 's-ok' : st === 'WARN' ? '' : 's-bad';
    li.append(t, s);
    log.appendChild(li);
    if (count) {
      const t0 = performance.now();
      const tick = (now) => {
        const p = Math.min(1, (now - t0) / 280);
        t.textContent = text.replace('{n}', String(Math.round(count * p)));
        if (p < 1) requestAnimationFrame(tick);
      };
      t.textContent = text.replace('{n}', '0');
      requestAnimationFrame(tick);
    } else t.textContent = text;
    activity(120);
    if (st === 'NOT FOUND') { sound.beep(140, 0.18, 0.04); shake(); } else sound.beep(220);
  };
  addLine();
  bootTimer = setInterval(addLine, 330);
}

/* --- ERROR --- */
function enterError() {
  prevKey = [];
  kNow = 0;
  paint(0);
  scanIn();
  glitch($('#errTitle'));
  $('.js-legend-ok').hidden = true;
  disk.setAttribute('aria-label', `Disk map: ${L.len} fragments of ${fileName} scattered across drive C:`);
  hddFragments();
  hdd.spin(true, false);
  hdd.seek(0);
  hdd.idle(true);
  readout({ status: 'FILE NOT FOUND', k: 0, rpm: 3600, frags: `${L.len} SCATTERED` });
}

/* --- DEFRAG --- */
function startDefrag() {
  if (reducedMotion()) { show('recovered'); return; }
  closeSecret(false);
  show('defrag');
  document.body.dataset.busy = 'true';
  $('.js-legend-ok').hidden = false;
  disk.setAttribute('aria-label', `Disk map: defragmenting, reassembling ${fileName}`);
  announce(`Defragmenting drive C. Reassembling ${fileName}.`);
  hdd.idle(false);
  hddFragments();
  hdd.spin(true, true);
  hdd.reading(true);
  readout({ status: 'DEFRAGMENTING', k: 0, rpm: 3600, frags: `0 OF ${L.len} PLACED` });

  prevKey = [];
  kNow = 0;
  paint(0);
  const placedSet = new Set();
  const fill = $('.js-fill');
  const bar = $('.progress__bar');
  const t0 = performance.now();

  const step = (now) => {
    const k = Math.min(N, Math.floor((now - t0) / STEP_MS) * 2);
    if (k !== kNow) {
      const prev = kNow;
      kNow = k;
      const { map, placed } = lettersAt(k);
      for (let j = 0; j < N; j++) {
        let [cls, ch] = cellView(j, k, map);
        const key = cls + '|' + ch;
        if (prevKey[j] === key) continue;
        const lt = map.get(j);
        if (lt && lt.p && !placedSet.has(lt.i)) {
          placedSet.add(lt.i);
          cls += ' c--land';
          const idx = lt.i;
          hdd.read(idx);
          fly(idx, () => {
            const el = cells[L.tgt + idx];
            el.classList.remove('c--land');
            el.animate([{ transform: 'scale(1.45)' }, { transform: 'scale(1)' }], { duration: 200, easing: 'ease-out' });
            sound.beep(620 + idx * 45, 0.05, 0.025);
          });
        } else if (!lt && j >= prev && j < k && j !== L.secret) {
          cls += ' c--flip';
        }
        cells[j].className = cls;
        cells[j].textContent = ch;
        prevKey[j] = key;
      }
      const pct = Math.round((k / N) * 100);
      fill.style.width = pct + '%';
      bar.setAttribute('aria-valuenow', String(pct));
      setText('.js-pct', String(pct));
      setText('.js-cluster', String(k));
      setText('.js-moveline', `READING CLUSTER ${k} · ${placed} OF ${L.len} FRAGMENTS PLACED`);
      hdd.seek(k / N + (Math.random() - 0.5) * 0.04);
      readout({ k, frags: `${placed} OF ${L.len} PLACED` });
      if (Math.floor(k / 12) !== Math.floor(prev / 12)) sound.seek();
    }
    if (k >= N) { finish(); return; }
    raf = requestAnimationFrame(step);
  };
  const finish = () => {
    const wait = () => {
      if (screen !== 'defrag') return;
      if (flights.size) { raf = requestAnimationFrame(wait); return; }
      setTimeout(() => { if (screen === 'defrag') show('recovered'); }, 380);
    };
    wait();
  };
  raf = requestAnimationFrame(step);
}

/* --- RECOVERED --- */
function enterRecovered() {
  prevKey = [];
  kNow = N;
  paint(N);
  ripple();
  $('.js-legend-ok').hidden = false;
  disk.setAttribute('aria-label', `Disk map: ${fileName} reassembled as ${WORD}`);
  hdd.reading(false);
  hdd.setFragments([]);
  hdd.spin(true, false);
  hdd.seek(0);
  readout({ status: 'FILE REBUILT', k: N, rpm: 3600, frags: `ALL ${L.len} RECOVERED` });

  const hero = $('.js-hero');
  hero.textContent = '';
  hero.setAttribute('aria-label', WORD);
  [...WORD].forEach((ch, i) => {
    const s = document.createElement('span');
    s.className = 'ch'; s.style.setProperty('--i', i); s.setAttribute('aria-hidden', 'true'); s.textContent = ch;
    hero.appendChild(s);
  });
  setText('.js-recmsg', result.msg);
  setText('.js-openlabel', result.openLabel);
  $('.js-open').href = result.href;

  const others = $('.js-others');
  others.innerHTML = '';
  Object.entries(ROUTES)
    .filter(([id]) => id !== result.id || result.file)
    .filter(([id]) => !(result.file && id === 'archive'))
    .forEach(([, r]) => {
      const li = document.createElement('li');
      const a = document.createElement('a');
      a.className = 'rowlink'; a.href = r.href;
      const p = document.createElement('span'); p.textContent = r.href;
      const l = document.createElement('span'); l.textContent = r.label;
      a.append(p, l); li.appendChild(a); others.appendChild(li);
    });

  session.set('recovered', { raw: rawPath, dos: dosPath, file: fileName, at: Date.now() });
  sound.chord([523, 659, 784, 1047]);
  announce(`Defrag complete. ${result.msg}`);
}

/* ---------------------------------------------------------------------- */
/* 7. Secret: the unmovable sector                                         */
/* ---------------------------------------------------------------------- */

const secretEl = $('#secret');
let secretOpen = false;
function openSecret() {
  const list = $('#secretList');
  list.innerHTML = '';
  const all = lostLog.all();
  all.slice(0, 12).forEach((e) => {
    const li = document.createElement('li');
    const t = document.createElement('time'); t.textContent = timeStamp(e.t);
    const p = document.createElement('span'); p.textContent = e.p;
    li.append(t, p); list.appendChild(li);
  });
  setText('.js-secret-cluster', `CLUSTER ${L.secret}`);
  setText('.js-secret-count', all.length <= 1
    ? 'Only one page has gone missing here so far. This one.'
    : `${all.length} pages have gone missing here. The disk remembers every one.`);
  secretEl.hidden = false;
  secretOpen = true;
  if (!reducedMotion()) { secretEl.classList.remove('is-entering'); void secretEl.offsetWidth; secretEl.classList.add('is-entering'); }
  secretEl.setAttribute('tabindex', '-1');
  secretEl.focus({ preventScroll: false });
  sound.chord([392, 311, 262, 196], 0.09);
  announce('Hidden file found: LOSTFND.LOG');
}
function closeSecret(refocus = true) {
  if (!secretOpen) return;
  secretOpen = false;
  secretEl.hidden = true;
  if (refocus) { const h = $('[tabindex="-1"]', panes[screen]); if (h) h.focus({ preventScroll: true }); }
}
disk.addEventListener('click', (e) => { if (e.target === cells[L.secret]) openSecret(); });

/* ---------------------------------------------------------------------- */
/* 8. Escape routes                                                        */
/* ---------------------------------------------------------------------- */

let backTimer = 0;
window.addEventListener('pagehide', () => clearTimeout(backTimer));
/* Only step back if the visitor came from a page on this site. A fresh tab,
   a typed address or a link from elsewhere would take them off the site,
   so in those cases Back goes home instead. */
const cameFromHere = (() => {
  try { return !!document.referrer && new URL(document.referrer).origin === location.origin && history.length > 1; }
  catch { return false; }
})();
function back() {
  if (cameFromHere) { history.back(); backTimer = setTimeout(() => go('/'), 900); }
  else go('/');
}
if (!cameFromHere) setText('.js-backlabel', 'Back (home)');

/* ---------------------------------------------------------------------- */
/* 9. Wiring                                                               */
/* ---------------------------------------------------------------------- */

document.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-act]');
  if (!btn) return;
  const act = btn.dataset.act;
  if (act === 'back') { e.preventDefault(); back(); }
  else if (act === 'skip') show('error');
  else if (act === 'defrag' || act === 'replay') { if (screen !== 'defrag' && screen !== 'boot') startDefrag(); }
  else if (act === 'cancel') show('error');
  else if (act === 'close-secret') closeSecret();
});

function onKey(e) {
  if (isTyping(e.target)) return false;
  const k = e.key, lower = k.toLowerCase();
  if (k === 'Escape' && secretOpen) { closeSecret(); return true; }
  if (screen === 'boot') {
    if (k === 'Escape' || ((k === 'Enter' || k === ' ') && !isControl(e.target))) { e.preventDefault(); show('error'); return true; }
    return false;
  }
  if (screen === 'error') {
    if (lower === 'd') { e.preventDefault(); startDefrag(); return true; }
    if (lower === 'b') { e.preventDefault(); back(); return true; }
    if (lower === 'a' && secretOpen) { go('/archive#lostfnd'); return true; }
  }
  if (screen === 'defrag' && k === 'Escape') { show('error'); return true; }
  if (screen === 'recovered') {
    if (k === 'Enter' && !isControl(e.target)) { e.preventDefault(); go(result.href); return true; }
    if (lower === 'r' || lower === 'd') { e.preventDefault(); startDefrag(); return true; }
  }
  return false;
}

mobileQuery.addEventListener('change', () => {
  const running = screen === 'defrag';
  L = buildLayout();
  prevKey = [];
  if (running) { startDefrag(); return; }
  paint(screen === 'recovered' ? N : 0);
  if (screen === 'error') hddFragments();
});

/* ---------------------------------------------------------------------- */
/* 10. Start                                                               */
/* ---------------------------------------------------------------------- */

$$('.js-dospath').forEach((el) => {
  el.textContent = '';
  dosPath.split('\\').forEach((part, i, all) => {
    el.append(part + (i < all.length - 1 ? '\\' : ''));
    if (i < all.length - 1) el.appendChild(document.createElement('wbr'));
  });
});
setText('.js-rawpath', rawPath);
setText('.js-file', fileName);
document.title = `404 · ${fileName} not found · DEFRAG.404`;

L = buildLayout();
ensureCells();
biosLogo();

const requested = new URLSearchParams(location.search).get('screen');
const skipBoot = requested || session.get('booted', false) || reducedMotion();
if (skipBoot) show('error', { silent: true, focus: false });
else { show('boot', { silent: true, focus: false }); }

initShell({ onKey });

introDone.then(() => {
  if (requested === 'defrag') startDefrag();
  else if (requested === 'recovered') show('recovered', { silent: true, focus: false });
  else if (!skipBoot) runBoot();
});
