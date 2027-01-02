# Assets and sources

| Asset | Source | Licence |
| --- | --- | --- |
| Prison, street, harbour, museum, hideout, props, signs, cameras, lasers, drones, effects | Original, built in code (`src/view/`) | This project's own |
| The BLOSS Relic | **Generated with Meshy** (meshy.ai) and imported with `tools/import-model.mjs`: `assets/models/imported/relic.glb` | CC BY 4.0, as entered at import |
| The other eleven kinds of artefact, and a built-in Relic used if the model cannot load | Original, built in code (`src/view/artefacts.ts`). **Not Meshy-generated** | This project's own |
| Five thieves and their portraits | Original costumes in code (`src/view/costumes.ts`), worn by the engine's mannequin body and animations. The portraits are pictures of them taken in the game | Costumes own; mannequin ships with the Studio engine |
| Seven guards in four uniforms | Original uniforms in code (`src/view/uniforms.ts`), worn by the same mannequin body and animations | Uniforms own; mannequin ships with the Studio engine |
| Title theme, intro score, four soundtracks (3 layers each), four ambiences, 6 cinematic effects | Original, composed and synthesised by `tools/audio/music.mjs`. No samples, no AI service |
| Alarm, drone and heartbeat loops, 19 sound effects | Original, synthesised by `tools/audio/synth.mjs`. No samples, no AI service | This project's own |
| 20 announcer lines, and 10 story lines in each thief's voice (50), and 8 guard shouts | Spoken by the open Kokoro-82M voice model on our own machine, processed by `tools/audio/voice.mjs` | Model Apache 2.0; script this project's own |
| Orbitron, Rajdhani typefaces | Google Fonts families | SIL Open Font License 1.1, texts in `assets/fonts/` |
| Engine and SDK | The Sandbox Studio (Genesys) | The Studio's own terms |

**Not used:** ElevenLabs, Suno, Xsolla. Nothing in the finished game calls an outside service.

## Swapping in better audio

Save a file over the one in `assets/sounds/` with the same name. `tools/audio/voice.mjs` lists every spoken line, if you want to record them in ElevenLabs. A place's three music layers play in step, so they must share one length and tempo; set that length in `LOOP_TABLE` in `src/audio/sound.ts`.
