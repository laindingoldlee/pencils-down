"""Build the Dune table fittings and the editable print proofs.

blender -b --factory-startup -t 2 --python-exit-code 1 --python make_atelier.py

One modelling unit is one centimetre, matching the existing Dune-Pieces library.
Only blank forms are exported. At play time, the seat's filtered view determines
which print goes on each form. The Blender proof uses artwork already in the repo.
"""
import base64
import json
import math
import tempfile
from pathlib import Path

import bpy
import bmesh
from mathutils import Vector


HERE = Path(__file__).resolve().parent
ART = HERE.parent / 'build'
PUBLIC = HERE.parents[3] / 'games' / 'dune' / 'public'
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version = 0
library = bpy.context.scene
library.name = "01 · Table fittings"


def collection(scene, title):
    c = bpy.data.collections.new(title)
    scene.collection.children.link(c)
    return c


forms = collection(library, "Machined forms · exported")
blanks = {}


def srgb(code):
    def linear(n):
        f = n / 255
        return f / 12.92 if f <= .04045 else ((f + .055) / 1.055) ** 2.4
    return tuple(linear(c) for c in bytes.fromhex(code)) + (1.,)


# Profile strips carry their own finish. The second UV channel doubles as
# the roughness and metalness pair. Inverting V here accounts for glTF UVs.
patina = {
    #                            rough, metal
    'shadow': ('151617', .81, .05),
    'ebony':  ('342820', .48, .09),
    'walnut': ('6b422b', .39, .08),
    'bronze': ('98663e', .41, .51),
    'brass':  ('d6a35b', .33, .49),
    'gold':   ('ffda90', .27, .41),
    'steel':  ('4d646d', .37, .41),
    'blue':   ('273740', .41, .26),
    'slate':  ('16242d', .60, .20),
    'felt':   ('25343b', .92, .01),
    'shade':  ('111e24', .80, .02),
    'lilac':  ('694b75', .50, .17),
    'velvet': ('33263e', .89, .02),
    'shadowV':('201727', .86, .03),
    'jade':   ('1b4e38', .35, .18),
    'emerald':('387548', .40, .16),
    'pine':   ('112b1e', .63, .04),
    'paper':  ('dfd0b8', .83, .00),
    'white':  ('ffffff', .77, .00)
}


def preview_shader():
    mat = bpy.data.materials.new('Metalwork · pigment and polish')
    mat.use_nodes = True
    n, connect = mat.node_tree.nodes, mat.node_tree.links.new
    p = n.get('Principled BSDF')
    ink = n.new('ShaderNodeVertexColor')
    ink.layer_name = 'Pigment'
    ink.location = (-640, 370)
    connect(ink.outputs[0], p.inputs['Base Color'])
    finish = n.new('ShaderNodeUVMap')
    finish.uv_map = 'Finish'
    finish.location = (-920, 130)
    channels = n.new('ShaderNodeSeparateXYZ')
    channels.location = (-665, 130)
    connect(finish.outputs[0], channels.inputs[0])
    connect(channels.outputs[0], p.inputs['Roughness'])
    inv = n.new('ShaderNodeMath')
    inv.operation = 'SUBTRACT'
    inv.location = (-430, 70)
    inv.inputs[0].default_value = 1.
    connect(channels.outputs[1], inv.inputs[1])
    connect(inv.outputs[0], p.inputs['Metallic'])
    return mat


alloy = preview_shader()


def outline(w, d, radius, steps=3):
    """Counterclockwise silhouette, starting at the right edge."""
    x, y = .5 * w - radius, .5 * d - radius
    points = []
    for k, (cx, cy) in enumerate([(x, y), (-x, y), (-x, -y), (x, -y)]):
        for i in range(steps + 1):
            a = math.pi * .5 * (i / steps + k)
            points.append((cx + radius * math.cos(a), cy + radius * math.sin(a)))
    return points


def circle(r, divisions=72):
    return [(r * math.cos(i * math.tau / divisions),
             r * math.sin(i * math.tau / divisions)) for i in range(divisions)]


