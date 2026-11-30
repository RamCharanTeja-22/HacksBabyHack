/* =========================================================================
   DEFRAG.404 — home
   pixel title · live hard drive · motion reels · try-it · prompt · lost & found
   ========================================================================= */

import {
  $, $$, initShell, introDone, go, lostLog, timeStamp, reducedMotion,
  isTyping, toggleSound, sound, shake, activity, reboot,
} from './core.js';

/* ---------- Pixel title: DEFRAG.404 assembles itself from scattered pixels ---------- */
const FONT = {
  D: ['11110', '10001', '10001', '10001', '10001', '10001', '11110'],
  E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
  F: ['11111', '10000', '10000', '11110', '10000', '10000', '10000'],
  R: ['11110', '10001', '10001', '11110', '10100', '10010', '10001'],
  A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
  G: ['01110', '10001', '10000', '10111', '10001', '10001', '01111'],
  '.': ['00000', '00000', '00000', '00000', '00000', '01100', '01100'],
  4: ['00010', '00110', '01010', '10010', '11111', '00010', '00010'],
  0: ['01110', '10001', '10011', '10101', '11001', '10001', '01110'],
};

function buildTitle() {
  const host = $('.js-pixtitle');
  if (!host) return null;
  const text = 'DEFRAG.404';
  const pixels = [];
  [...text].forEach((ch, ci) => {
    FONT[ch].forEach((row, y) => {
      [...row].forEach((b, x) => {
        if (b !== '1') return;
        const i = document.createElement('i');
        const gx = ci * 6 + x;
        i.style.setProperty('--x', gx);
        i.style.setProperty('--y', y);
        i.style.setProperty('--sx', `${(Math.random() - 0.5) * 140}cqw`);
        i.style.setProperty('--sy', `${(Math.random() - 0.5) * 50}cqw`);
        i.style.setProperty('--r', `${(Math.random() - 0.5) * 360}deg`);
        i.style.setProperty('--d', `${Math.round(Math.random() * 650 + gx * 9)}ms`);
        if (ci >= 6) i.classList.add('is-red');
        host.appendChild(i);
        pixels.push({ el: i, gx, y });
      });
    });
  });
  return { host, pixels };
}

const title = buildTitle();

function assemble() {
  if (!title) return;
  if (reducedMotion()) { title.host.classList.add('is-built'); return; }
  requestAnimationFrame(() => requestAnimationFrame(() => title.host.classList.add('is-built')));
  setTimeout(() => sound.seek(0.03), 400);

  /* Now and then a few pixels come loose and snap back */
  setInterval(() => {
    if (document.hidden) return;
    const n = 4 + Math.floor(Math.random() * 6);
    for (let k = 0; k < n; k++) {
      const p = title.pixels[Math.floor(Math.random() * title.pixels.length)];
      p.el.style.setProperty('--jx', `${(Math.random() - 0.5) * 8}cqw`);
      p.el.style.setProperty('--jy', `${(Math.random() - 0.5) * 6}cqw`);
      p.el.classList.add('is-loose');
      setTimeout(() => p.el.classList.remove('is-loose'), 260);
    }
    activity(100);
  }, 6000);

  /* Pixels near the pointer scatter away from it */
  let last = 0;
  title.host.addEventListener('pointermove', (e) => {
    const now = performance.now();
    if (now - last < 40) return;
    last = now;
    const r = title.host.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * 59;
    const py = ((e.clientY - r.top) / r.width) * 59;
    for (const p of title.pixels) {
      const dx = p.gx + 0.5 - px, dy = p.y + 0.5 - py;
      const d = Math.hypot(dx, dy);
      if (d < 3.2) {
        const push = (3.2 - d) * 1.4;
        p.el.style.setProperty('--jx', `${(dx / (d || 1)) * push}cqw`);
        p.el.style.setProperty('--jy', `${(dy / (d || 1)) * push}cqw`);
        p.el.classList.add('is-loose');
        clearTimeout(p.t);
        p.t = setTimeout(() => p.el.classList.remove('is-loose'), 320);
      }
    }
  });
}

const lost = lostLog.all();

