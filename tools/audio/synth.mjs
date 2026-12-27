// Generates every BLOSS sound effect and the soundtrack from maths. No samples, no services, no licences to clear.
// Usage: node tools/audio/synth.mjs   (needs ffmpeg on PATH for the mp3 one-shots; loops stay wav so they repeat cleanly)
import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const RATE = 32000;
const OUT = fileURLToPath(new URL('../../assets/sounds/', import.meta.url));
mkdirSync(OUT, { recursive: true });
const TAU = Math.PI * 2;
let seed = 7;
const noise = () => { seed = (seed * 16807) % 2147483647; return seed / 1073741823.5 - 1; };
const note = n => 440 * 2 ** ((n - 69) / 12);
const buffer = seconds => new Float32Array(Math.round(seconds * RATE));
const saw = p => 2 * (p % 1) - 1;
const env = (t, a, d) => (t < 0 ? 0 : t < a ? t / a : Math.exp(-(t - a) / d));

function add(out, start, length, fn, wrapAround = false) {
  const from = Math.round(start * RATE);
  const count = Math.round(length * RATE);
  for (let i = 0; i < count; i++) {
    let at = from + i;
    if (wrapAround) at %= out.length; else if (at >= out.length) break;
    out[at] += fn(i / RATE);
  }
}

function lowpass(out, cutoff) {
  let a = 0; let b = 0;
  for (let pass = 0; pass < 2; pass++) {   // twice, so loops settle into a seamless state
    for (let i = 0; i < out.length; i++) {
      const c = typeof cutoff === 'function' ? cutoff(i / RATE) : cutoff;
      const k = 1 - Math.exp(-TAU * c / RATE);
      a += k * (out[i] - a); b += k * (a - b);
      if (pass === 1) out[i] = b;
    }
  }
  return out;
}

function echo(out, delay, gain, wrapAround = false) {
  const d = Math.round(delay * RATE);
  for (let r = 0; r < (wrapAround ? 2 : 1); r++) {
    const copy = Float32Array.from(out);
    for (let i = 0; i < out.length; i++) {
      const j = i - d;
      if (j >= 0) out[i] = copy[i] + gain * out[j];
      else if (wrapAround) out[i] = copy[i] + gain * copy[(j + out.length) % out.length] * (r === 0 ? 1 : 0);
    }
    if (wrapAround) break;
  }
  return out;
}

function save(name, out, { loop = false, peak = 0.85 } = {}) {
  let max = 0;
  for (const v of out) max = Math.max(max, Math.abs(v));
  const scale = peak / (max || 1);
  const pcm = Buffer.alloc(44 + out.length * 2);
  pcm.write('RIFF', 0); pcm.writeUInt32LE(36 + out.length * 2, 4); pcm.write('WAVEfmt ', 8);
  pcm.writeUInt32LE(16, 16); pcm.writeUInt16LE(1, 20); pcm.writeUInt16LE(1, 22); pcm.writeUInt32LE(RATE, 24);
  pcm.writeUInt32LE(RATE * 2, 28); pcm.writeUInt16LE(2, 32); pcm.writeUInt16LE(16, 34); pcm.write('data', 36);
  pcm.writeUInt32LE(out.length * 2, 40);
  for (let i = 0; i < out.length; i++) pcm.writeInt16LE(Math.round(Math.tanh(out[i] * scale) / Math.tanh(1) * 32000 * peak), 44 + i * 2);
  const wav = `${OUT}${name}.wav`;
  writeFileSync(wav, pcm);
  if (loop) return;
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', wav, '-b:a', '96k', `${OUT}${name}.mp3`]);
  rmSync(wav);
}

const tone = (f, a, d, g = 1) => t => g * env(t, a, d) * Math.sin(TAU * f * t);
const bell = (f, d, g = 1) => t => g * env(t, 0.002, d) * (Math.sin(TAU * f * t) + 0.5 * Math.sin(TAU * f * 2.01 * t) * Math.exp(-t * 6) + 0.25 * Math.sin(TAU * f * 3.98 * t) * Math.exp(-t * 12));