class Form:
    """A cross section swept along closed contours, or an open printed face."""

    def __init__(self, name, width, depth, height):
        self.name = name
        self.size = (width, depth, height)
        self.vertices, self.faces, self.strips = [], [], []

    def face(self, loop, finish):
        self.faces.append(loop)
        self.strips.append(finish)

    def profile(self, levels, x=0, y=0):
        last = None
        for contour, z, finish in levels:
            ring = list(range(len(self.vertices), len(self.vertices) + len(contour)))
            self.vertices.extend((u+x, v+y, z) for u, v in contour)
            if last is None:
                self.face(ring[::-1], finish)
            else:
                assert len(last) == len(ring)
                for i in range(len(ring)):
                    tone = finish(i) if callable(finish) else finish
                    self.face([last[i-1], last[i], ring[i], ring[i-1]], tone)
            last = ring
        self.face(last, finish)

    def press(self, width, depth, radius, levels, x=0, y=0, steps=3):
        self.profile([(outline(width - 2*inset, depth - 2*inset,
                               max(.015, radius-inset), steps), z, color)
                      for inset, z, color in levels], x, y)
        return self

    def build(self, where, foil=False):
        mesh = bpy.data.meshes.new(self.name)
        mesh.from_pydata(self.vertices, [], self.faces)
        assert not mesh.validate(), self.name
        mesh.update()
        if not foil:
            check = bmesh.new()
            check.from_mesh(mesh)
            assert all(e.is_manifold and e.is_contiguous for e in check.edges), self.name
            assert all(f.calc_area() > 1e-9 for f in check.faces), self.name
            check.free()
        uv = mesh.uv_layers.new(name='Print')
        finish = mesh.uv_layers.new(name='Finish') if not foil else None
        pigment = mesh.color_attributes.new(name='Pigment', type='BYTE_COLOR', domain='CORNER') if not foil else None
        w, d, h = self.size
        for polygon, strip in zip(mesh.polygons, self.strips):
            color, rough, metal = patina[strip]
            rgba = srgb(color)
            for i in polygon.loop_indices:
                x, y, z = mesh.vertices[mesh.loops[i].vertex_index].co
                # U runs left to right on the face. A deck's V is its height
                # so the shader can draw individual sheets around all sides.
                uv.data[i].uv = (.5+x/w, 1-z/h if self.name == 'CardCore' else .5+y/d)
                if not foil:
                    pigment.data[i].color = rgba
                    finish.data[i].uv = (rough, 1-metal)
        if not foil:
            mesh.materials.append(alloy)
        ob = bpy.data.objects.new(self.name, mesh)
        forms.objects.link(ob)
        ob.location = where
        ob['span'] = list(self.size)
        ob['print'] = foil
        blanks[self.name] = ob
        return ob


def print_face(name, w, d, radius, where):
    foil = Form(name, w, d, 0)
    foil.vertices = [(x, y, 0) for x, y in outline(w, d, radius, 5)]
    foil.face(list(range(len(foil.vertices))), 'white')
    return foil.build(where, True)


# The board print is kept to its registered exact dimensions. The bevels and
# two flush brass lines sit outside it to preserve the existing space map.
Form('BoardBase', 105, 70, .535).press(106.10, 71.10, .91, [
    (.19, 0, 'shadow'), (.05, .066, 'ebony'), (0, .14, 'walnut'),
    (0, .19, 'bronze'), (.04, .215, 'gold'), (.04, .29, 'walnut'),
    (.02, .31, 'ebony'), (.02, .39, 'ebony'), (.055, .435, 'brass'),
    (.115, .48, 'gold'), (.19, .50, 'brass'), (.22, .48, 'bronze'),
    (.35, .48, 'ebony'), (.425, .525, 'brass'), (.48, .535, 'gold'),
    (.50, .535, 'shadow')
]).build((0, 0, 0))
print_face('BoardFace', 105, 70, .31, (0, 0, .55))

# The brass welt and dark recesses remain visible between adjacent tiles.
Form('TechCore', 14, 9.06, .36).press(14, 9.06, .50, [
    (.115, 0, 'pine'), (.052, .028, 'jade'), (.008, .079, 'emerald'),
    (0, .11, 'jade'), (0, .14, 'pine'), (.012, .155, 'bronze'),
    (.012, .198, 'brass'), (0, .21, 'gold'), (0, .27, 'jade'),
    (.018, .299, 'emerald'), (.06, .337, 'brass'),
    (.09, .35, 'gold'), (.14, .36, 'pine')
], steps=4).build((35, -10, .55))
print_face('TechFace', 13.75, 8.81, .365, (35, -10, .369+.55))

Form('LeaderCore', 14, 9.78, .235).press(14, 9.78, .46, [
    (.09, 0, 'shadow'), (.03, .024, 'bronze'), (0, .06, 'brass'),
    (0, .145, 'slate'), (.018, .178, 'blue'), (.065, .219, 'gold'),
    (.13, .235, 'bronze')
]).build((35, 1, .55))
print_face('LeaderFace', 13.81, 9.59, .365, (35, 1, .794))

# Deck height is scaled by the number of cards. Round the full edge, not just
# the face, so the block cannot poke through the corner of the top card.
Form('CardCore', 9.65, 13.52, 1).press(9.65, 13.52, .38, [
    (.025, 0, 'paper'), (0, .025, 'paper'), (0, .975, 'paper'), (.025, 1, 'paper')
]).build((35, 16, .55))
print_face('CardFace', 9.65, 13.52, .38, (35, 16, 1.56))

