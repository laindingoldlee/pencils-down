# Avatars, feedback and room settings

Open the table preferences and try **Avatars → Preview on a companion**. The preview stays local and changes no rules. Under **Room**, try Tea with morning snow, Tavern with a fireplace and a storm, then Space at midnight. Look around the room to see the added props. The four themes dress the same Blender Watchroom with different materials, lighting, fittings and outdoor views. For a completely different building, supply a new modeled interior as described in [the table guide](TABLETOP.md).

## Give a game its own identity

Use the profile in the game's own folder. This example changes three sections of `table.json`. Merge them with the other game settings.

```json
{
  "avatar": {
    "personality": "curious",
    "accessory": "none",
    "clothing": "original",
    "height": 1.0,
    "size": 1.0,
    "idleRate": 1.0,
    "gaze": true,
    "aura": "none",
    "colors": true,
    "seats": {
      "1": {"clothing":"ruby", "accessory":"beret", "accent":"ff9166"},
      "2": {"clothing":"emerald", "accessory":"crown", "aura":"nature"}
    },
    "reactions": {"harvest":"reward", "duel":"attack"}
  },
  "environment": {
    "theme": "tea",
    "time": "morning",
    "light": "candles",
    "weather": "snow",
    "motion": true,
    "quality": "ultra"
  },
  "audio": {
    "acoustics": "wood",
    "duck": true,
    "voice": 1.0,
    "music": 0.6,
    "ambience": 0.35,
    "weather": 0.5,
    "pieces": 1.0,
    "avatars": 0.7,
    "ui": 0.8,
    "announcements": 0.8
  }
}
```

Character choice is shared. The outfit, ambient settings, effect intensity and all previews are local. A game can publish matching visual defaults to everyone. Seat overrides use zero-based canonical player seats, including the viewer. An override takes precedence over the common appearance. Calling `stage.atmosphere.apply()` after changing the profile refreshes the scene without restarting the rules.

| Avatar choice | Available values |
| --- | --- |
| Clothing | original, emerald, royal, ruby. Garments retain their original vertex lighting. |
| Accessory | none, beret, pin, crown |
| Personality | calm, curious, bold |
| Size, height, idleRate | Horizontal scale 0.8–1.1, vertical scale 0.8–1.1, idle rate 0.25–2 |
| Gaze | Turn toward a speaking friend or a moving component, then ease back. A muted friend receives no speaking animation. |
| Accent | Give each seat an RGB color, or use colors for a repeating five-color palette. Keep seat numbers and icons legible when colors repeat. |
| Aura | none or an effect name below. A small orbit around the active paw uses that effect's palette. |

## Connect an action to feedback

Use the recipient's authorized board view. For example, to celebrate a harvest on the third player's turn, this revision can include `"avatarEvents":{"2":"harvest"}`. The profile above maps harvest to reward. Remove the event on subsequent revisions. Put continuing states in `avatarEffects`, for example `"avatarEffects":{"2":"shield"}`. The stage suppresses one-shot events on initial state, restore and replay. Never signal a hidden choice through gestures, gaze, sound or the presence of an event.

| One-shot event | Response |
| --- | --- |
| turn, thinking, nod | Lean toward the board, raise a paw thoughtfully or nod |
| buy, reward, cheer | Gesture with magic, warm rays or confetti |
| attack, damage, loss | Cast an arc, recoil or lower the head |
| speaking, wave, urgent | Animate the mouth, wave or turn quickly |
| eliminated, disconnected, win | Become a stippled spirit, close eyes or celebrate |

Persistent status names include turn, shield, stunned, winner, thinking, urgent, eliminated and disconnected. Keep essential information in the game's UI even when the character is out of view. The speech animation uses activity detection without recognizing or recording words.

The [director](bay/tabletop/atmosphere/director.gd) accepts calls from any game adapter. Use a single trigger for each event. Do not fire both an adapter gesture and a matching board event. Call the following when the game accepts a visible change.

```gdscript
room.atmosphere.react(actor, "attack")
room.atmosphere.follow(piece, 0.85)
```

At the end of travel, play a short impact at the visible destination. The board's standard flight controller already triggers the material sound and an optional component effect.

```gdscript
room.atmosphere.play("ice", piece.global_position)
room.sfx.cue("land", piece.global_position, "stone")
```

[Effects](bay/tabletop/atmosphere/bursts.gd) include **fire** with rising embers, **ice** shards, **electricity** with branching strokes, **magic** rings, **nature** leaves, **water** splashes, **darkness** vortices, **divine** rays, **physical** debris and **celebration** confetti. These instanced geometry effects expire automatically. Reduced motion disables moving reactions, weather animation, lightning and bursts. Steady markers remain visible.

## Mix and sound

Each channel has its own gain from 0 to 1. Zero mutes a channel. Sliders use squared amplitude. The SFX switch leaves voice and music independent. The voice panel also supports muting individual friends. Ducking fades music down when a conversation or announcement starts, then releases it gradually. Dry, wood, stone and hall change reverb on spatial sounds without applying it to voice.

Choose a cue from pick, land, deny, roll, flip, slide, shuffle, impact or rustle. Material choices include wood, card, paper, metal, stone, glass, felt, dice, cloth and ceramic. The optional fourth argument chooses pieces, avatars, weather, ui or announcements. A denial uses the UI channel. The default [foley](bay/tabletop/atmosphere/foley.gd) builds original nonmusical contacts, ambience, precipitation and thunder. Contact playback varies pitch slightly.

Optional `audio.streams` keys include `music`, `ambience`, `weather`, `land:stone` and `notice:win`. Set each value to a locally packaged WAV, OGG or MP3 under `res://`. Use supplied or licensed material. Set the import loop flag for long-running tracks. Keep stream paths in trusted project data. No music or narration ships in the example. The game can call `room.sfx.announce("win")` when a matching announcement exists.

## Rendering budget

| Quality | MSAA | Max bursts | Exterior particles | Main adjustments |
| --- | --- | --- | --- | --- |
| Low | Off | 3 | 104 | Simpler finish, shelves omitted, shadows off |
| Medium | 2× | 5 | 240 | Key shadow and analytic varnish highlights |
| High | 4× | 8 | 550 | Detailed garments, wood pores, contact shading and dust |
| Ultra | 4× | 12 | 1,040 | Higher mesh detail bias and denser, faster-updating environmental effects |

The Compatibility renderer uses modeled reflections and authored contact shading. These profiles do not require hardware ray tracing. Measure frame times on the target hardware before deciding a default. Time choices are morning, noon, sunset and midnight. Lighting choices are lanterns, candles, fireplace and sunlight. Weather choices are clear, rain, storm, snow and fog. Use the motion switch to quiet the room independently of character reactions.

## Verify

Run from the room directory after importing the project.

```sh
godot --headless --path bay --script "$PWD/tests/atmosphere.gd"
```

The test checks reactions, outfits, gaze, event timing, all effect families, sound generation, bus routing, voice ducking, room presets, reduced motion and cleanup. The dummy audio driver verifies routing and data. Listen on headphones and speakers to assess balance. Inspect the same seated and side views at minimum and maximum supported player counts.