/* ---------- Trailer: a real recording of the 404 page ---------- */
function trailer() {
  const v = $('.js-trailer');
  if (!v) return;
  const btn = $('.js-tplay');
  const tc = $('.js-ttc');
  const bar = $('.js-tbar');
  const frame = v.closest('.trailer__frame');
  let userPaused = reducedMotion();
  let visible = false;
  const fmt = (t) => `00:${String(Math.floor(t)).padStart(2, '0')}`;
  const paint = () => {
    const playing = !v.paused;
    btn.textContent = playing ? 'PAUSE' : 'PLAY';
    btn.setAttribute('aria-label', playing ? 'Pause trailer' : 'Play trailer');
    frame.classList.toggle('is-paused', !playing);
  };
  const sync = () => { if (!userPaused && visible) v.play().catch(() => {}); else v.pause(); };
  btn.addEventListener('click', () => { userPaused = !v.paused ? true : false; if (!userPaused) visible = true; sync(); });
  v.addEventListener('play', paint);
  v.addEventListener('pause', paint);
  v.addEventListener('timeupdate', () => {
    const d = v.duration || 18;
    tc.textContent = `${fmt(v.currentTime)} / ${fmt(d)}`;
    bar.style.transform = `scaleX(${v.currentTime / d})`;
  });
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([en]) => { visible = en.isIntersecting; sync(); }, { threshold: 0.3 }).observe(v);
  } else { visible = true; sync(); }
  paint();
}

/* ---------- Motion reels ---------- */
function reels() {
  $$('[data-reel]').forEach((reel, idx) => {
    const btn = $('.reel__play', reel);
    const tc = $('.js-tc', reel);
    const bar = $('.reel__bar i', reel);
    let userPaused = false;
    let visible = false;
    const anims = () => reel.getAnimations ? reel.getAnimations({ subtree: true }) : [];
    const set = (play) => {
      anims().forEach((a) => { try { play ? a.play() : a.pause(); } catch { /* ignore */ } });
      reel.classList.toggle('is-paused', !play);
    };
    const paint = () => {
      btn.textContent = userPaused ? 'PLAY' : 'PAUSE';
      btn.setAttribute('aria-label', `${userPaused ? 'Play' : 'Pause'} reel ${idx + 1}`);
    };
    btn.addEventListener('click', () => {
      userPaused = !userPaused;
      set(!userPaused && visible);
      paint();
    });
    if (reducedMotion()) {
      userPaused = true;
      set(false);
      anims().forEach((a) => { try { a.currentTime = 3800; } catch { /* ignore */ } });
      paint();
    }
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(([en]) => {
        visible = en.isIntersecting;
        if (!userPaused) set(visible);
      }, { threshold: 0.25 }).observe(reel);
    } else visible = true;
    setInterval(() => {
      const a = bar.getAnimations ? bar.getAnimations()[0] : null;
      if (!a) return;
      const t = (Number(a.currentTime) || 0) % 6000;
      tc.textContent = `00:0${Math.floor(t / 1000)} / 00:06`;
    }, 250);
  });
}
reels();

/* ---------- Try it ---------- */
$('.js-host').textContent = `${location.host || 'yoursite'}/`;
$('#addrForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const input = $('#addrIn');
  let v = (input.value || input.placeholder || 'abuot').trim();
  v = v.replace(/^https?:\/\/[^/]+/i, '').replace(/^\/+/, '');
  const path = '/' + v.split('/').map((s) => encodeURIComponent(s)).join('/');
  sound.beep(330, 0.04);
  go(path);
});

/* ---------- Lost & found ---------- */
function lostSection() {
  const list = $('.js-lost-list');
  $('.js-s-lost').textContent = String(lost.length);
  $('.js-s-health').textContent = `${Math.max(60, 100 - lost.length * 3)}%`;
  list.innerHTML = '';
  if (!lost.length) {
    const li = document.createElement('li');
    const a = document.createElement('a');
    a.href = '/deep/lost/page';
    a.innerHTML = '<span>Nothing lost yet. Lose your first page</span><time>[L]</time>';
    li.appendChild(a);
    list.appendChild(li);
    return;
  }
  lost.slice(0, 12).forEach((e) => {
    const li = document.createElement('li');
    const a = document.createElement('a');
    a.href = e.p;
    const p = document.createElement('span'); p.textContent = e.p;
    const t = document.createElement('time'); t.textContent = timeStamp(e.t);
    a.append(p, t);
    li.appendChild(a);
    list.appendChild(li);
  });
}
lostSection();

