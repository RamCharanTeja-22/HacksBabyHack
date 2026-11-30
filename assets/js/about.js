/* =========================================================================
   DEFRAG.404 — about: ABOUT.TXT typed out line by line
   ========================================================================= */

import { $, initShell, reducedMotion, isTyping, sound } from './core.js';

const TXT = [
  'DEFRAG.404 IS A 1991 COMPUTER',
  'ON A DESK, IN A DARK ROOM.',
  '',
  'WHEN A PAGE GOES MISSING, THE SITE',
  'RUNS A DISK DEFRAG AND REASSEMBLES',
  'THE PIECES INTO THE RIGHT ADDRESS.',
  '',
  'MISTYPE AN ADDRESS AND IT GUESSES',
  'WHERE YOU WERE GOING. LOSE A FEW',
  'PAGES AND THE DISK STARTS TO SHOW',
  'ITS AGE. IT REMEMBERS EVERY ONE.',
  '',
  'EVERYTHING WORKS FROM THE KEYBOARD.',
  'SHORTCUT LETTERS ARE SHOWN ON EVERY',
  'BUTTON. HOME IS ALWAYS ONE KEY AWAY.',
];

const box = $('#text');
let timer = 0;

function play() {
  clearInterval(timer);
  box.querySelectorAll('.viewer__line').forEach((n) => n.remove());
  let n = 0;
  const add = () => {
    if (n >= TXT.length) {
      clearInterval(timer);
      const end = document.createElement('div');
      end.className = 'viewer__line';
      end.setAttribute('aria-hidden', 'true');
      end.innerHTML = '<span></span><span><span class="cursor"></span></span>';
      box.appendChild(end);
      return;
    }
    const row = document.createElement('div');
    row.className = 'viewer__line';
    row.setAttribute('aria-hidden', 'true');
    const num = document.createElement('span');
    num.textContent = String(n + 1).padStart(2, '0');
    const t = document.createElement('span');
    t.textContent = TXT[n];
    row.append(num, t);
    box.appendChild(row);
    if (TXT[n]) sound.seek(0.015);
    n++;
  };
  if (reducedMotion()) { while (n <= TXT.length) add(); return; }
  add();
  timer = setInterval(add, 160);
}

$('#replay').addEventListener('click', play);
play();
$('.js-status').textContent = `ABOUT.TXT · ${TXT.length} LINES · READ ONLY`;

initShell({
  onKey(e) {
    if (isTyping(e.target)) return false;
    const k = e.key.toLowerCase();
    if (k === 'r') { play(); return true; }
    return false;
  },
});
