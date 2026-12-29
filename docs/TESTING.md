# Testing report

Tested 27 and 29 December 2026 on the compiled bundle made by the official `genesys-sdk build` (the `.dist` folder the Studio uploads), in headless Chromium with software WebGL2.

**Not tested: the Studio's own Play window, a published link, a real phone, a real graphics card, WebGPU, or a human player.** Do those before submitting.

## Played with real key presses and clicks: 50 of 50 checks pass

| Area | Checked |
| --- | --- |
| Movement | Walk 4.2 m/s, sprint 6.5 m/s, no key stuck after pausing, jump peaks about 0.7 m (0.45 m clears a floor scanner) |
| Turning | The body faces the way it runs in all four directions and diagonally; the camera can circle a standing thief |
| Stealing | E steals; value, bag and greed update; full bag refuses; G drops the cheapest; the next case can then be taken |
| Greed and security | Levels rise at the right greed; the Relic forces total lockdown; the drones wake; the shutter closes and physically blocks the doorway |
| Detection | A camera fills the bar; a floor scanner hits a standing thief; a timed jump clears it; the jammer blinds everything |
| Escape | Countdown, success, results, credits banked once; being caught shows the reason and leaves banked credits alone |
| Shop | Buying charges once; unaffordable items are disabled; boots, jammer and save survive a reload |
| Menus | How to Play, Upgrades, Credits, shift picker, locked shift, Pause by Esc and P, Resume, Restart, Main menu |

On the source build, separately: touch stick, touch buttons and pause; portrait and landscape phone sizes; shift 5; every sound group starts and none is silent.

In some of these checks the script placed the thief or held detection down to reach a situation quickly. The first full heist (`steal two, walk out, escape`) and the maxed-out Relic run were played end to end with keys only, steered by a script that knows the map.

## Rules: 22 of 22 automated tests pass (`pnpm test`)

They cover greed, weight, every security level, lasers, drones, the jammer, extraction, time-out, banking exactly once, damaged saves, each upgrade having an effect, and every artefact and the exit being reachable with the shutter closed.

## Balance: bots playing whole heists, 12 runs each

| Plan | Shift | Escaped |
| --- | --- | --- |
| Three small items, careful | 1 | 12 |
| Three small items, reckless | 1 | 12 |
| Coin, mask, Diamond Heart | 1 | 12 |
| Mask, heart, crown | 1 | 12 |
| Relic only, careful | 1 | 12 |
| Relic only, reckless | 1 | **0** |
| Relic and crown, some upgrades | 1 | 12 |
| Three small items | 5 | 12 |
| Relic and crown, some upgrades | 5 | **4** |
| Relic, crown, heart, all upgrades | 5 | 11 |

Bots know the floor plan and react perfectly, so people will do worse. The pattern is what matters: a modest haul is safe, greed without care fails, and maximum greed can be survived. **If friends find shift 1 too easy or too hard,** change `fillMultiplier` in `src/core/tuning.ts`.

## Checks

Typecheck passes and the asset check is clean. The lint rules pass on `src/` and `test/`, run through a small workaround: plain `pnpm lint` failed in the test container because pnpm's shared store hid the parser package. It may work normally on your machine.

Cost of the busiest view measured: about 340 draw calls, 87,000 triangles. Frame rate on real hardware is unmeasured.

## Known limits

- Progress is saved in the browser. Clearing site data or changing device loses it.
- Nobody has listened to the sound mix. The checks prove sounds play, not that they sound good.
- Browsers hold sound until the first click. The engine is written to handle that, but the test browser did not enforce it.
- The gamepad mapping has never been tried with a gamepad.
- With your back flat to a wall the thief is hidden, so the camera does not fill with their hood.
