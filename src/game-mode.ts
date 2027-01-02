/** Runs the game: one state at a time, one way to start a heist, and the bridge from simulation events to what you see and hear. */
import * as ENGINE from '@gnsx/genesys.js';
import * as THREE from 'three';

import { HeistAudio } from './audio/sound.js';
import { ARRIVALS, CAPTURE, PROLOGUE, TOUR } from './cinematics.js';
import { CinemaCamera } from './cinema-camera.js';
import { buildColliders, buildGround, doorCollider } from './colliders.js';
import { CREW } from './core/crew.js';
import { Heist } from './core/heist.js';
import { roomAt } from './core/layout.js';
import { LOCATIONS } from './core/locations/index.js';
import { newSave, Progression } from './core/progression.js';
import { Prologue } from './core/prologue.js';
import { EXTRACTION, PLAYER, SHIFTS } from './core/tuning.js';
import { ThiefController } from './thief-controller.js';
import { GuardActor } from './guard-actor.js';
import { ThiefPawn } from './thief.js';
import { GameUi } from './ui/game-ui.js';
import { COLOR, RARITY_COLOR } from './view/palette.js';
import { roomView, standView } from './view/hideout.js';
import { LINEUP_SPOT } from './view/lineup.js';
import { LIGHT, LOST_ON, startAfresh } from './view/quality.js';
import { HeistStage } from './view/stage.js';

import type { HeistActions } from './thief-controller.js';
import type { VoiceId } from './audio/sound.js';
import type { Cue, Scene, Shot } from './cinematics.js';
import type { GuardState } from './core/guards.js';
import type { HeistEvent, HeistResult } from './core/heist.js';
import type { LocationId, Vec2 } from './core/layout.js';
import type { KeyValueStore } from './core/progression.js';
import type { ArtefactKind } from './core/tuning.js';
import type { ScreenId } from './ui/game-ui.js';

const LOOK_SENSITIVITY = 0.02;
const RESULT_DELAY = 1.5;     // s between the end of a run and the result card
const LINE_TIME = 3.6;        // s a subtitle stays up in a film
const HOME_POSE = -0.5;       // rad: how the thief stands in the hideout, half turned to the loot
const TURNTABLE = 0.45;       // rad/s the thief turns while you choose
const FAR_AWAY = { x: 900, z: 900 };

const LINES: Record<VoiceId, string> = {
  'intro-prison': 'Lights out. All inmates, return to your cells.', 'intro-street': 'Curfew is in effect. Please go home.',
  'intro-harbour': 'Pier 9 is closed. Trespassers will be scanned.', 'intro-museum': 'Welcome to the BLOSS Museum. Please do not touch the exhibits.',
  'one-more': 'Just one more. Then I am gone.',
  'heist-1': 'One museum. One night. One Relic. What could go wrong?', 'story-1': 'They locked me up for a crime I hadn\'t finished yet.', 'story-5': 'Tonight, the lights go out. And I walk.',
  'arrive-street': 'Downtown. Diamonds in the window, cash in the bank. They never learn.', 'arrive-harbour': 'A ship full of gold leaves at dawn. It is going to leave empty.',
  'arrive-museum': 'The BLOSS Museum. This is the one they locked me up for.', finale: 'They wanted it back in its case. I prefer it in mine.',
  suspicious: 'Irregularity detected. Surveillance increased.',
  alert: 'Theft confirmed. Laser grid online. Doors closing.', hunted: 'Intruder on site. Security drones deployed.',
  lockdown: 'Total lockdown. All security systems active.', relic: 'The Relic has been taken. Master alarm engaged.', spotted: 'Intruder sighted.',
  extraction: 'Unauthorised departure in progress.', success: 'The thief has escaped. Please update the inventory.', fail: 'Intruder detained. Have a pleasant evening.',
  jam: 'Signal lost.', time60: 'Police arrive in sixty seconds.', time30: 'Thirty seconds.', time10: 'Ten seconds.', three: '', two: '', one: '',
};

const LEVEL_UP: Record<number, { title: string; text: string; voice: VoiceId }> = {
  2: { title: 'SUSPICIOUS', text: 'Additional surveillance systems activated.', voice: 'suspicious' },
  3: { title: 'SECURITY ALERT', text: 'Laser grid online. Doors closing.', voice: 'alert' },
  4: { title: 'HUNTED', text: 'Security drones deployed.', voice: 'hunted' },
  5: { title: 'TOTAL LOCKDOWN', text: 'All security systems active. Get out!', voice: 'lockdown' },
};

function browserStore(): KeyValueStore | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null; // some private windows refuse even to read the property
  }
}

