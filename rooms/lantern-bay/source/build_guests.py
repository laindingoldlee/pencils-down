"""Regenerate the Lantern Table guest cast, using Blender's original two paint recipes.

From rooms/lantern-bay, run Blender in the background with --threads 1
--python-exit-code 1 --python source/build_guests.py -- art, then repeat for lamp.
Use -- art sprig to check one specific guest without replacing the group library.
"""
import bpy
import os
import sys
from pathlib import Path
from mathutils import Vector

HERE = Path(__file__).resolve().parent
ROOM = HERE.parent
PORTRAITS = ROOM.parent.parent / 'public' / 'foyer'
GUESTS = ('sprig', 'ember', 'sable', 'luma', 'skiff', 'miso')


def paint_portraits(roots):
    """Use the same vertex light as the lobby, viewed across the table."""
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.device = 'CPU'
    scene.cycles.samples = 6
    scene.cycles.use_denoising = False
    scene.render.threads_mode = 'FIXED'
    scene.render.threads = 1
    scene.render.film_transparent = True
    scene.render.resolution_x = scene.render.resolution_y = 320
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = 'WEBP'
    scene.render.image_settings.color_mode = 'RGBA'
    scene.render.image_settings.quality = 98
    scene.camera = camera = bpy.data.objects.new('Portrait', bpy.data.cameras.new('Portrait'))
    scene.collection.objects.link(camera)
    camera.data.type = 'ORTHO'
    camera.data.clip_end = 400
    for index, root in enumerate(roots):
        for other in roots:
            for part in other.children:
                part.hide_render = other != root
        height = {'luma': 34.4, 'sable': 33.2, 'ember': 33, 'sprig': 32.8}.get(root.name, 31.6)
        center = root.location + Vector((0, 0, height))
        camera.location = center + Vector((-9, -114, 4.75))
        camera.rotation_euler = (center - camera.location).to_track_quat('-Z', 'Y').to_euler()
        camera.data.ortho_scale = {'ember': 49.8, 'sprig': 48.5, 'sable': 46.7,
                                  'luma': 48.5, 'miso': 49, 'skiff': 43.2}[root.name]
        scene.render.filepath = str(PORTRAITS / (root.name + '.webp'))
        bpy.ops.render.render(write_still=True)
    for root in roots:
        for part in root.children:
            part.hide_render = False
    bpy.data.objects.remove(camera, do_unlink=True)


def build(mode, selected):
    if mode not in ('art','lamp') or set(selected).difference(GUESTS):
        raise ValueError('Specify art or lamp followed by optional guest names')
    os.chdir(ROOM)
    names = selected or GUESTS
    # Both libraries use the same modelling vocabulary. Their sampling,
    # tessellation and vertex channel layouts differ. The modelling functions
    # share the original globals so each primitive belongs to the correct rig.
    env = {'__name__': 'lantern_guests'}
    files = ['crew.py' if mode == 'art' else 'lamplight.py', 'grove_cast.py']
    if set(names).intersection(GUESTS[3:]):
        files.append('harbor_cast.py')
    for filename in files:
        source = HERE / filename
        exec(compile(source.read_text(encoding='utf-8'), str(source), 'exec'), env)
    for name in names:
        env[name]()
        assert {group for _, _, group in env['parts']} == {'Eyes','Body','Head','PawL','PawR'}
        env['bake'](name, True)
    if mode == 'art':
        paint_portraits(env['all_roots'])
    if not selected:
        # Preserve the original three-character assets and their source scenes.
        bpy.context.preferences.filepaths.save_version = 0
        bpy.data.orphans_purge(do_recursive=True)
        bpy.ops.wm.save_as_mainfile(filepath=str(HERE / ('Guests-' + mode + '.blend')),compress=True)
    print('Finished',mode,', '.join(names),flush=True)


if __name__ == '__main__':
    args=sys.argv[sys.argv.index('--')+1:]
    build(args[0],args[1:])
