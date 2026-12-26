# Working on Pencils Down games

Start with MODULES.md and inspect the target game, its own branch and outstanding work. Keep the changes isolated to that game. Leave deployment separate from development unless the user requests it.

For game development, use the [gamedev-skills collection](https://github.com/gamedev-skills/awesome-gamedev-agent-skills/tree/2edd54a2af7234030770e862b155057df79988be). When the user's Lantern Table skill is available, use its bundled copy. Otherwise read the [router](https://github.com/gamedev-skills/awesome-gamedev-agent-skills/blob/2edd54a2af7234030770e862b155057df79988be/router/SKILL.md) and the relevant guides at the same revision. Read game-feel and audio-design for interaction work. Use the guide for the actual engine and test what you build. Treat third-party examples as references.

For new 3D board games follow [Lantern Table](rooms/lantern-bay/TABLETOP.md). Reuse the seats, spatial voice, character gestures, camera and feedback. Change the rules, board, pieces and themed set. Preserve deliberately stylized art and the original 2D games. The 3D standard applies only to 3D presentations. Keep spectator mode out of scope until requested.

Derive allowed player counts from each game's rules. Use a fixed count or a range within 1–20 in its own table.json. Configure the table and avatar reactions per game. Use the same seat for voice, effects, pieces and ownership. Keep room size fixed after creation. Test the smallest and largest layouts, a guest joining, and local reduced motion. Never reveal private information through an effect.
