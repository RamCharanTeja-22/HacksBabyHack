/* =========================================================================
   DEFRAG.404 — "LOST SECTORS", an original chiptune, synthesised live.
   Triangle bass, square arpeggio, pulse lead with echo, noise drums,
   through a soft low-pass for that late-night-coding feel. No audio files.
   Am · F · C · G · Am · F · G · E at 100 BPM.
   ========================================================================= */

import { getAudio, activity, session } from './core.js';

const BPM = 100;
const STEP = 60 / BPM / 4;           // one 16th note
const LOOKAHEAD = 0.14;
const SONG_STEPS = 128 * 4;          // the arrangement repeats after four passes

const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

/* [root midi, chord intervals] per bar */
const BARS = [
  [45, [0, 3, 7]], [41, [0, 4, 7]], [48, [0, 4, 7]], [43, [0, 4, 7]],
  [45, [0, 3, 7]], [41, [0, 4, 7]], [43, [0, 4, 7]], [40, [0, 4, 7]],
];

/* Lead melody: [step, midi, length in steps] for each of the 8 bars */
const LEAD = [
  [[0, 76, 2], [2, 81, 2], [4, 79, 2], [6, 76, 4], [12, 74, 2], [14, 76, 2]],
  [[0, 72, 4], [4, 69, 2], [6, 72, 2], [8, 74, 6]],
  [[0, 76, 2], [2, 79, 2], [4, 84, 4], [8, 83, 2], [10, 79, 4]],
  [[0, 74, 6], [8, 71, 2], [10, 74, 2], [12, 79, 4]],
  [[0, 81, 2], [2, 84, 2], [4, 83, 2], [6, 81, 2], [8, 76, 6]],
  [[0, 77, 4], [4, 76, 2], [6, 72, 2], [8, 69, 6]],
  [[0, 71, 2], [2, 74, 2], [4, 79, 4], [8, 77, 2], [10, 74, 4]],
  [[0, 80, 4], [4, 83, 4], [8, 76, 8]],
];

const BASS_STEPS = { 0: 0, 3: 0, 6: 12, 8: 0, 10: 7, 12: 0, 14: 12 };
const ARP = [0, 1, 2, 3, 2, 1, 0, 1, 2, 3, 4, 3, 2, 1, 2, 3];

let ctx = null;
let nodes = null;
let timer = 0;
let nextTime = 0;
let step = 0;
let noiseBuf = null;