@ENGINE.GameClass()
export class BlossGameMode extends ENGINE.GameMode implements HeistActions {
  public readonly progression = new Progression(browserStore());
  private state: ScreenId = 'loading';
  private ui: GameUi | null = null;
  private stage: HeistStage | null = null;
  private readonly guards: GuardActor[] = [];
  private audio: HeistAudio | null = null;
  private camera: CinemaCamera | null = null;
  private controller: ThiefController | null = null;
  private pawn: ThiefPawn | null = null;
  private heist = new Heist(0, newSave().upgrades);
  /** The heist on show: the player's own, or an empty one on patrol for the title and the films. */
  private shown = this.heist;
  private readonly demos = new Map<LocationId, Heist>();
  private film: { scene: Scene; clock: number; next: number; lineEnds: number } | null = null;
  private solid: { place: LocationId; nodes: ENGINE.SceneNode[] } | null = null;
  private readonly closedDoors: ENGINE.SceneNode[] = [];
  private endingIn = 0;
  private starting = false;
  private wasLocked = false;
  private touchHeld = false;
  private turned = 0;
  /** What the last heist brought home for the first time. */
  private fresh: ArtefactKind[] = [];
  private marker: { x: number; y: number; distance: number } | null = null;
  private markerPoint = new THREE.Vector3();
  private markerDistance = 0;
  private markerAge = 1;
  private markerField: { version: number; goal: Vec2; field: Int32Array } | null = null;
  private lastSecond = 99;
  private lastTick = 0;
  private greetedRun = false;

  public get playing(): boolean { return this.state === 'playing' && !this.heist.result && !this.starting; }
  /** For automated checks: what is showing and the live simulation. */
  public get snapshot(): { state: ScreenId; heist: Heist; pawn: ThiefPawn | null; starting: boolean } {
    return { state: this.state, heist: this.heist, pawn: this.pawn, starting: this.starting };
  }

  public override getPawnFactory(): () => Promise<ENGINE.Pawn> { return async () => ThiefPawn.create(); }
  public override getPlayerControllerFactory(): () => Promise<ENGINE.PlayerController> { return async () => ThiefController.create(); }

  public override onBeforeBeginPlay(): void {
    super.onBeforeBeginPlay();
    // Solid ground must exist before the thief spawns on it.
    const world = this.getWorld();
    if (world) for (const node of buildGround()) world.add(node);
    this.buildSolid(this.heist.location.id);
  }

  public override beginPlay(): boolean {
    if (!super.beginPlay()) return false;
    void this.boot();
    return true;
  }

  public override endPlay(): boolean {
    this.ui?.destroy();
    this.ui = null;
    return super.endPlay();
  }

  private async boot(): Promise<void> {
    const world = this.getWorld();
    if (!world?.gameContainer) return;
    world.updatePostProcessConfiguration({
      effects: [
        { type: ENGINE.PostProcessPass.ToneMapping, enabled: true, mode: THREE.ACESFilmicToneMapping, exposure: 1.05 },
        { type: ENGINE.PostProcessPass.Bloom, enabled: !LIGHT, strength: 0.42, threshold: 0.95, radius: 0.5 },
      ],
    });
    const { progression } = this;
    const ui = new GameUi(world.gameContainer, progression, {
      onPlay: (shift, again) => this.launchRun(shift, again ? 'none' : 'arrival'),
      onCrew: () => this.chooseCrew(),
      onChoose: id => {
        progression.data.crew = id;
        progression.save();
        this.pawn?.wear(id);
        this.turned = 0;
        this.audio?.play('whoosh', 0.35, 1.3);
      },
      onHideout: () => this.goHome(),
      onStand: kind => this.visitStand(kind),
      onIntro: () => this.launchRun(0, 'prologue'),
      onSkipPrologue: () => {
        this.rememberPrologue();
        this.launchRun(0, 'arrival');
      },
      onSkip: () => this.skip(),
      onResume: () => this.enter('playing'),
      onMenu: () => this.goToTitle(),
      onBuy: id => {
        const bought = progression.buy(id);
        if (bought) this.audio?.play('ui-buy');
        return bought;
      },
      onSettings: () => {
        this.applySettings();
        progression.save();
      },
      onClick: () => this.audio?.play('ui-click', 0.5),
      onDeny: () => this.audio?.play('deny', 0.5),
      onTouch: (action, down) => this.touch(action, down),
    });
    this.ui = ui;
    await ui.mount();
    this.watchPicture(world);

    world.add(ENGINE.SceneEnvironmentNode.create({
      isRoot: true, sourceType: ENGINE.EnvironmentSourceType.Procedural, width: 16, height: 128,
      bottomColor: 0x120b20, middleColor: 0x3a2466, topColor: 0x8a78b8, backgroundIntensity: 0.02, envMapIntensity: 0.9,
    }));
    this.audio = HeistAudio.create({ isRoot: true });
    this.stage = HeistStage.create({ isRoot: true });
    this.camera = CinemaCamera.create({ isRoot: true });
    for (let i = 0; i < Math.max(...SHIFTS.map(shift => shift.guards)); i++) this.guards.push(this.hireGuard(i));
    world.add(this.audio, this.stage, this.camera, ...this.guards);
    this.applySettings();

    const controller = await this.waitForLocalPlayerController();
    if (!this.getWorld()) return;
    if (controller instanceof ThiefController) {
      this.controller = controller;
      controller.actions = this;
    }
    this.findPawn();
    // Every place is built behind the loading screen, one a frame, so no cut in a film has to wait for one.
    for (const id of Object.keys(LOCATIONS) as LocationId[]) {
      this.stage.prepare(this.demoHeist(id));
      await new Promise(resolve => { setTimeout(resolve, 0); });
      if (!this.getWorld()) return;
    }
    this.goToTitle();
    if (LOST_ON !== null) ui.selectShift(LOST_ON);
    void this.audio.prepare(progression.data.seenPrologue ? 'prison' : 'museum', !progression.data.seenPrologue);
  }

