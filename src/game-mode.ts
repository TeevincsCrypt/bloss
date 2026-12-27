/** Runs the game: one state at a time, one way to start a heist, and the bridge from simulation events to what you see and hear. */
import * as ENGINE from '@gnsx/genesys.js';
import * as THREE from 'three';

import { HeistAudio } from './audio/sound.js';
import { buildColliders, doorCollider } from './colliders.js';
import { Heist } from './core/heist.js';
import { DOORS, PAD, SPAWN } from './core/layout.js';
import { newSave, Progression } from './core/progression.js';
import { EXTRACTION, PLAYER } from './core/tuning.js';
import { ThiefController } from './thief-controller.js';
import { ThiefPawn } from './thief.js';
import { GameUi } from './ui/game-ui.js';
import { TitleCamera } from './title-camera.js';
import { COLOR, RARITY_COLOR } from './view/museum.js';
import { MuseumStage } from './view/stage.js';

import type { HeistActions } from './thief-controller.js';
import type { VoiceId } from './audio/sound.js';
import type { HeistEvent, HeistResult } from './core/heist.js';
import type { KeyValueStore } from './core/progression.js';
import type { ScreenId } from './ui/game-ui.js';

const LOOK_SENSITIVITY = 0.02;
const RESULT_DELAY = 1.5;     // s between the end of a run and the result card
const FAR_AWAY = { x: 900, z: 900 };

const LINES: Record<VoiceId, string> = {
  intro: 'Welcome to the BLOSS Museum. Please do not touch the exhibits.', suspicious: 'Irregularity detected. Surveillance increased.',
  alert: 'Theft confirmed. Laser grid online. Service door closing.', hunted: 'Intruder on site. Security drones deployed.',
  lockdown: 'Total lockdown. All security systems active.', relic: 'The Relic has been taken. Master alarm engaged.', spotted: 'Intruder sighted.',
  extraction: 'Unauthorised departure in progress.', success: 'The thief has escaped. Please update the inventory.', fail: 'Intruder detained. Have a pleasant evening.',
  jam: 'Signal lost.', time60: 'Police arrive in sixty seconds.', time30: 'Thirty seconds.', time10: 'Ten seconds.', three: '', two: '', one: '',
};

