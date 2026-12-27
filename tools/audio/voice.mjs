// Records the museum AI's announcements with espeak-ng (offline and free), then gives them a public-address sound.
// Usage: node tools/audio/voice.mjs   (needs espeak-ng and ffmpeg)
// To use ElevenLabs or a real voice instead, record these lines and save them over assets/sounds/voice-<id>.mp3.
import { execFileSync } from 'node:child_process';
import { rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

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
for (const [id, text] of Object.entries(LINES)) {
  const raw = `${OUT}voice-${id}.raw.wav`;
  execFileSync('espeak-ng', ['-v', 'en-gb-x-rp+f3', '-s', '145', '-p', '38', '-g', '3', '-w', raw, text]);
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', raw, '-af',
    'highpass=f=240,lowpass=f=5200,chorus=0.6:0.9:22|31:0.35|0.28:0.3|0.45:1.6|1.2,aecho=0.8:0.6:70|140:0.28|0.16,loudnorm=I=-17:TP=-2,areset=32000'.replace('areset', 'aresample'),
    '-b:a', '80k', `${OUT}voice-${id}.mp3`]);
  rmSync(raw);
}
console.log('Voice lines written');
