# Adding a Meshy model

**Today the game contains no Meshy-generated model.** Every artefact is an original voxel model built in code. To enter for the Meshy award, at least one real Meshy model has to go in, and only you can make it, because it needs your Meshy account.

The game does not use Meshy's API. You download a file once, import it, and it ships with the game.

## 1. Generate

Start with the **BLOSS Relic**: it is the star of the vault and the one players will remember.

> A mystical museum relic, low-poly voxel style: a floating obsidian cube tilted on its corner, glowing violet energy leaking from cracks, cradled by an opened golden lotus of angular petals, thin gold orbit ring, ornate, symmetrical, single object, no base, no text

Others, if you have downloads left:

> **Golden Panther** (`panther`): Stalking panther statue, polished gold, angular faceted low-poly voxel style, violet gem eyes, tail raised, single object, no base

> **Royal Crown** (`crown`): Royal crown, chunky voxel style, polished gold, tall points tipped with red and violet gems, purple velvet inside, single object

> **Diamond Heart** (`heart`): Heart-shaped ice-blue diamond, large flat facets, low-poly, single object, no base

## 2. Check that you can download it

The free plan limits downloads, and the reports I found do not fully agree. Meshy's help centre is reported to say free downloads cover only models made with **Meshy 5**, 10 a month (the count resets on the 1st), licensed CC BY 4.0 (you must credit Meshy). Some other sites say Meshy 6 Lite instead. I could not open Meshy's own page. Check your account before spending credits: pick Meshy 5, and look for the download button on a test model.

Export as **GLB**, around 20,000 triangles or fewer, textures 1K or 2K.

## 3. Import

```
node tools/import-model.mjs path/to/relic.glb --slot relic --title "BLOSS Relic" --source "Generated with Meshy (meshy.ai)" --license "CC BY 4.0"
```

Slots: `coin cash necklace mask prism heart keys ring panther crown anchor relic`. If it faces the wrong way add `--turn 90`; to resize add `--scale 1.2`. The importer checks the file, copies it in, and adds your source and licence to the in-game Credits screen. The game centres and sizes the model to its case.

`--list` shows what is imported. `--remove relic` brings the built-in Relic back. If a model ever fails to load, the game shows the built-in one.

## 4. Keep a record for the judges

| Artefact | Meshy version | Prompt | Date | Link to the generation |
| --- | --- | --- | --- | --- |
| *(none yet)* | | | | |

Sources: [Meshy free plan](https://intercom.help/meshy/en/articles/15696428-what-is-included-on-the-free-plan), [Meshy pricing](https://docs.meshy.ai/en/webapp/pricing) (read through search summaries)
