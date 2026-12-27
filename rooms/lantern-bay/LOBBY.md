# Lantern Table web lobby

The website opens at the lighthouse. Pick a portrait or select a character at the table, then create a room or use a four-letter invite. The library shows [five games](../../README.md#games) with two ways to play Splendor. Earlier titles remain available through the [archive](../../archive/README.md).

## Meet the nine guests

| | | |
| --- | --- | --- |
| ![Fern](../../public/foyer/fox.webp) | ![Otis](../../public/foyer/owl.webp) | ![Pip](../../public/foyer/raccoon.webp) |
| Fern · Fox | Otis · Owl | Pip · Raccoon |
| ![Sprig](../../public/foyer/sprig.webp) | ![Ember](../../public/foyer/ember.webp) | ![Sable](../../public/foyer/sable.webp) |
| Sprig · Woodland spirit | Ember · Dragon chef | Sable · Badger warrior |
| ![Luma](../../public/foyer/luma.webp) | ![Skiff](../../public/foyer/skiff.webp) | ![Miso](../../public/foyer/miso.webp) |
| Luma · Moon rabbit | Skiff · Otter captain | Miso · Axolotl herbalist |

## Try a full session

From the repository root, run `npm ci` and `npm start`. Visit [the local room](http://localhost:3000). Use a second browser profile or private window for a different player.

1. Click a character at the table or use the portraits. Enter your name and choose **Create a room**. Drag the scene to look around. **Recenter** returns to the table. **Pause motion** stops idle movement.
2. Choose **Invite** for a four-letter code, shareable link and QR code. A guest can open the link, choose a character and join. A returning player can reload in the same tab. Each browser profile holds one identity. Players can choose the same character.
3. Select **you · edit** to change your character, name or color between games. The roster indicates which players are present. The host can add practice bots, remove seats and transfer hosting.
4. Open **Games**, search the catalog and choose a game as host. Open **Game settings** for any game-specific choices. Dune has its own setup inside this menu. Select **Start game**. Use the game's room control to come back together.
5. In a browser without WebGL 2, or if the 3D assets fail, the entry controls, portraits, invites and game library still work over a still render from the same Blender set. A game with its own graphics requirements can still need WebGL.

The welcome scene keeps three guests in view, with the selected character at the center. A multiplayer room shows the actual players. Pause motion also stops the idle camera.

## Adding games

The creative questions in [the development workflow](TABLETOP.md#start-a-game-in-chatgpt) belong to the designer. Players see the lobby and their character choices. Keep gameplay, component selection and sound design in the game module.

- Register games following [MODULES.md](../../MODULES.md). The library reads the same catalog with or without GAME_MODULES. Keep the catalog independent of the 3D renderer. Game-specific setup screens should open on demand.
- Use `api.avatar(pid, size)` for portraits and `api.player(pid)?.avatar` to find the model. The [cast registry](../../public/foyer/cast.js) lists stable IDs, display names and eye heights for animation. Load models only for the visible guests. Join by player ID even if seats rotate. Draw once per occupied seat, including duplicates. Preserve player names and colors. A seat with no character can use its initial. Keep private game data out of the lobby.
- The shared client persists the choice locally and sends it with create, join and restore. The server validates the choice, preserves a live seat's character on reconnect and limits profile changes to the caller. The lobby and game pages share an identity. 3D Splendor maps character meshes to player seats, including the shadow pass. The word game is archived. Other modules that draw their own characters keep their own art.
- This web service keeps rooms in process memory. It retains the existing reconnect behavior. Desktop Harbor saves, voice sessions and replay are separate. The website does not start microphones on entry.
- The room uses Three.js, TSL materials, Tween.js camera movement and Anime.js fades. The web study adds optional Ammo.js. No synthesizer or physics runtime is needed to enter the room. See [licenses](web/licenses) and [pinned dependency hashes](web/dependencies.json). The Blender set and crew are served from an explicit list in server.js. Keep desktop scripts and private rules outside public routes.
- Run `npm test` and the optional browser check in MODULES.md. Check desktop and phone layouts, guest invites, duplicate models, reload, renderer failure, game launch and return. Verify only one lobby canvas is present between matches and none is running during a game.