// ------------------------------------------------------------- one-shots
{ const o = buffer(0.09); add(o, 0, 0.09, tone(1500, 0.002, 0.015, 0.7)); add(o, 0, 0.09, tone(750, 0.002, 0.02, 0.5)); save('ui-click', o, { peak: 0.5 }); }
{ const o = buffer(0.5); [76, 80, 83, 88].forEach((n, i) => add(o, i * 0.06, 0.4, bell(note(n), 0.12, 0.6))); save('ui-buy', o); }
{ const o = buffer(0.3); add(o, 0, 0.3, t => env(t, 0.004, 0.07) * Math.sign(Math.sin(TAU * 155 * t)) * 0.5); add(o, 0.12, 0.18, t => env(t, 0.004, 0.06) * Math.sign(Math.sin(TAU * 116 * t)) * 0.5); save('deny', lowpass(o, 1800), { peak: 0.6 }); }
{ // Lock-pick ticks while stealing
  const o = buffer(0.12); add(o, 0, 0.12, t => env(t, 0.001, 0.012) * noise()); add(o, 0, 0.12, tone(2300, 0.001, 0.02, 0.5)); save('steal-tick', o, { peak: 0.5 }); }
const collect = (name, notes, gap, tail) => { const o = buffer(tail); add(o, 0, 0.25, t => env(t, 0.002, 0.05) * Math.sin(TAU * (90 + 160 * Math.exp(-t * 40)) * t) * 1.2); notes.forEach((n, i) => add(o, 0.03 + i * gap, tail, bell(note(n), 0.22 + i * 0.05, 0.55))); add(o, 0, 0.5, t => 0.16 * env(t, 0.05, 0.15) * noise()); save(name, echo(o, 0.13, 0.3)); };
collect('collect-common', [81, 85, 88], 0.055, 0.8);
collect('collect-rare', [76, 81, 85, 88, 93], 0.06, 1.2);
collect('collect-legendary', [69, 76, 81, 85, 88, 93, 97], 0.075, 1.8);
{ // The relic: a sub drop under a sour violet chord
  const o = buffer(3.4); add(o, 0, 3.4, t => 1.3 * env(t, 0.01, 1.1) * Math.sin(TAU * (32 * t + 26 * (1 - Math.exp(-t * 3)))));
  [57, 63, 69, 75, 81].forEach((n, i) => add(o, 0.05 * i, 3.2, t => 0.35 * env(t, 0.03, 0.9) * (saw(note(n) * t) + saw(note(n) * 1.007 * t)) * 0.5));
  [93, 87, 81, 75, 69].forEach((n, i) => add(o, 0.25 + i * 0.11, 1.6, bell(note(n), 0.3, 0.4))); save('collect-relic', echo(lowpass(o, 3800), 0.21, 0.4)); }
{ const o = buffer(0.55); add(o, 0, 0.55, t => env(t, 0.002, 0.13) * (saw((900 - 1100 * t) * t) * 0.6 + noise() * 0.5) * (0.6 + 0.4 * Math.sin(TAU * 60 * t))); save('laser-hit', lowpass(o, 5200)); }
{ const o = buffer(0.5); [0, 0.13].forEach((s, i) => add(o, s, 0.3, t => env(t, 0.003, 0.09) * Math.sign(Math.sin(TAU * (i ? 1320 : 990) * t)) * 0.4)); save('spotted', lowpass(o, 4200)); }
{ const o = buffer(1.8); add(o, 0, 1.8, t => env(t, 0.02, 0.6) * (saw(note(38) * t) + saw(note(38) * 1.01 * t) + saw(note(45) * t)) * 0.4); add(o, 0, 0.5, t => env(t, 0.003, 0.15) * Math.sin(TAU * (45 + 80 * Math.exp(-t * 18)) * t)); [74, 73].forEach((n, i) => add(o, 0.05 + i * 0.35, 0.5, t => env(t, 0.01, 0.2) * Math.sign(Math.sin(TAU * note(n) * t)) * 0.16)); save('escalate', echo(lowpass(o, 2600), 0.18, 0.35)); }
{ const o = buffer(1.5); add(o, 0, 1.0, t => (0.35 * noise() + 0.4 * saw(58 * t)) * Math.min(1, t * 8) * (t < 0.95 ? 1 : 0)); add(o, 0.95, 0.55, t => env(t, 0.002, 0.14) * (Math.sin(TAU * (40 + 60 * Math.exp(-t * 20)) * t) * 1.6 + noise() * 0.5)); save('shutter', lowpass(o, 1300)); }
{ const o = buffer(1.1); add(o, 0, 1.1, t => env(t, 0.01, 0.4) * Math.sin(TAU * (1400 * Math.exp(-t * 3.2) + 60) * t + 5 * Math.sin(TAU * 37 * t))); add(o, 0, 0.6, t => 0.4 * env(t, 0.01, 0.2) * noise()); save('jam', o); }
{ const o = buffer(0.7); add(o, 0, 0.7, t => env(t, 0.05, 0.25) * saw((220 + 520 * t) * t) * (0.6 + 0.4 * Math.sin(TAU * 24 * t))); save('drone-alert', lowpass(o, 3000)); }
{ const o = buffer(0.16); add(o, 0, 0.16, t => env(t, 0.002, 0.022) * noise() * 0.8); add(o, 0, 0.16, tone(82, 0.002, 0.035, 0.9)); save('footstep', lowpass(o, 1500), { peak: 0.45 }); }
{ const o = buffer(0.3); add(o, 0, 0.3, bell(note(81), 0.07, 0.7)); save('extract-tick', o, { peak: 0.6 }); }
{ const o = buffer(1.4); [57, 64, 69].forEach((n, i) => add(o, i * 0.09, 1.3, t => env(t, 0.05, 0.5) * (saw(note(n) * t) + saw(note(n) * 1.006 * t)) * 0.35)); add(o, 0, 0.7, t => 0.7 * env(t, 0.004, 0.2) * Math.sin(TAU * (200 - 150 * t) * t)); save('extract-start', echo(lowpass(o, 3000), 0.17, 0.35)); }
{ const o = buffer(3.6); [[69, 73, 76], [71, 74, 78], [76, 81, 85, 88]].forEach((chord, i) => chord.forEach(n => { add(o, i * 0.28, i === 2 ? 2.6 : 0.4, t => env(t, 0.01, i === 2 ? 0.9 : 0.2) * (saw(note(n) * t) + saw(note(n) * 1.005 * t)) * 0.2); add(o, i * 0.28, 1.6, bell(note(n + 12), 0.35, 0.25)); })); add(o, 0.56, 1, t => 1.1 * env(t, 0.003, 0.3) * Math.sin(TAU * (55 + 70 * Math.exp(-t * 20)) * t)); save('success', echo(lowpass(o, 5200), 0.19, 0.35)); }
{ const o = buffer(2.8); [62, 58, 55, 50].forEach((n, i) => add(o, i * 0.3, 1.9, t => env(t, 0.02, 0.5) * (saw(note(n) * t) + saw(note(n) * 0.993 * t)) * 0.35)); add(o, 0.9, 1.8, t => 1.3 * env(t, 0.004, 0.6) * Math.sin(TAU * (34 + 40 * Math.exp(-t * 8)) * t)); save('fail', echo(lowpass(o, 1800), 0.23, 0.35)); }

