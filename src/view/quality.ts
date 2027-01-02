/** How much the device is asked to draw, and what is remembered when it runs out of graphics memory. */

const KEY = 'bloss.picture-lost';

/** This visit only: a new tab starts at full quality again. */
function visit(): Storage | null {
  try {
    return globalThis.sessionStorage ?? null;
  } catch {
    return null; // some private windows refuse even to read the property
  }
}

const lostOn = visit()?.getItem(KEY) ?? null;

/** A phone or a tablet. */
export const PHONE = globalThis.matchMedia?.('(pointer: coarse)').matches ?? false;
/** The picture was lost earlier in this visit, so draw without shadows or glow. */
export const LIGHT = lostOn !== null;
/** The shift that was being played when the picture was lost. */
export const LOST_ON = lostOn === null ? null : Number(lostOn);

/** A lost graphics device cannot draw again in the same page, so the page starts afresh and draws less. */
export function startAfresh(shift: number): void {
  try {
    visit()?.setItem(KEY, String(shift));
  } catch {
    // It still restarts, only without drawing less.
  }
  globalThis.location.reload();
}
