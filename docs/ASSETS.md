# Assets and sources

| Asset | Source | Licence |
| --- | --- | --- |
| Museum, furniture, signs, cameras, lasers, drones, effects | Original, built in code (`src/view/`) | This project's own |
| Eight artefacts, including the BLOSS Relic | Original, built in code (`src/view/artefacts.ts`). **Not Meshy-generated** | This project's own |
| Thief | Original hood, visor, armour, scarf and sack in code (`src/view/thief-model.ts`), worn by the engine's mannequin body and animations | Costume own; mannequin ships with the Studio engine |
| Music (3 stems), alarm, drone and heartbeat loops, 19 sound effects | Original, synthesised by `tools/audio/synth.mjs`. No samples, no AI service | This project's own |
| 17 announcer lines | Spoken by the open Kokoro-82M voice model on our own machine, processed by `tools/audio/voice.mjs` | Model Apache 2.0; script this project's own |
| Orbitron, Rajdhani typefaces | Google Fonts families | SIL Open Font License 1.1, texts in `assets/fonts/` |
| Engine and SDK | The Sandbox Studio (Genesys) | The Studio's own terms |

**Not used:** Meshy (see [MESHY.md](MESHY.md)), ElevenLabs, Suno, Xsolla. Nothing in the finished game calls an outside service.

## Swapping in better audio

Save a file over the one in `assets/sounds/` with the same name. `tools/audio/voice.mjs` lists the announcer lines to record in ElevenLabs. The three music stems must stay the same length and tempo, because they play in step.
