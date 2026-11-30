/* =========================================================================
   DEFRAG.404 — archive: file list, live filter, properties, text viewer
   ========================================================================= */

import { $, $$, initShell, go, session, lostLog, timeStamp, reducedMotion, isTyping, isControl, sound } from './core.js';

const rec = session.get('recovered', null);
const host = location.host || 'this-site';
const today = (() => {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `${p(d.getMonth() + 1)}-${p(d.getDate())}-${String(d.getFullYear()).slice(2)}`;
})();

/* A line is a string, or { t, href } for a link, or { t, cls } for colour */
const FILES = [
  {
    id: 'page', name: 'PAGE.HTM', type: 'HTML PAGE', size: '4,096', date: today, rec: !!rec,
    lines: () => rec ? [
      { t: `RECOVERED FROM ${rec.dos}`, cls: 't-ok' },
      '',
      `YOU ASKED FOR: ${rec.raw}`,
      'THAT ADDRESS DOES NOT EXIST ON THIS SITE.',
      'MAYBE IT MOVED, MAYBE IT NEVER EXISTED, MAYBE A LINK WAS MISTYPED.',
      '',
      'THESE ARE THE PAGES THAT DO EXIST:',
      { t: '  /          HOME', href: '/' },
      { t: '  /archive   ARCHIVE (YOU ARE HERE)', href: '/archive' },
      { t: '  /about     ABOUT THIS MACHINE', href: '/about' },
      '',
      'TIP: EVERY BUTTON SHOWS ITS KEY. [H] ALWAYS GOES HOME.',
    ] : [
      'NO PAGES HAVE BEEN RECOVERED IN THIS SESSION.',
      '',
      'TO SEE THE DEFRAG, VISIT AN ADDRESS THAT DOES NOT EXIST:',
      { t: '  /deep/lost/page', href: '/deep/lost/page' },
      { t: '  /archiv   (A TYPO, ON PURPOSE)', href: '/archiv' },
      { t: '  /abuot    (ANOTHER ONE)', href: '/abuot' },
    ],
  },
  {
    id: 'readme', name: 'README.TXT', type: 'TEXT', size: '1,024', date: '01-01-91',
    lines: () => [
      'DEFRAG.404',
      '==========',
      'A SMALL WEBSITE THAT LIVES ON AN OLD COMPUTER.',
      '',
      'WHEN YOU ASK FOR A PAGE THAT ISN\'T HERE, THE MACHINE BOOTS,',
      'LOOKS FOR THE FILE, AND FINDS ITS PIECES SCATTERED ACROSS',
      'THE DISK. PRESS [D] AND IT DEFRAGMENTS ITSELF, PUTTING THE',
      'PIECES BACK TOGETHER INTO THE PAGE YOU PROBABLY MEANT.',
      '',
      'TYPE A WRONG ADDRESS AND IT GUESSES WHERE YOU WERE GOING.',
      'IT ALSO REMEMBERS EVERY PAGE YOU LOSE. SEE LOSTFND.LOG.',
      '',
      'ONE SECTOR ON THE DISK CAN NEVER BE MOVED.',
      'NOBODY KNOWS WHAT IS STORED THERE.',
    ],
  },
  {
    id: 'howto', name: 'HOWTO.TXT', type: 'TEXT', size: '2,310', date: '03-14-92',
    lines: () => [
      'HOW THE 404 WORKS',
      '=================',
      '1. THE HOST SERVES /404.HTML FOR EVERY ADDRESS THAT DOESN\'T EXIST,',
      '   WITH A REAL HTTP 404 STATUS. NO REDIRECTS. NO FAKE 200.',
      '2. THE PAGE READS THE ADDRESS YOU TYPED AND TURNS IT INTO',
      '   AN OLD 8.3 DOS PATH: /my-long-page → C:\\MY-LON~1.HTM',
      '3. IT COMPARES YOUR ADDRESS WITH THE REAL PAGES USING EDIT',
      '   DISTANCE, SO /abuot STILL FINDS /about.',
      '4. THE DEFRAG IS DETERMINISTIC: THE SAME ADDRESS ALWAYS',
      '   SCATTERS ITS PIECES THE SAME WAY.',
      '5. NOTHING LEAVES YOUR BROWSER. THE LOST-AND-FOUND LOG IS',
      '   STORED LOCALLY AND NEVER SENT ANYWHERE.',
      '',
      'CHECK IT YOURSELF:',
      `  curl -I https://${host}/this-page-does-not-exist`,
      '  → HTTP/2 404',
    ],
  },
  {
    id: 'keys', name: 'KEYS.TXT', type: 'TEXT', size: '640', date: '07-02-92',
    lines: () => [
      'KEYBOARD',
      '========',
      '[H]      HOME, FROM ANYWHERE',
      '[A]      ARCHIVE    [I] INFO / ABOUT',
      '[L]      LOSE A PAGE ON PURPOSE',
      '[M]      MUSIC ON / OFF (OFF UNTIL YOU TURN IT ON)',
      '[S]      SOUND EFFECTS ON / OFF',
      '[P]      POWER: RESTART AND REPLAY THE INTRO',
      '[?]      ALL KEYS',
      '[D]      DEFRAGMENT (ON A MISSING PAGE)',
      '[B]      BACK',
      '[ENTER]  OPEN',
      '[ESC]    SKIP / CANCEL / CLOSE',
      '[R]      RUN THE DEFRAG AGAIN',
      '[1][2][3] DIRECTORY ENTRIES ON THE HOME PAGE',
      '[/]      FILTER FILES (HERE)',
      '[↑][↓]   MOVE THE SELECTION',
      '',
      'EVERYTHING WORKS WITHOUT A MOUSE.',
    ],
  },
  {
    id: 'lostfnd', name: 'LOSTFND.LOG', type: 'LOG', size: '—', date: today,
    lines: () => {
      const list = lostLog.all();
      if (!list.length) return ['LOSTFND.LOG IS EMPTY.', 'NO PAGES HAVE GONE MISSING IN THIS BROWSER YET.', '', { t: 'LOSE ONE: /deep/lost/page', href: '/deep/lost/page' }];
      return [
        `${list.length} PAGE(S) LOST ON THIS MACHINE`,
        'STORED ONLY IN THIS BROWSER. NEVER SENT ANYWHERE.',
        '',
        ...list.slice(0, 30).map((e) => ({ t: `${timeStamp(e.t)}  ${e.p}`, href: e.p })),
      ];
    },
  },
  {
    id: 'credits', name: 'CREDITS.TXT', type: 'TEXT', size: '512', date: '12-31-92',
    lines: () => [
      'CREDITS',
      '=======',
      'TYPEFACE   VT323 BY PETER HULL, SIL OPEN FONT LICENSE 1.1',
      'MUSIC      "LOST SECTORS", AN ORIGINAL CHIPTUNE, SYNTHESIZED LIVE',
      'SOUND      ALL EFFECTS SYNTHESIZED WITH THE WEB AUDIO API',
      'CODE       PLAIN HTML, CSS AND JAVASCRIPT. NO FRAMEWORKS.',
      '',
      'NO TRACKERS. NO COOKIES. NO ANALYTICS.',
    ],
  },
];