  /** A phone that runs out of graphics memory stops drawing for good, while sound and buttons carry on. Stop the clock and say so. */
  private watchPicture(world: ENGINE.World): void {
    const renderer = world.getRenderer()?.asWebGPU();
    if (!renderer) return;
    const report = renderer.onDeviceLost;
    renderer.onDeviceLost = info => {
      report.call(renderer, info);
      if (!this.ui) return;
      const midHeist = this.state === 'playing' || this.state === 'paused';
      if (this.state === 'playing') this.enter('paused');
      world.paused = true;
      world.inputManager.exitPointerLock();
      this.audio?.quiet(0.1);
      this.audio?.stopScore(0.3);
      this.audio?.stopSuite(0.3);
      this.ui.showPictureLost(midHeist, () => startAfresh(this.heist.shiftIndex));
    };
  }

  private hireGuard(index: number): GuardActor {
    const actor = GuardActor.create({ isRoot: true });
    actor.onFootstep = running => {
      const guard = this.heist.guards[index] as GuardState | undefined;
      if (this.state !== 'playing' || !guard || !this.stage) return;
      const near = this.hearing(guard, 12);
      if (near > 0) this.audio?.play('footstep', near * (running ? 0.6 : 0.4), 0.78, 2);
    };
    return actor;
  }

  /** 1 beside the thief, 0 at `reach` metres. */
  private hearing({ position }: GuardState, reach: number): number {
    const { player } = this.stage!;
    return Math.max(0, 1 - Math.hypot(position.x - player.x, position.z - player.z) / reach);
  }

  private findPawn(): ThiefPawn | null {
    if (this.pawn) return this.pawn;
    const pawn = this.controller?.getPawn();
    if (!(pawn instanceof ThiefPawn)) return null;
    this.pawn = pawn;
    pawn.wear(this.progression.data.crew);
    pawn.onFootstep = speed => {
      if (this.state === 'playing') this.audio?.play('footstep', speed > PLAYER.walkSpeed * 1.15 ? 0.5 : 0.2, 1, 2);
    };
    return pawn;
  }

  // ---------------------------------------------------------------- states

  private enter(next: ScreenId): void {
    this.state = next;
    const world = this.getWorld();
    if (!world) return;
    world.paused = next === 'paused';
    this.ui?.show(next);
    this.controller?.releaseAll();
    this.touchHeld = false;
    const playing = next === 'playing';
    this.setMovement(playing);
    this.wasLocked = next === 'cinematic' && world.inputManager.isPointerLocked();
    if (playing) this.lockPointer(world);
    else if (next !== 'cinematic') world.inputManager.exitPointerLock();
    if (world.inputManager.isVirtualJoystickEnabled()) {
      if (playing) world.inputManager.showVirtualJoystick();
      else world.inputManager.hideVirtualJoystick();
    }
    if (next === 'paused') this.audio?.quiet(0.1);
    if (next === 'crew') this.camera?.run([this.lineupShot()], () => this.stage?.showLineup());
    else if (next === 'title') this.camera?.run(TOUR, shot => this.showShot(shot));
    else if (next === 'result') this.camera?.orbit();
    else if (next !== 'cinematic' && next !== 'hideout') this.camera?.stop();
  }

  /** Locks straight away when the browser counts the button press; otherwise the next click on the game does it. */
  private lockPointer(world: ENGINE.World): void {
    world.inputManager.requestPointerLock();
    const canvas = world.getRenderer()?.domElement;
    if (!canvas?.requestPointerLock || this.ui?.isTouch) return;
    try {
      void Promise.resolve(canvas.requestPointerLock()).catch(() => undefined);
    } catch {
      // The click-to-look hint stays up.
    }
  }

  /** The line-up: pick who does the job. */
  private chooseCrew(): void {
    if (this.starting) return;
    this.buildSolid('prison');
    this.placeThief(LINEUP_SPOT);
    this.pawn?.setLoad(0);
    this.turned = 0;
    this.enter('crew');
    this.audio?.music('theme', 1, 0.9);
  }

