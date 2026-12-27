# BLOSS design notes

**Pitch:** one more artefact always looks worth it. It rarely is.

**Hero:** a custom voxel thief, not the player's avatar. The brief asks for one recognisable character (hood, violet visor, gold belt, scarf), and the loot sack on their back grows as the bag fills, which an avatar could not show.

## The loop

Lobby, Golden Gallery, then a choice: Diamond Chamber (lasers) or Royal Vault. Leave through the gallery or the vault's service door to the extraction pad. Bank the haul, buy upgrades, unlock the next shift.

## Greed

| Greed | Level | What it switches on |
| --- | --- | --- |
| 0 to 19 | Unnoticed | Six cameras, Diamond Chamber gate and floor scanner |
| 20 to 39 | Suspicious | Three more cameras, the vault gate; everything faster |
| 40 to 59 | Alert | Gallery and vault floor scanners, the exit gate, another camera; the service door shuts |
| 60 to 79 | Hunted | Drones A and B, the inner vault gate, the last camera |
| 80 to 100 | Total lockdown | Drones C and D, at most 80 seconds left, regular pings of your position |

Greed never falls. Dropping loot frees bag space, not greed. (Shift 1 fields three drones; later shifts field four and wake some systems early.)

## Rules worth knowing

- **Caught:** the detection bar fills while something sees you, and drains when it does not. Full means the heist is over.
- **Extraction:** hold the pad for 8 seconds. Leaving stops the countdown. Being seen halves its speed. Starting it stuns nearby drones once.
- **Failure costs only what you carry.** Banked credits, upgrades and records are never touched.
- **Always a way out:** the service door closes, but the gallery route to the pad never does.

## Moments that come from the rules

| Moment | How it happens |
| --- | --- |
| Perfect Heist | Three or more artefacts and never detected |
| Final Second | Escape with five seconds or less left |
| BLOSS Relic | Wired to the master alarm: taking it means total lockdown, however careful you were |
| Impossible Haul | Escape with $3,500 or more in base value |
| Greed Trap | You fail while carrying a good haul, and the results say so |

## Decisions

- *Assumed:* no human guards. The brief made them optional and asked for cameras, lasers and drones first.
- *Assumed:* the jammer is sold for credits only, never real money.

## Now

Playable from title to results. Next: a Meshy-generated Relic (needs the creator's account), then a Play session in the Studio, then publishing.