FILES.forEach((f) => { f.path = `/archive#${f.id}`; });

/* ---------- State ---------- */
const listEl = $('#files');
const qEl = $('#q');
const viewer = $('#viewer');
let query = '';
let sel = 0;
let opened = null;
let typeTimer = 0;

const visible = () => {
  const q = query.trim().toUpperCase();
  return q ? FILES.filter((f) => f.name.includes(q) || f.type.includes(q)) : FILES;
};

function renderList({ focus = false } = {}) {
  $$('.file, .files__empty', listEl).forEach((n) => n.remove());
  const L = visible();
  sel = Math.min(sel, Math.max(L.length - 1, 0));
  if (!L.length) {
    const d = document.createElement('div');
    d.className = 'files__empty';
    d.textContent = `NO FILES MATCH "${query.toUpperCase()}" `;
    const c = document.createElement('span');
    c.className = 'cursor';
    d.appendChild(c);
    listEl.appendChild(d);
  }
  L.forEach((f, j) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'file' + (f.rec ? ' is-rec' : '');
    b.setAttribute('role', 'option');
    b.setAttribute('aria-selected', String(j === sel));
    b.tabIndex = j === sel ? 0 : -1;
    b.dataset.id = f.id;
    const n = document.createElement('span'); n.className = 'file__name'; n.textContent = f.name;
    const s = document.createElement('span'); s.textContent = f.size;
    const d = document.createElement('span'); d.textContent = f.date;
    b.append(n, s, d);
    b.addEventListener('click', () => { sel = j; renderList(); openFile(f); });
    listEl.appendChild(b);
  });
  if (focus) { const cur = $('.file[aria-selected="true"]', listEl); if (cur) cur.focus(); }
  renderProps();
  $('.js-status').textContent = `${L.length} FILE(S) · ${FILES.length} TOTAL · 0 FRAGMENTED`;
}