  /** The hideout: everything brought home so far. */
  private goHome(): void {
    if (this.starting) return;
    this.buildSolid('prison');
    this.placeThief(LINEUP_SPOT);
    this.pawn?.setLoad(0);
    if (this.pawn) this.pawn.pose = HOME_POSE;
    this.stage?.showHideout(this.progression.data.stash, this.fresh);
    this.ui?.setFresh(this.fresh);
    this.enter('hideout');
    this.visitStand(null);
    this.audio?.music('theme', 1, 0.9);
  }

  /** Walks the camera to a stand, or back to see the whole room. */
  private visitStand(kind: ArtefactKind | null): void {
    const box = this.getWorld()?.gameContainer;
    const tall = box ? box.clientHeight > box.clientWidth : false;
    const { from, look } = kind ? standView(kind, tall) : roomView(tall);
    this.stage?.lookAtStand(kind);
    this.camera?.glide(from, look, kind ? 40 : tall ? 62 : 52);
    if (kind) this.audio?.play('whoosh', 0.22, 1.5);
  }

  /** Keeps the thief clear of the text: right of centre on a wide screen, high up on a tall one. */
  private lineupShot(): Shot {
    const box = this.getWorld()?.gameContainer;
    const tall = box ? box.clientHeight > box.clientWidth : false;
    const from: Shot['from'] = tall ? [0, 1.15, 19] : [0.5, 1.2, 19.75];
    const look: Shot['lookTo'] = tall ? [0, 0.35, 23.2] : [0.72, 0.86, 23.2];
    return { place: 'prison', seconds: 60, from, to: from, lookFrom: look, lookTo: look, fov: tall ? 50 : 38 };
  }

  private goToTitle(): void {
    this.film = null;
    if (this.pawn) this.pawn.pose = null;
    this.openDoors();
    this.stage?.setCell(true);
    this.pawn?.setLoad(0.7);
    this.enter('title');
    this.audio?.stopScore(0.4);
    this.audio?.quiet();
    this.audio?.music('theme', 1, 0.9);
  }

  /** An empty place on patrol, for the title screen and the films to look at. */
  private demoHeist(place: LocationId): Heist {
    const known = this.demos.get(place);
    if (known && known.timeLeft > 40) return known;
    const demo = new Heist(0, newSave().upgrades, LOCATIONS[place]);
    this.demos.set(place, demo);
    return demo;
  }

  private showShot(shot: Shot): void {
    // The last shot of an arrival already belongs to the run that follows it.
    this.shown = shot.settle ? this.heist : this.demoHeist(shot.place);
    this.stage?.show(this.shown);
    this.stage?.focus.set(shot.to[0], shot.to[1], shot.to[2]).lerp(new THREE.Vector3(...shot.lookTo), 0.25);
  }

  /** The only way a run starts from a menu. The very first one opens with the Relic job; arriving anywhere gets a few seconds of film. */
  private launchRun(shift: number, film: 'none' | 'arrival' | 'prologue'): void {
    const { progression } = this;
    const index = Math.min(shift, progression.data.unlockedShift);
    const { talent } = CREW[progression.data.crew];
    if (film === 'prologue' || (film === 'arrival' && index === 0 && !progression.data.seenPrologue)) this.launch(() => new Prologue(talent), 'museum', PROLOGUE);
    else {
      const { location } = SHIFTS[index];
      this.launch(() => new Heist(index, { ...progression.data.upgrades }, undefined, talent), location, film === 'none' ? null : ARRIVALS[location]);
    }
  }

  /** Fades out, sets the place up and starts the film, or the run itself when there is none. */
  private launch(make: () => Heist, location: LocationId, scene: Scene | null): void {
    if (this.starting || !this.ui || !this.stage || !this.findPawn()) return;
    this.starting = true;
    const world = this.getWorld();
    if (world) {
      world.paused = false;
      // Only a press may lock the mouse, and this is usually it.
      this.lockPointer(world);
    }
    this.ui.setFade(1);
    const wait = (ms: number): Promise<void> => new Promise(resolve => { setTimeout(resolve, ms); });
    // The film is cut to its music, so give that a moment to load. A slow network never holds the game up for long.
    const loaded = Promise.race([this.audio?.prepare(location, scene?.score !== undefined), wait(4000)]);
    void Promise.all([wait(360), loaded]).then(() => {
      this.starting = false;
      if (!this.getWorld() || !this.ui || !this.stage) return;
      this.heist = make();
      this.ui.selectShift(this.heist.shiftIndex);
      this.shown = this.heist;
      this.openDoors();
      this.buildSolid(location);
      if (this.pawn) this.pawn.pose = null;
      this.placeThief(this.heist.location.spawn);
      this.pawn?.setLoad(0);
      this.endingIn = 0;
      this.lastSecond = 99;
      this.lastTick = 0;
      this.greetedRun = false;
      this.markerField = null;
      this.ui.hud.reset();
      this.ui.setJammer(this.heist.jammerCharges > 0);
      this.ui.setPrologue(this.heist instanceof Prologue);
      this.audio?.quiet(0.1);
      // The breakout comes next, and it is cut to music.
      if (this.heist instanceof Prologue) void this.audio?.prepare('prison', true);
      if (scene) this.playFilm(scene);
      else this.beginRun();
      this.ui.setFade(0);
    });
  }

