# Lantern Table

A starting point for new 3D board games in Pencils Down. The room, characters, camera, voice and movement are shared. Each game supplies rules, a board and pieces. Use this for 3D presentations only.

![Godot view from the player's chair, with three friends at the lighthouse table](previews/room.png)

## Start a game in ChatGPT

> @lantern-table Build a new 3D board game called **[name]** from the attached rules. Start with Lantern Bay in laindingoldlee/pencils-down. Use the shared table on platform/lantern-table if it has not reached main. Derive the player counts from the rules. Give the room a **[theme]** look and give the avatars reactions that suit the game. Show me a playable turn and a seated screenshot.

The name and rules are enough to begin. The skill selects the relevant guides and handles implementation details. It includes the complete [gamedev-skills collection](https://github.com/gamedev-skills/awesome-gamedev-agent-skills/tree/2edd54a2af7234030770e862b155057df79988be) at the linked revision. Without the personal skill, follow [AGENTS.md](../../AGENTS.md) using the same upstream router.

## Try the example

Open [bay/project.godot](bay/project.godot) in Godot 4.8. Open [tabletop/harbor.tscn](bay/tabletop/harbor.tscn) in the editor and press **F6**. F5 still opens the original studio. The new example starts with four seats, including yours. Press **E** to pick 1–20 seats. Practice fills the other chairs with animated companions. You control all the ships. Click a ship and then an open ring. There is no win condition in this movement example.

| Control | What it does |
| --- | --- |
| L or middle mouse | Turn in the chair using the mouse or arrow keys. Esc returns to your previous view. |
| Space | Lean over the board and sit back. |
| C or Me | Cycle through Fern the fox, Otis the owl and Pip the raccoon. Friends see your choice. Two players can choose the same character. |
| W | Wave. In practice, the companion opposite waves back. |
| E or the seat count | Choose seats before hosting. Preview and customize avatar reactions at any time. |
| T or Friends | Create or join a shared table. Change devices, volume or seat mutes. |
| V | Hold to speak after explicitly enabling the microphone. Releasing stops capture. Changing app disarms it. |
| M / R / H | Toggle effects sound, reduced motion or controls. |
| Right click or Esc | Cancel selection. |

### Host a table on one computer

From the repository root, install Node dependencies and import the Godot project once. The ready-to-use GLB is included. Blender is needed only to edit the set.

```sh
npm ci
godot --headless --path rooms/lantern-bay/bay --import
node rooms/lantern-bay/tabletop/server.cjs
```

Run the following once per client in additional terminals, or run the scene from the editor.

```sh
godot --path rooms/lantern-bay/bay res://tabletop/harbor.tscn
```

On the host, press **E**, choose the size and close the settings. Press **T**, enter different names on each client and create one room. Use **Copy invite** and join from the other clients. Each player controls one ship. Empty seats stay empty online. The server chooses the seat and resolves competing moves. An accepted move appears on every client. Each voice comes from its own seat. Scroll the Friends list to mute individual players. Above four seats, only active speakers get name badges on the board. Voice starts in listen-only mode. Use headphones.

### Playing across networks

This branch provides the server. It does not publish a new endpoint. The existing hosted voice-only route cannot synchronize moves. To host, run the new server behind TLS with WebSocket upgrades, configure HOST and PORT for the service, and start each client with the service address. Replace the example domain.

```sh
godot --path rooms/lantern-bay/bay res://tabletop/harbor.tscn -- --table-url=wss://example.org/lantern/table/v1
```

The standalone server defaults to loopback on port 3459. Use one process per rules adapter. The shared server can also attach [the table handler](tabletop/server.cjs) once alongside its existing relay. The two endpoints have separate room pools. Test a hosted session from two networks before announcing online availability.

This example shares a public board. Anyone with an invite can take an open seat. The relay handles voice in transit and does not record it. Audio has no end-to-end encryption. Room lifetime is three hours, until the last client leaves, or until server restart. Rejoining gives the first available seat and current state. Add authenticated seat recovery before introducing persistent private hands. Spectators are deferred.

## Create the next game

1. Read [the module guide](../../MODULES.md). Check the latest main, platform and game branches. Preserve work in progress. If the project lacks the starter, integrate this platform change on the game branch first. Keep live deployment separate.
2. From **rooms/lantern-bay**, run the generator once with a fresh game ID. It refuses to overwrite either existing folder.
3. Launch the generated client and server. Check that a move works, then replace the example rule and game presentation. Reuse the rest of the room.
4. Check one complete turn across clients, including a rejected move. Then implement the remaining rules, scoring, end state, replay and cleanup. Preserve each game's intended player count and information boundaries.

```sh
node tabletop/new-game.cjs cloud-couriers 3-8
node tabletop/server.cjs tabletop/games/cloud-couriers/rules.cjs
```

In another terminal from the same directory run the generated scene.

```sh
godot --path bay res://games/cloud-couriers/table.tscn
```

| File | What to change |
| --- | --- |
| bay/games/ID/table.json | Set seat limits, movement and default effects for just this game. Both the client and server read this profile. |
| bay/games/ID/view.gd | Replace the example mat, highlighting, selection, hit tests and piece placement. Use local coordinates for the game. |
| bay/games/ID/table.tscn | Choose the game adapter and Blender environment. Keep the shared stage script. |
| tabletop/games/ID/rules.cjs | Validate ownership, timing and legality. Use one rules engine. Existing titles can delegate to their own engine through this adapter. |
| games/ID at the repository root | When a browser game is requested, register its catalog entry, engine and client here following MODULES.md. The desktop generator does not add a live lobby entry. |

### Seat count and avatar reactions

Use the player counts in the rules, including any change from the selected expansion. The generator accepts a fixed count like `6` or a range like `3-8`. Omitting the argument copies the [example profile](bay/tabletop/table.json). For existing games, edit the profile in the game folder, then restart the game server and rebuild the client. Preserve the shared example for other games.

| Game | minSeats | defaultSeats | maxSeats | Available to the host |
| --- | --- | --- | --- | --- |
| Duel | 2 | 2 | 2 | Exactly two |
| Family game | 3 | 4 | 8 | Three through eight |
| Large party | 5 | 10 | 20 | Five through twenty |

The seat count is room capacity. The rules adapter must still check the starting roster, teams and legal turn order. A solo game has no remote voices. An online room can have empty chairs. The host chooses once, the server validates that choice and every guest adopts it. A join, disconnect or replacement player keeps the same geometry. Leaving restores the local practice size. Changing size in practice resets the board.

![Twenty-seat practice table in Godot, including the viewer](previews/twenty.png)

| Profile field | Default | What it changes |
| --- | --- | --- |
| seatSpacingCm | 52 | Minimum spacing at the table rim, clamped to 48–70 cm. The room grows for large groups. |
| cameraFov | 57.5 | Seated vertical field of view in degrees, clamped to 48–75. Leaning keeps a separate board view. |
| pieceSeconds, liftCm | 0.46, 11 | Flight duration in seconds and peak lift limit in board space, within 0.1–1.5 seconds and 0–30 cm. |
| effects.idle, effects.gestures | true, true | Blinks and gentle movement, then paw or hand actions. |
| effects.speaking, effects.sparks | true, true | Speech animation and a light at the hand, then magical particles on actions. Speech cues leave voice volume alone. |
| effects.strength | 1 | Reaction intensity from 0 to 1.5. |
| effects.accent, effects.speakingColor | ffcd79, 75e4cb | Hex RGB colors for the action and speech effects. |

Players can change the four reaction toggles and intensity in [Table settings](previews/options.png). Preferences are saved locally for each game. **Reset effects** restores that game's defaults. **Preview a celebration** is private. Reduced motion stops animated reactions and flight while preserving static status cues.

For a lasting effect, include a dictionary in the **individual player's** board view. Keys are zero-based server seats, including the recipient. The example below gives seat 1 a turn marker and seat 6 a shield in the UI.

```js
return { ...visibleBoard, avatarEffects: { "0": "turn", "5": "shield" } };
```

[Reactions](bay/tabletop/reactions.gd) supports `turn`, `shield`, `stunned` and `winner`. Omit a seat on the next snapshot to clear its effect. Unknown effects are ignored. Use the same mapping in practice. Show essential state in text or icons too. Never expose a hidden role through a reaction or infer a rule result from an animation.

![Eight-seat table with a winner effect on the fox across from the viewer](previews/reaction.png)

### Contract between the board and the room

- In [stage.gd](bay/tabletop/stage.gd), one seat governs character identity, voice and action feedback. For N seats, each client sees itself at the bottom and the room rotates by 360/N degrees per seat. The next seat is on the left for groups above two. The world, pieces and voice positions stay aligned. The listener stays in the chair during board zoom.
- In [the view adapter](bay/tabletop/harbor.gd), set GAME_ID and TITLE. Use resize_table(n) to recreate per-seat pieces and targets when layout changes. Implement build(stage), practice(), apply(board, initial), hint(), hover(screen), click(screen), select(-1) for cancel and local_action(move) for practice. Send intentions with room.request(move). For local play return an actor index and a new board, or an empty dictionary if invalid.
- In [the rules adapter](tabletop/harbor.cjs), set the matching id. start(n) creates state for the validated room size. Read settings from the same game profile as the client. act(state, seat, move) returns true only after committing a legal change. Return false without mutation on failure. view(state, seat) returns only authorized information. Optional enter and exit hooks handle membership. The transport alone assigns the acting seat. Do not accept a client-supplied outcome or identity.
- The room uses an increasing revision and ignores duplicate state. A new connection snaps to the current board with no replayed effects. An accepted action triggers one gesture. Animate only pieces whose destinations changed. The example uses a 512-byte incoming command limit and a 64 KiB client receive buffer shared with voice. Send IDs rather than art. For larger private boards, add a bounded transport with authenticated reconnect before shipping.
- The supported range is 1–20. Before extending it, update relay admission, roster mapping, audio, layout and shader limits together. A new character model needs aligned head, eyes, paws and body pivots, matching picker and server IDs, and a bundled asset on every client. Do not silently reuse an old guest slot.
- Release game-specific timers and nodes on exit. Preserve existing shared interfaces. Keep cosmetic physics separate from the accepted state. Validate server-side randomness for dice and shuffle operations.

## Make the pieces feel physical

![Close view of the blue wooden sailboat, felt and inlaid brass](previews/detail.png)

| Moment | What the player sees and hears |
| --- | --- |
| Select | Highlight the selection and valid targets immediately. A quiet pickup sound confirms input. |
| Commit | Wait for server acceptance. The acting character makes a brief wrist gesture. The piece lifts, glides with easing, then settles against the surface. |
| Land | Place the contact sound at the destination and briefly accent the landing spot. Vary pitch slightly. Never obscure the next action. |
| Reject | Preserve state. Give a short reason and a restrained sound. |
| Reconnect | Apply the latest state silently. Cancel any previous flight for the same piece. |

For new actions, build on [motion.gd](bay/tabletop/motion.gd) and [sound.gd](bay/tabletop/sound.gd). The sample uses a 460 ms flight, a 570 ms paw gesture and a 230 ms ring. Adjust duration for mass and distance. Deal cards through a short stagger, keep concealed faces private and use a single gesture per deal. Skip grasp simulation. Show the result clearly when muted or using reduced motion. Keep voice audible over effects. Avoid camera shake at a seated table.

### Realism direction

> Now I want you to take the visual quality to an entirely new level. Make it look like something filmed with a real actual cinema camera. Critically examine your own renders, identify everything that makes them look computer-generated, and improve the realism of the materials, lighting, reflections, textures and fine details. Preserve the whimsical charm, existing composition, animation and camera movements. Take your time and push the quality as far as you can.

Preserve intentional stylization. The room, table, seats, coastline, lamps and lighthouse are Blender meshes. The sky, surface finishes, lens, mat and interaction effects are real-time shaders. The example never loads the original studio's painted inn. For a different theme make a game-specific copy of [Watchroom.blend](source/Watchroom.blend), export its GLB into the game folder and adapt the light positions and material names in [room_set.gd](bay/tabletop/room_set.gd). Keep the table centered at Y=0 in Godot, Y up, with a base radius of 69 cm and seats 79 cm out. Name the reusable chair meshes Chair0_* and keep them separate from Table_* and Floor_*. Blender displays four chairs for preview. The game instantiates the requested count while preserving their physical size. The set uses metres and is scaled by 100 once on import. The existing crew and boats already use centimetres.

The following command **rebuilds and overwrites the shared example** from its [Blender source generator](source/watchroom.py). Run it only to regenerate the shared set, from rooms/lantern-bay. Export manual Blender edits directly to preserve them.

```sh
blender --background --python-exit-code 1 --python source/watchroom.py
```

Compare the same seated, side, reverse, [overhead](previews/board.png) and close views before and after. Check the silhouette of each player, readable targets, material scale, shadow contact, reflections that move as the viewer turns, believable room depth and consistent lighting. Keep the board in focus. Use real geometry in every direction.

## Optional tools by target

| Tool | Working example or integration |
| --- | --- |
| Godot and Blender | Desktop game, animated crew, controllable camera, scene geometry, real-time shading and spatial audio. |
| Three.js and TSL | [Browser study](web/study.mjs) with the same exported room and models. [Effects module](web/effects.mjs) shades felt and walnut procedurally. |
| Tween.js | Owns ship position through an interruptible arc. |
| Anime.js | Animates the status text. It never writes to the piece transform. |
| Ammo.js | Simulates a decorative falling brass bead. Its result has no rules authority. |
| SuperCollider | [Optional offline sound source](source/foley.scd) for pickup, landing and rejection. Evaluate the saved file in SuperCollider, confirm three WAVs in bay/tabletop/sounds, then reimport in Godot. The default Godot synthesizer works without an audio server. |

The web study is a local visual component example. It has a separate renderer and no multiplayer connection. To try it, use Node 18+ from rooms/lantern-bay. The setup downloads nine exact distributions, validates the pinned hashes and keeps the dependencies outside the tracked source tree. Keep the [licenses](web/licenses) with any distribution. Local-only serving here exposes the source folder to your own computer.

```sh
node web/prepare.mjs
node web/prepare.mjs --check
python3 -m http.server 8742 --bind 127.0.0.1
```

Open [the local study](http://127.0.0.1:8742/web/) or [preview eight seats](http://127.0.0.1:8742/web/?seats=8). It reads the example profile and accepts `?seats=N` within its limits. It keeps one demonstration ship and six destinations. Try **Sail**, **Drop a bead**, then **Low motion**. Pin and bundle only the required libraries when porting the study to a game. Use one owner for each animated property. Favor native Godot equivalents on desktop.

## Verify the next game

Run the following checks from the repository root after importing the project. Stop any development server on port 3459 first. The check starts and stops its own loopback service. Use GODOT to override the executable path.

```sh
node --test voice/relay.test.js rooms/lantern-bay/tests/table.test.cjs rooms/lantern-bay/tests/scaffold.test.cjs
node rooms/lantern-bay/tabletop/check.cjs
```

The [seating test](tests/seating.gd) covers every supported layout and a 20-client loopback table with 380 distinct voice routes. The [standard](tests/capture_table.gd) or [variable seating](tests/capture_seating.gd) capture script needs a display and an existing directory in LANTERN_SHOTS. Run Godot from bay with the absolute path to the script via --script. For optional Chromium testing with Playwright installed, run `node tests/study.cjs http://127.0.0.1:8742/web/` from rooms/lantern-bay while serving the study.

Before release, test every supported seat, simultaneous claims, a stale action, late join, disconnect, privacy, muted audio, reduced motion and scene exit. Check the actual game on its target machine. Silent packets prove routing. Verify intelligibility with headphones and speakers on different networks separately. Record what was visually inspected, automated, heard, deployed and still unverified.
