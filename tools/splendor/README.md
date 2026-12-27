# Splendor on Game Night

This unofficial personal-room adaptation includes the base game, The Silk Road and The Sun Never Sets. The original game is by Marc André, published by Space Cowboys. The shop, animal merchants, gilded pieces and illustrated scenes are new artwork. No photographs, scanned card faces or rulebook pages are distributed in this project.

## Choose your artwork

Select **Illuminated Manuscript**, **Medieval Tapestry** or **Original Metalwork** in the room after choosing Splendor. Each player can choose independently. To change artwork during a game, open **•••** and select **Artwork**. Your browser remembers your choice if storage is enabled.

## Playing at the table

1. Start a room and share the existing invite link. Choose **Splendor**, add practice bots if needed and select the youngest player to go first. If the saved choice is absent, the first connected player starts. Play proceeds in room order.
2. Select gem stacks and confirm, inspect a development to buy or reserve it, or select a deck to reserve its unseen top card. A second tap takes a pair from a pile of four or more. Gold comes only from reservations. A player may reserve without receiving gold when the supply is empty.
3. Keep at most ten chips after each turn. Return any excess, then choose a visitor if you qualify for more than one noble. A single visitor arrives automatically. The next person may act once the turn has been settled.
4. In the base game, at 15 prestige, everyone finishes the current round. The winner is the player with highest prestige, then fewest developments, with shared wins if still tied.

The total on each player's ledger counts physical chips, including gold. Tap any chip in the selection tray to put it back. **Clear** empties the tray. Only **Take** confirms the selection. After confirmation, **Undo take** returns the chips and restores your turn. You can step back through your choices until another player acts, a card is reserved, someone peeks at a deck, a new card appears or the game ends. Bots wait five seconds after a reversible turn.

When you open a development, check **You pay** for the final price after discounts. **Gold** replaces one gem of that colour. **Undo** restores it. If the card is out of reach, the preview shows the missing gems and how much gold would still be needed.

Tap any player's portrait for their entire collection. The chip counts sit above overlapping columns of developments. Use **Spread cards** to reveal every full card or select an individual card to enlarge it. Other players see the tier and back of a reservation. Only its owner sees the face. The gold column holds unspent virtual gold cards as well as the physical gold count. The little numbers under the chip counts are permanent bonuses. Gold outlines and stars indicate affordable cards. **Log** lists up to 40 recent actions. **Overhead** removes the table tilt on a desktop. The game honours reduced motion.

### Reading the 3D table

- On your turn a gold star and a soft rim mark a development you can buy. This includes cards in your hand. During a free-card choice the star marks the cards you can take for free.
- A blue bookmark marks a card or deck you can reserve. A development can show both symbols. Bookmarks disappear when you hold three cards. An opponent’s stronghold blocks both actions.
- A mint check marks each noble requirement you meet. A mint rim means you meet all of them. Hover, focus or tap a noble to see your count for each colour. The count uses developments, so a double discount counts once. Your progress stays visible between turns. In Cities, the rim marks a completed city goal.
- Your reserved cards sit to the right of the chips on a wide table and below the chips in portrait. Each has a separate tap target.

### Moving and inspecting

- Hover over a player or a face-up development for a quick preview on larger screens. Tap or click to open the full details. Switch seats from the collection header, with **[** and **]**, or with the arrow keys inside a collection.
- Press **1** through **5** to select gems in bank order. **Backspace** removes your most recent pick. **Esc** clears the tray or closes the current pop-up.
- **O** switches between seated and overhead views. At the 3D table, drag to pan. Pinch or use the wheel to zoom around your fingers or pointer. The zoom buttons and **+** or **−** also work. Use **Fit** or **0** to recenter.
- Right-click a 3D piece or focus it and press **I** to inspect it. Drag to turn it, scroll to zoom, then press **Esc** to put it down. **L** lets you look around the room. **Esc** returns to your table.
- **•••** also holds the log, rules and host controls. At the 3D table, use **Graphics** to adjust the detail setting locally.

The room supports spectators who arrive after play starts. A disconnected player can reconnect with the same browser identity. The host can cover one absent player's decision at a time. A rematch includes all connected players, so return to the room first to change the group. As with the other in-room games, server restarts discard an unfinished match.

## Optional modules

Choose each switch in the lobby before the deal. A new host starts with the base game. Host preferences persist in the same way as other room options. **Base game only** clears all four switches. Rematches keep the settings. Rows read I, II, III from top to bottom. Phones have separate market tabs when Orient is active.