  /** The arrest, three years, and the breakout. */
  private jail(): void {
    const { talent } = CREW[this.progression.data.crew];
    this.launch(() => new Heist(0, { ...this.progression.data.upgrades }, undefined, talent), 'prison', CAPTURE);
  }

  private rememberPrologue(): void {
    this.progression.data.seenPrologue = true;
    this.progression.save();
  }

  private beginRun(): void {
    this.film = null;
    this.shown = this.heist;
    this.stage?.show(this.heist);
    // Fills the HUD in before it appears.
    this.ui?.hud.update({ heist: this.heist, marker: null, pointerFree: false, touch: this.ui.isTouch }, 0);
    this.enter('playing');
    this.audio?.music(this.heist.location.id, 1, 0.9);
  }

  // ---------------------------------------------------------------- films

  private playFilm(scene: Scene): void {
    this.film = { scene, clock: 0, next: 0, lineEnds: 0 };
    this.ui?.clearFilm();
    this.ui?.say('');
    this.stage?.setCell(false);
    this.enter('cinematic');
    if (scene.score !== undefined) void this.audio?.startScore(scene.score);
    else this.audio?.music(this.heist.location.id, 1, 0.9);
    if (this.camera) this.camera.startRoom = roomAt(this.heist.location, this.heist.location.spawn);
    this.camera?.run(scene.shots, shot => {
      if (!shot.settle) this.ui?.clearFilm();
      this.showShot(shot);
    }, () => this.endFilm(false));
  }

  public skip(): boolean {
    if (this.state !== 'cinematic') return false;
    // The press that started the film must not also end it.
    if (this.film && this.film.clock > 0.5) this.endFilm(true);
    return true;
  }

  private endFilm(skipped: boolean): void {
    if (!this.film) return;
    if (this.film.scene === CAPTURE) {
      this.rememberPrologue();
      this.audio?.stopScore(skipped ? 0.5 : 2);
    }
    if (skipped) {
      this.audio?.hush();
      this.stage?.setCell(true);
    }
    this.stage?.restorePower();
    this.beginRun();
  }

  private runCue(cue: Cue): void {
    const { audio, stage, ui, heist } = this;
    if (cue.play) audio?.play(cue.play, 0.9);
    if (cue.say) {
      const line = cue.say === 'arrive-museum' && heist.shiftIndex === SHIFTS.length - 1 ? 'finale' : cue.say;
      audio?.say(line, 1, this.progression.data.crew);
      ui?.say(LINES[line]);
      if (this.film) this.film.lineEnds = this.film.clock + LINE_TIME;
    }
    if (cue.act === 'card') {
      const { scene } = this.film ?? {};
      const [district, note] = scene === PROLOGUE ? ['THREE YEARS AGO', heist.location.goal] : scene === CAPTURE ? ['THREE YEARS LATER', 'Cell 117. 2:47 AM'] : [heist.location.district, heist.location.goal];
      ui?.showPlace(district, heist.location.name, note);
    }
    else if (cue.act === 'logo') ui?.showLogo();
    else if (cue.act === 'lightning' && stage) stage.lightning = 0.5;
    else if (cue.act === 'power-cut') stage?.cutPower();
    else if (cue.act === 'open-cell') stage?.openCell();
  }

  private tickFilm(dt: number): void {
    const { film } = this;
    if (!film) return;
    film.clock += dt;
    if (film.clock > film.lineEnds) this.ui?.say('');
    while (film.next < film.scene.cues.length && film.clock >= film.scene.cues[film.next].at) this.runCue(film.scene.cues[film.next++]);
    // Escape reaches the browser first: losing the mouse is the only sign of it.
    const locked = this.getWorld()?.inputManager.isPointerLocked() ?? false;
    if (this.wasLocked && !locked) this.skip();
    this.wasLocked = locked;
  }

  public togglePause(): void {
    if (this.ui?.closePanel()) return;
    if (this.playing) this.enter('paused');
    else if (this.state === 'paused' && !this.starting) this.enter('playing');
  }

  private placeThief({ x, z }: { x: number; z: number }): void {
    this.pawn?.teleport({ position: new THREE.Vector3(x, 0.92, z), rotation: new THREE.Euler(0, 0, 0) });
    this.pawn?.resetCamera();
  }

  private setMovement(enabled: boolean): void {
    const movement = this.pawn?.movement;
    if (!movement) return;
    if (enabled) movement.speedMultipliers.delete('control');
    else movement.speedMultipliers.set('control', 0);
  }

  private applySettings(): void {
    const { settings } = this.progression.data;
    this.audio?.setVolumes(settings.music, settings.sfx);
    ENGINE.DefaultPlayerController.inputSettings.lookSensitivity = LOOK_SENSITIVITY * settings.sensitivity;
  }

