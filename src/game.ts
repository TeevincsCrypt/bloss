/** BLOSS: the greedier you get, the harder it gets. */
import * as ENGINE from '@gnsx/genesys.js';

import { BlossGameMode } from './game-mode.js';

export function main(container: HTMLElement, options?: Partial<ENGINE.BaseGameLoopOptions>): ENGINE.IGameLoop {
  return new ENGINE.BaseGameLoop(container, {
    ...options,
    defaultGameModeClass: BlossGameMode,
    debugUIMode: 'none',
    backgroundColor: 0x05030a,
    virtualJoystickOptions: {
      enabled: 'auto',
      left: { mode: 'static', color: '#a06bff', opacity: 0.55 },
      right: { mode: 'dynamic', color: '#a06bff', opacity: 0.4, zone: { top: 0, right: 0, bottom: 0, left: '50%' } },
    },
  });
}