/* ---------- The prompt ---------- */
const out = $('#shellOut');
const shellBox = $('#shell');
const input = $('#shellIn');
const past = [];
let pastIdx = 0;

function print(text, cls) {
  const d = document.createElement('div');
  if (cls) d.className = cls;
  d.textContent = text;
  out.appendChild(d);
  while (out.children.length > 60) out.firstChild.remove();
  shellBox.scrollTop = shellBox.scrollHeight;
}
const HELP = [
  'HELP       THIS LIST',
  'DIR        LIST FILES',
  'CD NAME    OPEN A DIRECTORY (ARCHIVE, ABOUT)',
  'TYPE FILE  SHOW A FILE (README.TXT, LOSTFND.LOG)',
  'UNDELETE   LIST EVERY PAGE YOU HAVE LOST HERE',
  'DEFRAG     LOSE A PAGE, THEN WATCH IT COME BACK',
  'MUSIC      PLAY "LOST SECTORS"',
  'SOUND      SOUND EFFECTS ON OR OFF',
  'REBOOT     RESTART THE COMPUTER (REPLAYS THE INTRO)',
  'VER  DATE  TIME  CLS  WHOAMI',
  '/ANY/PATH  GO TO ANY ADDRESS',
];
const ROUTES = { archive: '/archive', about: '/about', 'about.txt': '/about', home: '/', '\\': '/', '/': '/', '..': '/' };

/* TMP\NOTES.TXT → /tmp/notes.txt */
function toWebPath(p) {
  const clean = p.replace(/\\/g, '/').replace(/^\/+|\/+$/g, '').toLowerCase();
  return '/' + clean.split('/').filter(Boolean).map((x) => encodeURIComponent(x)).join('/');
}

function undelete() {
  const list = lostLog.all();
  if (!list.length) { print('NOTHING TO UNDELETE. NO PAGES HAVE BEEN LOST HERE YET.'); print('LOSE ONE ON PURPOSE: TYPE /ANY/ADDRESS', 'dim'); return; }
  print(`${list.length} LOST PAGE(S) FOUND IN LOSTFND.LOG:`, 'ok');
  list.slice(0, 10).forEach((e) => print(`  ${timeStamp(e.t)}  ${e.p}`));
  if (list.length > 10) print(`  ... AND ${list.length - 10} MORE. SEE /archive#lostfnd`, 'dim');
}

