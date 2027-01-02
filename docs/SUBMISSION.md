# Submission pack

## Feature status

| Status | Features |
| --- | --- |
| **Fully implemented** | A playable opening and short films; four places (prison, street, harbour, museum); five thieves to choose from, each with a strength, a weakness and a voice; 42 artefacts of 12 kinds; bag and weight; the "One more?" dare on the pad; a hideout where everything stolen goes on show; Greed Meter and five levels; human guards with torches; cameras, searchlights, lasers, drones, shutters, alarm; extraction; results; credits; six upgrades; five shifts; records; menus, HUD, settings; a soundtrack for each place, ambience, effects, announcer, narrator; touch controls; model importer; the BLOSS Relic, generated with Meshy |
| **Partially implemented** | Gamepad (mapped, untested). Saves (this browser only) |
| **Needs something from you** | Upload and publishing. Online leaderboards (boards are created in the Studio) |
| **Not implemented** | Store and payments. ElevenLabs and Suno audio (the game has its own finished audio) |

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

**Description:** Break out of prison, then rob the city on your way to the one prize you never got. Slip past the guards. Everything you steal wakes more cameras, lasers and drones. Get out before your own greed locks the doors.

**Tags:** `stealth`, `heist`, `action`, `arcade`, `single-player`

**Thumbnail:** `docs/screenshots/thumbnail.jpg` (from the game, no text, 87 KB; the limit is 2 MB)

## Judge notes

The rules allow controls, session length and up to three features. Judges give a game about five minutes, menus included.

> **Controls:** WASD, mouse, E to steal and escape, Shift to sprint, Space to jump floor lasers, F to take the "One more?" dare on the pad, G to drop your cheapest item.
> **Session:** 1 to 4 minutes a heist.
> **The pad dares you.** Reach the exit with loot and the game marks one more treasure: go back for it and what you hold is paid twice, but security rises first. Leaving is always one key away.
>
> **1. The Greed Meter is the difficulty setting.** Every theft wakes real security: cameras, then lasers and shutters, then drones, then lockdown.
> **2. Four places, one story.** You start on the night it went wrong: take the Relic, run, and watch every door slam. Three years later the lights go out in Cell 117, and the door slides open. Then a neon street, a cargo ship and the BLOSS Museum, where lifting the Relic means total lockdown. Any key skips a film, and the pause menu skips the opening job.
> **3. Loot has weight.** A full bag slows you by 30%.

The first minute is the Relic job itself: the vault, the theft, total lockdown and the chase. You are meant to be caught. The museum opens again after three escapes, so a five-minute judge will probably reach the street.

If you enter a Meshy category, say: "The BLOSS Relic, the prize the whole game builds up to, was generated with Meshy."

## Promotion

`docs/screenshots/` holds twelve 1920 x 1080 images. They were staged in the running game, and nothing was painted on. Best order: `11-choose-your-thief`, `08-neon-street`, `05-lockdown`, `09-pier-9`, `04-bloss-relic`, `07-intro-cell-117`, `12-hideout`, `10-prison-yard`, then the rest.

For a 20-second clip, record the cell door opening, one theft on the street, the Relic lifting, the room turning red, the pad countdown. End on the results screen. Caption: "I'll just steal one thing."

## Selling things later

The Studio has its own store. Players pay with Silicon, the platform confirms each purchase, and the game never handles payment details, so Xsolla is not needed. Nothing is sold today.

Good first items are cosmetic: extra outfits, scarf colours, sack styles. Every thief is dressed in one place (`src/view/costumes.ts`), which is where more outfits would plug in. Keep the six upgrades earnable with heist credits only, or the game becomes pay-to-win.

## Sources

- [Game Jam Judging Rules](https://studio-docs.sandbox.game/game-jams/game-jam-judging-rules)
- [Uploading Your Project](https://studio-docs.sandbox.game/publishing/uploading-your-project), [How to Publish](https://studio-docs.sandbox.game/publishing/how-to-publish), [thumbnail](https://studio-docs.sandbox.game/publishing/make-your-games-thumbnail), [listing text](https://studio-docs.sandbox.game/publishing/write-your-games-listing), [age rating](https://studio-docs.sandbox.game/publishing/age-rating-your-experience)
- [What you can sell](https://studio-docs.sandbox.game/monetization/what-you-can-sell)
