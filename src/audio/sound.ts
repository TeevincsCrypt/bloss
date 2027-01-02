/**
 * Everything you hear. Each place has a suite: three layers of the same length that greed brings in one by one, and the
 * sound of the place itself. The layers start on the same sample and loop inside the file, so they never drift or gap.
 */
import * as ENGINE from '@gnsx/genesys.js';

import type { CrewId } from '../core/crew.js';
import type { LocationId } from '../core/layout.js';

const SOUNDS = {
  'ui-click': '@project/assets/sounds/ui-click.mp3', 'ui-buy': '@project/assets/sounds/ui-buy.mp3', deny: '@project/assets/sounds/deny.mp3',
  'steal-tick': '@project/assets/sounds/steal-tick.mp3', 'collect-common': '@project/assets/sounds/collect-common.mp3', 'collect-rare': '@project/assets/sounds/collect-rare.mp3',
  'collect-legendary': '@project/assets/sounds/collect-legendary.mp3', 'collect-relic': '@project/assets/sounds/collect-relic.mp3',
  'laser-hit': '@project/assets/sounds/laser-hit.mp3', spotted: '@project/assets/sounds/spotted.mp3', escalate: '@project/assets/sounds/escalate.mp3',
  shutter: '@project/assets/sounds/shutter.mp3', jam: '@project/assets/sounds/jam.mp3', 'drone-alert': '@project/assets/sounds/drone-alert.mp3',
  footstep: '@project/assets/sounds/footstep.mp3', 'extract-start': '@project/assets/sounds/extract-start.mp3', 'extract-tick': '@project/assets/sounds/extract-tick.mp3',
  success: '@project/assets/sounds/success.mp3', fail: '@project/assets/sounds/fail.mp3',
  boom: '@project/assets/sounds/boom.mp3', whoosh: '@project/assets/sounds/whoosh.mp3', thunder: '@project/assets/sounds/thunder.mp3',
  // The guards call out across the place, so they never cut off the announcer.
  'guard-prison-spot': '@project/assets/sounds/voice-guard-prison-spot.mp3', 'guard-prison-lost': '@project/assets/sounds/voice-guard-prison-lost.mp3',
  'guard-police-spot': '@project/assets/sounds/voice-guard-police-spot.mp3', 'guard-police-lost': '@project/assets/sounds/voice-guard-police-lost.mp3',
  'guard-dock-spot': '@project/assets/sounds/voice-guard-dock-spot.mp3', 'guard-dock-lost': '@project/assets/sounds/voice-guard-dock-lost.mp3',
  'guard-museum-spot': '@project/assets/sounds/voice-guard-museum-spot.mp3', 'guard-museum-lost': '@project/assets/sounds/voice-guard-museum-lost.mp3',
  'lights-out': '@project/assets/sounds/lights-out.mp3', 'cell-door': '@project/assets/sounds/cell-door.mp3', siren: '@project/assets/sounds/siren.mp3',
} as const;

const VOICES = {
  'intro-prison': '@project/assets/sounds/voice-intro-prison.mp3', 'intro-street': '@project/assets/sounds/voice-intro-street.mp3',
  'intro-harbour': '@project/assets/sounds/voice-intro-harbour.mp3', 'intro-museum': '@project/assets/sounds/voice-intro-museum.mp3',
  suspicious: '@project/assets/sounds/voice-suspicious.mp3', alert: '@project/assets/sounds/voice-alert.mp3',
  hunted: '@project/assets/sounds/voice-hunted.mp3', lockdown: '@project/assets/sounds/voice-lockdown.mp3', relic: '@project/assets/sounds/voice-relic.mp3',
  spotted: '@project/assets/sounds/voice-spotted.mp3', extraction: '@project/assets/sounds/voice-extraction.mp3', success: '@project/assets/sounds/voice-success.mp3',
  fail: '@project/assets/sounds/voice-fail.mp3', jam: '@project/assets/sounds/voice-jam.mp3', time60: '@project/assets/sounds/voice-time60.mp3',
  time30: '@project/assets/sounds/voice-time30.mp3', time10: '@project/assets/sounds/voice-time10.mp3', three: '@project/assets/sounds/voice-three.mp3',
  two: '@project/assets/sounds/voice-two.mp3', one: '@project/assets/sounds/voice-one.mp3',
  'heist-1': '@project/assets/sounds/voice-heist-1.mp3', 'one-more': '@project/assets/sounds/voice-one-more.mp3', 'story-1': '@project/assets/sounds/voice-story-1.mp3', 'story-5': '@project/assets/sounds/voice-story-5.mp3',
  'arrive-street': '@project/assets/sounds/voice-arrive-street.mp3', 'arrive-harbour': '@project/assets/sounds/voice-arrive-harbour.mp3',
  'arrive-museum': '@project/assets/sounds/voice-arrive-museum.mp3', finale: '@project/assets/sounds/voice-finale.mp3',
} as const;