Form('RivalTray', 12.1, 15.1, .544).press(12.75, 15.75, .70, [
    (.145, 0, 'shadow'), (0, .19, 'blue'), (0, .40, 'slate'),
    (.085, .55, 'bronze'), (.125, .59, 'gold'), (.19, .59, 'brass'),
    (.30, .54, 'shade'), (.45, .54, 'felt')
], steps=2).build((62, -14, 0))

# Concentric recessed wells keep the tokens at the original .384 cm height.
bowl = Form('Well', 8.56, 8.56, .715)
bowl.profile([(circle(r), z, c) for r, z, c in [
    (3.52, 0, 'shadow'), (3.67, .06, 'bronze'), (3.72, .13, 'brass'),
    (3.73, .17, 'steel'), (3.87, .21, 'slate'), (4.19, .45, 'blue'),
    (4.275, .55, 'bronze'), (4.28, .60, 'brass'), (4.24, .666, 'gold'),
    (4.19, .704, 'brass'), (4.105, .715, lambda i: 'bronze' if i%3==1 else 'gold'),
    (4.035, .71, 'brass'), (3.956, .67, 'bronze'), (3.915, .616, 'blue'),
    (3.872, .48, 'slate'), (3.78, .409, 'shade'), (3.71, .38, 'shade'),
    (3.55, .38, 'felt'), (3.51, .38, 'bronze'), (3.46, .38, 'felt')
]])
bowl.build((62, 3.5, 0))


def rack(name, w, d, tint, lining, cut, slots, along_x, where):
    tray = Form(name, w, d, .16)
    tray.press(w, d, .54, [
        (.12, 0, 'shadow'), (.025, .05, tint), (0, .14, tint),
        (.022, .216, 'bronze'), (.08, .264, 'brass'), (.139, .264, 'gold'),
        (.18, .216, tint), (.26, .16, cut), (.45, .16, lining)
    ])
    # A shallow bridge at each pocket boundary and a glint at its ends.
    for p in slots:
        x, y = (p, 0) if along_x else (0, p)
        bw, bd = (.155, d-.98) if along_x else (w-.98, .155)
        tray.press(bw, bd, .07, [(0, .16, cut), (0, .20, tint),
                                (.04, .247, tint)], x, y, 1)
        for sign in (-1, 1):
            px, py = (p, sign*(d/2-.87)) if along_x else (sign*(w/2-.87), p)
            tray.profile([(circle(.123, 8), .16, 'bronze'), (circle(.125, 8), .241, 'brass'),
                          (circle(.076, 8), .281, 'gold')], px, py)
    tray.build(where)


market = [-43, -32, -21.2, -10.6, 0, 10.6, 21.2, 32, 42.7, 53.4]
rack('MarketTray', 107, 14.8, 'blue', 'felt', 'shade',
     [(a+b)/2-5.25 for a, b in zip(market, market[1:])], True, (5.25, 44.4, 0))
rack('LabTray', 10.8, 58, 'lilac', 'velvet', 'shadowV',
     [-14.5, 0, 14.5], False, (-62, 4.25, 0))

# No linked scans, private designs or gameplay state are present in the GLB.
for ob in forms.objects:
    ob.select_set(True)
bpy.context.view_layer.objects.active = blanks['BoardBase']
bpy.ops.export_scene.gltf(
    filepath=str(PUBLIC / 'atelier.glb'), export_format='GLB', use_selection=True,
    export_materials='NONE', export_vertex_color='ACTIVE',
    export_active_vertex_color_when_no_material=True, export_texcoords=True,
    export_normals=True, export_extras=True, export_cameras=False, export_lights=False,
    export_yup=True, export_animations=False)
bpy.ops.object.select_all(action='DESELECT')


def aim(ob, target):
    ob.rotation_euler = (Vector(target) - ob.location).to_track_quat('-Z', 'Y').to_euler()


