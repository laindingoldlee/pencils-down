# Lantern Table web lobby

![Character selection at the lighthouse](previews/entry.webp)

The website opens at the lighthouse. Players can look around, choose Fern the fox, Otis the owl or Pip the raccoon and create or join a room. Pencils Down is one title in **Games**. Existing four-letter links and the separate word-game page continue to work.

## Try a full session

From the repository root, run `npm ci` and `npm start`. Visit [the local room](http://localhost:3000). Use a second browser profile or private window for a different player.

1. Click a character at the table or use the portraits. Enter your name and choose **Create a room**. Drag the scene to look around. **Recenter** returns to the table. **Pause motion** stops idle movement.
2. Choose **Invite** for a four-letter code, shareable link and QR code. A guest can open the link, choose a character and join. A returning player can reload in the same tab. Each browser profile holds one identity. Players can choose the same character.
3. Select **you · edit** to change your character, name or color between games. The roster indicates which players are present. The host can add practice bots, remove seats and transfer hosting.
4. Open **Games**, search the catalog and choose a game as host. Open **Game settings** for any game-specific choices. Dune has its own setup inside this menu. Select **Start game**. Use the game's room control to come back together.
5. In a browser without WebGL 2, or if the 3D assets fail, the entry controls, portraits, invites and game library still work over a still render from the same Blender set. A game with its own graphics requirements can still need WebGL.

![Three seats in the lobby](previews/lobby.webp)

[Phone view](previews/lobby-mobile.webp) · [Game library](previews/library.webp) · [Change your character](previews/character.webp)

## Adding games

The creative questions in [the development workflow](TABLETOP.md#start-a-game-in-chatgpt) belong to the designer. Players see the lobby and their character choices. Keep gameplay, component selection and sound design in the game module.

- Register games following [MODULES.md](../../MODULES.md). The library reads the same catalog with or without GAME_MODULES. Keep the catalog independent of the 3D renderer. Game-specific setup screens should open on demand.
- Use `api.avatar(pid, size)` for portraits and `api.player(pid)?.avatar` to find the model. Supported IDs are `fox`, `owl` and `raccoon`. Join by player ID even if seats rotate. Draw once per occupied seat, including duplicates. Preserve player names and colors. A seat with no character can use its initial. Keep private game data out of the lobby.
- The shared client persists the choice locally and sends it with create, join and restore. The server validates the choice, preserves a live seat's character on reconnect and limits profile changes to the caller. The lobby and game pages share an identity. 3D Splendor maps character meshes to player seats, including the shadow pass. The word game carries portraits to its separate page. Other modules that draw their own characters keep their own art.
- This web service keeps rooms in process memory. It retains the existing reconnect behavior. Desktop Harbor saves, voice sessions and replay are separate. The website does not start microphones on entry.
- The room uses Three.js, TSL materials, Tween.js camera movement and Anime.js fades. The web study adds optional Ammo.js. No synthesizer or physics runtime is needed to enter the room. See [licenses](web/licenses) and [pinned dependency hashes](web/dependencies.json). The Blender set and crew are served from an explicit list in server.js. Keep desktop scripts and private rules outside public routes.
- Run `npm test` and the optional browser check in MODULES.md. Check desktop and phone layouts, guest invites, duplicate models, reload, renderer failure, game launch and return. Verify only one lobby canvas is present between matches and none is running during a game.
