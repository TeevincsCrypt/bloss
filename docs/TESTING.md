# Testing report

Tested between 27 December 2026 and 2 January 2027 on the compiled bundle made by the official `genesys-sdk build` (the `.dist` folder the Studio uploads), in headless Chromium with software WebGL2.

**Not tested: the Studio's own Play window, a published link, a real phone, a real graphics card, WebGPU, or a human player.** Do those before submitting.

## Played with real key presses and clicks: every check passes

| Area | Checked |
| --- | --- |
| Opening | Played through by keyboard as each of the five thieves, and by touch (the touch run was placed beside the Relic, not walked there): film, hints, theft, lockdown, doors slam, film, cell. Nothing is banked or recorded, and the breakout works after it. Skipped from the pause menu, repeated from the main menu, and a player who does nothing is still caught |
| Films | Lines, power cut, cell door, title and score all play; skipped by key, click, Escape and tap; a retry shows no film |
| Places | Prison and harbour robbed and escaped, the street and museum robbed; walls and side-door shutters block in each new place; changing place leaves nothing solid behind |
| Music | Each place plays its own suite, the layers follow the security level, the intro score stops when play starts; every level measured between -18 and -23 dB on the music channel |
| Choosing a thief | By arrow keys, click and tap; at desktop, phone and upright phone size nothing is cut off; the bonus works in play; Ruby's own voice tells the story; CHANGE THIEF after a heist; the choice survives a reload |
| Movement | Walk 4.2 m/s, sprint 6.5 m/s, no key stuck after pausing, jump peaks about 0.7 m (0.45 m clears a floor scanner) |
| Turning | The body faces the way it runs in all four directions and diagonally; the camera can circle a standing thief |
| Stealing | E steals; value, bag and greed update; full bag refuses; G drops the cheapest; the next case can then be taken |
| Greed and security | Levels rise at the right greed; the Relic forces total lockdown; the drones wake; the shutter closes and physically blocks the doorway |
| Detection | A camera fills the bar; a floor scanner hits a standing thief; a timed jump clears it; the jammer blinds cameras, lasers and drones |
| Guards | All seven, in the four places, by keys: unseen out of reach, seen in the beam with the jammer running, the guard gives chase, a sprint gets away, the guard gives up and goes back to the beat |
| Escape | Countdown, success, results, credits banked once; being caught shows the reason and leaves banked credits alone |
| One more? | In each of the four places, by keys: the dare shows on the pad, F takes it, security rises, the marked piece is stolen, no second dare, the stake is paid again and listed in the results. Ignoring it and pressing E escapes as before. By touch at three phone sizes: the dare fits, covers no button, and a tap takes it (security was switched off in these runs, and the touch runs were placed on the pad) |
| Shop | Buying charges once; unaffordable items are disabled; boots, jammer and save survive a reload |
| Hideout | Empty at first; the arrow keys visit the stands and wrap round; a robbery by keys puts the piece on show, with a badge in the results; kept after a reload; the next heist plays. Looked at on desktop and two phone sizes |
| Picture lost | The graphics were cut off on purpose, mid-heist and on the title, at desktop and phone size: the clock and music stop, a message says what is saved, CARRY ON reloads, the same shift is picked and the next heist plays without shadows or glow |
| Menus | How to Play, Upgrades, Credits, shift picker, locked shift, Pause by Esc and P, Resume, Restart, Main menu |

Also: touch stick, touch buttons and pause, title and film at phone size; every sound group starts and none is silent.

In some of these checks the script placed the thief or held detection down to reach a situation quickly. The prison and harbour runs, a museum run and the maxed-out Relic run were played end to end with keys only, steered by a script that knows the map.

## Rules: 63 of 63 automated tests pass (`pnpm test`)

They cover greed, weight, every security level, lasers, drones, the jammer, the hideout (a stand for every kind, filled once, kept in the save, old saves load), extraction, the dare on the pad, guards (beats are open, the start is never watched, walls hide you, they lose interest, nobody is chased back to the start), time-out, banking exactly once, damaged saves, each upgrade having an effect, every place being robbable, and every artefact and exit being reachable with the side doors shut.

## Balance: bots playing whole heists, 12 runs each

| Plan | Shift | Escaped |
| --- | --- | --- |
| Small haul, careful or reckless | 1 Prison | 12 |
| Keys, mask, panther, coin | 1 Prison | 12 |
| Small haul, careful or reckless | 2 Street | 12 |
| Ring, crown, mask, cash, two upgrades | 2 Street | **0** |
| Large haul, more upgrades | 2 Street | 12 |
| Small haul, careful or reckless | 3 Harbour | 12 |
| Heart, anchor, coin, two upgrades | 3 Harbour | 12 |
| Three small items | 4 Museum | 12 |
| Relic only, some upgrades, careful | 4 Museum | **3** |
| Relic only, some upgrades, reckless | 4 Museum | **0** |
| Three small items | 5 Museum | 12 |
| Relic and crown, some upgrades | 5 Museum | **5** |
| Relic, crown, heart, all upgrades | 5 Museum | 12 |
| The same with the jammer used | 5 Museum | 12 |

The "One more?" dare, 8 runs each. Every bot escaped when it left instead:

| Bag when the dare is taken | Escaped with the marked piece |
| --- | --- |
| Two small items, shifts 1, 2 and 4 | 8 of 8 each |
| Two small items, shift 3 | 5 |
| Two small items, shift 5 | 7 |
| Four items, shift 1, no upgrades | **0** (8 with upgrades) |
| Three items with the Heart, shift 3, more upgrades | **3** |
| Heart and prism, shift 4 | 7 |
| Heart and prism, shift 5 | **2** |

Bots know the floor plan and react perfectly, so people will do worse. The pattern is what matters: a modest haul is safe, greed without care fails, and maximum greed can be survived. **If friends find shift 1 too easy or too hard,** change `fillMultiplier` in `src/core/tuning.ts`.

## Checks

Typecheck passes and the asset check is clean. The lint rules pass on `src/` and `test/`, run through a small workaround: plain `pnpm lint` failed in the test container because pnpm's shared store hid the parser package. It may work normally on your machine.

Cost of a view in the new places: 140 to 307 draw calls, 120,000 to about 300,000 triangles (the street, with its cars, is the heaviest). Frame rate on real hardware is unmeasured.

## Known limits

- Progress is saved in the browser. Clearing site data or changing device loses it.
- The thieves and the guards share one body and one set of movements, so they run alike. The costume, size and voice differ.
- Nobody has listened to the music or the mix. The checks prove that they play, loop without a gap and are loud enough for small speakers, not that they sound good.
- Browsers hold sound until the first click. The engine is written to handle that, but the test browser did not enforce it.
- The gamepad mapping has never been tried with a gamepad.
- With your back flat to a wall the thief is hidden, so the camera does not fill with their hood.
