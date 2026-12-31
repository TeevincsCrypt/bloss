/** Input. Movement, look and jump come from the engine's controller; this adds the heist actions and the pause key. */
import * as ENGINE from '@gnsx/genesys.js';

export interface HeistActions {
  interact(): void;
  drop(): void;
  jam(): void;
  /** Takes the dare on the pad. */
  dare(): void;
  togglePause(): void;
  /** Ends a film early. False when none is showing. */
  skip(): boolean;
  /** False on the title, pause and result screens. */
  readonly playing: boolean;
}

const MOVE_KEYS = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];

@ENGINE.GameClass()
export class ThiefController extends ENGINE.DefaultPlayerController {
  public actions: HeistActions | null = null;
  /** Set by the touch button as well as the keys. */
  public sprintHeld = false;
  private readonly held = new Set<string>();

  public override handleKeyDown(e: KeyboardEvent): boolean {
    if (['Escape', 'Enter', 'Space', 'KeyE'].includes(e.code) && !e.repeat && this.actions?.skip()) return true;
    if (e.code === 'Escape' || e.code === 'KeyP') {
      if (!e.repeat) this.actions?.togglePause();
      return true;
    }
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
      this.sprintHeld = true;
      return true;
    }
    if (MOVE_KEYS.includes(e.code)) this.held.add(e.code);
    else if (!this.actions?.playing) return false;
    if (e.code === 'KeyQ' || e.code === 'KeyG' || e.code === 'KeyF' || e.code === 'KeyR' || e.code === 'KeyZ') {
      if (!e.repeat && e.code === 'KeyQ') this.actions?.jam();
      if (!e.repeat && e.code === 'KeyG') this.actions?.drop();
      if (!e.repeat && e.code === 'KeyF') this.actions?.dare();
      return true;
    }
    if (e.code === 'KeyE') {
      if (!e.repeat) this.actions?.interact();
      return true;
    }
    return super.handleKeyDown(e);
  }

  public override handleKeyUp(e: KeyboardEvent): boolean {
    this.held.delete(e.code);
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
      this.sprintHeld = false;
      return true;
    }
    return super.handleKeyUp(e);
  }

  public override handleGamepadButtonDown(gamepadIndex: number, buttonIndex: number, value: number): boolean {
    if (this.actions?.skip()) return true;
    if (buttonIndex === ENGINE.GamepadButton.Start) {
      this.actions?.togglePause();
      return true;
    }
    if (!this.actions?.playing) return false;
    switch (buttonIndex as ENGINE.GamepadButton) {
      case ENGINE.GamepadButton.FaceLeft: this.actions.interact(); return true;
      case ENGINE.GamepadButton.FaceTop: this.actions.jam(); return true;
      case ENGINE.GamepadButton.FaceRight: this.actions.drop(); return true;
      case ENGINE.GamepadButton.RightBumper: this.actions.dare(); return true;
      case ENGINE.GamepadButton.LeftBumper: this.sprintHeld = true; return true;
      default: return super.handleGamepadButtonDown(gamepadIndex, buttonIndex, value);
    }
  }

  public override handleGamepadButtonUp(gamepadIndex: number, buttonIndex: number): boolean {
    if ((buttonIndex as ENGINE.GamepadButton) === ENGINE.GamepadButton.LeftBumper) {
      this.sprintHeld = false;
      return true;
    }
    return super.handleGamepadButtonUp(gamepadIndex, buttonIndex);
  }

  // The interact key is handled above, so the pawn's own interaction system stays out of it.
  protected override interactAction(): boolean {
    return false;
  }

  /** Lets go of every key, for when a menu opens and the matching key-up may never arrive. */
  public releaseAll(): void {
    for (const code of this.held) super.handleKeyUp(new KeyboardEvent('keyup', { code }));
    this.held.clear();
    this.sprintHeld = false;
  }
}