/** The storyteller's lines in the voices of the rest of the crew. Shade's are in `VOICES`. */
const CREW_VOICES: Partial<Record<CrewId, Partial<Record<VoiceId, string>>>> = {
  ruby: {
    'one-more': '@project/assets/sounds/voice-ruby-one-more.mp3',
    'heist-1': '@project/assets/sounds/voice-ruby-heist-1.mp3', 'story-1': '@project/assets/sounds/voice-ruby-story-1.mp3',
    'story-5': '@project/assets/sounds/voice-ruby-story-5.mp3', 'arrive-street': '@project/assets/sounds/voice-ruby-arrive-street.mp3',
    'arrive-harbour': '@project/assets/sounds/voice-ruby-arrive-harbour.mp3', 'arrive-museum': '@project/assets/sounds/voice-ruby-arrive-museum.mp3',
    finale: '@project/assets/sounds/voice-ruby-finale.mp3',
  },
  titan: {
    'one-more': '@project/assets/sounds/voice-titan-one-more.mp3',
    'heist-1': '@project/assets/sounds/voice-titan-heist-1.mp3', 'story-1': '@project/assets/sounds/voice-titan-story-1.mp3',
    'story-5': '@project/assets/sounds/voice-titan-story-5.mp3', 'arrive-street': '@project/assets/sounds/voice-titan-arrive-street.mp3',
    'arrive-harbour': '@project/assets/sounds/voice-titan-arrive-harbour.mp3', 'arrive-museum': '@project/assets/sounds/voice-titan-arrive-museum.mp3',
    finale: '@project/assets/sounds/voice-titan-finale.mp3',
  },
  pixel: {
    'one-more': '@project/assets/sounds/voice-pixel-one-more.mp3',
    'heist-1': '@project/assets/sounds/voice-pixel-heist-1.mp3', 'story-1': '@project/assets/sounds/voice-pixel-story-1.mp3',
    'story-5': '@project/assets/sounds/voice-pixel-story-5.mp3', 'arrive-street': '@project/assets/sounds/voice-pixel-arrive-street.mp3',
    'arrive-harbour': '@project/assets/sounds/voice-pixel-arrive-harbour.mp3', 'arrive-museum': '@project/assets/sounds/voice-pixel-arrive-museum.mp3',
    finale: '@project/assets/sounds/voice-pixel-finale.mp3',
  },
  ace: {
    'one-more': '@project/assets/sounds/voice-ace-one-more.mp3',
    'heist-1': '@project/assets/sounds/voice-ace-heist-1.mp3', 'story-1': '@project/assets/sounds/voice-ace-story-1.mp3',
    'story-5': '@project/assets/sounds/voice-ace-story-5.mp3', 'arrive-street': '@project/assets/sounds/voice-ace-arrive-street.mp3',
    'arrive-harbour': '@project/assets/sounds/voice-ace-arrive-harbour.mp3', 'arrive-museum': '@project/assets/sounds/voice-ace-arrive-museum.mp3',
    finale: '@project/assets/sounds/voice-ace-finale.mp3',
  },
};

/** Short loops that fade in with danger. */
const LOOPS = { alarm: '@project/assets/sounds/alarm-loop.wav', drone: '@project/assets/sounds/drone-loop.wav', heartbeat: '@project/assets/sounds/heartbeat-loop.wav' } as const;

const bars = (beats: number, bpm: number): number => beats * 60 / bpm;

interface Suite { layers: string[]; seconds: number; room?: string; roomSeconds: number }

/** `seconds` is the exact length of one loop, as written by `tools/audio/music.mjs`. */
const LOOP_TABLE: Record<SuiteId, Suite> = {
  theme: { layers: ['@project/assets/sounds/music-theme.mp3'], seconds: bars(64, 124), roomSeconds: 0 },
  prison: {
    layers: ['@project/assets/sounds/music-prison-calm.mp3', '@project/assets/sounds/music-prison-tense.mp3', '@project/assets/sounds/music-prison-lockdown.mp3'],
    seconds: bars(32, 92), room: '@project/assets/sounds/amb-prison.mp3', roomSeconds: 12,
  },
  street: {
    layers: ['@project/assets/sounds/music-street-calm.mp3', '@project/assets/sounds/music-street-tense.mp3', '@project/assets/sounds/music-street-lockdown.mp3'],
    seconds: bars(32, 112), room: '@project/assets/sounds/amb-street.mp3', roomSeconds: 12,
  },
  harbour: {
    layers: ['@project/assets/sounds/music-harbour-calm.mp3', '@project/assets/sounds/music-harbour-tense.mp3', '@project/assets/sounds/music-harbour-lockdown.mp3'],
    seconds: bars(32, 100), room: '@project/assets/sounds/amb-harbour.mp3', roomSeconds: 14,
  },
  museum: {
    layers: ['@project/assets/sounds/music-museum-calm.mp3', '@project/assets/sounds/music-museum-tense.mp3', '@project/assets/sounds/music-museum-lockdown.mp3'],
    seconds: bars(32, 104), room: '@project/assets/sounds/amb-museum.mp3', roomSeconds: 12,
  },
};
const SCORE = '@project/assets/sounds/music-intro.mp3';
/** Every loop file starts and ends with 0.25 s of overlap. Looping starts inside it, past any silence the encoder added. */
const LOOP_START = 0.12;
/** How loud each layer is at each security level. */
const MIX = [[1, 0, 0], [0.9, 0.4, 0], [0.6, 0.85, 0], [0.3, 0.9, 0.5], [0, 0.5, 1]];
const DUCKED = 0.45;

