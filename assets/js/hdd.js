/* =========================================================================
   DEFRAG.404 — an animated hard disk (SVG)
   Spinning platter, page fragments stored on its tracks, and an actuator
   arm that swings its read head to the right track.
   ========================================================================= */

import { reducedMotion, activity } from './core.js';

const CX = 100, CY = 100;           // platter centre
const PX = 214, PY = 174;           // arm pivot
const ARM = 130;                    // arm length
const R_OUT = 80, R_IN = 28;        // usable track radii
const D = Math.hypot(PX - CX, PY - CY);
const BASE = (Math.atan2(CY - PY, CX - PX) * 180) / Math.PI;

const ns = 'http://www.w3.org/2000/svg';
const el = (tag, attrs = {}, parent) => {
  const n = document.createElementNS(ns, tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  if (parent) parent.appendChild(n);
  return n;
};

/* Angle the arm needs so its head sits at radius r from the platter centre */
function armAngle(r) {
  const cos = (D * D + ARM * ARM - r * r) / (2 * D * ARM);
  const phi = (Math.acos(Math.min(1, Math.max(-1, cos))) * 180) / Math.PI;
  return BASE - phi;
}
export const trackRadius = (f) => R_OUT - Math.min(1, Math.max(0, f)) * (R_OUT - R_IN);

export function createHDD(host, { label = 'DRIVE C: · 40 MB' } = {}) {
  host.innerHTML = '';
  const svg = el('svg', { class: 'hdd', viewBox: '0 0 240 200', 'aria-hidden': 'true', focusable: 'false' }, host);
  const defs = el('defs', {}, svg);
  const grad = el('radialGradient', { id: 'platterGrad', cx: '42%', cy: '38%', r: '70%' }, defs);
  el('stop', { offset: '0', 'stop-color': '#605b4c' }, grad);
  el('stop', { offset: '.55', 'stop-color': '#2f2d26' }, grad);
  el('stop', { offset: '1', 'stop-color': '#1a1915' }, grad);

  el('rect', { class: 'hdd__case', x: 2, y: 2, width: 236, height: 196, rx: 12 }, svg);
  [[14, 14], [226, 14], [14, 186], [226, 186]].forEach(([x, y]) => {
    el('circle', { class: 'hdd__screw', cx: x, cy: y, r: 5 }, svg);
    el('line', { x1: x - 3, y1: y, x2: x + 3, y2: y, stroke: '#1a1914', 'stroke-width': 1.5 }, svg);
  });
  el('circle', { class: 'hdd__platter', cx: CX, cy: CY, r: 88 }, svg);

  const spin = el('g', { class: 'hdd__spin' }, svg);
  for (let r = R_IN; r <= R_OUT + 2; r += 6.5) el('circle', { class: 'hdd__track', cx: CX, cy: CY, r }, spin);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    el('line', { class: 'hdd__sector', x1: CX + Math.cos(a) * 24, y1: CY + Math.sin(a) * 24, x2: CX + Math.cos(a) * 86, y2: CY + Math.sin(a) * 86 }, spin);
  }
  /* A soft light wedge so the spin is visible */
  el('path', { d: `M${CX} ${CY} L${CX + 88} ${CY} A88 88 0 0 1 ${CX + 88 * Math.cos(0.5)} ${CY + 88 * Math.sin(0.5)} Z`, fill: 'rgba(255,240,210,.05)' }, spin);
  const frags = el('g', {}, spin);

  el('circle', { class: 'hdd__hub', cx: CX, cy: CY, r: 20 }, svg);
  const hubSpin = el('g', { class: 'hdd__spin' }, svg);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    el('circle', { class: 'hdd__hubdot', cx: CX + Math.cos(a) * 11, cy: CY + Math.sin(a) * 11, r: 3 }, hubSpin);
  }

  const arm = el('g', { class: 'hdd__arm' }, svg);
  el('path', { class: 'hdd__armbar', d: `M-6 -9 L${ARM - 16} -4 L${ARM - 16} 4 L-6 9 Z` }, arm);
  el('rect', { class: 'hdd__head', x: ARM - 18, y: -6, width: 22, height: 12, rx: 2 }, arm);
  el('circle', { class: 'hdd__headglow', cx: ARM, cy: 0, r: 6 }, arm);
  el('circle', { class: 'hdd__pivot', cx: 0, cy: 0, r: 14 }, arm);
  el('circle', { cx: 0, cy: 0, r: 4, fill: '#2b2924' }, arm);

  el('circle', { class: 'hdd__led', cx: 226, cy: 100, r: 4 }, svg);
  const txt = el('text', { class: 'hdd__label', x: 30, y: 192 }, svg);
  txt.textContent = label;

  let current = 0;
  const setArm = (f) => {
    current = f;
    arm.style.transform = `translate(${PX}px, ${PY}px) rotate(${armAngle(trackRadius(f))}deg)`;
  };
  setArm(0);

  let idleTimer = 0;
  const api = {
    el: svg,
    get track() { return current; },
    spin(on = true, fast = false) {
      svg.classList.toggle('is-spinning', on && !reducedMotion());
      svg.classList.toggle('is-fast', on && fast && !reducedMotion());
    },
    seek(f) { setArm(f); },
    reading(on) { svg.classList.toggle('is-reading', on); if (on) activity(80); },
    /* fragments: [{ f: track fraction, a: angle in degrees }] */
    setFragments(list) {
      frags.innerHTML = '';
      list.forEach(({ f, a }, i) => {
        const r = trackRadius(f);
        const rad = (a * Math.PI) / 180;
        el('rect', { class: 'hdd__frag', 'data-i': i, x: CX + Math.cos(rad) * r - 3.5, y: CY + Math.sin(rad) * r - 3.5, width: 7, height: 7 }, frags);
      });
    },
    read(i) { const f = frags.querySelector(`[data-i="${i}"]`); if (f) f.classList.add('is-read'); },
    idle(on = true) {
      clearTimeout(idleTimer);
      if (!on || reducedMotion()) return;
      const hop = () => {
        if (!document.hidden) {
          setArm(Math.random());
          svg.classList.add('is-reading');
          activity(120);
          setTimeout(() => svg.classList.remove('is-reading'), 160);
        }
        idleTimer = setTimeout(hop, 900 + Math.random() * 2200);
      };
      idleTimer = setTimeout(hop, 600);
    },
  };
  return api;
}