const LEVEL_UP: Record<number, { title: string; text: string; voice: VoiceId }> = {
  2: { title: 'SUSPICIOUS', text: 'Additional surveillance systems activated.', voice: 'suspicious' },
  3: { title: 'SECURITY ALERT', text: 'Laser grid online. Service door closing.', voice: 'alert' },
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
  private stage: MuseumStage | null = null;
  private audio: HeistAudio | null = null;
  private titleCamera: TitleCamera | null = null;
  private controller: ThiefController | null = null;
  private pawn: ThiefPawn | null = null;
  private heist = new Heist(0, newSave().upgrades);
  private readonly closedDoors: ENGINE.SceneNode[] = [];
  private endingIn = 0;
  private starting = false;
  private wasLocked = false;
  private touchHeld = false;
  private marker: { x: number; y: number; distance: number } | null = null;
  private markerPoint = new THREE.Vector3(PAD.x, 1.6, PAD.z);
  private markerDistance = 0;
  private markerAge = 1;
  private markerField: { version: number; field: Int32Array } | null = null;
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
    if (world) for (const node of buildColliders()) world.add(node);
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
        { type: ENGINE.PostProcessPass.Bloom, enabled: true, strength: 0.42, threshold: 0.95, radius: 0.5 },
      ],
    });
    const { progression } = this;
    const ui = new GameUi(world.gameContainer, progression, {
      onPlay: shift => this.launchRun(shift),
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

    world.add(ENGINE.SceneEnvironmentNode.create({
      isRoot: true, sourceType: ENGINE.EnvironmentSourceType.Procedural, width: 16, height: 128,
      bottomColor: 0x120b20, middleColor: 0x3a2466, topColor: 0x8a78b8, backgroundIntensity: 0.02, envMapIntensity: 0.9,
    }));
    this.audio = HeistAudio.create({ isRoot: true });
    this.stage = MuseumStage.create({ isRoot: true });
    this.titleCamera = TitleCamera.create({ isRoot: true });
    world.add(this.audio, this.stage, this.titleCamera);
    this.applySettings();

    const controller = await this.waitForLocalPlayerController();
    if (!this.getWorld()) return;
    if (controller instanceof ThiefController) {
      this.controller = controller;
      controller.actions = this;
    }
    this.findPawn();
    this.goToTitle();
  }

  private findPawn(): ThiefPawn | null {
    if (this.pawn) return this.pawn;
    const pawn = this.controller?.getPawn();
    if (!(pawn instanceof ThiefPawn)) return null;
    this.pawn = pawn;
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
    this.wasLocked = false;
    if (playing) this.lockPointer(world);
    else world.inputManager.exitPointerLock();
    if (world.inputManager.isVirtualJoystickEnabled()) {
      if (playing) world.inputManager.showVirtualJoystick();
      else world.inputManager.hideVirtualJoystick();
    }
    if (next === 'paused') this.audio?.quiet(0.1);
    this.titleCamera?.setMode(next === 'title' ? 'tour' : next === 'result' ? 'orbit' : 'off');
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

  private goToTitle(): void {
    this.heist = this.demoHeist();
    this.stage?.show(this.heist);
    this.openDoors();
    this.placeThief();
    this.pawn?.setLoad(0.7);
    this.enter('title');
    this.audio?.quiet();
    this.music(1, 0.65);
  }

  /** An empty museum on patrol, for the title screen to look at. */
  private demoHeist(): Heist {
    return new Heist(0, newSave().upgrades);
  }

  /** The only way a run starts: PLAY, RESTART and TRY AGAIN all come here. */
  private launchRun(shift: number): void {
    if (this.starting || !this.ui || !this.stage) return;
    if (!this.findPawn()) return;
    this.starting = true;
    const world = this.getWorld();
    if (world) world.paused = false;
    this.ui.setFade(1);
    setTimeout(() => {
      this.starting = false;
      if (!this.getWorld() || !this.ui || !this.stage) return;
      this.ui.selectShift(shift);
      this.heist = new Heist(Math.min(shift, this.progression.data.unlockedShift), { ...this.progression.data.upgrades });
      this.stage.show(this.heist);
      this.openDoors();
      this.placeThief();
      this.pawn?.setLoad(0);
      this.endingIn = 0;
      this.lastSecond = 99;
      this.lastTick = 0;
      this.greetedRun = false;
      this.markerField = null;
      this.ui.hud.reset();
      this.ui.setJammer(this.heist.jammerCharges > 0);
      this.enter('playing');
      this.audio?.quiet(0.1);
      this.music(1, 0.8);
      this.ui.setFade(0);
    }, 360);
  }

  public togglePause(): void {
    if (this.ui?.closePanel()) return;
    if (this.playing) this.enter('paused');
    else if (this.state === 'paused' && !this.starting) this.enter('playing');
  }

  private placeThief(): void {
    this.pawn?.teleport({ position: new THREE.Vector3(SPAWN.x, 0.92, SPAWN.z), rotation: new THREE.Euler(0, 0, 0) });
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

  private touch(action: 'interact' | 'jump' | 'sprint' | 'drop' | 'jam' | 'pause', down: boolean): void {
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
    if (this.state === 'title') {
      heist.tick(dt, { position: FAR_AWAY, feet: 0, sprinting: false, moving: false });
      heist.drain();
      if (heist.timeLeft < 5) {
        this.heist = this.demoHeist();
        stage.show(this.heist);
      }
      stage.player.set(0, -50, 0);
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
    if (!this.greetedRun && heist.elapsed > 0.9) {
      this.greetedRun = true;
      this.say('intro');
      ui.hud.announce(`SHIFT ${heist.shiftIndex + 1}: ${heist.shift.name}`, 'Steal what you dare. Escape to keep it.', 'gold', 3.4);
    }
    for (const event of heist.drain()) this.react(event);
    this.updateLoops();
    this.updateMarker(dt);
    const input = this.getWorld()?.inputManager;
    ui.hud.update({ heist, marker: this.marker, pointerFree: !(input?.isPointerLocked() ?? true), touch: ui.isTouch }, dt);

    if (this.endingIn > 0) {
      this.endingIn -= dt;
      if (this.endingIn <= 0 && heist.result) this.showResult(heist.result);
    }
  }

  /** A browser spends Escape on releasing the mouse, so losing the lock is the pause key. */
  private watchPointerLock(): void {
    const locked = this.getWorld()?.inputManager.isPointerLocked() ?? false;
    if (this.wasLocked && !locked && this.playing) this.enter('paused');
    this.wasLocked = locked;
  }

  private showResult(result: HeistResult): void {
    const { records, unlocked } = this.progression.bank(result);
    this.ui?.showResult(result, records, unlocked);
    this.enter('result');
    if (unlocked !== null) this.ui?.selectShift(unlocked);
    this.audio?.quiet();
    this.music(1, 0.5);
  }

  /** Where the way out is on screen: the farthest point of the route the thief can see, clamped to the screen edge. */
  private updateMarker(dt: number): void {
    const { heist } = this;
    const camera = this.pawn?.getCamera();
    if (!camera || !this.pawn) return;
    this.markerAge += dt;
    if (this.markerAge > 0.2) {
      this.markerAge = 0;
      if (this.markerField?.version !== heist.nav.version) this.markerField = { version: heist.nav.version, field: heist.nav.fieldTo(PAD) };
      const { field } = this.markerField!;
      const me = { x: this.pawn.position.x, z: this.pawn.position.z };
      this.markerDistance = Math.max(0, heist.nav.stepsLeft(field, me)) * 0.5;
      let point = { ...me };
      let seen = { ...me };
      for (let i = 0; i < 90; i++) {
        const step = heist.nav.direction(field, point);
        if (!step) {
          seen = { ...PAD };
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
        if (def.kind === 'relic') hud.announce('THE BLOSS RELIC', 'The most dangerous thing in the building is on your back.', 'gold', 2.6, 4);
        else hud.announce(info.name.toUpperCase(), `$${value.toLocaleString('en-US')} · Greed +${info.greed}`, 'gold', 1.3, 0);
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
        hud.announce(change.title, change.text, 'level', 3, 3);
        if (!heist.exhibits.some(e => e.def.kind === 'relic' && e.status === 'carried') || event.level < 5) this.say(change.voice);
        this.music(event.level, 0.9);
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
      case 'door-warning':
        hud.announce(event.id === 'vault' ? 'VAULT GATE CLOSING' : 'SERVICE DOOR CLOSING', event.id === 'vault' ? `Shuts in ${event.seconds}s. The Diamond Chamber route stays open.` : `Shuts in ${event.seconds}s. The gallery exit stays open.`, 'red', 2.8, 1);
        break;
      case 'door': {
        audio.play('shutter', 0.8);
        const door = DOORS.find(d => d.id === event.id);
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
      case 'time-warning':
        this.say(event.seconds === 60 ? 'time60' : event.seconds === 30 ? 'time30' : 'time10');
        hud.announce(`${event.seconds} SECONDS LEFT`, 'Leave before the building is sealed.', 'red', 2, 1);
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

  private music(level: number, volume: number): void {
    const mix = [[1, 0, 0], [1, 0.35, 0], [0.75, 0.8, 0], [0.4, 1, 0.35], [0, 0.6, 1]][level - 1];
    this.audio?.fade('calm', mix[0] * volume, 1.6);
    this.audio?.fade('tense', mix[1] * volume, 1.6);
    this.audio?.fade('lockdown', mix[2] * volume, 1.6);
  }

  private openDoors(): void {
    for (const node of this.closedDoors) node.destroy();
    this.closedDoors.length = 0;
  }
}