  // ---------------------------------------------------------------- actions

  public interact(): void {
    if (this.playing) this.heist.interact();
  }

  public drop(): void {
    if (this.playing) this.heist.dropCheapest();
  }

  public jam(): void {
    if (this.playing && !this.heist.jam()) this.audio?.play('deny', 0.4);
  }

  public dare(): void {
    if (this.playing) this.heist.takeDare();
  }

  private touch(action: 'interact' | 'dare' | 'jump' | 'sprint' | 'drop' | 'jam' | 'pause', down: boolean): void {
    if (action === 'sprint') this.touchHeld = down;
    else if (action === 'jump' && !down) this.pawn?.stopJump();
    else if (!down) return;
    else if (action === 'jump') { if (this.playing) this.pawn?.jump(); }
    else if (action === 'pause') this.togglePause();
    else this[action]();
  }

  // ---------------------------------------------------------------- frame

  public override tickPrePhysics(dt: number): void {
    super.tickPrePhysics(dt);
    const { heist, stage, ui } = this;
    if (!stage || !ui) return;
    this.guards.forEach((actor, i) => actor.play(stage.offDuty ? null : stage.heist.guards[i] ?? null));
    if (this.state === 'crew') {
      this.turned += dt * TURNTABLE;
      // Starts nearly face on, and spends longest there.
      if (this.pawn) this.pawn.pose = -0.25 + this.turned - Math.sin(this.turned) * 0.75;
      stage.player.set(0, -50, 0);
      return;
    }
    if (this.state === 'hideout') {
      stage.player.set(0, -50, 0);
      return;
    }
    if (this.state === 'title' || this.state === 'cinematic') {
      if (this.shown !== heist) {
        this.shown.tick(dt, { position: FAR_AWAY, feet: 0, sprinting: false, moving: false });
        this.shown.drain();
      }
      stage.player.set(0, -50, 0);
      this.tickFilm(dt);
      return;
    }
    if (this.state !== 'playing') return;
    const pawn = this.findPawn();
    if (!pawn) return;

    this.watchPointerLock();
    const movement = pawn.movement;
    const velocity = movement?.getVelocities() ?? { forward: 0, right: 0 };
    const moving = Math.hypot(velocity.forward, velocity.right) > 0.6;
    const sprinting = (this.controller?.sprintHeld ?? false) || this.touchHeld;
    if (movement) movement.speedMultipliers.set('heist', heist.speedFactor * (sprinting ? PLAYER.sprintMultiplier : 1) * (heist.stealing ? 0.45 : 1));
    if (!heist.result) heist.tick(dt, { position: { x: pawn.position.x, z: pawn.position.z }, feet: pawn.feetHeight, sprinting, moving });
    stage.player.copy(pawn.position);
    pawn.setLoad(heist.carriedWeight / heist.capacity);
    pawn.faceWhenStill(heist.stealing?.exhibit.position ?? null);
    if (!this.greetedRun && heist.elapsed > 0.9) {
      this.greetedRun = true;
      this.say(`intro-${heist.location.id}`);
      if (heist instanceof Prologue) ui.hud.announce(heist.shift.name, ui.isTouch ? 'Left thumb moves. Right thumb looks. Go to the Relic.' : 'W A S D to move, mouse to look. Go to the Relic.', 'gold', 4.5);
      else ui.hud.announce(`SHIFT ${heist.shiftIndex + 1}: ${heist.shift.name}`, `${heist.location.goal} Escape to keep it.`, 'gold', 3.4);
    }
    for (const event of heist.drain()) this.react(event);
    this.updateLoops();
    this.updateMarker(dt);
    const input = this.getWorld()?.inputManager;
    ui.setEscape(heist.onPad() && heist.carried.length > 0 && heist.nearestExhibit() === null);
    ui.hud.update({ heist, marker: this.marker, pointerFree: !(input?.isPointerLocked() ?? true), touch: ui.isTouch }, dt);

    if (this.endingIn > 0) {
      this.endingIn -= dt;
      if (this.endingIn > 0 || !heist.result) return;
      if (heist instanceof Prologue) this.jail();
      else this.showResult(heist.result);
    }
  }

  /** A browser spends Escape on releasing the mouse, so losing the lock is the pause key. */
  private watchPointerLock(): void {
    const locked = this.getWorld()?.inputManager.isPointerLocked() ?? false;
    if (this.wasLocked && !locked && this.playing) this.enter('paused');
    this.wasLocked = locked;
  }

  private showResult(result: HeistResult): void {
    const { records, unlocked, fresh } = this.progression.bank(result);
    if (result.success) this.fresh = fresh;
    this.ui?.showResult(result, records, unlocked, fresh);
    this.enter('result');
    if (unlocked !== null) this.ui?.selectShift(unlocked);
    this.audio?.quiet();
    this.audio?.music('theme', 1, 0.6);
  }