// ------------------------------------------------------------- loops
{ const o = buffer(1.6); add(o, 0, 1.6, t => { const high = t % 0.8 < 0.4; return Math.sign(Math.sin(TAU * (high ? 740 : 555) * t)) * 0.4 * Math.min(1, (t % 0.4) * 60, (0.4 - t % 0.4) * 60); }); save('alarm-loop', lowpass(o, 2400), { loop: true, peak: 0.5 }); }
{ const o = buffer(2); add(o, 0, 2, t => (saw(110 * t) + saw(111 * t) + 0.5 * saw(220.5 * t)) * 0.3 * (0.7 + 0.3 * Math.sin(TAU * 13 * t)) + 0.05 * noise()); save('drone-loop', lowpass(o, 900), { loop: true, peak: 0.5 }); }
{ const o = buffer(1); [0, 0.24].forEach((s, i) => add(o, s, 0.4, t => (i ? 0.7 : 1) * env(t, 0.004, 0.07) * Math.sin(TAU * (48 + 34 * Math.exp(-t * 30)) * t))); save('heartbeat-loop', o, { loop: true, peak: 0.8 }); }

// ------------------------------------------------------------- soundtrack: "One More Thing" (A minor, 100 bpm, 8 bars)
// Three stems of identical length. The game fades them in as security rises.
const BEAT = 0.6;
const LENGTH = BEAT * 32;
const BARS = [[45, 57, 60, 64], [45, 57, 60, 64], [41, 53, 57, 60], [41, 53, 57, 60], [38, 50, 53, 57], [38, 50, 53, 57], [40, 52, 56, 59], [40, 52, 56, 62]];
{ // Stem 1: pads and a sparse music-box line. The museum before anything goes missing.
  const pads = buffer(LENGTH);
  BARS.forEach((bar, b) => bar.slice(1).forEach(n => add(pads, b * BEAT * 4, BEAT * 5.2, t => 0.16 * Math.min(1, t * 1.4) * Math.min(1, Math.max(0, BEAT * 5.2 - t) * 1.2) * (saw(note(n) * t) + saw(note(n) * 1.004 * t) + saw(note(n) * 0.5 * t)), true)));
  lowpass(pads, 780);
  const box = buffer(LENGTH);
  [[0, 76], [3, 81], [5.5, 79], [8, 77], [11, 72], [14, 76], [16, 74], [19, 77], [21.5, 81], [24, 80], [27, 76], [29.5, 83]].forEach(([beat, n]) => add(box, beat * BEAT, 2.4, bell(note(n), 0.5, 0.11), true));
  echo(box, BEAT * 0.75, 0.45, true);
  const o = buffer(LENGTH); for (let i = 0; i < o.length; i++) o[i] = pads[i] + box[i];
  BARS.forEach((bar, b) => add(o, b * BEAT * 4, BEAT * 3.8, t => 0.3 * Math.min(1, t * 6) * Math.exp(-t * 0.7) * Math.sin(TAU * note(bar[0]) * t), true));
  save('music-calm', o, { loop: true, peak: 0.7 }); }
{ // Stem 2: a ticking arpeggio and muted kick. Someone is watching.
  const o = buffer(LENGTH);
  for (let s = 0; s < 128; s++) { const bar = BARS[Math.floor(s / 16)]; const n = bar[1 + [0, 2, 1, 2, 0, 1, 2, 1][s % 8]] + (s % 16 >= 8 ? 12 : 0); add(o, s * BEAT / 4, 0.2, t => 0.26 * env(t, 0.003, 0.055) * saw(note(n) * t), true); }
  lowpass(o, t => 1300 + 900 * Math.sin(TAU * t / LENGTH));
  for (let b = 0; b < 32; b++) add(o, b * BEAT, 0.35, t => 0.75 * env(t, 0.003, 0.1) * Math.sin(TAU * (44 + 90 * Math.exp(-t * 32)) * t), true);
  for (let s = 0; s < 64; s++) if (s % 2) add(o, s * BEAT / 2, 0.06, t => 0.11 * env(t, 0.001, 0.013) * noise(), true);
  save('music-tense', o, { loop: true, peak: 0.75 }); }
{ // Stem 3: driving bass, snare and siren lead. Get out.
  const o = buffer(LENGTH);
  for (let s = 0; s < 128; s++) { const n = BARS[Math.floor(s / 16)][0] - (s % 4 === 3 ? 0 : 12) + 12; if (s % 4 !== 0) add(o, s * BEAT / 4, 0.16, t => 0.5 * env(t, 0.004, 0.07) * (saw(note(n) * t) + saw(note(n) * 1.01 * t)) * 0.6, true); }
  lowpass(o, 1100);
  const lead = buffer(LENGTH);
  [[0, 69, 4], [4, 72, 3], [7, 71, 1], [8, 69, 4], [12, 65, 4], [16, 62, 4], [20, 65, 3], [23, 69, 1], [24, 68, 4], [28, 74, 2], [30, 71, 2]].forEach(([beat, n, len]) => add(lead, beat * BEAT, len * BEAT, t => 0.15 * Math.min(1, t * 30) * Math.min(1, (len * BEAT - t) * 12) * (saw(note(n) * t + 0.05 * Math.sin(TAU * 5.5 * t)) + saw(note(n + 12) * 1.003 * t) * 0.5), true));
  lowpass(lead, 2600); echo(lead, BEAT * 0.75, 0.35, true);
  for (let i = 0; i < o.length; i++) o[i] += lead[i];
  for (let b = 0; b < 32; b++) { add(o, b * BEAT, 0.3, t => 0.9 * env(t, 0.002, 0.09) * Math.sin(TAU * (48 + 110 * Math.exp(-t * 36)) * t), true); if (b % 2) add(o, b * BEAT, 0.22, t => 0.4 * env(t, 0.001, 0.05) * noise(), true); }
  for (let s = 0; s < 128; s++) add(o, s * BEAT / 4, 0.05, t => (s % 4 === 2 ? 0.17 : 0.07) * env(t, 0.001, 0.012) * noise(), true);
  save('music-lockdown', o, { loop: true, peak: 0.8 }); }
console.log(`Audio written to ${OUT}`);
