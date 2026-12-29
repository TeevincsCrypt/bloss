// Composes the soundtrack, the opening score, the ambience and the cinematic effects from maths. No samples, no services.
// Usage: node tools/audio/music.mjs [name...]   (needs ffmpeg on PATH)
// Loops are written as MP3 with a little of the loop repeated at each end. The game plays an exact window inside them, so
// the silence an MP3 encoder adds never lands on the seam. `LOOPS` in src/audio/sound.ts holds the matching lengths.
import { execFileSync } from 'node:child_process';
import { rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const RATE = 44100;
const OUT = fileURLToPath(new URL('../../assets/sounds/', import.meta.url));
const TAU = Math.PI * 2;
const only = process.argv.slice(2);
const wanted = name => only.length === 0 || only.some(o => name.startsWith(o));
let seed = 11;
const noise = () => { seed = (seed * 16807) % 2147483647; return seed / 1073741823.5 - 1; };
const hz = n => 440 * 2 ** ((n - 69) / 12);

/** A stereo buffer. A loop wraps notes that run past its end back to its start. */
class Track {
  constructor(seconds, loop = true) {
    this.n = Math.round(seconds * RATE); this.loop = loop;
    this.l = new Float32Array(this.n); this.r = new Float32Array(this.n);
  }
  add(at, length, fn, gain = 1, pan = 0) {
    const from = Math.round(at * RATE); const count = Math.round(length * RATE);
    const gl = gain * Math.cos((pan + 1) * Math.PI / 4) * 1.2; const gr = gain * Math.sin((pan + 1) * Math.PI / 4) * 1.2;
    for (let i = 0; i < count; i++) {
      let k = from + i;
      if (this.loop) k %= this.n; else if (k >= this.n) break;
      const v = fn(i / RATE);
      this.l[k] += v * gl; this.r[k] += v * gr;
    }
    return this;
  }
  mix(other, gain = 1) { for (let i = 0; i < this.n; i++) { this.l[i] += other.l[i] * gain; this.r[i] += other.r[i] * gain; } return this; }
  each(fn) { for (const c of [this.l, this.r]) fn(c); return this; }
  low(cut) { return this.each(c => { let a = 0; for (let p = 0; p < 2; p++) for (let i = 0; i < c.length; i++) { const k = 1 - Math.exp(-TAU * (typeof cut === 'function' ? cut(i / RATE) : cut) / RATE); a += k * (c[i] - a); if (p || !this.loop) c[i] = a; } }); }
  high(cut) { return this.each(c => { let a = 0; const k = 1 - Math.exp(-TAU * cut / RATE); for (let p = 0; p < 2; p++) for (let i = 0; i < c.length; i++) { a += k * (c[i] - a); if (p || !this.loop) c[i] -= a; } }); }
  /** A small room: four combs and two all-passes a side, run twice so a loop's tail carries over its seam. */
  room(amount, size = 1) {
    const side = (c, spread) => {
      const wet = new Float32Array(c.length);
      for (const [d, g] of [[0.0297, 0.8], [0.0371, 0.79], [0.0411, 0.77], [0.0437, 0.76]]) {
        const len = Math.round((d * size + spread) * RATE); const line = new Float32Array(len); let k = 0; let damp = 0;
        for (let p = 0; p < (this.loop ? 2 : 1); p++) for (let i = 0; i < c.length; i++) { const v = line[k]; damp += 0.4 * (v - damp); line[k] = c[i] + damp * g; k = (k + 1) % len; if (p || !this.loop) wet[i] += v * 0.25; }
      }
      for (const d of [0.005, 0.0017]) {
        const len = Math.round((d + spread) * RATE); const line = new Float32Array(len); let k = 0;
        for (let i = 0; i < wet.length; i++) { const v = line[k]; const x = wet[i] + v * 0.6; line[k] = x; wet[i] = v - x * 0.6; k = (k + 1) % len; }
      }
      for (let i = 0; i < c.length; i++) c[i] += wet[i] * amount;
    };
    side(this.l, 0); side(this.r, 0.0011); return this;
  }
  echo(delay, gain) { const d = Math.round(delay * RATE); const { l, r } = this; const a = Float32Array.from(l); const b = Float32Array.from(r); for (let i = 0; i < this.n; i++) for (let e = 1, g = gain; e < 4; e++, g *= gain) { let k = i - d * e; if (k < 0) { if (!this.loop) break; k += this.n; } l[i] += (e % 2 ? b : a)[k] * g; r[i] += (e % 2 ? a : b)[k] * g; } return this; }
}

function save(name, t, { lufs = -16, rate = '112k' } = {}) {
  const pad = t.loop ? Math.round(0.25 * RATE) : 0;
  const total = t.n + pad * 2;
  const pcm = Buffer.alloc(44 + total * 4);
  pcm.write('RIFF', 0); pcm.writeUInt32LE(36 + total * 4, 4); pcm.write('WAVEfmt ', 8); pcm.writeUInt32LE(16, 16);
  pcm.writeUInt16LE(1, 20); pcm.writeUInt16LE(2, 22); pcm.writeUInt32LE(RATE, 24); pcm.writeUInt32LE(RATE * 4, 28); pcm.writeUInt16LE(4, 32); pcm.writeUInt16LE(16, 34);
  pcm.write('data', 36); pcm.writeUInt32LE(total * 4, 40);
  let peak = 0;
  t.each(c => { for (const v of c) peak = Math.max(peak, Math.abs(v)); });
  const write = scale => { for (let i = 0; i < total; i++) { const k = ((i - pad) % t.n + t.n) % t.n; pcm.writeInt16LE(Math.round(Math.tanh(t.l[k] * scale) * 32000), 44 + i * 4); pcm.writeInt16LE(Math.round(Math.tanh(t.r[k] * scale) * 32000), 46 + i * 4); } writeFileSync(wav, pcm); };
  const wav = `${OUT}${name}.wav`;
  // Loudness is matched by one constant gain (never a moving one, which would break the seam).
  let scale = 0.8 / (peak || 1);
  for (let pass = 0; pass < 3; pass++) {
    write(scale);
    const report = execFileSync('bash', ['-c', `ffmpeg -hide_banner -nostats -i "${wav}" -af ebur128 -f null - 2>&1 | grep "I:" | tail -1`]).toString();
    scale *= Math.min(3, 10 ** ((lufs - Number(report.match(/-?[\d.]+/)[0])) / 20));
  }
  write(scale);
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', wav, '-b:a', rate, `${OUT}${name}.mp3`]);
  rmSync(wav);
  console.log(name, t.loop ? `loop ${(t.n / RATE).toFixed(4)}s` : `${(t.n / RATE).toFixed(2)}s`);
}

// ------------------------------------------------------------- instruments
const fade = (t, a, end, r) => Math.min(1, t / a) * Math.min(1, Math.max(0, end - t) / r);
/** A note built from harmonics, so nothing rings above `top` Hz. */
const rich = (f, top, tilt = 1, odd = false) => { const k = []; for (let h = 1; h * f < top && h < 24; h += odd ? 2 : 1) k.push([h, 1 / h ** tilt]); return (t, bend = 0) => { let v = 0; for (const [h, g] of k) v += g * Math.sin(TAU * h * f * t + h * bend); return v; }; };
const bass = n => { const w = rich(hz(n), 1100, 1.15); return t => (w(t) * Math.exp(-t * 3.2) + 0.25 * noise() * Math.exp(-t * 160)) * Math.min(1, t * 300); };
const vibes = n => { const f = hz(n); return t => Math.min(1, t * 400) * (Math.sin(TAU * f * t) * Math.exp(-t * 2.1) + 0.4 * Math.sin(TAU * f * 4 * t) * Math.exp(-t * 9) + 0.12 * Math.sin(TAU * f * 10 * t) * Math.exp(-t * 28)) * (1 + 0.22 * Math.sin(TAU * 5.2 * t)); };
const kalimba = n => { const f = hz(n); return t => Math.min(1, t * 700) * (Math.sin(TAU * f * t) * Math.exp(-t * 5) + 0.35 * Math.sin(TAU * f * 2.76 * t) * Math.exp(-t * 14) + 0.2 * Math.sin(TAU * f * 5.4 * t) * Math.exp(-t * 32)); };
const strings = (n, len, top = 2400) => { const a = rich(hz(n) * 0.997, top); const b = rich(hz(n) * 1.004, top); return t => (a(t) + b(t)) * 0.5 * fade(t, 0.35, len, 0.5); };
const stab = (n, d = 0.16, top = 3200) => { const a = rich(hz(n), top); const b = rich(hz(n) * 1.006, top); return t => (a(t) + b(t)) * 0.5 * Math.min(1, t * 120) * Math.exp(-t / d); };
const lead = (n, len, top = 3600) => { const w = rich(hz(n), top, 1.05); const u = rich(hz(n) * 1.005, top, 1.05); return t => { const v = 0.35 * Math.sin(TAU * 5.4 * t) * Math.min(1, Math.max(0, t - 0.18) * 4); return (w(t, v) + u(t, v)) * 0.5 * fade(t, 0.03, len, 0.09); }; };
const reed = (n, len) => { const w = rich(hz(n), 3800, 0.85, true); const u = rich(hz(n) * 1.008, 3000, 1.1); return t => { const v = 0.3 * Math.sin(TAU * 5 * t) * Math.min(1, t * 2); return (w(t, v) + 0.6 * u(t, v)) * fade(t, 0.06, len, 0.12); }; };
const kick = t => 1.3 * Math.sin(TAU * (46 * t + 5.2 * (1 - Math.exp(-t * 32)))) * Math.exp(-t * 9) + 0.5 * noise() * Math.exp(-t * 260);
const snare = t => 0.75 * noise() * Math.exp(-t * 17) + 0.5 * Math.sin(TAU * 190 * t) * Math.exp(-t * 28);
const gated = t => (t < 0.2 ? 1 : Math.exp(-(t - 0.2) * 60)) * (0.6 * noise() * Math.exp(-t * 5) + 0.5 * Math.sin(TAU * 170 * t) * Math.exp(-t * 24));
const snap = () => { let a = 0; let b = 0; return t => { const x = noise(); a += 0.32 * (x - a); b += 0.12 * (a - b); return 4 * (a - b) * (Math.exp(-t * 75) + 0.7 * Math.exp(-Math.abs(t - 0.012) * 260)); }; };
const tick = d => { let a = 0; return t => { const x = noise(); a += 0.6 * (x - a); return (x - a) * Math.exp(-t / d); }; };
const clank = t => (Math.sin(TAU * 523 * t) + 0.8 * Math.sin(TAU * 1187 * t) + 0.6 * Math.sin(TAU * 2039 * t) + 0.4 * Math.sin(TAU * 3301 * t)) * Math.exp(-t * 6.5) + 0.8 * noise() * Math.exp(-t * 90);
const horn = (n, len) => { const w = rich(hz(n), 900, 1.2); const u = rich(hz(n) * 1.5, 900, 1.5); return t => (w(t) + 0.4 * u(t)) * fade(t, 0.5, len, 1); };
const boom = t => 1.6 * Math.sin(TAU * (30 * t + 6 * (1 - Math.exp(-t * 9)))) * Math.exp(-t * 1.7) + 0.6 * noise() * Math.exp(-t * 22) + 0.35 * Math.sin(TAU * 96 * t) * Math.exp(-t * 3);

// ------------------------------------------------------------- the title theme: finger snaps, walking bass, vibraphone
if (wanted('music-theme')) {
  const B = 60 / 124; const swing = 0.16 * B; const L = 64 * B;
  const o = new Track(L); const dry = new Track(L);
  const chords = [[57, 60, 64], [56, 60, 64], [55, 60, 64], [54, 60, 64], [57, 60, 64], [56, 60, 64], [55, 60, 64], [53, 57, 62], [50, 57, 60, 65], [50, 57, 60, 65], [57, 60, 64], [55, 60, 64], [53, 57, 60, 64], [52, 56, 62], [57, 60, 64], [52, 56, 62]];
  const walk = [[45, 48, 52, 51], [44, 48, 52, 50], [43, 48, 52, 47], [42, 45, 48, 46], [45, 52, 48, 46], [44, 47, 52, 48], [43, 48, 45, 43], [41, 45, 43, 40], [38, 41, 45, 48], [50, 48, 45, 41], [45, 48, 52, 57], [55, 52, 48, 46], [41, 45, 48, 45], [40, 44, 47, 50], [45, 52, 48, 45], [40, 44, 47, 44]];
  walk.forEach((bar, b) => bar.forEach((n, i) => dry.add((b * 4 + i) * B, 0.6, bass(n), 0.42)));
  for (let b = 0; b < 16; b++) {
    for (const i of [1, 3]) dry.add((b * 4 + i) * B, 0.25, snap(), 0.8, 0.15);
    for (const [i, g] of [[0, 0.5], [1, 0.8], [1.5, 0.35], [2, 0.5], [3, 0.8], [3.5, 0.35]]) dry.add((b * 4 + i) * B + (i % 1 ? swing : 0), 0.3, tick(0.05), g * 0.32, -0.35);
    if (b % 2) for (const [i, k] of [[1.5, 0], [3.5, 1]]) chords[b].forEach((n, c) => o.add((b * 4 + i) * B + swing, 0.5, stab(n + 12, k ? 0.1 : 0.18), 0.085, 0.4 - c * 0.2));
  }
  const tune = [[0, 76, 1], [1.5, 75, 0.5], [2, 76, 1], [3.5, 72, 0.5], [4, 71, 1.5], [6, 69, 1], [8, 76, 1], [9.5, 75, 0.5], [10, 76, 1], [11.5, 79, 0.5], [12, 78, 2], [16, 81, 1], [17.5, 79, 0.5], [18, 76, 1], [19.5, 72, 0.5], [20, 71, 1], [22, 68, 1], [24, 72, 1], [25.5, 71, 0.5], [26, 69, 1], [28, 65, 2],
    [32, 77, 1], [33.5, 76, 0.5], [34, 74, 1], [35.5, 72, 0.5], [36, 74, 1], [38, 69, 1], [40, 76, 1], [41.5, 75, 0.5], [42, 76, 1], [43.5, 72, 0.5], [44, 69, 2], [48, 72, 1], [49.5, 76, 0.5], [50, 81, 1], [52, 80, 1], [53.5, 77, 0.5], [54, 74, 1], [56, 69, 1], [57.5, 72, 0.5], [58, 76, 1], [60, 80, 1.5], [62, 83, 1]];
  for (const [at, n] of tune) o.add(at * B + (at % 1 ? swing : 0), 2, vibes(n), 0.26, -0.1);
  chords.forEach((c, b) => c.forEach((n, i) => o.add(b * 4 * B, 4 * B + 0.4, strings(n, 4 * B + 0.4, 1500), 0.035, i * 0.5 - 0.5)));
  for (const [at, n, len] of [[28, 77, 1], [29, 76, 1], [30, 74, 1.5], [60, 88, 0.5], [61, 86, 0.5], [62, 83, 1.5]]) o.add(at * B, len * B, lead(n - 12, len * B), 0.07, 0.3);
  o.room(0.45, 1.1); dry.room(0.12); save('music-theme', o.mix(dry), { rate: '128k' });
}

// ------------------------------------------------------------- one suite a place: calm, then two layers that greed brings in
const SUITES = {
  prison: { bpm: 92, chords: [[52, 55, 59], [52, 55, 59], [48, 55, 64], [47, 54, 57], [52, 55, 59], [43, 55, 62], [45, 52, 60], [47, 54, 57]] },
  street: { bpm: 112, chords: [[54, 57, 61], [54, 57, 61], [50, 57, 66], [50, 57, 66], [45, 57, 64], [45, 57, 64], [52, 56, 59], [52, 59, 64]] },
  harbour: { bpm: 100, chords: [[50, 57, 60], [50, 57, 65], [43, 55, 59], [43, 55, 62], [46, 58, 62], [48, 55, 64], [45, 57, 60], [45, 57, 61]] },
  museum: { bpm: 104, chords: [[45, 57, 60], [45, 57, 64], [41, 57, 60], [41, 53, 60], [50, 53, 57], [50, 57, 65], [40, 56, 59], [40, 56, 62]] },
};
const CALM = {
  prison(o, dry, B, chords) {   // A slow blues for a long sentence: upright bass, snaps, a lonely harmonica
    chords.forEach(([r, a, c], b) => {
      [r - 12, a - 12, c - 12, (b % 2 ? r - 13 : r - 5)].forEach((n, i) => dry.add((b * 4 + i) * B, 0.8, bass(n < 38 ? n + 12 : n), 0.42));
      for (const i of [1, 3]) dry.add((b * 4 + i) * B, 0.25, snap(), 0.62, -0.2);
      for (let i = 0; i < 4; i++) dry.add((b * 4 + i + 0.62) * B, 0.1, tick(0.02), 0.13, 0.4);
      for (const n of [a, c]) o.add(b * 4 * B, 4.3 * B, strings(n, 4.3 * B, 1300), 0.045);
    });
    for (const [at, n, len] of [[0, 71, 1.5], [2, 74, 0.5], [2.6, 76, 2], [5, 74, 0.6], [5.7, 71, 1.6], [8, 72, 1.4], [10, 71, 0.5], [10.6, 67, 1.3], [12, 69, 2.4], [16, 76, 1.4], [18, 79, 0.5], [18.6, 76, 1.2], [20, 74, 1], [21.4, 71, 1.8], [24, 72, 1.2], [25.4, 69, 1], [26.6, 67, 1], [28, 66, 2.8]]) o.add(at * B, len * B, reed(n, len * B), 0.075, 0.1);
    for (const at of [15, 31]) o.add(at * B, 1.6, clank, 0.05, -0.6);
    o.echo(B * 0.75, 0.25);
  },
  street(o, dry, B, chords) {   // Rain on neon: arpeggio, octave bass, gated snare, a saw lead
    chords.forEach((c, b) => {
      for (let s = 0; s < 16; s++) o.add((b * 4 + s / 4) * B, 0.35, stab(c[[0, 1, 2, 1][s % 4]] + (s % 8 > 3 ? 24 : 12), 0.09, 2600), 0.085, s % 2 ? 0.55 : -0.55);
      for (let s = 0; s < 8; s++) dry.add((b * 4 + s / 2) * B, 0.3, bass(c[0] - 12 + (s % 2 ? 12 : 0)), 0.33);
      for (const i of [0, 2]) dry.add((b * 4 + i) * B, 0.4, kick, 0.42);
      for (const i of [1, 3]) dry.add((b * 4 + i) * B, 0.4, gated, 0.2);
      for (let s = 1; s < 8; s += 2) dry.add((b * 4 + s / 2) * B, 0.1, tick(0.03), 0.18, 0.3);
      for (const n of c) o.add(b * 4 * B, 4.4 * B, strings(n, 4.4 * B, 1700), 0.035);
    });
    for (const [at, n, len] of [[0, 73, 2.6], [3, 76, 1], [4, 78, 3], [7, 76, 1], [8, 74, 2.6], [11, 73, 1], [12, 69, 3.5], [16, 73, 2], [18, 76, 1], [19, 81, 1], [20, 80, 2], [22, 76, 2], [24, 71, 2], [26, 75, 1.6], [28, 76, 3.4]]) o.add(at * B, len * B, lead(n, len * B), 0.07, 0.05);
    o.echo(B * 0.75, 0.32);
  },
  harbour(o, dry, B, chords) {   // Cold cargo: kalimba over low horns and a shaker, like something large waiting in fog
    chords.forEach((c, b) => {
      [0, 3, 4, 6, 8, 11, 12, 14].forEach((s, i) => o.add((b * 4 + s / 4) * B, 1.2, kalimba([c[1], c[2], c[0] + 12, c[2], c[1] + 12, c[2], c[0] + 12, c[1]][i] + 12), 0.2, i % 2 ? 0.45 : -0.45));
      for (const [s, g] of [[0, 1], [1.5, 0.7], [2.5, 0.8]]) dry.add((b * 4 + s) * B, 0.8, bass(c[0] - (c[0] > 47 ? 12 : 0)), 0.4 * g);
      for (let s = 0; s < 16; s++) dry.add((b * 4 + s / 4) * B, 0.07, tick(0.018), s % 4 === 2 ? 0.24 : 0.1, 0.5);
      dry.add((b * 4 + 2) * B, 0.3, snap(), 0.45, -0.3);
      for (const n of c) o.add(b * 4 * B, 4.5 * B, strings(n, 4.5 * B, 1100), 0.045);
      if (b % 4 === 0) o.add(b * 4 * B, 3.4 * B, horn(c[0], 3.4 * B), 0.12);
    });
    for (const [at, n, len] of [[4, 77, 1.5], [6, 76, 1], [7, 72, 1], [8, 74, 3], [13, 71, 1], [14, 74, 2], [18, 77, 1], [19, 74, 1], [20, 76, 2.6], [24, 72, 1.4], [26, 69, 1.4], [28, 73, 3]]) o.add(at * B, 2, vibes(n), 0.2, 0.15);
    o.echo(B * 1.5, 0.3);
  },
  museum(o, dry, B, chords) {   // After closing time: pizzicato on tiptoe, vibraphone, a clock that never stops
    chords.forEach((c, b) => {
      [c[0], c[1], c[2], c[1], c[0] + 12, c[1], c[2], c[1]].forEach((n, i) => o.add((b * 4 + i / 2) * B, 0.4, stab(n + 12, 0.07, 2200), 0.13, i % 2 ? 0.4 : -0.4));
      for (const [s, n] of [[0, c[0]], [2, c[0] + 7], [3.5, c[0] - 1]]) dry.add((b * 4 + s) * B, 0.7, bass(n), 0.36);
      for (let s = 0; s < 8; s++) dry.add((b * 4 + s / 2) * B, 0.05, tick(0.007), s % 2 ? 0.2 : 0.32, s % 2 ? 0.6 : -0.6);
      dry.add((b * 4 + 3) * B, 0.25, snap(), 0.5, 0.1);
      for (const n of c) o.add(b * 4 * B, 4.4 * B, strings(n, 4.4 * B, 1500), 0.04);
    });
    for (const [at, n] of [[0, 76], [1.5, 75], [2, 76], [3, 81], [5.5, 79], [6, 76], [8, 77], [9.5, 76], [10, 72], [12, 69], [14, 72], [16, 74], [17.5, 73], [18, 74], [19, 77], [21, 81], [22, 77], [24, 80], [26, 76], [27, 74], [28, 71], [30, 68]]) o.add(at * B, 2, vibes(n), 0.24, -0.05);
  },
};
for (const [id, { bpm, chords }] of Object.entries(SUITES)) {
  const B = 60 / bpm; const L = 32 * B;
  if (wanted(`music-${id}-calm`)) { const o = new Track(L); const dry = new Track(L); CALM[id](o, dry, B, chords); o.room(0.4, 1.15); dry.room(0.1); save(`music-${id}-calm`, o.mix(dry)); }
  if (wanted(`music-${id}-tense`)) {   // Sixteenth-note strings, a pulse in the bass, a kick on the beat. Someone is looking for you.
    const o = new Track(L); const dry = new Track(L);
    chords.forEach((c, b) => {
      const [low, mid, top] = [...c].sort((x, y) => x - y);
      for (let s = 0; s < 16; s++) o.add((b * 4 + s / 4) * B, 0.22, stab([low + 12, mid, top, mid + 12][s % 4] + (s === 15 ? 12 : 0), 0.055, 3000), s % 4 ? 0.1 : 0.15, s % 2 ? 0.5 : -0.5);
      for (let s = 0; s < 8; s++) dry.add((b * 4 + s / 2) * B, 0.28, bass(low - (low > 47 ? 12 : 0)), s % 2 ? 0.2 : 0.3);
      for (let i = 0; i < 4; i++) dry.add((b * 4 + i) * B, 0.4, kick, 0.42);
      for (let s = 0; s < 16; s++) if (s % 4 === 2 || s % 8 === 7) dry.add((b * 4 + s / 4) * B, 0.1, tick(0.022), 0.3, 0.3);
      if (b % 2) o.add((b * 4 + 2) * B, 2 * B, strings(top + 12, 2 * B, 3000), 0.07);
    });
    o.room(0.25); save(`music-${id}-tense`, o.mix(dry), { lufs: -17 });
  }
  if (wanted(`music-${id}-lockdown`)) {   // Full drums, an eighth-note bass and brass shouting the way out
    const o = new Track(L); const dry = new Track(L);
    chords.forEach((c, b) => {
      const [low, mid, top] = [...c].sort((x, y) => x - y); const root = low > 47 ? low - 12 : low;
      for (let s = 0; s < 16; s++) if (s % 4) dry.add((b * 4 + s / 4) * B, 0.18, stab(root + (s % 4 === 3 ? 12 : 0), 0.08, 1500), 0.3);
      for (let i = 0; i < 4; i++) { dry.add((b * 4 + i) * B, 0.4, kick, 0.5); if (i % 2) dry.add((b * 4 + i) * B, 0.35, snare, 0.34); }
      for (let s = 0; s < 16; s++) dry.add((b * 4 + s / 4) * B, 0.08, tick(s % 4 === 2 ? 0.05 : 0.016), s % 4 === 2 ? 0.3 : 0.15, 0.35);
      if (b % 4 === 3) for (const s of [3, 3.25, 3.5, 3.75]) dry.add((b * 4 + s) * B, 0.3, snare, 0.2 + (s - 3) * 0.2);
      for (const [s, d] of [[0, 0.2], [0.75, 0.1], [1.5, 0.24], [3, 0.12]]) for (const n of [low + 12, mid + 12, top + 12]) o.add((b * 4 + s) * B, 0.7, stab(n, d, 3400), 0.1, (n % 3 - 1) * 0.35);
      const high = top + (top < 60 ? 24 : 12);
      for (const [s, n, len] of b % 2 ? [[0, high + 1, 1], [1, high, 1], [2, mid + 12, 2]] : [[0, high, 3], [3, high + 3, 1]]) o.add((b * 4 + s) * B, len * B, lead(n, len * B), 0.085);
    });
    o.room(0.22); save(`music-${id}-lockdown`, o.mix(dry), { lufs: -16 });
  }
}

// ------------------------------------------------------------- the opening score. Times match SHOTS in src/cinematics.ts.
if (wanted('music-intro')) {
  const o = new Track(27, false); const dry = new Track(27, false);
  // Yard: a drone, a bell, rain on stone.
  for (const n of [40, 47, 52]) o.add(0, 11, strings(n, 11, 700), 0.13); o.add(2.6, 5, t => vibes(52)(t) + 0.5 * Math.sin(TAU * 247 * 1.19 * t) * Math.exp(-t * 1.6), 0.24, -0.3);
  // Cell: a heartbeat, and the harmonica from the prison theme.
  for (let i = 0; i < 6; i++) for (const s of [0, 0.24]) dry.add(5.2 + i * 0.86 + s, 0.4, t => Math.sin(TAU * (58 * t + 2 * (1 - Math.exp(-t * 30)))) * Math.exp(-t * 13), s ? 0.4 : 0.6);
  for (const [at, n, len] of [[6, 71, 1.1], [7.3, 74, 0.4], [7.8, 76, 1.8]]) o.add(at, len, reed(n, len), 0.06, 0.1);
  // The city: strings that climb a step with each cut, and a drum on every one.
  const cuts = [10.5, 12.8, 15.1];
  cuts.forEach((at, k) => {
    dry.add(at, 2.4, boom, 0.6);
    for (const n of [[52, 59, 67], [55, 60, 71], [57, 64, 76]][k]) { o.add(at, 2.6, strings(n, 2.6, 2600), 0.1); }
    for (let s = 0; s < 18; s++) o.add(at + s * 0.1278, 0.2, stab([64, 67, 71, 67][s % 4] + [0, 3, 5][k], 0.05, 3400), 0.07 + k * 0.025, s % 2 ? 0.5 : -0.5);
  });
  // A held breath, then the lights go out.
  o.add(17.4, 3.8, strings(76, 3.8, 3600), 0.05); o.add(17.4, 3.8, strings(77, 3.8, 3600), 0.035);
  for (let i = 0; i < 14; i++) dry.add(18.9 + i * 0.16, 0.06, tick(0.008), 0.3 + i * 0.03, i % 2 ? 0.5 : -0.5);
  o.add(19.4, 2, t => noise() * (t / 2) ** 3, 0.2);
  // The name.
  dry.add(21.4, 5, boom, 1); for (const n of [40, 52, 59, 64, 67, 71, 76]) o.add(21.4, 2.4, stab(n, 0.75, 4200), 0.13, (n % 5 - 2) * 0.25);
  for (const [at, n, len] of [[21.4, 76, 0.5], [21.95, 75, 0.25], [22.2, 76, 0.5], [22.75, 79, 0.25], [23, 83, 1.6]]) o.add(at, len, lead(n, len), 0.1);
  for (let i = 0; i < 6; i++) { dry.add(23 + i * 0.54, 0.6, bass([40, 43, 47, 46, 40, 47][i]), 0.4 * (1 - i * 0.1)); if (i % 2) dry.add(23 + i * 0.54, 0.25, snap(), 0.6); }
  o.room(0.5, 1.4); save('music-intro', o.mix(dry), { lufs: -15, rate: '128k' });
}

// ------------------------------------------------------------- ambience beds
const drift = (track, cut, gain, wave, pan = 0) => { const n = new Track(track.n / RATE); n.add(0, track.n / RATE, () => noise(), 1, pan); n.low(cut); return track.mix(n.each(c => { for (let i = 0; i < c.length; i++) c[i] *= wave(i / RATE); }), gain); };
const cycle = (t, per, L) => Math.sin(TAU * Math.round(L / per) * t / L);
if (wanted('amb-street')) { const L = 12; const o = new Track(L); drift(o, 5200, 0.5, () => 1, -0.6); drift(o, 4300, 0.5, () => 1, 0.6); drift(o, 260, 1.6, t => 1 + 0.4 * cycle(t, 6, L)); for (let i = 0; i < 90; i++) o.add((noise() + 1) * L / 2, 0.06, (f => t => Math.sin(TAU * f * t * (1 + t * 6)) * Math.exp(-t * 90))(900 + 1400 * Math.abs(noise())), 0.12, noise()); o.add(4, 5, t => 0.12 * Math.sin(TAU * (620 * t - 90 / (TAU * 0.4) * Math.cos(TAU * 0.4 * t))) * fade(t, 1.5, 5, 2), 0.25, 0.7); save('amb-street', o.room(0.2), { lufs: -24, rate: '80k' }); }
if (wanted('amb-harbour')) { const L = 14; const o = new Track(L); drift(o, 900, 1.4, t => 0.55 + 0.45 * cycle(t, 7, L), -0.3); drift(o, 1900, 0.4, t => 0.5 + 0.5 * cycle(t + 2, 4.7, L), 0.5); o.add(3, 4.5, horn(41, 4.5), 0.14, 0.6); for (const [at, f] of [[8.2, 1500], [8.6, 1620], [9.1, 1450], [12, 1580]]) o.add(at, 0.35, t => Math.sin(TAU * (f * t + 260 * t * t * (0.35 - t) * 8)) * fade(t, 0.05, 0.35, 0.15), 0.07, -0.7); for (const at of [1, 6.4, 10.7]) o.add(at, 1.4, t => Math.sin(TAU * (118 + 22 * Math.sin(TAU * 0.9 * t)) * t) * fade(t, 0.4, 1.4, 0.6) * (0.6 + 0.4 * Math.sin(TAU * 21 * t)), 0.09, 0.2); save('amb-harbour', o.room(0.5, 1.5), { lufs: -25, rate: '80k' }); }
if (wanted('amb-prison')) { const L = 12; const o = new Track(L); drift(o, 180, 1.8, () => 1); o.add(0, L, t => Math.sin(TAU * 120 * t) + 0.5 * Math.sin(TAU * 240 * t) + 0.25 * Math.sin(TAU * 360 * t), 0.05); for (const at of [1.3, 4.1, 5.2, 8.8, 10.4]) o.add(at, 0.3, t => Math.sin(TAU * (1250 * t + 900 * t * t)) * Math.exp(-t * 26), 0.3, noise() * 0.8); o.add(6.6, 2.2, clank, 0.05, 0.8); o.add(9.4, 2.2, clank, 0.03, -0.8); save('amb-prison', o.room(0.9, 1.8), { lufs: -26, rate: '80k' }); }
if (wanted('amb-museum')) { const L = 12; const o = new Track(L); drift(o, 420, 1.2, t => 1 + 0.2 * cycle(t, 6, L)); o.add(0, L, t => Math.sin(TAU * 100 * t) + 0.4 * Math.sin(TAU * 200 * t), 0.04); for (let i = 0; i < 12; i++) o.add(i, 0.2, t => (Math.sin(TAU * (i % 2 ? 1700 : 2100) * t) + 0.4 * noise()) * Math.exp(-t * 95), 0.32, 0.5); save('amb-museum', o.room(0.9, 1.7), { lufs: -28, rate: '80k' }); }

// ------------------------------------------------------------- cinematic effects
const shot = (name, seconds, make, lufs = -14) => { if (wanted(name)) { const o = new Track(seconds, false); make(o); save(name, o, { lufs, rate: '96k' }); } };
shot('boom', 3, o => o.add(0, 3, boom).room(0.4, 1.4));
shot('whoosh', 0.9, o => { o.add(0, 0.9, t => noise() * Math.sin(Math.PI * t / 0.9) ** 3); o.low(t => 400 + 5200 * Math.sin(Math.PI * t / 0.9) ** 2); });
shot('thunder', 5, o => { o.add(0, 5, t => noise() * (Math.exp(-t * 7) + 0.7 * Math.min(1, t * 2) * Math.exp(-t * 0.9) * (0.7 + 0.3 * Math.sin(TAU * 1.7 * t)))); o.low(t => 180 + 2600 * Math.exp(-t * 5)); o.room(0.5, 1.6); });
shot('lights-out', 1.8, o => { o.add(0, 0.5, t => Math.sin(TAU * (60 * t + 3 * (1 - Math.exp(-t * 30)))) * Math.exp(-t * 11) + 0.6 * noise() * Math.exp(-t * 60)); o.add(0.04, 1.6, t => (rich(120, 2500)(t * (1 - t * 0.28))) * Math.exp(-t * 2.4), 0.35); o.room(0.4, 1.4); });
shot('cell-door', 2.4, o => { o.add(0, 0.18, t => clank(t) * Math.exp(-t * 8), 0.6); o.add(0.2, 0.95, t => (0.5 * noise() + 0.5 * Math.sin(TAU * 74 * t) * Math.sin(TAU * 23 * t)) * fade(t, 0.1, 0.95, 0.05), 0.45); o.add(1.15, 1.2, clank, 0.9); o.add(1.15, 0.5, kick, 0.8); o.room(0.6, 1.5); });
shot('siren', 5, o => o.add(0, 5, t => Math.sin(TAU * 700 * t + 160 / 0.7 * Math.sin(TAU * 0.7 * t)) * fade(t, 1, 5, 2)).room(0.7, 1.8), -22);
