---
name: lantern-table
description: Build, polish or playtest Pencils Down and Lantern Table digital board games. Use for 3D tabletop interactions, cameras, Blender pieces, themed UI, guided play, sound and shared player characters. Retain existing flat or manual modes when updating an existing game.
---

# Lantern Table

## Start from the actual game

Read the project instructions and its game module before making decisions. In Pencils Down use `AGENTS.md`, `MODULES.md` and the current game branch. Read `rooms/lantern-bay/TABLETOP.md` for the template. Its sibling guides cover the board, server, atmosphere and lobby. Use `platform/lantern-table` when a required part of the template has not reached main.

For a **new 3D game** in Pencils Down, honor the project's creative intake for environment, atmosphere, table and animation. Keep supplied choices and delegation. Skip intake for maintenance and quality-of-life work. Respect a game's established art direction and rule variants.

Use the [pinned game-development collection](https://github.com/gamedev-skills/awesome-gamedev-agent-skills/tree/2edd54a2af7234030770e862b155057df79988be) as a reference. If `references/gamedev-skills.zip` is installed, read the same paths under its `gamedev-skills/` directory. Start with `router/SKILL.md` and use the relevant engine and discipline guides. For interaction changes read `skills/disciplines/game-feel/SKILL.md` and `skills/disciplines/audio-design/SKILL.md`.

If given footage, inspect the decision before, during and after the player's input. Record the cues, timing, cancellation and confirmation. Carry those behaviors into the game's own art direction. Keep private recordings out of distributed files.

## Show the board and the next decision

- Start with an upright, readable overhead view of the playable surface. Include the relevant expansion boards, row and trackers. Offer a true straight-down reset, a slightly tilted view, whole table and personal area. Fit against the actual space left by controls at each viewport. Keep islands, player trays, room decor and avatars from shrinking the main decision area.
- Pan by dragging from the initial zoom. Anchor wheel zoom and pinch at the pointer or finger midpoint. Suppress taps after gestures, capture loss and cancellation. Keep tap targets and keyboard alternatives for moving, focusing and resetting the camera. Restore the prior view after temporary inspection.
- Show the current player and one short instruction. Make physical targets interactive. Highlight affordable and legal moves, show costs and outcomes, and keep secondary actions available in context. Replace one button per quantity with a bounded selector, reversible on-board preview, before and after totals and one confirmation. Enumerate every server-legal combination. Make skipping, resetting, and committing zero distinct when the rules require it.
- Give each legal action its own small, recognizable mark on the piece. Show both when two actions apply. Pair subtle, steady light with distinct shapes and accessible text. Keep the printed cost, reward and ownership visible as the camera moves. Give each met objective requirement a check, show exact counts on hover, focus or tap, and emphasize the whole objective only when it qualifies. Derive all marks from the viewer’s filtered state and the game’s own rules. Keep personal progress visible between turns and remove unavailable actions immediately.
- Keep a timed turn’s remaining time beside the prompt in every camera view. Use the server deadline and reserve space so targets stay still. In untimed practice show elapsed time. For races, keep the winning time, the viewer’s own time and the gap readable through the next turn and reconnect. Explain near misses using the game’s actual cutoff. Keep other attempts private. Test both sides of the cutoff, long names, touch targets, and short phone screens in both orientations.
- Offer hover or focus previews, tap or click to pin, and a reliable return. Provide a roomy hand reader. Opponent areas, observer views, animations, accessibility text and replay must contain public information only. Drop private meshes, pending choices and cached previews on session or seat changes, including at an unchanged revision.
- Teach on the working 3D board with sample pieces. Guide one meaningful turn from intent to result. Highlight a real object that can be tapped, allow back, skip, language selection where supported, exit and restart. Preserve actual play, spending, scores, timers and the camera. Make it clear when a multiplayer match continues. Restore the latest live state on exit.

## Make pieces feel physical

Use Blender for solid pieces with the correct scale, thickness, beveled edges, contact surfaces and restrained material variation. Keep editable sources and reproducible export code. For the web, favor Three.js with reusable glTF geometry, efficient instances and appropriate TSL materials. Keep printed faces aligned and readable. Test the top view and an oblique view. Avoid embedding hidden faces in public scene state. Only use cosmetic motion for presentation. The server decides the outcome.

Use lift, travel and contact cues to explain a move. Time quiet, original, optional sounds to actual contact. Provide motion and sound controls and retain a playable fallback. Respect muted sound and opt-in microphones. Load characters by player identity and preserve duplicates across seat changes. Favor original silhouettes with distinct expressions and costumes.

## Keep the room responsive

When adding a character, carry the same ID from the shared picker to the server, the in-game seat and any offline builds. In this project use `public/foyer/cast.js`. Keep the original IDs stable. Model the silhouette, eyes, paws and costume as coherent parts. Check the blink height, wave, shadows and portrait crop. Leave headroom for antlers, ears and hats at all occupied seats. Load only the visible guests, reuse geometry for duplicates and let late downloads finish without replacing a newer selection.

Use one renderer per active surface. Stop idle redraws for a stationary reduced-motion table and refresh on input, layout, asset load and state changes. Keep a light entry path for slower graphics and test the real fallback. Run expensive checks one at a time when the computer is shared.

## Verify before delivery

Use the [playtest guide](references/playtest.md). Check the real user flow at the smallest and largest supported seats and inspect screenshots. Separate heavy graphics sessions when sharing a machine. Keep game changes scoped and avoid deployment unless the user requests it. A main-branch deploy restarts the current Pencils Down server and loses active in-memory rooms. Respect any requested play window.