- **Cities** uses three different double-sided tiles in place of nobles. Meet one goal to start the final round. Only players who meet a city goal can win. The grey number calls for a single additional colour.
- **Trading Posts** grants at most one permanent power per turn, after nobles and before checking cities. The five powers are named after their illustrations in this version.
- **Orient** adds a deck and two face-up cards per level. Card effects resolve before refilling. A double discount counts as just one card for objectives. The paired card copies the selected discount. Virtual gold can substitute on a purchase. Unused virtual gold from a discarded card is lost.
- **Strongholds** grants three towers per player. Select the supply or a tower to move, then its destination. An opponent's lone tower can be removed instead. Conquest is optional and resolved before returning chips. The second purchase grants a new placement, while a free card does not.

### Printing notes

The 2025 English booklets provided for this project govern the effects and their order. The booklets show examples, not complete face inventories. The 30 Orient prices and colours use the visible examples and repeated colour patterns in the newer printing. A few are inferred. City targets use the newer examples supplemented by earlier inventory data. Treat the reverse-side values and front-to-back pairings as provisional. The extra noble from each active box is shuffled into the pool unless Cities is enabled. The supplied rules do not prescribe a separate selection procedure for these bonus tiles. The inventory is in `shared/splendor/splendor-deck.js`, with bonus nobles in `shared/splendor/engine.js`.

## Implementation and checks

- The server owns the shuffled decks, turn, player holdings, eligibility, payments, bank and score. It checks match ID and revision before acting. Only the owner sees the faces of held cards. Other seats see tiers. An exposed card taken from the market is a public event.
- Printed prices use white, blue, green, red, black order. Gold is always last in chip arrays. The client overlays the matching price, gem and prestige symbols for each of the 120 developments. In the manuscript and tapestry sets, the 12 noble images include their requirements in noble ID order. Original Metalwork uses the individual prints in `shared/splendor/public/art/` with a top band for prestige and the gem. Its two expansion nobles reuse existing portraits with their own costs. Keep them in sync with the deck and the two bonus nobles.
- The host can select the first player without collecting birth dates. In the exceptional case with no available legal action the server allows a pass, so a table cannot be blocked by a player without a move.
- Run `npm test -- splendor splendor-3d` with Node 18 or later. Start the unchanged app with `npm ci` and `npm start`. No new runtime dependency is needed.
- For an optional local browser check, make Playwright available to Node and run `node tools/splendor/check-table.cjs`. Set `CHROMIUM_PATH` to use your own headless executable. The check opens one loopback room, plays a real purchase in both presentations and saves captures under `tools/splendor/checks/`. Add `--motion` to test animated transitions or `--quick` to skip the extra viewports and four-player games.
- Run `node tools/splendor/check-highlights.cjs` for a repeatable mid-game 3D deal on loopback. It checks combinations of card actions, noble progress, hidden reservations and access to a full hand across both cameras and multiple screen sizes.
- To rebuild the original WebP components from the project root, use Blender 4.3 with Cycles and the bundled studio lighting environment. Run `blender -b -P tools/splendor/chips.py` followed by `blender -b -P tools/splendor/cards.py`. Use `-- --developments` or `-- --accessories` after the cards script to rebuild a subset. For the manuscript and tapestry editions, the Blender renders live in `shared/splendor/public/art/medieval/`. Each edition has development faces (5 × 3), decks (3 × 1), nobles (4 × 3) and locations (3 × 4). Both share a sheet of marks (7 × 7) and player portraits (3 × 4, two rows per edition). The two original print sheets are in `prints/`. The shop is a separate environment plate. The browser animates the rendered components using DOM geometry and the Web Animations API. Blender is not needed on the server or the players' devices.

## References

- [English base-game rules](https://cdn.svc.asmodee.net/production-asmodeeca/uploads/2022/01/SCSPL01EN_SPLENDOR_RULES_LIGHT.pdf)
- [Photographically checked development inventory](https://github.com/anicolao/splendor/blob/main/data/verified_card_properties.csv)
- [Second development inventory](https://github.com/nerdvana-ro/splendor-tools/blob/main/cards.csv)
- [Noble requirements, page 3](https://themindcafe.sg/wp-content/uploads/2018/05/Splendor.pdf)

- [The Silk Road, publisher and English rules](https://www.spacecowboys-games.com/game/the-silk-road/)
- [The Sun Never Sets, publisher and English rules](https://www.spacecowboys-games.com/game/the-sun-never-sets/)
- [Orient physical examples](https://store.asmodee.com/products/splendor-the-sun-never-sets-expansion)
- [City spread](https://i00.eu/img/602/1024x1024/4eypx0o3/127053.jpg)
- [Earlier city values for comparison](https://github.com/hexanome-04/splendor/blob/main/server/src/main/resources/citycards.csv)
- Almendra type by Ana Sanfelippo, distributed with its [SIL Open Font License](../../shared/splendor/public/fonts/OFL.txt).