function renderProps() {
  const f = visible()[sel];
  $('.js-sel-name').textContent = f ? f.name : '—';
  $('.js-sel-name').style.color = f && f.rec ? 'var(--ok)' : '';
  $('.js-sel-type').textContent = f ? f.type : '—';
  $('.js-sel-size').textContent = f ? (f.size === '—' ? '—' : `${f.size} BYTES`) : '—';
  $('.js-sel-date').textContent = f ? f.date : '—';
  $('.js-sel-path').textContent = f ? f.path : '—';
  const tag = $('.js-sel-rec');
  tag.hidden = !(f && f.rec);
  if (f && f.rec && rec) tag.textContent = `RECOVERED FROM ${rec.dos.replace(/\\[^\\]*$/, '') || 'C:\\'}`;
  $('#openBtn').disabled = !f;
}

function openFile(f) {
  if (!f) return;
  opened = f;
  clearInterval(typeTimer);
  viewer.innerHTML = '';
  const head = document.createElement('div');
  head.className = 'viewer__line';
  head.innerHTML = '<span></span><span class="t-label"></span>';
  head.lastChild.textContent = `C:\\ARCHIVE> TYPE ${f.name}`;
  viewer.appendChild(head);

  const lines = f.lines();
  let i = 0;
  const add = () => {
    if (i >= lines.length) {
      clearInterval(typeTimer);
      const end = document.createElement('div');
      end.className = 'viewer__line';
      end.innerHTML = '<span></span><span><span class="cursor"></span></span>';
      viewer.appendChild(end);
      return;
    }
    const ln = lines[i++];
    const row = document.createElement('div');
    row.className = 'viewer__line';
    const num = document.createElement('span');
    num.textContent = String(i).padStart(2, '0');
    const txt = document.createElement('span');
    if (ln && typeof ln === 'object' && ln.href) {
      const [, indent, label] = ln.t.match(/^(\s*)([\s\S]*)$/);
      const a = document.createElement('a');
      a.href = ln.href;
      a.textContent = label;
      txt.append(indent, a);
    } else if (ln && typeof ln === 'object') {
      txt.textContent = ln.t;
      if (ln.cls) txt.className = ln.cls;
    } else {
      txt.textContent = ln;
    }
    row.append(num, txt);
    viewer.appendChild(row);
  };
  if (reducedMotion()) { while (i <= lines.length) add(); }
  else { add(); typeTimer = setInterval(add, 45); }
  sound.beep(440, 0.03);
  if (location.hash !== '#' + f.id) history.replaceState(null, '', '#' + f.id);
}

/* ---------- Events ---------- */
qEl.addEventListener('input', () => { query = qEl.value; sel = 0; renderList(); });
$('#openBtn').addEventListener('click', () => openFile(visible()[sel]));

function selectFromHash() {
  const id = location.hash.slice(1);
  const idx = FILES.findIndex((f) => f.id === id);
  if (idx >= 0) { query = ''; qEl.value = ''; sel = idx; renderList(); openFile(FILES[idx]); return true; }
  return false;
}
window.addEventListener('hashchange', selectFromHash);

/* ---------- Start ---------- */
renderList();
if (!selectFromHash()) {
  sel = rec ? 0 : 1;
  renderList();
  openFile(FILES[sel]);
}

initShell({
  onKey(e) {
    const k = e.key;
    const typing = isTyping(e.target);
    if (k === 'Escape') {
      if (query || typing) { query = ''; qEl.value = ''; sel = 0; renderList(); qEl.blur(); return true; }
      return false;
    }
    if (k === 'ArrowDown' || k === 'ArrowUp') {
      e.preventDefault();
      const n = visible().length;
      if (!n) return true;
      sel = k === 'ArrowDown' ? Math.min(sel + 1, n - 1) : Math.max(sel - 1, 0);
      renderList({ focus: !typing });
      sound.beep(300, 0.02);
      return true;
    }
    if (k === 'Enter' && (typing || !isControl(e.target))) {
      e.preventDefault();
      openFile(visible()[sel]);
      return true;
    }
    if (typing) return false;
    if (k === '/') { e.preventDefault(); qEl.focus(); return true; }
    return false;
  },
});
