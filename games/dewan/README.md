# Dewan · Riverwatch

## Design decisions
The four choices approved for Dewan are a cliffside expedition lodge overlooking a river and stepped mesas, late afternoon sunlight with diffuse light across the playing area, a round walnut table with deep teal felt and fine brass inlay, and a small wrist gesture followed by a weighted camp lift, a glide along the route and a wooden landing. Keep the irregular land edges, reduced camp scale, silver veins, sliding illustrated stories and card channels.

The source material comes from the supplied rulebook and photographs, the Estuary board, the painted set of 24 stories and the 55-card test allocation from the Terrain Atlas. Refer to the inventory for observed, tentative and inferred designs.

## Play

Open Dewan-Riverwatch.html locally in a recent desktop version of Chrome or Edge. The file embeds the models, fonts, client, cards and rules. Start with the three-seat photo layout to play against two bots. Choose an avatar, seats, scenario and bot difficulty. Team play seats partners opposite one another. In a shared room, each person selects their own character in the lobby.

Choose a story from the five shown or pick the blind stack. On your turn, select a terrain card and a highlighted neighbour, then confirm **Take both cards**. You can use the cards on the table or the same illustrations in the side panel. The first tap only previews a choice.

Alternatively, select **Place camp**. Point to a ring on the map to preview the route. Select it to see the cards, tolls and bonuses before committing. **Destinations** lists the same routes by name. **Trace your own route** lets you select each step from an existing camp, cross an opponent and review the toll. Click a payment to reassign it. A single Water payment covers a connected water zone. When a slot opens, select the end you want to keep visible. Completed stories slide into their top catches and add a card.

### Find your way around

The game opens on **Map** with the terrain, story tiles and card row in view. **Table** gives a straight overhead view of every player board. In a two-player game on a wide screen, the trays sit left and right to make the most of the display. Select **Seat** to look across the lodge.

| Action | Pointer or touch | Keyboard |
| --- | --- | --- |
| Move around the table | Drag with one finger or use the arrows in Controls | Focus the table and use the arrow keys |
| Zoom | Pinch, scroll over a piece or use + and − | + or − |
| Reset the current view | Fit | 0 or Home |
| Turn the camera | Shift-drag, right-drag or drag in Look around | 5 opens Look around, then use the arrow keys |
| Switch views | Use the header or Controls | 1 Seat, 2 Map, 3 My board, 4 Table, 5 Look around |
| Inspect another board | Hover over a name or wooden tray to preview it. Select it for a close look. | Tab to a player and press Enter. [ and ] cycle through seats. |
| Review your cards | Select **Hand** or one of your cards. Choose a thumbnail or use the arrows to flip through your hand. | H opens or closes your hand. ← and → move between cards. |
| Return to the previous view | Back to play | Esc |

Select a story to check its requirements. Open **Journal** to revisit a public position. Your hand returns when you leave replay. M toggles local sounds, R toggles reduced motion and W waves. The browser remembers your sound, motion, graphics and guide language preferences where storage is available. Microphone access always starts off.

### Learn at the table

Select **Learn** or press T to open the nine-step tutorial in English or Traditional Chinese. Follow the gold markers or use the matching actions in the panel. Choose a story, take an adjacent pair, pay for a route from home, pitch a practice camp and visit another player's tray. You can go back, restart or leave at any time. The field guide also covers the five core rules in both languages. The rest of the interface is primarily English.

The tutorial uses the public map with a separate set of example cards and camps. It sends no game moves and leaves the current practice save untouched. Offline bots wait while you practise. A shared room keeps playing and a **Your turn** prompt offers a quick return. A pending choice survives the tutorial if the live position has stayed the same.

Local practice saves one unfinished game in browser storage when allowed. Keep the file at the same path in the same browser. Starting a different game replaces that save. Practice uses local bots and has no microphone or network connection.

## Shared web rooms

Use Node.js 18 or newer from the source root with the included lockfile. Run these commands in the extracted source directory.

    npm ci
    npm start

