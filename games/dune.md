# Dune: Imperium practice table

## Starting a match

Choose **Dune: Imperium** in a Game Night room. Send friends the room invite. The open seats accept players as they join. Use **Add AI** to fill gaps. Select the cross beside a bot twice to open that seat for a friend before starting. To manage the room or switch games, choose **Back**.

Each expansion has a separate switch. Standard plays to 10. Rise of Ix enables Epic, with 12 points, five starting troops, a starting intrigue, and five conflicts each of tiers II and III. With both expansions enabled in Epic, Control the Spice starts in the discard and the two Experimentation cards stay in the starting deck. Immortality also enables Go to 11. Four seats use the booklet's 0-to-10 adjustment in that variant.

**Dice draft** rolls a d6 per player. Only tied players roll again, keeping their original priority group. Choose a seat or a leader from highest to lowest. Reverse that exact order and take whichever choice remains. **Reverse draft** assigns seats randomly, then offers leaders starting at the last seat. **Random** assigns both.

## Playing

- Select a hand card, then a highlighted board space. Alternatively choose a space to see all legal card combinations. Pair a Graft card with exactly one other card. Use the effects panel to resolve decisions and choose units to deploy. End turn deploys zero.
- Choose **Reveal hand** to stop placing agents for the round. Inspect the Market, acquire cards, then finish the reveal. P is persuasion and S is specimens. Select your player panel to read the full text of hand cards and inspect played cards and discards.
- At combat, players with units may play intrigue or pass. A play reopens the opportunity for everyone involved. After combat, resolve any dreadnought occupation, add maker spice and move the first player marker. Endgame begins at recall if the target was reached or all ten conflicts were played.
- Two seats get a non-scoring House Hagal rival. For solo practice, add at least one bot. Bots play normal seats. Military and Economic change placement preferences. Difficulty changes how much variation the bots allow in their move rankings.
- Joining after the draft starts gives a spectator view. Reconnecting with the same browser identity resumes a seat. The host can cover a disconnected seat one decision at a time. As with the other in-room games, a server restart loses the match.

## What's provisional

The rules and examples were adapted from the supplied 2020 game rules and both expansion booklets. The [publisher FAQ](https://www.direwolfdigital.com/assets/dune/DUNE_IMPERIUM_FAQ_22-12-14.pdf) covers extra timing clarifications. This is a practice implementation. Do not use its component text as a reference for the printed game.

- The introductory inventory repeats examples and uses original practice cards to fill the deck sizes. The exact distributions, card faces, leader abilities, tech tiles, conflicts, intrigues and House Hagal draws still need checking against the physical sets. Counts alone do not establish card accuracy.
- All 14 leader slots have playable abilities. Several use simplified powers, including Helena, Tessia, Hundro, Ilesa, Armand and Yuna. The leader selector describes the powers actually used by this build.
- Straightforward effects resolve automatically. Interactive effects can be ordered in the choices panel. The engine does not yet handle every timing window, influence loss, interrupt, mandatory discard, win-triggered intrigue, or alternative way to pay a cost. In particular, this version handles voluntary specimen releases during the owner's turns. It uses a simplified two-player House Hagal deck and does not implement the separate solo campaign rules.
- The desert background and illustrated vignettes are original artwork. No booklets, screenshots or commercial card images are shipped.

## Development

Run `node --test test/dune.test.js` with Node 18 or newer. Run the room normally with `npm ci` and `npm start`.

- `games/dune-content.js` defines the practice components, board spaces and research paths.
- `games/dune.js` computes the legal moves for each match revision. Human and bot moves use the same resolver. Private zones stay on the server except for the owning player's hand, intrigue and special knowledge.
- `public/games/dune/` contains the room client, isolated styles and compressed artwork. The lobby and game share the existing Socket.IO room, host and scoreboard.