export type SoundId = keyof typeof SOUNDS;
export type VoiceId = keyof typeof VOICES;
export type LoopId = keyof typeof LOOPS;
export type SuiteId = 'theme' | LocationId;

interface Playing { sources: AudioBufferSourceNode[]; layers: GainNode[]; out: GainNode; room: GainNode | null }

const LOOP_IDS = Object.keys(LOOPS) as LoopId[];

@ENGINE.GameClass()
export class HeistAudio extends ENGINE.SceneNode {
  private readonly levels = new Map<LoopId, number>();
  private readonly loops: ENGINE.SoundHandle[] = [];
  private voice: ENGINE.SoundHandle | null = null;
  private lines = 0;
  private suiteId: SuiteId | null = null;
  private suite: Playing | null = null;
  private comingNext: SuiteId | null = null;
  private score: { source: AudioBufferSourceNode; out: GainNode } | null = null;
  private level = 1;
  private volume = 1;
  private duckLeft = 0;

  /** For automated checks. */
  public get nowPlaying(): { suite: SuiteId | null; layers: number[]; score: boolean } {
    return { suite: this.suite ? this.suiteId : null, layers: this.suite?.layers.map(l => l.gain.value) ?? [], score: this.score !== null };
  }

  public override beginPlay(): boolean {
    if (!super.beginPlay()) return false;
    const audio = this.getWorld()?.globalAudioManager;
    if (!audio) return true;
    for (const id of LOOP_IDS) {
      const bus = audio.getBus(`Bloss-${id}`) ?? audio.addBus(`Bloss-${id}`, 'SFX');
      bus.setVolume(this.levels.get(id) ?? 0, 0);
      void audio.loadSound(id, LOOPS[id]).then(async () => {
        const handle = this.getWorld() ? await audio.playGlobalSound(LOOPS[id], { loop: true, bus: `Bloss-${id}`, volume: 1 }) : null;
        if (handle) this.loops.push(handle);
      });
    }
    for (const [key, url] of Object.entries(SOUNDS)) void audio.loadSound(key, url);
    return true;
  }

  public override endPlay(): boolean {
    const audio = this.getWorld()?.globalAudioManager;
    for (const handle of this.loops) audio?.stopSound(handle);
    this.loops.length = 0;
    this.stopSuite(0);
    this.stopScore(0);
    return super.endPlay();
  }

