# BLOSS design notes

**Pitch:** one more artefact always looks worth it. It rarely is.

**Hero:** one of five masked thieves, not the player's avatar. The creator asked for several characters to choose from, each has to be recognisable from behind, and the loot sack on their back grows as the bag fills, which an avatar cannot show. PLAY opens a police line-up to choose from.

| Thief | Good at | Price |
| --- | --- | --- |
| Shade, the Phantom | Balanced | Balanced |
| Ruby, the Runner | 12% faster | 2 less bag space |
| Titan, the Muscle | 5 more bag space | 8% slower |
| Pixel, the Hacker | 1 free jammer every heist | 25% slower at stealing |
| Ace, the Illusionist | Spotted 20% slower | 2 s longer escape |

## The loop

Walk in, choose what to risk, reach the extraction pad. Bank the haul, buy upgrades, unlock the next shift.

| Shift | Place | The choice |
| --- | --- | --- |
| 1 Breakout | Blackstone Prison: cell block, evidence room, warden's office, yard | Straight out through the yard, or the warden's gold first |
| 2 Neon Street | Alley, avenue, jeweller, bank, plaza | The jeweller, the bank, or both |
| 3 Cold Cargo | Pier 9: container yard, customs warehouse, cargo ship | The light loot ashore, or the Golden Anchor on deck |
| 4 Gala Night | The BLOSS Museum | Diamond Chamber or Royal Vault, and the Relic |
| 5 Maximum Security | The museum again, everything sooner | How much is enough |

**Story:** three years ago the thief tried to steal the Relic. The player plays that job: a five-second film, the walk to the vault, the theft, the run, and every door slamming. A twelve-second film follows, to Cell 117 three years later. The lights go out, the door opens, and the player has control on the same shot. The job cannot be won, costs nothing, and never counts as a failed heist. It plays once, can be skipped from the pause menu, and PLAY THE OPENING repeats it. Each later place gets about five seconds of arrival. Every film can be skipped, and a retry never repeats one.

## Greed

| Greed | Level | What it switches on |
| --- | --- | --- |
| 0 to 19 | Unnoticed | The first cameras and searchlights |
| 20 to 39 | Suspicious | More cameras; everything faster |
| 40 to 59 | Alert | More laser gates and floor scanners; a side door shuts |
| 60 to 79 | Hunted | Drones A and B |
| 80 to 100 | Total lockdown | Drones C and D, at most 80 seconds left, regular pings of your position |

Greed never falls. Dropping loot frees bag space, not greed. (Shift 1 fields three drones; later shifts field four and wake some systems early.)

## Rules worth knowing

- **Caught:** the detection bar fills while something sees you, and drains when it does not. Full means the heist is over.
- **Guards:** each walks a beat with a torch, and the beam on the floor is exactly what they see. Walls and tall things hide you; running close behind one makes them turn. One who spots you shouts, then chases at 4.5 m/s (you sprint at 6.5) for at most four seconds and never far from the beat. The jammer does nothing to them.
- **Extraction:** hold the pad for 8 seconds. Leaving stops the countdown. Being seen halves its speed. Starting it stuns nearby drones once.
- **One more?** The first time you reach the pad with loot, it marks the best artefact you still have time for (never the Relic). Take the dare (F, or tap it) and security rises one level at once. Escape with the marked piece and what you were holding when you said yes is paid again. It always fits in the bag. E still escapes as before, the dare can be taken once a heist, and you can leave without the piece.
- **Failure costs only what you carry.** Banked credits, upgrades and records are never touched.
- **Always a way out:** side doors close, but in every place one route to the pad never does. A test checks each.

## The hideout

A loft over the city with twelve stands, one for each kind of artefact (`src/core/hideout.ts`, `src/view/hideout.ts`). The first of each kind the thief escapes with goes on show for good; an empty stand names the first shift that has one. It opens from the title and from the results, where a badge counts what is new. It changes no rule and gives no advantage. Nothing stolen in the opening job counts, because that job ends in the arrest.

## Moments that come from the rules

| Moment | How it happens |
| --- | --- |
| Perfect Heist | Three or more artefacts and never detected |
| Final Second | Escape with five seconds or less left |
| BLOSS Relic | Wired to the master alarm: taking it means total lockdown, however careful you were |
| Impossible Haul | Escape with $3,500 or more in base value |
| One More | You take the dare on the pad and come back with the marked piece |
| Greed Trap | You fail while carrying a good haul, and the results say so |

## Decisions

- Human guards are few on purpose: one in the prison, two in each later place, none in the opening job. They give up easily, never touch the thief beyond filling the detection bar, and carry no weapons.
- *Assumed:* places are shifts, in story order, so the Relic comes after three escapes. The opening puts the Relic, the lockdown and the chase in the first minute, for judges who only play five.
- The opening is played, not watched. It runs on the ordinary rules with one weak shift of its own (`src/core/prologue.ts`), and teaches moving, stealing and running.
- *Assumed:* every thief is free from the start, so a judge can try them all and nothing is pay-to-win. Whoever you pick tells the story in their own voice.
- *Assumed:* the music is written in code. It is original, free, and works without any service.
- *Assumed:* the jammer is sold for credits only, never real money.
- *Assumed:* the hideout is looked at, not walked in. It works like the line-up, so it needed no new controls this close to the deadline.
- A tester's phone froze after a long session while sound and buttons carried on: what a lost graphics device looks like, because the engine cannot draw again after one. The game now says so and restarts (`src/view/quality.ts`). Phones also get a smaller shadow map drawn every other frame, and music for places already left is dropped from memory.
- Saves from before the hideout recorded only Relics, so only the Relic can be put back on its stand for them.

## Now

Playable from the Relic job to the results in all four places. The Relic is a Meshy model. The pad dares you to go back for one more. A few human guards walk every place. The hideout shows everything brought home. No more features: next come playtests, a Play session in the Studio, then publishing.
