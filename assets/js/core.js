/* =========================================================================
   DEFRAG.404 — shared core
   storage · sound · music hook · intro cinematic · CRT transitions · LEDs
   keyboard · help dialog · screensaver · scroll reveal · offline
   ========================================================================= */

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

export const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
export const reducedMotion = () => motionQuery.matches;
export const mobileQuery = window.matchMedia('(max-width: 699px)');

document.documentElement.classList.remove('no-js');
document.documentElement.classList.add('js');

/* ---------- Storage (never throws) ---------- */
function makeStore(area) {
  const ns = 'defrag404:';
  return {
    get(key, fallback) {
      try { const v = window[area].getItem(ns + key); return v === null ? fallback : JSON.parse(v); } catch { return fallback; }
    },
    set(key, value) { try { window[area].setItem(ns + key, JSON.stringify(value)); } catch { /* ignore */ } },
    remove(key) { try { window[area].removeItem(ns + key); } catch { /* ignore */ } },
  };
}
export const store = makeStore('localStorage');
export const session = makeStore('sessionStorage');

/* ---------- Lost-and-found log ---------- */
export const lostLog = {
  all() { const l = store.get('lost', []); return Array.isArray(l) ? l : []; },
  add(path) {
    const list = this.all();
    if (list[0] && list[0].p === path && Date.now() - list[0].t < 120000) {
      list[0].t = Date.now(); store.set('lost', list); return;
    }
    list.unshift({ p: path, t: Date.now() });
    store.set('lost', list.slice(0, 40));
  },
};
export function timeStamp(t) {
  const d = new Date(t);
  const p = (n) => String(n).padStart(2, '0');
  return `${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

/* ---------- Audio context: only after the visitor has interacted ---------- */
let userActivated = false;
const activationWaiters = [];
['pointerdown', 'keydown', 'touchstart'].forEach((t) =>
  window.addEventListener(t, () => {
    if (userActivated) return;
    userActivated = true;
    activationWaiters.splice(0).forEach((fn) => fn());
  }, { capture: true, passive: true })
);
export const onActivation = (fn) => { if (userActivated) fn(); else activationWaiters.push(fn); };

let audioCtx = null;
/* force: create the context before any interaction on this page. Chrome lets
   it run when the visitor clicked through from another page of this site. */
export function getAudio(force = false) {
  if (!userActivated && !force) return null;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  try {
    if (!audioCtx) audioCtx = new AC();
    if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
    return audioCtx;
  } catch { return null; }
}

/* ---------- HDD activity LED on the monitor ---------- */
let ledTimer = 0;
export function activity(ms = 90) {
  const led = $('.led--hdd');
  if (!led) return;
  led.classList.add('is-on');
  clearTimeout(ledTimer);
  ledTimer = setTimeout(() => led.classList.remove('is-on'), ms);
}

/* ---------- Sound effects (off by default) ---------- */
export const sound = {
  get on() { return store.get('sound', false) === true; },
  set on(v) { store.set('sound', !!v); },
  ready() { return this.on ? getAudio() : null; },
  beep(freq, dur = 0.05, gain = 0.03, type = 'square') {
    const a = this.ready();
    if (!a) return;
    try {
      const o = a.createOscillator(), g = a.createGain();
      o.type = type; o.frequency.value = freq;
      g.gain.setValueAtTime(gain, a.currentTime);
      g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + dur);
      o.connect(g).connect(a.destination);
      o.start(); o.stop(a.currentTime + dur + 0.02);
    } catch { /* ignore */ }
  },
  seek(gain = 0.05) {
    activity();
    const a = this.ready();
    if (!a) return;
    try {
      const len = Math.floor(a.sampleRate * 0.025);
      const buf = a.createBuffer(1, len, a.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
      f.type = 'bandpass'; f.frequency.value = 1400 + Math.random() * 1600; f.Q.value = 1.2;
      g.gain.value = gain;
      src.buffer = buf;
      src.connect(f).connect(g).connect(a.destination);
      src.start();
    } catch { /* ignore */ }
  },
  chord(freqs, step = 0.07) { freqs.forEach((f, i) => setTimeout(() => this.beep(f, 0.09, 0.03), i * step * 1000)); },
};

/* ---------- Toast (shown on the monitor glass) ---------- */
let toastTimer;
export function toast(text) {
  const host = $('.crt') || document.body;
  let el = $('.toast', host);
  if (!el) {
    el = document.createElement('div');
    el.className = 'toast';
    el.setAttribute('role', 'status');
    host.appendChild(el);
  }
  el.textContent = text;
  el.hidden = false;
  el.style.animation = 'none'; void el.offsetWidth; el.style.animation = '';
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, 1800);
}

/* ---------- CRT page transitions ---------- */
const crt = () => $('.crt');
let leaving = false;

export function go(href) {
  if (leaving) return;
  session.set('navGesture', Date.now());
  if (musicMod && musicMod.music.playing) musicMod.music.duck();
  if (reducedMotion()) { location.href = href; return; }
  leaving = true;
  sound.beep(160, 0.12, 0.03, 'sawtooth');
  const c = crt();
  if (c) { c.classList.remove('is-on', 'is-shake'); c.classList.add('is-off'); }
  setTimeout(() => { location.href = href; }, 230);
}

/* Power-cycle: the picture collapses, the LEDs go dark, and the page
   reloads with the room intro and the BIOS boot armed again. */
export function reboot() {
  if (leaving) return;
  leaving = true;
  session.remove('intro');
  session.remove('booted');
  session.set('navGesture', Date.now());
  if (musicMod && musicMod.music.playing) musicMod.music.duck();
  sound.beep(120, 0.3, 0.04, 'sawtooth');
  const c = crt();
  if (c) { c.classList.remove('is-on', 'is-shake'); c.classList.add('is-off'); }
  $$('.led').forEach((l) => l.classList.remove('is-on'));
  setTimeout(() => location.reload(), reducedMotion() ? 0 : 700);
}

export function shake() {
  if (reducedMotion()) return;
  const c = crt();
  if (!c) return;
  c.classList.remove('is-shake', 'is-on'); void c.offsetWidth; c.classList.add('is-shake');
  setTimeout(() => c.classList.remove('is-shake'), 320);
}

window.addEventListener('pageshow', (e) => {
  if (!e.persisted) return;
  leaving = false;
  const c = crt();
  if (c) { c.classList.remove('is-off'); c.classList.add('is-on'); }
});

function interceptLinks() {
  document.addEventListener('click', (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = e.target.closest('a[href]');
    if (!a || a.target || a.hasAttribute('download')) return;
    const url = new URL(a.href, location.href);
    if (url.origin !== location.origin) return;
    if (url.pathname === location.pathname && url.hash) return;
    e.preventDefault();
    go(url.pathname + url.search + url.hash);
  });
}

/* ---------- Intro cinematic: dark room → power on → camera push-in ---------- */
let introResolve;
export const introDone = new Promise((r) => { introResolve = r; });

function runIntro() {
  const html = document.documentElement;
  if (!html.classList.contains('is-intro')) { introResolve(); return; }
  session.set('intro', true);
  const pwr = $('.led--pwr');
  let finished = false;
  const timers = [];
  const finish = () => {
    if (finished) return;
    finished = true;
    timers.forEach(clearTimeout);
    html.classList.add('is-powered');
    html.classList.remove('is-intro');
    if (pwr) pwr.classList.add('is-on');
    window.removeEventListener('keydown', skip, true);
    window.removeEventListener('pointerdown', skip, true);
    setTimeout(() => html.classList.remove('is-powered'), 50);
    introResolve();
  };
  const skip = (e) => {
    if (e.type === 'keydown') { e.preventDefault(); e.stopImmediatePropagation(); }
    const sc = $('.scene');
    if (sc) { sc.style.transition = 'none'; requestAnimationFrame(() => { sc.style.transition = ''; }); }
    finish();
  };
  window.addEventListener('keydown', skip, true);
  window.addEventListener('pointerdown', skip, true);

  timers.push(setTimeout(() => { if (pwr) pwr.classList.add('is-on'); activity(200); }, 450));
  timers.push(setTimeout(() => {
    html.classList.add('is-powered');
    const c = crt();
    if (c) { c.classList.remove('is-on'); void c.offsetWidth; c.classList.add('is-on'); }
  }, 850));
  timers.push(setTimeout(() => { html.classList.remove('is-intro'); }, 1250));
  timers.push(setTimeout(finish, 2750));
}

/* ---------- Toggles: sound + music ---------- */
function paintToggles() {
  $$('[data-sound]').forEach((b) => {
    b.setAttribute('aria-pressed', String(sound.on));
    $$('.lbl-state', b).forEach((s) => { s.textContent = sound.on ? 'ON' : 'OFF'; });
  });
  const mOn = store.get('music', false) === true;
  $$('[data-music]').forEach((b) => {
    b.setAttribute('aria-pressed', String(mOn));
    $$('.lbl-state', b).forEach((s) => { s.textContent = mOn ? 'ON' : 'OFF'; });
  });
}
export function toggleSound() {
  sound.on = !sound.on;
  paintToggles();
  if (sound.on) sound.chord([440, 660]);
  toast(sound.on ? 'SOUND EFFECTS ON' : 'SOUND EFFECTS OFF');
}

let musicMod = null;
async function loadMusic() {
  if (!musicMod) musicMod = await import('./music.js');
  return musicMod.music;
}
export async function toggleMusic() {
  const on = !(store.get('music', false) === true);
  store.set('music', on);
  paintToggles();
  const m = await loadMusic();
  if (on) { m.start({ fresh: true }); toast('NOW PLAYING · "LOST SECTORS"'); drawViz(m); }
  else { m.stop(); toast('MUSIC OFF'); }
}

let vizRaf = 0;
const IDLE_BARS = [0.25, 0.45, 0.3, 0.6, 0.35];
function paintBars(ctx, w, h, level) {
  ctx.clearRect(0, 0, w, h);
  const bars = 5, gap = 2, bw = Math.floor((w - gap * (bars - 1)) / bars);
  ctx.fillStyle = level ? '#1a1a16' : 'rgba(26,26,22,.4)';
  for (let i = 0; i < bars; i++) {
    const v = level ? Math.max(0.12, level(i)) : IDLE_BARS[i];
    const bh = Math.max(2, Math.round(v * h));
    ctx.fillRect(i * (bw + gap), h - bh, bw, bh);
  }
}
function drawViz(m) {
  cancelAnimationFrame(vizRaf);
  const canvases = $$('.viz');
  if (!canvases.length) return;
  const data = new Uint8Array(32);
  const tick = () => {
    const playing = m.playing && m.analyser;
    if (playing) m.analyser.getByteFrequencyData(data);
    canvases.forEach((cv) => {
      const ctx = cv.getContext('2d');
      const w = cv.width, h = cv.height;
      ctx.clearRect(0, 0, w, h);
      paintBars(ctx, w, h, playing ? (i) => data[1 + i * 4] / 255 : null);
    });
    if (playing) vizRaf = requestAnimationFrame(tick);
  };
  tick();
}

/* ---------- Help dialog ---------- */
let helpOpen = false;
let helpReturn = null;
export function openHelp() {
  if (helpOpen) return;
  helpOpen = true;
  helpReturn = document.activeElement;
  const host = $('.screen') || document.body;
  const wrap = document.createElement('div');
  wrap.className = 'dialog-wrap';
  wrap.innerHTML = `
    <div class="dialog" role="dialog" aria-modal="true" aria-labelledby="helpTitle">
      <h2 id="helpTitle">KEYBOARD · DEFRAG.404</h2>
      <div class="dialog__body">
      <p class="lede" style="max-width:none">This whole site is an old computer. Every action has a key, shown in brackets on its button.</p>
      <ul class="keys">
        <li><span><span class="kbd">[H]</span></span><span>Home, from anywhere</span></li>
        <li><span><span class="kbd">[A]</span></span><span>Archive</span></li>
        <li><span><span class="kbd">[I]</span></span><span>About this machine</span></li>
        <li><span><span class="kbd">[D]</span></span><span>Defragment (on a missing page)</span></li>
        <li><span><span class="kbd">[L]</span></span><span>Lose a page on purpose</span></li>
        <li><span><span class="kbd">[M]</span></span><span>Music on / off</span></li>
        <li><span><span class="kbd">[S]</span></span><span>Sound effects on / off</span></li>
        <li><span><span class="kbd">[P]</span></span><span>Power button: restart and replay the intro</span></li>
        <li><span><span class="kbd">[Esc]</span></span><span>Skip · cancel · close</span></li>
      </ul>
      <div class="row"><button class="btn btn--primary btn--sm" type="button" data-close><span class="chip">[Esc]</span>Close</button></div>
      </div>
    </div>`;
  host.appendChild(wrap);
  const btn = $('[data-close]', wrap);
  btn.addEventListener('click', closeHelp);
  wrap.addEventListener('click', (e) => { if (e.target === wrap) closeHelp(); });
  wrap.addEventListener('keydown', (e) => {
    if (e.key === 'Tab') { e.preventDefault(); btn.focus(); }
  });
  btn.focus();
  sound.beep(520);
}
export function closeHelp() {
  if (!helpOpen) return false;
  helpOpen = false;
  const w = $('.dialog-wrap');
  if (w) w.remove();
  if (helpReturn && helpReturn.focus) helpReturn.focus({ preventScroll: true });
  return true;
}

/* ---------- Keyboard helpers ---------- */
export function isTyping(el) {
  if (!el) return false;
  const t = el.tagName;
  return t === 'INPUT' || t === 'TEXTAREA' || t === 'SELECT' || el.isContentEditable;
}
export function isControl(el) {
  return !!el && el !== document.body && (el.tagName === 'BUTTON' || el.tagName === 'A' || isTyping(el));
}

/* ---------- Screensaver: flying sectors, on the monitor glass ---------- */
function screensaver() {
  const IDLE = 75000;
  let timer = 0, saver = null, raf = 0;
  const stop = () => { if (!saver) return false; cancelAnimationFrame(raf); saver.remove(); saver = null; return true; };
  const start = () => {
    if (reducedMotion() || document.hidden || saver || leaving || helpOpen) return;
    if (document.body.dataset.busy === 'true') { arm(); return; }
    const host = $('.crt') || document.body;
    saver = document.createElement('div');
    saver.className = 'saver';
    saver.setAttribute('aria-hidden', 'true');
    saver.innerHTML = '<canvas></canvas><div class="saver__msg">DEFRAG.404 · PRESS ANY KEY</div>';
    host.appendChild(saver);
    const cv = saver.querySelector('canvas'), ctx = cv.getContext('2d');
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const r = saver.getBoundingClientRect();
    cv.width = Math.max(1, r.width * dpr); cv.height = Math.max(1, Math.min(r.height, innerHeight) * dpr);
    const colors = ['#ffcf7b', '#ffcf7b', '#ffcf7b', '#7a6847', '#9dff7a', '#ec3013'];
    const stars = Array.from({ length: 220 }, () => ({ x: (Math.random() - 0.5) * 2, y: (Math.random() - 0.5) * 2, z: Math.random(), c: colors[(Math.random() * colors.length) | 0] }));
    const tick = () => {
      if (!saver) return;
      const w = cv.width, h = cv.height;
      ctx.fillStyle = 'rgba(7,7,6,0.35)'; ctx.fillRect(0, 0, w, h);
      for (const s of stars) {
        s.z -= 0.006;
        if (s.z <= 0.02) { s.x = (Math.random() - 0.5) * 2; s.y = (Math.random() - 0.5) * 2; s.z = 1; }
        const px = w / 2 + (s.x / s.z) * w * 0.35, py = h / 2 + (s.y / s.z) * h * 0.35;
        const size = Math.max(1, (1 - s.z) * 14 * dpr);
        ctx.fillStyle = s.c; ctx.fillRect(px - size / 2, py - size / 2, size, size);
      }
      raf = requestAnimationFrame(tick);
    };
    tick();
  };
  const arm = () => { clearTimeout(timer); timer = setTimeout(start, IDLE); };
  const wake = (e) => { if (stop()) { e.preventDefault(); e.stopImmediatePropagation(); } arm(); };
  ['keydown', 'pointerdown', 'wheel', 'touchstart'].forEach((t) => window.addEventListener(t, wake, { capture: true, passive: false }));
  window.addEventListener('pointermove', () => { if (!saver) arm(); }, { passive: true });
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); else arm(); });
  arm();
}

/* ---------- Scroll reveal ---------- */
function revealOnScroll() {
  const items = $$('.reveal');
  if (!items.length) return;
  if (reducedMotion() || !('IntersectionObserver' in window)) { items.forEach((i) => i.classList.add('is-in')); return; }
  const io = new IntersectionObserver((entries) => {
    entries.forEach((en) => { if (en.isIntersecting) { en.target.classList.add('is-in'); io.unobserve(en.target); } });
  }, { threshold: 0.12 });
  items.forEach((i) => io.observe(i));
}

/* ---------- Wheel over the room scrolls the screen ---------- */
function forwardWheel() {
  const vp = $('.viewport');
  const room = $('.room');
  if (!vp || !room) return;
  room.addEventListener('wheel', (e) => {
    if (mobileQuery.matches || e.target.closest('.viewport') || e.target.closest('.dialog-wrap') || e.target.closest('.bios')) return;
    vp.scrollBy({ top: e.deltaY, left: 0 });
  }, { passive: true });
}

/* ---------- Clock ---------- */
function clock() {
  const els = $$('.js-clock');
  if (!els.length) return;
  const p = (n) => String(n).padStart(2, '0');
  const tick = () => { const d = new Date(); els.forEach((e) => { e.textContent = `${p(d.getHours())}:${p(d.getMinutes())}`; }); };
  tick();
  setInterval(tick, 10000);
}

function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  const secure = location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1';
  if (!secure) return;
  window.addEventListener('load', () => { navigator.serviceWorker.register('/sw.js').catch(() => {}); });
}

/* ---------- Boot the shell on every page ---------- */
export function initShell({ onKey } = {}) {
  $$('.kb').forEach((kb) => {
    if (kb.children.length) return;
    kb.innerHTML = '<i></i>'.repeat(60) + '<i class="w2"></i><i class="w2"></i><i class="w7"></i><i class="w2"></i><i class="w2"></i>';
  });
  const c = crt();
  const intro = document.documentElement.classList.contains('is-intro');
  if (c && !reducedMotion() && !intro) c.classList.add('is-on');
  if (!intro) { const pwr = $('.led--pwr'); if (pwr) pwr.classList.add('is-on'); }

  paintToggles();
  $$('[data-sound]').forEach((b) => b.addEventListener('click', toggleSound));
  $$('[data-music]').forEach((b) => b.addEventListener('click', toggleMusic));
  $$('[data-help]').forEach((b) => b.addEventListener('click', openHelp));
  $$('[data-power]').forEach((b) => b.addEventListener('click', reboot));

  $$('.viz').forEach((cv) => paintBars(cv.getContext('2d'), cv.width, cv.height, null));

  /* Music the visitor switched on keeps playing across pages, from the same
     point in the song. If the browser blocks audio until a click, it resumes
     on the first key press or tap. */
  const cameByClick = Date.now() - Number(session.get('navGesture', 0)) < 5000;
  session.remove('navGesture');
  if (store.get('music', false) === true) {
    /* Only start audio straight away when the browser will allow it: after a
       click on another page of this site (Chrome), or when the browser says
       so (Firefox). Otherwise wait quietly for the first key press or tap,
       so the console never shows an autoplay warning. */
    let allowed = cameByClick;
    if (typeof navigator.getAutoplayPolicy === 'function') {
      try { allowed = navigator.getAutoplayPolicy('audiocontext') === 'allowed'; } catch { /* keep guess */ }
    }
    loadMusic().then((m) => {
      if (allowed) {
        const ctx = getAudio(true);
        if (ctx && ctx.state === 'running') { m.start(); drawViz(m); return; }
      }
      onActivation(() => { m.start(); drawViz(m); });
    });
  }

  interceptLinks();

  window.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (helpOpen) { if (e.key === 'Escape') { e.preventDefault(); closeHelp(); } return; }
    if (onKey && onKey(e) === true) return;
    if (isTyping(e.target)) return;
    const k = e.key.toLowerCase();
    const map = { h: '/', a: '/archive', i: '/about' };
    if (map[k]) {
      e.preventDefault();
      if (location.pathname.replace(/\/$/, '') === map[k].replace(/\/$/, '')) return;
      go(map[k]);
    } else if (k === 's') { e.preventDefault(); toggleSound(); }
    else if (k === 'm') { e.preventDefault(); toggleMusic(); }
    else if (k === 'l') { e.preventDefault(); go('/deep/lost/page'); }
    else if (k === 'p') { e.preventDefault(); reboot(); }
    else if (e.key === '?') { e.preventDefault(); openHelp(); }
  });

  clock();
  forwardWheel();
  revealOnScroll();
  screensaver();
  registerServiceWorker();
  runIntro();
  document.documentElement.classList.add('ready');
}
