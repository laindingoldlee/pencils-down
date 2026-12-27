# Lantern Bay Studio

Open bay/project.godot in Godot 4.8 and press F6 with room.tscn open, or press F5. The room is assembled at runtime in room.gd. Press U to compare Ultra and Cinema. Press P for the six close-ups, then Left or Right to change the subject. The wheel zooms the lens and H hides the controls. The imported GLBs and PNGs are ready for use. The tabletop works offline. See the [room guide](../README.md) for voice and free look.

## Building

With matching Godot 4.8 Windows x86-64 release templates installed, create an output folder next to bay and run the following from the room directory.

    godot --headless --path bay --import
    godot --headless --path bay --export-release "Windows Desktop" ../output/LanternBay.exe

Keep the PCK beside the EXE. Copy the licenses folder with any local build.

## Rendering

The project keeps Godot's GL Compatibility renderer. The first launch starts in Cinema. The five quality levels use numeric settings 0 through 4. The new build reads motion and FPS preferences from the older build on first use and saves its own settings in user://studio.cfg. Run the game with `-- --safe` to start on Balanced without constructing the lighting rig. The included Windows helper does this locally.

- **Cinema** adds three cutout fiber layers that follow the original animated meshes, knit and paper detail, projected harbor reflections, a ring of five reflected lamp highlights, warm spill, cool rim lighting and a separate depth-based film pass. The foreground playing area stays in focus. Reduce motion to stop the animated grain. The frame cap is 60 FPS.
- **Ultra** loads the detailed meshes on demand. The main window uses 4× MSAA, a maximum 1.5× linear resolution multiplier and 16× anisotropic filtering. Extra samples taper at 5.5 million internal pixels. The display never drops below native resolution in this preset. Rendering at 1080p uses a 2880 × 1620 internal target. The controls render separately. The inspector has a dedicated 912 × 960 target with 4× MSAA.
- **Shadows** use a 2048 × 2048 orthographic depth pass on visibility layer 2. Mesh instances under the animated pivots copy their motion. The shader looks for blockers and filters 20 taps across a disk whose radius increases with distance from the caster. High, Balanced and Low disable the depth pass and restore the earlier contact shading and models.
- **Ambient occlusion** combines 48 ray samples per vertex during asset generation with a runtime approximation of the blocked hemisphere on the chart and walnut. The runtime shader tracks the position and height of the moving pieces, cards and paws. These are object-space and analytic techniques. The game does not require screen-space AO or hardware ray tracing.
- **Materials** use painted colours, a key light, cool window light and warm fill. Reflections approximate the windows and lamps procedurally. The harbor outside the window is painted. The surrounding room uses instanced 3D furniture, walls, lamps, floor and ceiling. The close-up lens adds depth-dependent blur. The Cinema playing cameras soften distant scenery.
- **Motion** includes rising steam and small changes in lamp intensity. Reduced motion freezes both, along with idle character animation.

The lighting rig lives in bay/lamplight.gd and the shaders in bay/light. The photographic views live in bay/closeups.gd. Keep the visibility masks, the depth encoding range and the lamp transform paired when tuning the rig.

## Source art

The Blender 4.3 files in source are model libraries. LanternBay.blend holds the original models and Lamplight.blend holds the Ultra models. The assembled table, cameras, interaction logic, walnut shader and HUD are in Godot. The inn background is a generated image on a plane. The flags, hulls, chips, dice, crew and cup are meshes. The game uses centimeter-scale coordinates. The base meshes store baked lighting as vertex colors. Ultra meshes store occluded paint and use the alpha channel to identify surface types. The Godot shaders add the final lighting. The head, eyes and one paw per character use runtime pivots.

Only use the following rebuild commands when replacing your generated files. They overwrite existing exports. Run them from the room directory.

    blender --background --python-exit-code 1 --python source/crew.py
    blender --background --python-exit-code 1 --python source/lamplight.py
    python source/chart.py

The chart script uses Inkscape and the included Lora and DM Sans fonts. The editable SVGs are also included. The port coordinates in chart.py and room.gd must match.

## Checking a new pack

Use Godot with a working display. Pass absolute paths for both files below.

    godot --main-pack PATH_TO_LanternBay.pck --script PATH_TO_check_packed.gd --fixed-fps 24 --quit-after 140

    godot --main-pack PATH_TO_LanternBay.pck --script PATH_TO_check_ultra.gd --fixed-fps 15 --quit-after 150 -- --safe

Use an isolated test user profile for the checks and capture scripts because they change the saved graphics options. The first test loads the actual pack, checks the projected centers of the ports and cards across three window sizes, then runs a short sequence of mouse actions. The second test exercises the five presets, camera changes, close-ups, picking, animation, contact shading, shadow updates, undo, fullscreen and the fallback launch. The delivered Windows pack was checked with Godot on Linux using Mesa software rendering. Windows launch and hardware frame rates remain unverified.

## Reproducing the comparison

The scripts in source can run against the exported game data. For matching captures set the LANTERN_SHOTS environment variable to a fresh output directory for each run. Use a display of at least 1920 × 1080. The default output is the shots or motion directory under the game user folder.

    godot --main-pack PATH_TO_LanternBay.pck --script PATH_TO_showcase.gd --fixed-fps 24
    godot --main-pack PATH_TO_LanternBay.pck --script PATH_TO_motion.gd --fixed-fps 24

The first captures eight paired views with frozen poses and six square panorama faces without the screen-space vignette. The second records 156 numbered frames at 1280 × 720 for the silent preview. The fixed timestep is for capture only and provides no estimate of hardware performance.

## Additional web characters

The library includes a deer spirit, a dragon chef, a martial badger, an astronomer rabbit, an otter captain and an axolotl herbalist. Open `Guests-art.blend` for the web lobby or `Guests-lamp.blend` for the denser salon versions. Each figure has separate body, head, eyes and two paws, so the games can keep independent gaze and gesture pivots. Materials are baked into vertex colors. The standard version also supplies the portrait renders.

From `rooms/lantern-bay`, rebuild only these six guests using Blender 5.3 or a compatible version. This replaces the guest scenes and exports. The original crew is separate.

```sh
blender --background --factory-startup --threads 1 --python-exit-code 1 --python source/build_guests.py -- art
blender --background --factory-startup --threads 1 --python-exit-code 1 --python source/build_guests.py -- lamp
```

Append a guest ID to rebuild just its export. An individual run leaves the group scene intact. Keep the [cast registry](../../../public/foyer/cast.js) and the blink pivots in sync. From the repository root run `node --test test/characters.test.js` to check both mesh variants and the portraits.
