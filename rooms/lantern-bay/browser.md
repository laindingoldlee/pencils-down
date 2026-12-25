# 3D Splendor in the Game Night lobby

Open [Game Night](https://pencils-down.onrender.com/), create a room, choose **3D Splendor**, then share the invitation or add a bot. The host starts the game with two to four seats. Regular Splendor is still available. Each browser can choose its own art and graphics settings.

| Control | Action |
| --- | --- |
| Look or L | Turn in your chair by dragging or using the arrow keys. L or Escape returns to play. |
| Select chips | Click the tops of the stacks and confirm with Take. Chips move to the active player’s side of the table. |
| Inspect a piece | Right-click a card or chip, or focus its button and press I. Drag or use the arrows to turn it, scroll to zoom, then press Escape. |
| Open a card | Left-click or tap the card to see its cost, purchase and reservation options. |
| Purchased cards | Each seat has a face-up collection grouped by bonus colour. Tap any exposed card or earned noble to inspect it. Only you can see the faces of your reservations. |
| Player details | Click a name and score to see that seat’s collection. Hover over the name for chip and discount counts. |
| Overhead or Space | Switch between the seated camera and the board view. |
| Auto on desktop | Cycle through High, Ultra, Low and Auto. The browser remembers the choice. |
| Voice → Join voice | Listen. The microphone stays off. |
| Enable mic | Arm push-to-talk. Hold V or press and hold the talk button to speak. Release to stop capture. |
| Leave voice | Stop sending and receiving. Switching tabs disarms the microphone. |

## Architecture

The host selects `splendor3d`. The server starts the existing `splendor` game and keeps the selected room style across rematches. Both choices share the server's game settings, bots, per-player views, validation and undo. The WebGL 2 scene includes the room, opponents, market, decks, chip stacks and private hand. The original buttons stay aligned with the meshes for pointer, touch and keyboard input. The bank sits to the right in landscape and along the front on narrow screens. Its lifetime follows the match, so a turn update does not restart the camera or voice session. If WebGL 2 is unavailable the board stays playable against a static background.

The browser reads the same Blender character meshes and harbor art as the Godot prototype. The server exposes four specific files from the desktop project. The instance data in `public/games/splendor/room/salon.json` comes from the Godot salon. To regenerate it after changing the room, import the desktop project in Godot 4.8, then run this from the repository root.

```sh
godot --headless --path rooms/lantern-bay/bay \
  --script "$PWD/rooms/lantern-bay/source/browser_room.gd" \
  -- "$PWD/public/games/splendor/room/salon.json"
```

The procedural meshes in `public/games/splendor/room/pieces.js` use centimetres. A texture atlas combines the chosen artwork and marks from the current seat’s game view. On consecutive revisions, the renderer compares stacks, lifts individual chips and moves them into their destination stacks. A reconnect starts with the current arrangement. A public reservation lifts the announced face into view for three seconds. A blind reservation shows a card back to every other seat. Reduced motion skips travel.

High and Ultra use a second depth pass for character and piece shadows. Ultra increases the shadow map to 2048 pixels per side and supersamples the scene within a pixel budget. Auto lowers resolution and disables the shadow pass if rendering falls behind. Low skips the shadow pass. The game controls retain their native browser resolution.

## Voice

Browser voice uses the game's Socket.IO connection over HTTPS. It is separate from the desktop prototype's voice channel. The server binds each frame to the sending socket's seated player, active match and room. Only subscribed seats can send or receive. Frames are relayed through the server without being recorded. They are not end-to-end encrypted. Each 20 ms frame contains 320 signed 16-bit mono samples at 16 kHz. Each listener can mute individual seats. The listener's camera orientation changes the stereo pan and filters voices behind them. Use headphones for spatial cues.

## Test locally

Run `npm ci` followed by `npm start` from the repository root. The integration check uses the standalone Socket.IO client as a local test dependency. Run these commands in a second terminal.

```sh
npm install --no-save --package-lock=false socket.io-client@4.8.1
node tools/lantern-bay/check.cjs
node --test voice/relay.test.js
```

Set the same `PORT` in both terminals for a custom port. The check creates an isolated local room, uses silent frames and verifies the game views, reconnects, voice boundaries, expansion settings and the switch back to regular Splendor. For a listening test use two separate browser profiles with headphones and allow microphone access only when holding the talk key.

For the optional browser test, start the same local server and run the following commands. The test opens two isolated Chromium profiles and checks the 3D positions sent to WebGL, visible controls, public and private reservations, the flight of a purchased card to its owner on both screens, a phone turn and the return to regular Splendor. Set `CHROMIUM_PATH` to an existing executable to skip the browser installation.

```sh
npm install --no-save --package-lock=false socket.io-client@4.8.1 playwright
npx playwright install chromium
node tools/lantern-bay/physical.cjs
```