  /** Where the way out is on screen: the farthest point of the route the thief can see, clamped to the screen edge. */
  private updateMarker(dt: number): void {
    const { heist } = this;
    const camera = this.pawn?.getCamera();
    if (!camera || !this.pawn) return;
    this.markerAge += dt;
    if (this.markerAge > 0.2) {
      this.markerAge = 0;
      const goal = heist.guide?.marker?.point ?? heist.location.pad;
      if (this.markerField?.version !== heist.nav.version || this.markerField.goal !== goal) this.markerField = { version: heist.nav.version, goal, field: heist.nav.fieldTo(goal) };
      const { field } = this.markerField!;
      const me = { x: this.pawn.position.x, z: this.pawn.position.z };
      this.markerDistance = Math.max(0, heist.nav.stepsLeft(field, me)) * 0.5;
      let point = { ...me };
      let seen = { ...me };
      for (let i = 0; i < 90; i++) {
        const step = heist.nav.direction(field, point);
        if (!step) {
          seen = { ...goal };
          break;
        }
        point = { x: point.x + step.x * 0.5, z: point.z + step.z * 0.5 };
        if (!heist.nav.canSee(me, point)) break;
        seen = point;
      }
      this.markerPoint.set(seen.x, 1.7, seen.z);
    }
    const p = this.markerPoint.clone().project(camera);
    const behind = p.z > 1;
    let x = behind ? -p.x : p.x;
    let y = behind ? -1 : p.y;
    if (behind && Math.abs(x) < 0.85) x = Math.sign(x || 1) * 0.92;
    x = THREE.MathUtils.clamp(x, -0.92, 0.92);
    y = THREE.MathUtils.clamp(y, -0.35, 0.55);
    const next = { x: (x + 1) / 2, y: (1 - y) / 2 };
    this.marker = { ...next, distance: this.markerDistance };
  }

  // ---------------------------------------------------------------- feedback

  private say(id: VoiceId): void {
    this.audio?.say(id);
    if (LINES[id]) this.ui?.hud.say(LINES[id]);
  }

  private react(event: HeistEvent): void {
    const { audio, heist, stage } = this;
    const hud = this.ui?.hud;
    if (!hud || !stage || !audio) return;
    switch (event.type) {
      case 'steal-start':
        this.lastTick = 0;
        audio.play('steal-tick', 0.5);
        break;
      case 'steal-cancel':
        audio.play('deny', 0.35);
        break;
      case 'stolen': {
        const { info, def, value } = event.exhibit;
        const sound = info.rarity === 'relic' ? 'collect-relic' : info.rarity === 'legendary' || info.rarity === 'epic' ? 'collect-legendary' : info.rarity === 'rare' ? 'collect-rare' : 'collect-common';
        audio.play(sound, 0.9);
        stage.burstAt(def.id, RARITY_COLOR[info.rarity], info.rarity !== 'common' && info.rarity !== 'rare');
        if (heist.doubled && event.exhibit === heist.oneMore?.exhibit) hud.announce(`+$${(heist.oneMore?.stake ?? 0).toLocaleString('en-US')}`, 'Haul doubled. Now get it out of here.', 'gold', 3, 4);
        else if (def.kind !== 'relic') hud.announce(info.name.toUpperCase(), `$${value.toLocaleString('en-US')} · Greed +${info.greed}`, 'gold', 1.3, 0);
        if (def.kind === 'relic') this.say('relic');
        break;
      }
      case 'dropped':
        audio.play('steal-tick', 0.6, 0.7);
        break;
      case 'bag-full':
        audio.play('deny', 0.5);
        hud.announce('BAG FULL', `${event.exhibit.info.name} needs ${event.exhibit.info.weight} space. Drop something or leave it.`, 'red', 2.2, 1);
        break;
      case 'level': {
        const change = LEVEL_UP[event.level];
        audio.play('escalate', 0.9);
        hud.clearQueue();
        hud.announce(change.title, change.text, 'level', 3, 3);
        if (!heist.exhibits.some(e => e.def.kind === 'relic' && e.status === 'carried') || event.level < 5) this.say(change.voice);
        audio.music(heist.location.id, event.level, 1);
        if (event.level === 5 && heist.location.id !== 'museum') audio.play('siren', 0.5);
        break;
      }
      case 'spotted':
        audio.play('spotted', 0.8);
        hud.announce('ALARM', `${event.source} spotted you in the ${event.place}`, 'red', 2.4, 2);
        if (heist.detections === 1) this.say('spotted');
        break;
      case 'laser':
        audio.play('laser-hit', 0.9);
        break;
      case 'door-warning': {
        const [title, text] = heist.location.doors.find(d => d.id === event.id)?.warning ?? ['DOOR CLOSING', ''];
        hud.announce(title, `Shuts in ${event.seconds}s. ${text}`, 'red', 2.8, 1);
        break;
      }
      case 'door': {
        audio.play('shutter', 0.8);
        const door = heist.location.doors.find(d => d.id === event.id);
        if (heist instanceof Prologue && event.id === 'service') {
          audio.play('siren', 0.6);
          hud.clearQueue();
          hud.announce('SEALED IN', 'Every door shut at once.', 'red', 3, 5);
        }
        if (door) {
          const node = doorCollider(door);
          this.closedDoors.push(node);
          this.getWorld()?.add(node);
        }
        break;
      }
      case 'drone-chase':
        audio.play('drone-alert', 0.75);
        break;
      case 'drone-overheat':
        audio.play('jam', 0.25, 0.7);
        break;
      case 'guard-spot':
      case 'guard-lost': {
        const { guard } = event;
        const spot = event.type === 'guard-spot';
        // Shouts carry further than mutters.
        const volume = spot ? 1 : 0.35 + this.hearing(guard, 22) * 0.55;
        if (spot) audio.play('spotted', 0.4, 1.25);
        if (spot || this.hearing(guard, 22) > 0) audio.play(`guard-${guard.def.uniform}-${spot ? 'spot' : 'lost'}`, volume);
        break;
      }
      case 'jam':
        audio.play('jam', 0.9);
        stage.shockwave(COLOR.violet, 22);
        this.say('jam');
        break;
      case 'extraction-start':
        audio.play('extract-start', 0.9);
        stage.shockwave(COLOR.green, EXTRACTION.pulseRadius);
        this.lastSecond = 99;
        this.say('extraction');
        break;
      case 'extraction-state':
        if (event.state !== 'running') audio.play('deny', 0.5);
        break;
      case 'one-more-offer':
        audio.play('whoosh', 0.5, 0.7);
        audio.play('ui-buy', 0.6);
        break;
      case 'one-more': {
        audio.play('boom', 0.6);
        // The thief says this one, so it does not go through the museum's announcer.
        audio.say('one-more', 1, this.progression.data.crew);
        hud.say(LINES['one-more']);
        hud.clearQueue();
        hud.announce('ONE MORE', `Security: ${heist.levelName}. Bring back the ${event.exhibit.info.name}.`, 'gold', 3.4, 4);
        break;
      }
      case 'time-warning':
        this.say(event.seconds === 60 ? 'time60' : event.seconds === 30 ? 'time30' : 'time10');
        hud.announce(`${event.seconds} SECONDS LEFT`, 'Leave before the police arrive.', 'red', 2, 1);
        break;
      case 'finished':
        this.finish(event.result);
        break;
      default:
        break;
    }
  }

