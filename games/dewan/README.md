# Dewan · Riverwatch

## Design decisions
The four choices approved for Dewan are a cliffside expedition lodge overlooking a river and stepped mesas, late afternoon sunlight with diffuse light across the playing area, a round walnut table with deep teal felt and fine brass inlay, and a small wrist gesture followed by a weighted camp lift, a glide along the route and a wooden landing. Keep the irregular land edges, reduced camp scale, silver veins, sliding illustrated stories and card channels.

The source material comes from the supplied rulebook and photographs, the Estuary board, the painted set of 24 stories and the 55-card test allocation from the Terrain Atlas. Refer to the inventory for observed, tentative and inferred designs.

## Play

Open Dewan-Riverwatch.html locally in a recent desktop version of Chrome or Edge. The file embeds the models, fonts, client, cards and rules. Start with the three-seat photo layout to play against two bots. Choose an avatar, seats, scenario and bot difficulty. Team play seats partners opposite one another. In a shared room, each person selects their own character in the lobby.

Choose a story from the five shown or pick the blind stack. On your turn choose two adjacent cards, or select **Place camp**. Choose a highlighted space for a suggested route. **Trace your own route** lets you select each step from an existing camp, cross an opponent and review the toll before confirming. Click a payment to reassign it. A single Water payment covers a connected water zone. When a slot opens, select the end you want to keep visible. Completed stories slide into their top catches and add a card.

Use the number keys 1–5 for seat, map, board, overhead and look around. Drag to turn and scroll to zoom. Select a player for their board, select an illustration for its requirements, or open Journal to revisit a public position. Your hand returns when you leave replay. M toggles local sounds, R toggles reduced motion and W waves. The field guide includes the five core rules in English and Traditional Chinese. The interface is primarily English.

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

The simulator includes 13 scenario and seat-count combinations. It checks final scoring, private hands and card conservation. The browser build requires only the checked-in files. The Riverwatch Blender scene is in tools/dewan/lodge. Its modeling script can regenerate the hall and GLB using Blender 4.3.2. The other import helpers are a record of how the runtime files were converted from earlier asset workspaces. They are optional, and depend on the original v4, v6 and v8 intermediate export folders. The shipping game uses the processed meshes and face art directly.

## Reconstruction notes

The 55 terrain cards use 33 face designs. Twenty designs were observed, three are tentative and ten are inferred. The face quantities are a playtest allocation. The inventory in games/dewan/pieces.json records the evidence, deck, tile edges and working story labels. The 24 illustrated stories keep printed points, fires and requirements separate. The photos and supplied English rulebook informed the readings.

Four starting territories, six neutral territories and two scenario territories each have seven interlocking spaces. Lava and water markers overlay existing spaces. The lower Artifact on the volcano and the center and resource seams of the Downpour tile are uncertain. The scenario setup substitutes the special territory for one neutral tile. Photos of the setup tile backs would settle the scenario geometry. The three-seat photo layout locks the original tile positions while cards still shuffle.

A playtest safeguard finishes the current round when no free destination remains on a reconstructed map. If all players have no legal action for a full cycle, the game also scores at the round boundary. The ordinary end trigger is the eighth placed camp. Neither safeguard is a printed scoring rule. The file is a private playtest build. No public release or deployment is included.