Open http://localhost:3000, choose a character and create a room. Select Dewan, invite others or add bots, adjust settings and start. The server runs the rules and sends a private view to each player. Cameras, animations, sound and per-player mute are local. A host can opt in to public spectators before the game. Reconnect with the same browser profile. Online browser rooms are held in server memory and end on a restart. Use localhost or a secure origin for optional microphone access. The shared lobby can fall back to system fonts if its remote font request is unavailable. The game uses its bundled fonts.

In a full Pencils Down checkout, the registry loads the game folder at startup. Set GAME_MODULES to dewan for an isolated instance. The shared lobby, other game folders and server do not need edits.

## Desktop development

Use Godot 4.8 with Node.js on PATH. The native companion runs from a source checkout. It reads the same GLB geometry, WebP faces and rule adapter as the web build. It uses the native workshop, preferences, voice, lobby and camera. It offers a compact action menu with server-suggested routes. The browser additionally offers custom path tracing and manual payment reassignment. The two clients run separate room protocols.

    godot --headless --path rooms/lantern-bay/bay --import
    godot --path rooms/lantern-bay/bay res://games/dewan/table.tscn

For the native relay, in a second terminal run the following command from the source root.

    node rooms/lantern-bay/tabletop/server.cjs rooms/lantern-bay/tabletop/games/dewan/rules.cjs

The native relay uses port 3459 by default. The in-game friends panel opens with T. Use standard session settings and choose at most one expansion. Native saves are stored outside the server root. Reuse each player's original local seat credentials to return. Local native practice uses a Node bridge and a per-process scratch file. Run the source project directly. The archive does not ship a compiled desktop executable.

## Verification and rebuilds

    npm test -- dewan
    node tools/dewan/practice/simulate.cjs 100
    godot --headless --path rooms/lantern-bay/bay --script tools/dewan/practice/native.gd
    node tools/dewan/practice/build.cjs Dewan-Riverwatch.html

For the optional browser checks, make Playwright available to Node and set CHROMIUM_PATH to an installed Chromium executable if needed. The first command tests a local file in offline mode, including the nine physical tutorial targets, public board previews, card selection, replay and phone layouts. The second starts a temporary loopback room with a guest and verifies that practising leaves the game revision unchanged. Screenshots go under the ignored build folder.

    node tools/dewan/check-table.cjs Dewan-Riverwatch.html tools/dewan/build/checks --all-seats
    node tools/dewan/check-table.cjs Dewan-Riverwatch.html tools/dewan/build/room --web

The tap and button alternatives follow [W3C guidance for dragging movements](https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements). The practice sequence follows [Microsoft's guidance on interactive, repeatable tutorials](https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/109).

The simulator includes 13 scenario and seat-count combinations. It checks final scoring, private hands and card conservation. The browser build requires only the checked-in files. The Riverwatch Blender scene is in tools/dewan/lodge. Its modeling script can regenerate the hall and GLB using Blender 4.3.2. The other import helpers are a record of how the runtime files were converted from earlier asset workspaces. They are optional, and depend on the original v4, v6 and v8 intermediate export folders. The shipping game uses the processed meshes and face art directly.

## Reconstruction notes

The 55 terrain cards use 33 face designs. Twenty designs were observed, three are tentative and ten are inferred. The face quantities are a playtest allocation. The inventory in games/dewan/pieces.json records the evidence, deck, tile edges and working story labels. The 24 illustrated stories keep printed points, fires and requirements separate. The photos and supplied English rulebook informed the readings.

Four starting territories, six neutral territories and two scenario territories each have seven interlocking spaces. Lava and water markers overlay existing spaces. The lower Artifact on the volcano and the center and resource seams of the Downpour tile are uncertain. The scenario setup substitutes the special territory for one neutral tile. Photos of the setup tile backs would settle the scenario geometry. The three-seat photo layout locks the original tile positions while cards still shuffle.

A playtest safeguard finishes the current round when no free destination remains on a reconstructed map. If all players have no legal action for a full cycle, the game also scores at the round boundary. The ordinary end trigger is the eighth placed camp. Neither safeguard is a printed scoring rule. The file is a private playtest build. No public release or deployment is included.
