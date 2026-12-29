# Submission pack

## Feature status

| Status | Features |
| --- | --- |
| **Fully implemented** | Five museum areas; thief and controls; 12 artefacts of 8 kinds; bag and weight; Greed Meter and five levels; 11 cameras, 7 lasers, 4 drones, shutter, alarm; extraction; results; credits; six upgrades; five shifts; records; menus, HUD, settings; music, effects, announcer; touch controls; model importer |
| **Partially implemented** | Gamepad (mapped, untested). Saves (this browser only) |
| **Needs something from you** | A Meshy-generated model ([MESHY.md](MESHY.md)). Upload and publishing. Online leaderboards (boards are created in the Studio) |
| **Not implemented** | Human guards (optional in the brief). Store and payments. ElevenLabs and Suno audio (the game has its own finished audio) |

## Publish it

1. Open this folder in The Sandbox Studio and press **Play**. Finish one heist.
2. Select the cloud icon, top right. Choose **Create a New Game**, then **Upload**. Keep the window open until the bar finishes.
3. Back on the home page, open **Yours**. The draft link works for anyone, so play it yourself and send it to two friends.
4. Select the pencil icon on the tile. Fill in the name, description, tags and thumbnail below. Turn **Published** on and select **Save Changes**.
5. Set the age rating at create.sandbox.game, under Projects. *Everyone* looks right: no violence, blood or frightening content. The Studio's advice is to go one higher if unsure.
6. Submit the link on the jam's itch.io page.

**Deadline:** reported as 4 January 2027, 3 pm UK time, with no updates afterwards. I could not open the itch.io page to confirm it, so check the time there yourself.

## Listing

**Name:** BLOSS

**Description:** Rob a futuristic museum, and get out before your own greed locks the doors. Every artefact you steal wakes more cameras, lasers and drones, and the Relic wakes them all.

**Tags:** `stealth`, `heist`, `action`, `arcade`, `single-player`

**Thumbnail:** `docs/screenshots/thumbnail.jpg` (from the game, no text, 87 KB; the limit is 2 MB)

## Judge notes

The rules allow controls, session length and up to three features. Judges give a game about five minutes, menus included.

> **Controls:** WASD, mouse, E to steal and escape, Shift to sprint, Space to jump floor lasers, G to drop your cheapest item.
> **Session:** 1 to 4 minutes a heist.
> **1. The Greed Meter is the difficulty setting.** Every theft wakes real security: cameras, then lasers and shutters, then drones, then lockdown.
> **2. The BLOSS Relic** in the Royal Vault forces total lockdown the moment you lift it, with 80 seconds left at most.
> **3. Loot has weight.** A full bag slows you by 30%.

*Add a line about the Meshy model only once one is in the game.*

## Promotion

`docs/screenshots/` holds six 1920 x 1080 images. They were staged in the running game, and nothing was painted on. Best order: `05-lockdown`, `04-bloss-relic`, `06-extraction`, `02-gallery`, `03-diamond-chamber`, `01-title`.

For a 20-second clip, record one heist: quiet gallery, one coin, the Relic lifting, the room turning red, the pad countdown. End on the results screen. Caption: "I'll just steal one thing."

## Selling things later

The Studio has its own store. Players pay with Silicon, the platform confirms each purchase, and the game never handles payment details, so Xsolla is not needed. Nothing is sold today.

Good first items are cosmetic: thief outfits, scarf colours, sack styles. The thief is dressed in one place (`src/view/thief-model.ts`), which is where an outfit choice would plug in. Keep the six upgrades earnable with heist credits only, or the game becomes pay-to-win.

## Sources

- [Game Jam Judging Rules](https://studio-docs.sandbox.game/game-jams/game-jam-judging-rules)
- [Uploading Your Project](https://studio-docs.sandbox.game/publishing/uploading-your-project), [How to Publish](https://studio-docs.sandbox.game/publishing/how-to-publish), [thumbnail](https://studio-docs.sandbox.game/publishing/make-your-games-thumbnail), [listing text](https://studio-docs.sandbox.game/publishing/write-your-games-listing), [age rating](https://studio-docs.sandbox.game/publishing/age-rating-your-experience)
- [What you can sell](https://studio-docs.sandbox.game/monetization/what-you-can-sell)
