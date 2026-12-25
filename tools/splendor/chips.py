"""Run in Blender 4.3+ with blender -b -t 6 -P tools/splendor/chips.py.
Supply a destination folder after -- to change the default output directory.
"""
import os
import sys
from pathlib import Path
import bpy
from math import pi, cos, sin

dest = Path(sys.argv[sys.argv.index('--') + 1] if '--' in sys.argv
            else 'shared/splendor/public/art').resolve()
dest.mkdir(exist_ok=True, parents=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = 'CYCLES'
scene.cycles.samples = int(os.getenv('SAMPLES', '72'))
scene.cycles.use_denoising = False
scene.cycles.max_bounces = 16
scene.cycles.transmission_bounces = 12
scene.cycles.glossy_bounces = 8
scene.cycles.sample_clamp_indirect = 18
scene.render.film_transparent = True
scene.render.resolution_percentage = 100
scene.render.resolution_x = scene.render.resolution_y = 360
scene.render.image_settings.file_format = 'WEBP'
scene.render.image_settings.color_mode = 'RGBA'
scene.render.image_settings.quality = 94
scene.view_settings.view_transform = 'AgX'
scene.view_settings.look = 'AgX - Medium High Contrast'
scene.world = bpy.data.worlds.new('Workshop')
scene.world.use_nodes = True
world = scene.world.node_tree
env = world.nodes.new('ShaderNodeTexEnvironment')
env.image = bpy.data.images.load(str(Path(bpy.utils.system_resource('DATAFILES', path='studiolights/world')) / 'studio.exr'))
world.links.new(env.outputs[0], world.nodes['Background'].inputs[0])
world.nodes['Background'].inputs[1].default_value = .65


def face_origin(obj):
    obj.rotation_euler = (-obj.location).to_track_quat('-Z','Y').to_euler()


bpy.ops.object.camera_add(location=(0,-4.6,10))
cam = scene.camera = bpy.context.object
cam.data.type = 'ORTHO'
cam.data.ortho_scale = 2.17
face_origin(cam)
for loc, power, width, height, color in [
        ((-3,-2,4), 430, 3, 1, (1,.83,.62)), ((3,2,3), 520, 1, 3, (.7,.86,1)),
        ((-1,3,1), 195, 2,.27,(1,1,.94)), ((2,-3,1), 100,.3,2,(1,.72,.42))]:
    bpy.ops.object.light_add(type='AREA', location=loc)
    lamp = bpy.context.object
    lamp.data.energy, lamp.data.shape = power, 'RECTANGLE'
    lamp.data.size, lamp.data.size_y = width, height
    lamp.data.color = color
    face_origin(lamp)


def finish(label, color, metal, roughness, glass=0):
    mat = bpy.data.materials.new(label)
    mat.use_nodes = True
    shader = mat.node_tree.nodes.get('Principled BSDF')
    for key, value in [('Base Color', (*color,1)), ('Metallic',metal),
                       ('Roughness',roughness), ('Transmission Weight',glass),
                       ('IOR',1.78), ('Coat Weight',.17)]:
        shader.inputs[key].default_value = value
    return mat


gold = finish('Brass', (.82,.45,.14), .93, .21)
pale = finish('Polished gold', (.98,.69,.29), .94, .18)
patina = finish('Antique bronze', (.22,.095,.03), .9, .39)
enamel = finish('Blue black enamel', (.009,.017,.024), .48, .29)


def dress(mat, bevel=0):
    obj = bpy.context.object
    obj.data.materials.append(mat)
    if bevel:
        edge = obj.modifiers.new('Bevel','BEVEL')
        edge.width, edge.segments = bevel, 3
        obj.modifiers.new('Face normals','WEIGHTED_NORMAL')
    return obj


def disc(r, z, depth, mat):
    bpy.ops.mesh.primitive_cylinder_add(vertices=128, radius=r, depth=depth, location=(0,0,z))
    dress(mat,.009)


def wire(r, z, width, mat):
    bpy.ops.mesh.primitive_torus_add(major_segments=128, minor_segments=12,
        major_radius=r, minor_radius=width, location=(0,0,z))
    dress(mat)
    bpy.ops.object.shade_smooth()


def mesh(label, verts, faces, mat, bevel=0):
    data = bpy.data.meshes.new(label)
    data.from_pydata(verts,[],faces)
    obj = bpy.data.objects.new(label,data)
    scene.collection.objects.link(obj)
    bpy.context.view_layer.objects.active = obj
    return dress(mat,bevel)


# Machined edge, concentric mouldings and alternating compass points.
disc(.994,-.127,.118,patina)
disc(.996,-.052,.045,gold)
disc(.958,-.031,.048,enamel)
for r,z,w,m in [(.975,-.031,.019,pale),(.92,-.005,.009,gold),
                (.764,0,.009,gold),(.696,-.008,.033,patina),(.702,.01,.014,pale)]:
    wire(r,z,w,m)
for i in range(96):
    a = i*pi/48
    x,y = cos(a),sin(a)
    bpy.ops.mesh.primitive_cube_add(size=1,location=(.993*x,.993*y,-.124))
    obj = dress(gold)
    obj.scale = (.018,.026,.097)
    obj.rotation_euler.z = a
    if i%2:
        continue
    length = .067 if i%6==0 else .038
    width = length*.65
    pattern = [(.84+length,0),(.84,width),(.84-length,0),(.84,-width)]
    mesh('Inlay', [(u*x-v*y,u*y+v*x,0) for u,v in pattern]+[(.84*x,.84*y,.021)],
         [(j,(j+1)%4,4) for j in range(4)], pale if i%6==0 else gold)

def jewel(name, color, n, sx, sy, rotation, metal):
    # The same outline drives the girdle, the kite facets and their bezel.
    def ring(r,z,offset=0):
        result=[]
        for j in range(n):
            a = rotation+(j+offset)*2*pi/n
            result.append((r*sx*cos(a),r*sy*sin(a),z))
        return result
    def lathe(profile, mat, split=False):
        verts = sum([ring(*level) for level in profile],[])
        faces = [list(reversed(range(n)))]
        for i in range(len(profile)-1):
            for j in range(n):
                a,b = n*i+j, n*i+(j+1)%n
                if split:
                    if i%2:
                        faces.extend([(a,b,b+n),(a,b+n,a+n)])
                    else:
                        faces.extend([(a,b,a+n),(b,b+n,a+n)])
                else:
                    faces.append((a,b,b+n,a+n))
        faces.append(list(range(len(verts)-n,len(verts))))
        return mesh(name,verts,faces,mat,.001 if split else .008)
    holder = lathe([(.58,-.01),(.705,.045),(.705,.084),(.662,.105),(.625,.085)],pale)
    crystal = finish(name,color,metal,.081,.56 if metal < .4 else .08)
    stone = lathe([(.08,.086),(.46,.108,.5),(.646,.128),(.645,.15),
                   (.514,.253,.5),(.285,.315)],crystal,True)
    # Different backing foils under the cut faces let the facets read at icon size.
    for scale in [.09,.26,.5,.8,1.28]:
        tint = tuple(c*scale for c in color)
        stone.data.materials.append(finish('Tint',tint,.46,.09,.32))
    for i, poly in enumerate(stone.data.polygons):
        if i > 4*n:
            poly.material_index = 1 + ((13*i + i//3 + i//5) % 5)
    stone.data.polygons[-1].material_index = 4
    trim = finish(name+' rim',color,.33,.21)
    wire(.947,-.012,.023,trim)
    rim = bpy.context.object
    scene.render.filepath = str(dest / (name+'.webp'))
    bpy.ops.render.render(write_still=True)
    for obj in (holder, stone, rim):
        bpy.data.objects.remove(obj,do_unlink=True)


if not os.environ.get('GOLD_ONLY'):
    jewel('ruby', (.86,.007,.04), 12,.89,1.04,0,.23)
    jewel('sapphire', (.012,.15,.96), 6,1.02,1.03,pi/2,.21)
    jewel('emerald', (.012,.71,.32), 8,.98,1.07,pi/8,.22)
    jewel('diamond', (.81,.95,1), 16,1,1,0,.1)
    jewel('onyx', (.03,.027,.044), 5,1.04,1.04,pi/2,.73)

# Gold florin with a high-relief sunburst die and hand-hammered field.
field = finish('Hammered gold',(.86,.435,.048),.965,.315)
bright = finish('Fine gold',(.96,.585,.075),.96,.21)
nodes = field.node_tree.nodes
noise = nodes.new('ShaderNodeTexNoise')
noise.inputs['Scale'].default_value = 105
noise.inputs['Detail'].default_value = 3
bump = nodes.new('ShaderNodeBump')
bump.inputs['Strength'].default_value = .3
bump.inputs['Distance'].default_value = .004
links = field.node_tree.links
links.new(noise.outputs['Fac'], bump.inputs['Height'])
links.new(bump.outputs['Normal'], nodes.get('Principled BSDF').inputs['Normal'])
disc(.945,-.013,.02,field)
disc(.7,.012,.055,field)
wire(.949,-.004,.025,bright)
wire(.728,.028,.022,bright)
wire(.66,.039,.012,pale)
wire(.235,.071,.032,bright)
disc(.224,.062,.062,bright)
for j in range(36):
    a=j*pi/18
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2,radius=.022,location=(.607*cos(a),.607*sin(a),.046))
    dress(pale)
for j in range(16):
    a = j*pi/8
    x,y = cos(a),sin(a)
    length = .571 if j%2==0 else .398
    outline=[(length,0),(.24,.055),(.145,0),(.24,-.055),(.269,0)]
    mesh('Sun',[(u*x-v*y,u*y+v*x,.045 if k<4 else .138) for k,(u,v) in enumerate(outline)],
         [(k,(k+1)%4,4) for k in range(4)],bright,.004)
bpy.ops.mesh.primitive_uv_sphere_add(segments=64,ring_count=24,radius=.208,location=(0,0,.076))
dress(bright).scale.z=.45
bpy.ops.object.shade_smooth()
scene.render.filepath = str(dest / 'gold.webp')
bpy.ops.render.render(write_still=True)
