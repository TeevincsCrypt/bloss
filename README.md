# BLOSS

**The greedier you get, the harder it gets.**

A third-person heist for The Sandbox "Steal a..." Game Jam. Play the Relic job that went wrong, break out of prison, rob a rainy street and a cargo ship, then go back for the Relic they locked you up for. Pick one of five thieves, steal what you dare, then reach the extraction pad with it. Every artefact you take fills the Greed Meter, and the Greed Meter wakes security up.

![Choose your thief](docs/screenshots/11-choose-your-thief.jpg)
![Neon Street](docs/screenshots/08-neon-street.jpg)
![Total lockdown](docs/screenshots/05-lockdown.jpg)

## Controls

| Input | Action |
| --- | --- |
| WASD or arrow keys | Move |
| Mouse | Look |
| E | Steal, or start the escape on the pad |
| Shift | Sprint (faster, but cameras notice you sooner and drones hear you) |
| Space | Jump (clears floor scanners) |
| F | Take the "One more?" dare on the pad |
| G | Drop your cheapest item |
| Q | Security Jammer, once you own it |
| Esc or P | Pause |

Touch screens get a stick and buttons. A gamepad mapping exists but is untested.

## Play it

- **In The Sandbox Studio:** open this folder as a project and press Play.
- **In a browser:** Node 24.22.1 or newer and pnpm, then `pnpm install` and `pnpm dev --hot-reload`. Open the address it prints.

## Where things are

| Path | What it holds |
| --- | --- |
| `src/core/` | The rules: every number (`tuning.ts`), the four floor plans (`locations/`), security, greed, escape, saves. No engine code, so tests can play whole heists. |
| `src/game-mode.ts` | Runs a heist and turns events into sound, banners and effects |
| `src/cinematics.ts`, `src/cinema-camera.ts` | The opening and arrivals: shots, lines and cues, and the camera that plays them |
| `src/thief.ts`, `src/thief-controller.ts` | The player |
| `src/core/crew.ts`, `src/view/costumes.ts` | The five thieves: what each is good and bad at, and what they wear |
| `src/view/` | The four places (`places/`), artefacts, cameras, lasers, drones, effects |
| `src/ui/` | HUD, menus, results |
| `src/audio/`, `assets/sounds/` | Sound playback and the finished files |
| `src/data-models.ts` | Imported 3D models. Written by `tools/import-model.mjs` |
| `test/` | Rule tests and heist-playing bots (`pnpm test`) |

## More

- [docs/SUBMISSION.md](docs/SUBMISSION.md): feature status, how to publish, the store description, promo plan
- [docs/MESHY.md](docs/MESHY.md): adding a Meshy model
- [docs/ASSETS.md](docs/ASSETS.md): every asset and its source
- [docs/TESTING.md](docs/TESTING.md): what was tested, what was not, known limits
- [GAME.md](GAME.md): design notes