function build() {
  const master = ctx.createGain();
  master.gain.value = 0;
  const lofi = ctx.createBiquadFilter();
  lofi.type = 'lowpass'; lofi.frequency.value = 5200; lofi.Q.value = 0.4;
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -18; comp.ratio.value = 4;
  const analyser = ctx.createAnalyser();
  analyser.fftSize = 64; analyser.smoothingTimeConstant = 0.7;

  const bus = ctx.createGain();
  bus.connect(lofi).connect(master).connect(comp).connect(analyser).connect(ctx.destination);

  const delay = ctx.createDelay(1);
  delay.delayTime.value = STEP * 3;
  const fb = ctx.createGain(); fb.gain.value = 0.32;
  const wet = ctx.createGain(); wet.gain.value = 0.35;
  delay.connect(fb).connect(delay);
  delay.connect(wet).connect(bus);

  if (!noiseBuf) {
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  return { master, bus, delay, analyser };
}

function tone(type, freq, t, dur, vol, { vibrato = false, send = false } = {}) {
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (vibrato && dur > STEP * 1.5) {
    const lfo = ctx.createOscillator(), lg = ctx.createGain();
    lfo.frequency.value = 5.5; lg.gain.value = freq * 0.01;
    lfo.connect(lg).connect(o.frequency);
    lfo.start(t + 0.12); lfo.stop(t + dur + 0.05);
  }
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(vol, t + 0.006);
  g.gain.setValueAtTime(vol, t + dur * 0.65);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(nodes.bus);
  if (send) g.connect(nodes.delay);
  o.start(t); o.stop(t + dur + 0.03);
}

function noise(t, dur, vol, hp, bp) {
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf;
  const f = ctx.createBiquadFilter();
  f.type = bp ? 'bandpass' : 'highpass';
  f.frequency.value = bp || hp;
  const g = ctx.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(g).connect(nodes.bus);
  src.start(t, Math.random() * 0.5); src.stop(t + dur + 0.02);
}

function kick(t) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = 'sine';
  o.frequency.setValueAtTime(140, t);
  o.frequency.exponentialRampToValueAtTime(42, t + 0.12);
  g.gain.setValueAtTime(0.55, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
  o.connect(g).connect(nodes.bus);
  o.start(t); o.stop(t + 0.22);
}

function schedule(s, t) {
  const loop = Math.floor(s / 128);
  const barIdx = Math.floor(s / 16) % 8;
  const st = s % 16;
  const [root, chord] = BARS[barIdx];
  const swing = st % 2 === 1 ? STEP * 0.18 : 0;
  const tt = t + swing;

  /* Drums */
  if (st === 0 || st === 8 || (st === 10 && barIdx % 2 === 1)) kick(t);
  if (st === 4 || st === 12) { noise(tt, 0.13, 0.22, 0, 1800); tone('triangle', 190, tt, 0.06, 0.08); }
  if (st % 2 === 0) noise(tt, st === 14 ? 0.12 : 0.03, 0.06, 7000);

  /* Bass */
  if (st in BASS_STEPS) {
    const iv = BASS_STEPS[st];
    tone('triangle', mtof(root + iv), tt, STEP * (st === 0 || st === 8 ? 2.2 : 1.4), 0.2);
  }

  /* Arpeggio: chord tones across two octaves */
  const pool = [...chord, ...chord.map((c) => c + 12)];
  const n = pool[ARP[st] % pool.length];
  tone('square', mtof(root + 24 + n), tt, STEP * 0.9, loop === 0 ? 0.03 : 0.022);

  /* Lead enters on the second pass */
  if (loop >= 1) {
    for (const [ls, m, len] of LEAD[barIdx]) {
      if (ls === st) tone('square', mtof(m), tt, STEP * len * 0.95, 0.055, { vibrato: true, send: true });
    }
  }

  if (st % 4 === 0) setTimeout(() => activity(60), Math.max(0, (t - ctx.currentTime) * 1000));
}

export const music = {
  playing: false,
  analyser: null,
  /* The song keeps a clock in sessionStorage, so a new page picks up where
     the last one left off instead of starting over. */
  start({ fresh = false } = {}) {
    if (this.playing) return;
    ctx = getAudio(true);
    if (!ctx) return;
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    nodes = build();
    this.analyser = nodes.analyser;
    const lead = 0.08;
    const epoch = session.get('musicEpoch', null);
    let fade = 1.2;
    if (!fresh && typeof epoch === 'number') {
      const elapsed = (Date.now() + lead * 1000 - epoch) / 1000;
      step = Math.max(0, Math.round(elapsed / STEP)) % SONG_STEPS;
      fade = 0.35;
    } else {
      step = 0;
    }
    session.set('musicEpoch', Date.now() + lead * 1000 - step * STEP * 1000);
    nodes.master.gain.setValueAtTime(0, ctx.currentTime);
    nodes.master.gain.linearRampToValueAtTime(0.6, ctx.currentTime + fade);
    nextTime = ctx.currentTime + lead;
    timer = setInterval(() => {
      while (nextTime < ctx.currentTime + LOOKAHEAD) {
        schedule(step, nextTime);
        nextTime += STEP;
        step = (step + 1) % SONG_STEPS;
      }
    }, 25);
    this.playing = true;
  },
  /* Quick fade while the page changes */
  duck() {
    if (!this.playing || !nodes) return;
    try {
      const g = nodes.master.gain;
      g.cancelScheduledValues(ctx.currentTime);
      g.setValueAtTime(g.value, ctx.currentTime);
      g.linearRampToValueAtTime(0, ctx.currentTime + 0.2);
    } catch { /* ignore */ }
  },
  stop() {
    if (!this.playing) return;
    this.playing = false;
    clearInterval(timer);
    const n = nodes;
    try {
      n.master.gain.cancelScheduledValues(ctx.currentTime);
      n.master.gain.setValueAtTime(n.master.gain.value, ctx.currentTime);
      n.master.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.35);
    } catch { /* ignore */ }
    setTimeout(() => { try { n.master.disconnect(); } catch { /* ignore */ } }, 500);
  },
};

document.addEventListener('visibilitychange', () => {
  if (!ctx || !music.playing) return;
  if (document.hidden) ctx.suspend().catch(() => {});
  else ctx.resume().catch(() => {});
});
