// Speaks the museum AI's announcements with the Kokoro-82M voice model (free, Apache 2.0, runs on this machine),
// then gives them a public-address sound. The game ships the finished files and never runs the model.
// Usage: node tools/audio/voice.mjs [id...]   (needs ffmpeg, and `kokoro-js` installed somewhere node can find it)
// To use ElevenLabs or a real voice instead, record these lines and save them over assets/sounds/voice-<id>.mp3.
import { execFileSync } from 'node:child_process';
import { rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { KokoroTTS } from 'kokoro-js';

const OUT = fileURLToPath(new URL('../../assets/sounds/', import.meta.url));
/** The building's announcer. */
const LINES = {
  'intro-prison': 'Lights out. All inmates, return to your cells.',
  'intro-street': 'Curfew is in effect. Please, go home.',
  'intro-harbour': 'Pier nine is closed. Trespassers will be scanned.',
  'intro-museum': 'Welcome to the Bloss Museum. Please, do not touch the exhibits.',
  suspicious: 'Irregularity detected. Surveillance increased.',
  alert: 'Theft confirmed. Laser grid online. Doors closing.',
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
/** The thief, telling the story over the cinematics. */
const STORY = {
  'heist-1': 'One museum. One night. One Relic. What could go wrong?',
  'one-more': 'Just one more. Then I am gone.',
  'story-1': 'They locked me up... for a crime I hadn\'t finished yet.',
  'story-5': 'Tonight, the lights go out. And I walk.',
  'arrive-street': 'Downtown. Diamonds in the window, cash in the bank. They never learn.',
  'arrive-harbour': 'A ship full of gold leaves at dawn. It is going to leave empty.',
  'arrive-museum': 'The Bloss Museum. This is the one they locked me up for.',
  finale: 'They wanted it back in its case. I prefer it in mine.',
};
const tts = await KokoroTTS.from_pretrained('onnx-community/Kokoro-82M-v1.0-ONNX', { dtype: 'q8', device: 'cpu' });
const only = process.argv.slice(2);
async function speak(id, text, voice, speed, sound) {
  if (only.length > 0 && !only.includes(id)) return;
  const raw = `${OUT}voice-${id}.raw.wav`;
  await (await tts.generate(text, { voice, speed })).save(raw);
  const trim = 'silenceremove=start_periods=1:start_threshold=-45dB';
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', raw, '-af', `${trim},areverse,${trim},areverse,${sound},aresample=32000`, '-b:a', '80k', `${OUT}voice-${id}.mp3`]);
  rmSync(raw);
}
for (const [id, text] of Object.entries(LINES)) await speak(id, text, 'bf_emma', 0.95, 'highpass=f=220,lowpass=f=7500,apad=pad_dur=0.35,aecho=0.85:0.55:60|130:0.2|0.1,loudnorm=I=-17:TP=-2');
// Every member of the crew tells the story in their own voice: model voice, speed, pitch. Shade's files have no name in them.
const CREW = { shade: ['am_fenrir', 0.98, 0.93], ruby: ['af_bella', 1.04, 1], titan: ['am_onyx', 0.98, 0.84], pixel: ['af_sky', 1.1, 1.08], ace: ['bm_george', 0.98, 0.97] };
for (const [who, [voice, speed, pitch]] of Object.entries(CREW)) {
  for (const [id, text] of Object.entries(STORY)) {
    await speak(who === 'shade' ? id : `${who}-${id}`, text, voice, speed, `asetrate=${24000 * pitch},aresample=24000,atempo=${(1 / pitch).toFixed(3) > 1.1 ? 1.1 : (1 / pitch).toFixed(3)},highpass=f=70,bass=g=3:f=140,apad=pad_dur=0.2,aecho=0.9:0.4:38:0.12,loudnorm=I=-15:TP=-1.5`);
  }
}
// The guards: one voice for each uniform, calling out across a yard.
const GUARDS = {
  prison: ['am_michael', { spot: 'Hey! Inmate! Stop right there!', lost: 'Lost them. Keep your eyes open.' }],
  police: ['am_eric', { spot: 'Police! Stay where you are!', lost: 'Suspect is gone. Resuming patrol.' }],
  dock: ['am_onyx', { spot: 'Oi! Get away from there!', lost: 'Must have been a rat.' }],
  museum: ['bm_lewis', { spot: 'You there! The museum is closed!', lost: 'I am far too old for this.' }],
};
for (const [who, [voice, lines]] of Object.entries(GUARDS)) {
  for (const [id, text] of Object.entries(lines)) await speak(`guard-${who}-${id}`, text, voice, 1.05, 'highpass=f=140,apad=pad_dur=0.3,aecho=0.9:0.5:70:0.18,loudnorm=I=-16:TP=-1.5');
}
console.log('Voice lines written');