  private finish(result: HeistResult): void {
    this.endingIn = RESULT_DELAY;
    this.setMovement(false);
    this.audio?.quiet(0.4);
    this.audio?.play(result.success ? 'success' : 'fail', 0.95);
    this.say(result.success ? 'success' : 'fail');
    this.ui?.hud.announce(result.success ? 'ESCAPED' : 'CAUGHT', result.success ? 'The loot is yours.' : `${result.reason}.`, result.success ? 'gold' : 'red', 3, 9);
    if (result.success) this.stage?.shockwave(COLOR.gold, 12);
  }

  private updateLoops(): void {
    const { audio, heist } = this;
    if (!audio || heist.result) return;
    audio.fade('alarm', heist.jamLeft > 0 ? 0 : heist.alarmLeft > 0 ? 0.42 : heist.level >= 5 ? 0.16 : 0, 0.35);
    audio.fade('heartbeat', heist.exposure > 35 ? 0.3 + heist.exposure / 200 : 0, 0.3);
    const { position } = heist.nearestDrone();
    const gap = position ? Math.hypot(position.x - this.stage!.player.x, position.z - this.stage!.player.z) : 99;
    audio.fade('drone', Math.round(Math.max(0, 1 - gap / 13) * 10) / 18, 0.25);

    const { stealing, extraction } = heist;
    if (stealing) {
      const tick = Math.floor(stealing.progress * 5);
      if (tick > this.lastTick) {
        this.lastTick = tick;
        audio.play('steal-tick', 0.4, 1 + tick * 0.09);
      }
    }
    if (extraction) {
      const second = Math.ceil(extraction.left);
      if (second < this.lastSecond) {
        this.lastSecond = second;
        audio.play('extract-tick', 0.7, second <= 3 ? 1.25 : 1);
        if (second <= 3 && second > 0) this.say(second === 3 ? 'three' : second === 2 ? 'two' : 'one');
      }
    }
  }

  /** Walls, cases and lintels for one place at a time. */
  private buildSolid(place: LocationId): void {
    const world = this.getWorld();
    if (!world || this.solid?.place === place) return;
    for (const node of this.solid?.nodes ?? []) node.destroy();
    const nodes = buildColliders(LOCATIONS[place]);
    for (const node of nodes) world.add(node);
    this.solid = { place, nodes };
  }

  private openDoors(): void {
    for (const node of this.closedDoors) node.destroy();
    this.closedDoors.length = 0;
  }
}
