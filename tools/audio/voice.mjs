// Speaks the museum AI's announcements with the Kokoro-82M voice model (free, Apache 2.0, runs on this machine),
// then gives them a public-address sound. The game ships the finished files and never runs the model.
// Usage: node tools/audio/voice.mjs   (needs ffmpeg, and `kokoro-js` installed somewhere node can find it)
// To use ElevenLabs or a real voice instead, record these lines and save them over assets/sounds/voice-<id>.mp3.
import { execFileSync } from 'node:child_process';
import { rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { KokoroTTS } from 'kokoro-js';

const OUT = fileURLToPath(new URL('../../assets/sounds/', import.meta.url));
const LINES = {
  intro: 'Welcome to the Bloss Museum. Please, do not touch the exhibits.',
  suspicious: 'Irregularity detected. Surveillance increased.',
  alert: 'Theft confirmed. Laser grid online. Service door closing.',
  hunted: 'Intruder on site. Security drones deployed.',
  lockdown: 'Total lockdown. All security systems active.',
  relic: 'The Relic has been taken. Master alarm engaged.',
  spotted: 'Intruder sighted.',
  extraction: 'Unauthorised departure in progress.',
  success: 'The thief has escaped. Please update the inventory.',
  fail: 'Intruder detained. Have a pleasant evening.',
  jam: 'Signal lost.',
  time60: 'Police arrive in sixty seconds.',
  time30: 'Thirty seconds.',
  time10: 'Ten seconds.',
  three: 'Three.',
  two: 'Two.',
  one: 'One.',
};
const tts = await KokoroTTS.from_pretrained('onnx-community/Kokoro-82M-v1.0-ONNX', { dtype: 'q8', device: 'cpu' });
for (const [id, text] of Object.entries(LINES)) {
  const raw = `${OUT}voice-${id}.raw.wav`;
  await (await tts.generate(text, { voice: 'bf_emma', speed: 0.95 })).save(raw);
  const trim = 'silenceremove=start_periods=1:start_threshold=-45dB';
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', raw, '-af',
    `${trim},areverse,${trim},areverse,highpass=f=220,lowpass=f=7500,apad=pad_dur=0.35,aecho=0.85:0.55:60|130:0.2|0.1,loudnorm=I=-17:TP=-2,aresample=32000`,
    '-b:a', '80k', `${OUT}voice-${id}.mp3`]);
  rmSync(raw);
}
console.log('Voice lines written');
