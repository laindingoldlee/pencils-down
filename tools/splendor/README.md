# Splendor on Game Night

This is an unofficial base-game adaptation for a personal game room. The original game is by Marc André, published by Space Cowboys. The shop, animal merchants, gilded pieces and illustrated scenes are new artwork. No photographs, scanned card faces or rulebook pages are distributed in this project.

## Playing at the table

1. Start a room and share the existing invite link. Choose **Splendor**, add practice bots if needed and select the youngest player to go first. If the saved choice is absent, the first connected player starts. Play proceeds in room order.
2. Select gem stacks and confirm, inspect a development to buy or reserve it, or select a deck to reserve its unseen top card. A second tap takes a pair from a pile of four or more. Gold comes only from reservations. A player may reserve without receiving gold when the supply is empty.
3. Keep at most ten chips after each turn. Return any excess, then choose a visitor if you qualify for more than one noble. A single visitor arrives automatically. The next person may act once the turn has been settled.
4. At 15 prestige, everyone finishes the current round. The winner is the player with highest prestige, then fewest developments, with shared wins if still tied.

Tap a player's portrait to inspect their developments and nobles. The little numbers under the chip counts are permanent bonuses. Gold outlines and stars indicate affordable cards. **Log** lists up to 40 recent actions. **Overhead** removes the table tilt on a desktop. The game honours reduced motion.

The room supports spectators who arrive after play starts. A disconnected player can reconnect with the same browser identity. The host can cover one absent player's decision at a time. A rematch includes all connected players, so return to the room first to change the group. As with the other in-room games, server restarts discard an unfinished match.

## Implementation and checks

- The server owns the shuffled decks, turn, player holdings, eligibility, payments, bank and score. It checks match ID and revision before acting. Only the owner sees the faces of held cards. Other seats see tiers. An exposed card taken from the market is a public event.
- Printed prices use white, blue, green, red, black order. Gold is always last in chip arrays. The browser draws numerals over the printed artwork for readability. All 90 development values and ten noble requirements are data, independent of the art.
- The host can select the first player without collecting birth dates. In the exceptional case with no available legal action the server allows a pass, so a table cannot be blocked by a player without a move.
- Run `node --test test/splendor.test.js` with Node 18 or later. Start the unchanged app with `npm ci` and `npm start`. No new runtime dependency is needed.
- To rebuild the WebP components from the project root, use Blender 4.3 with Cycles and the bundled studio lighting environment. Run `blender -b -P tools/splendor/chips.py` followed by `blender -b -P tools/splendor/cards.py`. The two original print sheets are in `prints/`. The shop is a separate environment plate. The browser animates the rendered components using DOM geometry and the Web Animations API. Blender is not needed on the server or the players' devices.

## References

- [English base-game rules](https://cdn.svc.asmodee.net/production-asmodeeca/uploads/2022/01/SCSPL01EN_SPLENDOR_RULES_LIGHT.pdf)
- [Photographically checked development inventory](https://github.com/anicolao/splendor/blob/main/data/verified_card_properties.csv)
- [Second development inventory](https://github.com/nerdvana-ro/splendor-tools/blob/main/cards.csv)
- [Noble requirements, page 3](https://themindcafe.sg/wp-content/uploads/2018/05/Splendor.pdf)
