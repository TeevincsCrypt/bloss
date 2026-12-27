/** Everything you hear. Music is three stems of the same length that fade in as security rises, so they never lose sync. */
import * as ENGINE from '@gnsx/genesys.js';

const SOUNDS = {
  'ui-click': '@project/assets/sounds/ui-click.mp3', 'ui-buy': '@project/assets/sounds/ui-buy.mp3', deny: '@project/assets/sounds/deny.mp3',
  'steal-tick': '@project/assets/sounds/steal-tick.mp3', 'collect-common': '@project/assets/sounds/collect-common.mp3', 'collect-rare': '@project/assets/sounds/collect-rare.mp3',
  'collect-legendary': '@project/assets/sounds/collect-legendary.mp3', 'collect-relic': '@project/assets/sounds/collect-relic.mp3',
  'laser-hit': '@project/assets/sounds/laser-hit.mp3', spotted: '@project/assets/sounds/spotted.mp3', escalate: '@project/assets/sounds/escalate.mp3',
  shutter: '@project/assets/sounds/shutter.mp3', jam: '@project/assets/sounds/jam.mp3', 'drone-alert': '@project/assets/sounds/drone-alert.mp3',
  footstep: '@project/assets/sounds/footstep.mp3', 'extract-start': '@project/assets/sounds/extract-start.mp3', 'extract-tick': '@project/assets/sounds/extract-tick.mp3',
  success: '@project/assets/sounds/success.mp3', fail: '@project/assets/sounds/fail.mp3',
} as const;

const VOICES = {
  intro: '@project/assets/sounds/voice-intro.mp3', suspicious: '@project/assets/sounds/voice-suspicious.mp3', alert: '@project/assets/sounds/voice-alert.mp3',
  hunted: '@project/assets/sounds/voice-hunted.mp3', lockdown: '@project/assets/sounds/voice-lockdown.mp3', relic: '@project/assets/sounds/voice-relic.mp3',
  spotted: '@project/assets/sounds/voice-spotted.mp3', extraction: '@project/assets/sounds/voice-extraction.mp3', success: '@project/assets/sounds/voice-success.mp3',
  fail: '@project/assets/sounds/voice-fail.mp3', jam: '@project/assets/sounds/voice-jam.mp3', time60: '@project/assets/sounds/voice-time60.mp3',
  time30: '@project/assets/sounds/voice-time30.mp3', time10: '@project/assets/sounds/voice-time10.mp3', three: '@project/assets/sounds/voice-three.mp3',
  two: '@project/assets/sounds/voice-two.mp3', one: '@project/assets/sounds/voice-one.mp3',
} as const;

const LOOPS = {
  calm: '@project/assets/sounds/music-calm.wav', tense: '@project/assets/sounds/music-tense.wav', lockdown: '@project/assets/sounds/music-lockdown.wav',
  alarm: '@project/assets/sounds/alarm-loop.wav', drone: '@project/assets/sounds/drone-loop.wav', heartbeat: '@project/assets/sounds/heartbeat-loop.wav',
} as const;

export type SoundId = keyof typeof SOUNDS;
export type VoiceId = keyof typeof VOICES;
export type LoopId = keyof typeof LOOPS;

const LOOP_IDS = Object.keys(LOOPS) as LoopId[];
const isMusic = (id: LoopId): boolean => id === 'calm' || id === 'tense' || id === 'lockdown';

@ENGINE.GameClass()
export class HeistAudio extends ENGINE.SceneNode {
  private readonly levels = new Map<LoopId, number>();
  private readonly loops: ENGINE.SoundHandle[] = [];
  private voice: ENGINE.SoundHandle | null = null;
  private lines = 0;

  public override beginPlay(): boolean {
    if (!super.beginPlay()) return false;
    const audio = this.getWorld()?.globalAudioManager;
    if (!audio) return true;
    for (const id of LOOP_IDS) {
      const bus = audio.getBus(`Bloss-${id}`) ?? audio.addBus(`Bloss-${id}`, isMusic(id) ? 'Music' : 'SFX');
      bus.setVolume(this.levels.get(id) ?? 0, 0);
    }
    // One bus per loop, so each can fade by itself. They start together once all are loaded, so the stems stay in step.
    void Promise.all(LOOP_IDS.map(id => audio.loadSound(id, LOOPS[id]))).then(() => {
      if (!this.getWorld()) return;
      for (const id of LOOP_IDS) {
        void audio.playGlobalSound(LOOPS[id], { loop: true, bus: `Bloss-${id}`, volume: 1 }).then(handle => { if (handle) this.loops.push(handle); });
      }
    });
    for (const [key, url] of Object.entries({ ...SOUNDS })) void audio.loadSound(key, url);
    return true;
  }

  public override endPlay(): boolean {
    const audio = this.getWorld()?.globalAudioManager;
    for (const handle of this.loops) audio?.stopSound(handle);
    this.loops.length = 0;
    return super.endPlay();
  }

  public setVolumes(music: number, effects: number): void {
    const audio = this.getWorld()?.globalAudioManager;
    audio?.getBus('Music')?.setVolume(music, 0.05);
    audio?.getBus('SFX')?.setVolume(effects, 0.05);
    audio?.getBus('Voice')?.setVolume(effects, 0.05);
  }

  public play(id: SoundId, volume = 0.8, pitch = 1, variation = 0): void {
    void this.getWorld()?.globalAudioManager.playGlobalSound(SOUNDS[id], { volume, playbackRate: pitch, pitchVariation: variation, maxVoices: 5, minInterval: 0.03, bus: 'SFX' });
  }

  /** One announcement at a time: a new line cuts off the last. */
  public say(id: VoiceId, volume = 0.95): void {
    const audio = this.getWorld()?.globalAudioManager;
    if (!audio) return;
    if (this.voice) audio.stopSound(this.voice);
    this.voice = null;
    const line = ++this.lines;
    void audio.playGlobalSound(VOICES[id], { volume, bus: 'Voice' }).then(handle => {
      if (line === this.lines) this.voice = handle;
      else if (handle) audio.stopSound(handle);
    });
  }

  public fade(id: LoopId, volume: number, seconds = 0.6): void {
    if (Math.abs((this.levels.get(id) ?? 0) - volume) < 0.01) return;
    this.levels.set(id, volume);
    this.getWorld()?.globalAudioManager.getBus(`Bloss-${id}`)?.setVolume(volume, seconds);
  }

  public quiet(seconds = 0.8): void {
    for (const id of ['alarm', 'drone', 'heartbeat'] as const) this.fade(id, 0, seconds);
  }
}