function run(raw) {
  const line = raw.trim();
  print(`C:\\> ${line.toUpperCase()}`, 'dim');
  if (!line) return;
  past.push(line);
  pastIdx = past.length;
  activity(120);
  if (line.startsWith('/')) { print(`OPENING ${line} ...`); go(line); return; }
  const dos = line.match(/^(?:[a-z]:)?\\(.*)$/i);
  if (dos) {
    const path = toWebPath(dos[1]);
    print(`OPENING ${path} ...`);
    go(path);
    return;
  }
  const [cmdRaw, ...rest] = line.split(/\s+/);
  const cmd = cmdRaw.toLowerCase();
  const arg = rest.join(' ').toLowerCase();
  switch (cmd) {
    case 'help': case '?': HELP.forEach((h) => print(h)); break;
    case 'dir': case 'ls':
      print(' VOLUME IN DRIVE C IS DEFRAG404');
      print(' ARCHIVE      <DIR>        11-30-26');
      print(' ABOUT    TXT        512   11-30-26');
      print(' LOST     LNK         64   11-30-26   -> NOWHERE');
      print('        3 FILE(S)   39,845,888 BYTES FREE');
      break;
    case 'cd': case 'chdir': case 'open': {
      const a = arg.replace(/\\/g, '/');
      const target = ROUTES[arg] || ROUTES[a.replace(/^\/+/, '')] || (a.startsWith('/') && a.length > 1 ? toWebPath(a) : null);
      if (target) go(target);
      else if (!arg) print('C:\\');
      else { print(`INVALID DIRECTORY - ${arg.toUpperCase()}`, 'err'); print(`IT ISN'T HERE. TRY IT ANYWAY: /${arg.replace(/[^a-z0-9-]/g, '')}`, 'dim'); }
      break;
    }
    case 'type': case 'cat':
      if (arg === 'readme.txt' || arg === 'readme') go('/archive#readme');
      else if (arg === 'about.txt' || arg === 'about') go('/about');
      else if (arg.startsWith('lostfnd') || arg === 'lost') undelete();
      else if (arg === 'lost.lnk') print('SHORTCUT TARGET: /deep/lost/page (MISSING)');
      else print(`FILE NOT FOUND - ${arg.toUpperCase() || '?'}`, 'err');
      break;
    case 'undelete': undelete(); break;
    case 'defrag': {
      const id = Math.random().toString(36).slice(2, 7);
      print('LOSING A RANDOM PAGE ...');
      go(`/c/temp/lost-${id}`);
      break;
    }
    case 'music': document.querySelector('[data-music]').click(); print('TOGGLING MUSIC ...'); break;
    case 'sound':
      if ((arg === 'on' && !sound.on) || (arg === 'off' && sound.on) || !arg) toggleSound();
      print(sound.on ? 'SOUND ON' : 'SOUND OFF');
      break;
    case 'reboot': case 'restart': case 'shutdown': print('RESTARTING ...'); reboot(); break;
    case 'ver': print('DEFRAG.404 DOS VERSION 4.04'); break;
    case 'date': print(`CURRENT DATE IS ${new Date().toDateString().toUpperCase()}`); break;
    case 'time': print(`CURRENT TIME IS ${new Date().toLocaleTimeString().toUpperCase()}`); break;
    case 'cls': case 'clear': out.innerHTML = ''; break;
    case 'whoami': print("A VISITOR. PROBABLY LOST. THAT'S OK, MOST PEOPLE HERE ARE."); break;
    case 'echo': print(rest.join(' ').toUpperCase()); break;
    case 'exit': case 'quit': print("YOU'RE ALREADY HOME. THERE'S NOWHERE SAFER."); break;
    case 'format':
      print('FORMAT C: ... NICE TRY.', 'err');
      print('THIS DISK HAS BEEN THROUGH ENOUGH.');
      shake();
      sound.beep(110, 0.25, 0.04, 'sawtooth');
      break;
    case 'del': case 'rm': case 'deltree': print('ACCESS DENIED. NOTHING GETS DELETED HERE. ONLY LOST.', 'err'); break;
    case 'hello': case 'hi': print("HELLO. TYPE HELP IF YOU'RE LOST."); break;
    default: {
      print('BAD COMMAND OR FILE NAME', 'err');
      const word = toWebPath(cmdRaw).slice(1);
      print(`TYPE HELP FOR COMMANDS, OR /${word.toUpperCase()} TO OPEN IT AS AN ADDRESS.`, 'dim');
    }
  }
}

input.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') { e.preventDefault(); sound.beep(330, 0.03); run(input.value); input.value = ''; }
  else if (e.key === 'ArrowUp') { e.preventDefault(); if (pastIdx > 0) input.value = past[--pastIdx]; }
  else if (e.key === 'ArrowDown') {
    e.preventDefault();
    if (pastIdx < past.length - 1) input.value = past[++pastIdx];
    else { pastIdx = past.length; input.value = ''; }
  } else if (e.key === 'Escape') input.blur();
  else if (e.key.length === 1) { sound.seek(0.02); }
});
$('.term').addEventListener('click', (e) => { if (!e.target.closest('a,button')) input.focus({ preventScroll: true }); });
print('DEFRAG.404 DOS 4.04 · (C) 1991', 'dim');
print('TYPE HELP AND PRESS ENTER.', 'dim');

/* ---------- Keys ---------- */
initShell({
  onKey(e) {
    if (isTyping(e.target)) return false;
    const k = e.key.toLowerCase();
    if (k === '1') { go('/archive'); return true; }
    if (k === '2') { go('/about'); return true; }
    if (k === '3') { go('/deep/lost/page'); return true; }
    if (k === 'w') { e.preventDefault(); $('#how').scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth' }); return true; }
    if (k === '>' || k === ':') { e.preventDefault(); input.focus(); return true; }
    if (k === '/') { e.preventDefault(); $('#addrIn').focus(); return true; }
    return false;
  },
});

introDone.then(() => {
  assemble();
  trailer();
});
