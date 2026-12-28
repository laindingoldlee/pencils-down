# Pencils Down · Game Night

Choose a character, type your name and create a room. Friends can use the invite link or enter your four-letter code. The host chooses a game, adjusts its settings and fills empty seats with bots. Your character follows you between games. Friends can choose the same character.

## Games

| Table | Where to start |
| --- | --- |
| [Dune Imperium](games/dune/README.md) | Turn Rise of Ix and Immortality on independently. Open Tutorial for a guided sample turn in English or Traditional Chinese. Press B to fit the board or F to see every seat. |
| [Dewan](games/dewan/README.md) | Open Learn to practice on the map. Drag the view, zoom in on terrain and select a player to inspect their public board. |
| [出包魔法師](games/abraca-3d/README.md) | Inspect visible stones, check targets in the spellbook and cast at the cottage table. The game is in Traditional Chinese. |
| [FATE 命運三部曲](games/fate/README.md) | Gather 4–8 players at the observatory. Open 秘密 for your role and vows, then contribute resources or pay for an omen. Hosts can add practice bots. |
| [The Fifth Element](games/fifth-element/README.md) | Learn any of twelve sets in Practice. Play from overhead or at an angle. The Colors control adds text labels. |
| [Splendor](tools/splendor/README.md) | Choose the 3D table or Classic from the same shelf entry. Check prices, plan a payment and confirm when ready. Both views support the same four expansion modules. |

The [archive](archive/README.md) preserves the other games, including the original Pencils Down word game. You can enable them individually. The website and its four-letter room links still use the same address.

## Run locally

With Node.js 18 or newer, run `npm ci` and then `npm start`. Open [the local lobby](http://localhost:3000). Use different browser profiles to test multiple players. Run `npm test` to check all game folders, including archived ones.

The host can add or remove bots between matches. Each game validates bot moves through its own engine. Bots never become the host. A room closes when no human players remain.

## Practice without a server

Run either builder from the repository root. Each produces one self-contained HTML file for a WebGL 2 browser. Offline practice has local opponents and no voice or room invitations.

```sh
node tools/dune/practice/build.cjs Dune-Practice.html
node tools/dewan/practice/build.cjs Dewan-Practice.html
```

The [manual Dune board](tools/dune/table-3d/README.md) is a separate pass-and-play sandbox.

## Development

The server discovers game folders at startup. See the [module guide](MODULES.md), [web lobby](rooms/lantern-bay/LOBBY.md) and [Lantern Table skill](rooms/lantern-bay/skills/lantern-table/SKILL.md). The two Splendor views share [rules and artwork](shared/splendor). The home page loads the selected game's interface on demand.

## Adding a new item set to The Fifth Element

1. Make a new folder in `games/fifth-element/public/themes/`, named with lowercase letters, numbers and dashes, for example `ocean`.
2. Put five item pictures in it. SVG works best: draw each item in **black on a transparent background**. The game paints them in the right color. Gray shading shows as a lighter version of the color.
3. Copy `theme.json` from the `magic` folder into it and change the name, the five items, their files and their colors (like `#E8402F`). The five colors must all be different.
4. Add five matching shapes to the [model library](games/fifth-element/public/figures.mjs). A theme without models keeps its illustrations. Restart locally and check the new set in Practice.

## Emotes

Edit `public/art/emotes/emotes.json` to set the order, label and file for each emote. Place the matching transparent PNG, WebP, GIF or SVG beside it. Aim for about 176 pixels wide for fast loading.

## Deployment

This site runs as a single Node service on Render. For a fresh service use `npm ci` to build and `npm start` to start. Leave `GAME_MODULES` unset to serve the six-game library. A single process holds the active rooms and seat identities in memory.

**Deploy between sessions.** Updates to the production branch restart the service and end active games. A browser reconnect can restore a room code and preferences but cannot recover a lost match. Keep changes on review branches while someone is playing.