  public override tickPrePhysics(dt: number): void {
    super.tickPrePhysics(dt);
    if (this.duckLeft <= 0) return;
    this.duckLeft -= dt;
    if (this.duckLeft <= 0) this.applyMix(0.6);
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

  /** One line at a time: a new one cuts off the last. The music steps back while anyone speaks. */
  public say(id: VoiceId, volume = 1, crew: CrewId = 'shade'): void {
    const audio = this.getWorld()?.globalAudioManager;
    if (!audio) return;
    this.hush();
    const line = ++this.lines;
    this.duckLeft = 2.8;
    this.applyMix(0.15);
    void audio.playGlobalSound(CREW_VOICES[crew]?.[id] ?? VOICES[id], { volume, bus: 'Voice' }).then(handle => {
      if (line === this.lines) this.voice = handle;
      else if (handle) audio.stopSound(handle);
    });
  }

  public hush(): void {
    this.lines++;
    if (this.voice) this.getWorld()?.globalAudioManager.stopSound(this.voice);
    this.voice = null;
  }

  // ---------------------------------------------------------------- music

  /** Loads what a place needs before it is needed. */
  public async prepare(id: SuiteId, score = false): Promise<void> {
    this.comingNext = id;
    const { layers, room } = LOOP_TABLE[id];
    await Promise.all([...layers, ...(room ? [room] : []), ...(score ? [SCORE] : [])].map(url => this.buffer(url)));
  }

  /** Crossfades to a place's suite. Asking for the one already playing only changes its mix. */
  public music(id: SuiteId, level: number, volume: number): void {
    this.level = level;
    this.volume = volume;
    if (this.suiteId === id) {
      this.applyMix(1.4);
      return;
    }
    this.stopSuite(0.9);
    this.suiteId = id;
    void this.start(id);
  }

  /** The score of the opening film. The suites keep quiet until it is over. */
  public async startScore(from: number): Promise<void> {
    this.stopSuite(0.3);
    this.stopScore(0.1);
    const buffer = await this.buffer(SCORE);
    const input = this.input('Music');
    if (!buffer || !input) return;
    const source = input.context.createBufferSource();
    const out = input.context.createGain();
    source.buffer = buffer;
    source.connect(out).connect(input);
    source.start(0, from);
    const score = { source, out };
    source.onended = () => { if (this.score === score) this.score = null; };
    this.score = score;
    this.applyMix(0);
  }

  public stopScore(seconds: number): void {
    if (!this.score) return;
    const { source, out } = this.score;
    this.score = null;
    ENGINE.resourceManager.evictCachedSounds(SCORE);
    this.ramp(out, 0, seconds);
    source.stop(out.context.currentTime + seconds + 0.05);
  }

  public stopSuite(seconds: number): void {
    this.suiteId = null;
    if (!this.suite) return;
    const { sources, out, room } = this.suite;
    this.suite = null;
    this.ramp(out, 0, seconds);
    if (room) this.ramp(room, 0, seconds);
    for (const source of sources) source.stop(out.context.currentTime + seconds + 0.05);
  }

  /** Unpacked music is large (a place takes about 25 MB), so only what is playing or coming next is kept. */
  private tidy(): void {
    for (const [id, { layers, room }] of Object.entries(LOOP_TABLE)) {
      if (id === this.suiteId || id === this.comingNext) continue;
      for (const url of room ? [...layers, room] : layers) ENGINE.resourceManager.evictCachedSounds(url);
    }
  }

  private async start(id: SuiteId): Promise<void> {
    const { layers, seconds, room, roomSeconds } = LOOP_TABLE[id];
    const buffers = await Promise.all([...layers, ...(room ? [room] : [])].map(url => this.buffer(url)));
    const input = this.input('Music');
    const effects = this.input('SFX');
    if (this.suiteId !== id || this.suite || !input || !effects) return;
    const { context } = input;
    const begin = context.currentTime + 0.06;
    const sources: AudioBufferSourceNode[] = [];
    const loop = (buffer: AudioBuffer | null, length: number, into: AudioNode): GainNode => {
      const gain = context.createGain();
      gain.gain.value = 0;
      gain.connect(into);
      if (buffer) {
        const source = context.createBufferSource();
        source.buffer = buffer;
        source.loop = true;
        source.loopStart = LOOP_START;
        source.loopEnd = LOOP_START + length;
        source.connect(gain);
        source.start(begin, LOOP_START);
        sources.push(source);
      }
      return gain;
    };
    const out = context.createGain();
    out.connect(input);
    const gains = layers.map((_, i) => loop(buffers[i], seconds, out));
    this.suite = { sources, layers: gains, out, room: room ? loop(buffers[layers.length], roomSeconds, effects) : null };
    this.applyMix(0.8);
    this.tidy();
  }

  private applyMix(seconds: number): void {
    const duck = this.duckLeft > 0 ? DUCKED : 1;
    if (this.score) this.ramp(this.score.out, duck, seconds);
    if (!this.suite) return;
    const { layers, out, room } = this.suite;
    layers.forEach((layer, i) => this.ramp(layer, MIX[this.level - 1][i], Math.max(seconds, 0.8)));
    this.ramp(out, this.volume * duck, seconds);
    if (room) this.ramp(room, 0.55, 1.5);
  }

  private ramp(node: GainNode, value: number, seconds: number): void {
    const now = node.context.currentTime;
    node.gain.cancelScheduledValues(now);
    node.gain.setValueAtTime(node.gain.value, now);
    node.gain.linearRampToValueAtTime(value, now + Math.max(0.01, seconds));
  }

  private input(bus: string): AudioNode | null {
    return this.getWorld()?.globalAudioManager.getBus(bus)?.getInput() ?? null;
  }

  private buffer(url: string): Promise<AudioBuffer | null> {
    return ENGINE.resourceManager.loadSound(ENGINE.AssetPath.fromString(url));
  }

  // ---------------------------------------------------------------- danger loops

  public fade(id: LoopId, volume: number, seconds = 0.6): void {
    if (Math.abs((this.levels.get(id) ?? 0) - volume) < 0.01) return;
    this.levels.set(id, volume);
    this.getWorld()?.globalAudioManager.getBus(`Bloss-${id}`)?.setVolume(volume, seconds);
  }

  public quiet(seconds = 0.8): void {
    for (const id of LOOP_IDS) this.fade(id, 0, seconds);
  }
}
