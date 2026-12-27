---
name: third-person-template
description: How this project's third-person starter is laid out and where to extend it. Use when building or changing gameplay in a project created from the Third Person template - adding rules, pickups, enemies, HUD, level content, or tuning how the character moves.
metadata:
  tokens: 820
---

# Third Person Template Guide

This project started from the Third Person template. It gives a controllable humanoid with a collision-aware follow camera on a flat test level. Everything else - rules, goals, enemies, items, HUD, art - is authored on top.

For engine APIs, use the `genesys-engine` skill and its routed references. Do not guess API names.

## Layout

| File | Role |
| --- | --- |
| `src/game.ts` | `ThirdPersonGameMode` (spawns the pawn) and `main()`. Game rules and the HUD start here. |
| `src/player.ts` | `ThirdPersonPlayer`, a `CharacterPawn`. Movement node and camera distance come from tuning. It wears the player's avatar look; set `useAvatarAppearance` to false in `initialize` to give it its own model. Online, each player uses this same pawn and wears their own avatar. |
| `src/game-config.ts` | Typed `TUNING` object read from `src/game-tuning.json`. |
| `src/game-tuning.json` | Run speed, jump strength, extra jumps, stop sharpness, camera distance. |
| `assets/default.genesys-scene` | The level. Edit it with the editor tools or the scene MCP tools; do not hand-write it. |

## Rules for changes

1. Keep `main(container, options)` exported from `src/game.ts` and keep `@ENGINE.GameClass()` on game classes.
2. Put numbers a player would feel (speeds, timers, spawn counts, damage, scores) in `src/game-tuning.json` and read them through `TUNING`. Add typed fields in `src/game-config.ts` when you add keys.
3. Add new gameplay as new files under `src/` and wire them from the game mode. Do not grow `game.ts` into one large file.
4. Keep `src/player.ts` free of game rules. Pawn behaviour that is not about movement or camera belongs in a component or the game mode.
5. Reference project assets as `@project/assets/...` and engine assets as `@engine/...`.
6. Do not edit `src/game-data.ts`, `package.json`, `tsconfig.json`, `vite.config.ts` or anything under `.genesys/`.

## Common extensions

- **Goal and score**: track state in the game mode, expose it on a HUD built with the `genesys-ui` skill, and end the round from the game mode.
- **Collectibles and hazards**: place nodes in the scene, react to overlaps from a component, update score through the game mode.
- **Enemies**: use `genesys-navigation` for pathing and `genesys-movement` for locomotion. Keep counts low; see performance below.
- **Look and feel**: sky, lighting, materials and VFX come from `genesys-vfx` and the scene tools. Use the art direction in `GAME_DESIGN.md` when it exists.

## Performance

Target 60 fps on a mid-range laptop. Stay under roughly 500 draw calls and 1 million triangles in view. Use instancing for repeated props, keep shadow-casting lights to one or two, and compress assets through the project build rather than shipping raw textures. The `genesys-performance` skill has the full checklist.

## Limits

No combat, inventory, enemies or scoring ship with this template. Online play is a drop-in roam: players spawn in and keep moving, with no match rules. Do not promise features that need a different template (vehicles, side-scrolling platforming, top-down control).
