# Lantern Bay

[Enter the website lobby](LOBBY.md) for the browser experience. The lobby shares the Blender room and character models with the desktop project.

**Building a new 3D game?** Start with [Lantern Table](TABLETOP.md). Open [the shared table example](bay/tabletop/harbor.tscn) with F6 for 1–20 seats, configurable avatar reactions, synchronized moves, avatar choice and a fully modeled Blender environment. Press **F** for host settings, environment, avatars, sound, accessibility, rules and replay. Start a guided practice or press **B** for the [component workshop](BOARD.md). Read [the multiplayer guide](SERVER.md) before hosting. F5 still opens the original studio described below.

The first desktop 3D room for Game Night. Open [bay/project.godot](bay/project.godot) in Godot 4.8 and press F5. The room, pieces and camera work offline. Online voice is optional. The browser games keep their current interfaces and rules.

## Take a seat

| Action | Control |
| --- | --- |
| Turn in your chair | Press L or the middle mouse button, then move the mouse or use the arrows. |
| Return to the previous table or overhead view | L, Esc or the middle mouse button |
| Lean over the board | Space |
| Swap characters on this computer | C |
| Inspect a piece | Right-click, then drag to rotate |
| Move a ship | Click a card or ship, then an open harbor. Ctrl + Z undoes a move. |
| Roll the dice | R |
| Compare Cinema and Ultra | U |
| Open six close-ups | P, then use the arrows and scroll wheel |
| Hide controls or toggle full screen | H or F11 |

See the [art, rendering and build notes](source/README.md) for the Blender projects, export commands and camera tests.

## Original studio voice for two to four friends

Everyone opens the desktop build and presses T. Enter a name and create a room. Copy the invite and send it privately. Friends paste it and select Join room. A friend at the left, across or right has a separate 3D source. Looking around rotates the listener. Board views and close-ups leave the listener in the chair.

Joining starts in listen-only mode. Use headphones. Select an input, choose Enable mic and hold V to talk. Releasing V stops capture. Leaving the room or switching away disarms the mic. Choose Enable mic again after changing apps. Gain and seat mutes apply locally. This build shares voice and seat names only. Cast, dice and piece positions are local.

The voice service runs on the existing Node server. [Check the connection](https://pencils-down.onrender.com/lantern/check.html) to send silent packets between two temporary seats. This test never requests the microphone. The native client uses the secure WebSocket address in [room_link.gd](bay/voice/room_link.gd). The hosting proxy terminates TLS. The server handles audio in transit and has no recording or transcription feature. Audio is not end-to-end encrypted. There is no account check. Anyone with the invite can enter an available seat. A fresh room invalidates the old invite only after everyone leaves the old room.

The first version uses one server process, up to 12 ephemeral rooms and four seats each. An empty room is removed, a session expires after three hours and a process restart clears rooms. Each self-contained mono block contains 20 ms at 16 kHz with a 4-byte header and 160 bytes of IMA ADPCM data. The server assigns the sending seat, rate limits traffic and skips congested receivers. The client buffers a short start window per speaker. Packet delay can increase on congested networks. There is no software echo cancellation.

## Reuse in another room

- Keep the camera pivot and three remote positions separate from game state. All coordinates here are in centimeters. See [room.gd](bay/room.gd), [salon.gd](bay/room3d/salon.gd) and [mixer.gd](bay/voice/mixer.gd).
- For guest models, add a self-contained GLB to the source project under bay/avatars with a name from slot-01.glb to slot-09.glb. Use a seated bust in its rest pose facing local +Z, with Y up, centered on the root. Apply transforms in Blender and include the textures. Godot imports the scene before export. The picker fits it to the seat, adds gentle whole-model movement and keeps the three built-in hand and eye rigs for the original characters. Custom skeleton retargeting requires a separate rig adapter. The picker saves the local seating order.
- The relay belongs to the root server and is independent of the board game rules. Bind the platform's authoritative player IDs to seats before adding shared turns. Keep the private contents of a hand on the server until a player is allowed to see them.

## Test locally

Run the following from the repository root with Node and Godot 4.8 installed.

    npm ci
    node --test voice/relay.test.js
    godot --headless --path rooms/lantern-bay/bay --import
    PORT=3459 node server.js

With that server running, use another terminal from the same directory.

    godot --headless --path rooms/lantern-bay/bay --script "$PWD/rooms/lantern-bay/tests/voice.gd"

The four-peer test uses loopback and silent blocks. The browser check is also available at http://127.0.0.1:3459/lantern/check.html on the server machine. The desktop game targets the hosted endpoint by default.