def studio(scene, location, target, size):
    scene.unit_settings.system = 'METRIC'
    scene.unit_settings.scale_length = .01
    scene.unit_settings.length_unit = 'MILLIMETERS'
    scene.render.engine = 'CYCLES'
    scene.cycles.device = 'CPU'
    scene.cycles.samples = 16
    scene.cycles.max_bounces = 3
    scene.render.resolution_percentage = 100
    scene.render.resolution_x, scene.render.resolution_y = size
    scene.view_settings.view_transform = 'AgX'
    scene.view_settings.look = 'AgX - Medium High Contrast'
    scene.world = bpy.data.worlds.new('Vault · skylight')
    scene.world.use_nodes = True
    fill = scene.world.node_tree.nodes.get('Background')
    fill.inputs[0].default_value = (.46, .54, .62, 1.)
    fill.inputs[1].default_value = .43
    booth = collection(scene, 'Polish check · studio')
    for name, xyz, power, spread, rgb in [
            ('Key', (-24, -25, 48), 28600, 25, (1., .93, .82)),
            ('Rim', (19, 26, 29), 16900, 18, (.79, .91, 1.))]:
        lamp = bpy.data.lights.new(name, 'AREA')
        lamp.shape, lamp.energy, lamp.size, lamp.color = 'DISK', power, spread, rgb
        ob = bpy.data.objects.new(name, lamp)
        booth.objects.link(ob)
        ob.location = xyz
        aim(ob, (0, 0, 0))
    data = bpy.data.cameras.new('Inspection')
    data.lens, data.clip_start, data.clip_end = 50, .01, 650
    camera = bpy.data.objects.new('Inspection', data)
    booth.objects.link(camera)
    camera.location = location
    aim(camera, target)
    scene.camera = camera


def printed(label, path):
    mat = bpy.data.materials.new(label)
    mat.use_nodes = True
    tex = mat.node_tree.nodes.new('ShaderNodeTexImage')
    tex.image = bpy.data.images.load(str(path), check_existing=True)
    tex.image.pack()
    tex.location = (-620, 230)
    bsdf = mat.node_tree.nodes.get('Principled BSDF')
    mat.node_tree.links.new(tex.outputs[0], bsdf.inputs['Base Color'])
    bsdf.inputs['Roughness'].default_value = .69
    return mat


def copy_form(name, title, group, location, angle=0, label=None):
    ob = bpy.data.objects.new(title, blanks[name].data)
    group.objects.link(ob)
    ob.location = location
    ob.rotation_euler.z = angle
    if label:
        ob.material_slots[0].link = 'OBJECT'
        ob.material_slots[0].material = label
    return ob


studio(library, (0, -96, 198), (0, 8, 0), (1760, 1250))
proof = bpy.data.scenes.new('02 · Ix printing table')
studio(proof, (6, -42, 66), (0, 0, 1), (1440, 936))
stack = collection(proof, 'Three six-tile stacks · linked dies')
sample = collection(proof, 'Face-up proofs · all 18 designs')
cards = json.loads((ART / 'cards.json').read_text(encoding='utf8'))
tech = [k for k, c in cards.items() if c['deck'] == 'tech']
assert len(tech) == 18
with tempfile.TemporaryDirectory(dir=HERE) as folder:
    def ink(id_):
        path = Path(folder) / (id_+'.webp')
        path.write_bytes(base64.b64decode(cards[id_]['img'].split(',')[1]))
        return printed(cards[id_]['title'], path)

    inks = [ink(k) for k in tech]
    blanks['TechFace'].data.materials.append(inks[0])
    blanks['LeaderFace'].data.materials.append(ink(next(k for k, c in cards.items() if c['deck'] == 'leader')))
    blanks['CardFace'].data.materials.append(ink('immortality-reserve-reclaimed-forces'))
    blanks['BoardFace'].data.materials.append(printed('Board · both expansions', ART / 'both.webp'))
    for i, label in enumerate(inks):
        title = cards[tech[i]]['title']
        x, y = ((i // 6)-1)*15.2, 5.2
        spin = .016 * math.sin(i*2.19)
        copy_form('TechCore', 'Layer · '+title, stack, (x, y, .37*(i%6)), spin)
        copy_form('TechFace', 'Ix · '+title, stack, (x, y, .37*(i%6)+.369), spin, label)
        # Extra impressions show every design in one view outside the camera.
        x, y = ((i%6)-2.5)*14.8, 35-(i//6)*10
        copy_form('TechCore', 'Blank · '+title, sample, (x, y+10, 0))
        copy_form('TechFace', 'Proof · '+title, sample, (x, y+10, .369), 0, label)
    back = printed('Ix · reverse', PUBLIC / 'backs' / 'tech.jpeg')
    for i, label in enumerate((inks[7], back, inks[14])):
        x, y, rot = (i-1)*15.5, -5.9, (.075, -.04, -.13)[i]
        copy_form('TechCore', 'Inspect edge', stack, (x, y, 0), rot)
        copy_form('TechFace', 'Inspect surface', stack, (x, y, .369), rot, label)
    copy_form('BoardBase', 'Ebonite stand', stack, (0, 0, -.535))
    bpy.context.window.scene = proof
    for area in bpy.context.screen.areas:
        if area.type == 'VIEW_3D':
            area.spaces.active.region_3d.view_perspective = 'CAMERA'
            area.spaces.active.shading.color_type = 'MATERIAL'
            area.spaces.active.overlay.show_overlays = False
    bpy.ops.wm.save_as_mainfile(filepath=str(HERE / 'Dune-Atelier.blend'), compress=True)
