"""Run blender -b -P tools/splendor/cards.py from the project root.
Artwork in prints/ supplies the ink. Browser text sits over the renders so the
exact values, focus rings and Chinese/English labels stay sharp when enlarged.
"""
from pathlib import Path
from math import sin, cos, pi
import bpy

ROOT = Path(__file__).resolve().parent
OUT = ROOT.parents[1] / 'public/games/splendor/art'
OUT.mkdir(parents=True, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
s = bpy.context.scene
s.render.engine = 'CYCLES'
s.cycles.samples = 12
s.cycles.use_denoising = False
s.cycles.max_bounces = 3
s.cycles.use_adaptive_sampling = True
s.render.resolution_percentage = 100
s.render.film_transparent = True
s.render.image_settings.file_format = 'WEBP'
s.render.image_settings.color_mode = 'RGBA'
s.render.image_settings.quality = 91
s.view_settings.view_transform = 'Standard'
s.world = bpy.data.worlds.new('Bookbindery')
s.world.color = (.31,.33,.38)

bpy.ops.object.camera_add(location=(0,-.85,14))
cam = s.camera = bpy.context.object
cam.data.type = 'ORTHO'
cam.rotation_euler = (-cam.location).to_track_quat('-Z','Y').to_euler()
for loc,power,width,c in [((-3,2,4),90,3,(1,.81,.6)), ((3,-1,4),54,2,(.68,.78,1))]:
    bpy.ops.object.light_add(type='AREA',location=loc)
    ob=bpy.context.object
    ob.data.energy, ob.data.size, ob.data.color=power,width,c
    ob.rotation_euler=(-ob.location).to_track_quat('-Z','Y').to_euler()


def material(name,rgb,metal=0,rough=.55):
    m=bpy.data.materials.new(name)
    m.use_nodes=True
    shader=m.node_tree.nodes.get('Principled BSDF')
    shader.inputs['Base Color'].default_value=(*rgb,1)
    shader.inputs['Metallic'].default_value=metal
    shader.inputs['Roughness'].default_value=rough
    return m


def print_ink(atlas, cols, rows, index):
    m=material('Printed linen', (.8,.8,.8))
    node=m.node_tree.nodes
    link=m.node_tree.links.new
    surface=node.get('Principled BSDF')
    surface.inputs['Specular IOR Level'].default_value=.16
    surface.inputs['Emission Strength'].default_value=.33
    img=node.new('ShaderNodeTexImage')
    img.image=bpy.data.images.load(str(ROOT/'prints'/(atlas+'.webp')),check_existing=True)
    pos=node.new('ShaderNodeTexCoord')
    mapping=node.new('ShaderNodeMapping')
    margin=.015
    mapping.inputs['Location'].default_value=((index%cols+margin)/cols,
        (rows-1-index//cols+margin)/rows,0)
    mapping.inputs['Scale'].default_value=((1-margin*2)/cols,(1-margin*2)/rows,1)
    link(pos.outputs['Generated'],mapping.inputs[0])
    link(mapping.outputs[0],img.inputs[0])
    link(img.outputs[0],surface.inputs['Base Color'])
    link(img.outputs[0],surface.inputs['Emission Color'])
    grain=node.new('ShaderNodeTexNoise')
    grain.inputs['Scale'].default_value=130
    bump=node.new('ShaderNodeBump')
    bump.inputs['Strength'].default_value=.18
    bump.inputs['Distance'].default_value=.001
    link(grain.outputs[0],bump.inputs['Height'])
    link(bump.outputs[0],surface.inputs['Normal'])
    return m


foil=material('Gilt',(.89,.51,.14),.86,.25)
brass=material('Tarnish',(.33,.15,.055),.88,.41)
paper=material('Edges',(.84,.65,.39))
edge=material('Lacquer',(.021,.012,.009),.32,.29)
backs=[material('Jade',(.012,.126,.077)),material('Ochre',(.31,.095,.014)),
       material('Indigo',(.016,.053,.18))]


def attach(m):
    o=bpy.context.object
    o.data.materials.append(m)
    return o


def tablet(x,y,z,t,m,r=.109):
    pts=[]
    for j in range(4):
        for k in range(9):
            a=(j+k/8)*pi/2
            pts.append(((x-r)*(1 if j in (0,3) else -1)+r*cos(a),
                        (y-r)*(1 if j<2 else -1)+r*sin(a)))
    n=len(pts)
    verts=[(u,v,w) for w in [z-t,z] for u,v in pts]
    faces=[tuple(reversed(range(n))),tuple(range(n,2*n))]
    faces += [(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)]
    mesh=bpy.data.meshes.new('Stock')
    mesh.from_pydata(verts,[],faces)
    obj=bpy.data.objects.new('Card',mesh)
    s.collection.objects.link(obj)
    obj.data.materials.append(m)
    bev=obj.modifiers.new('Edge','BEVEL')
    bev.width=min(.012,t*.29)
    bev.segments=3
    obj.modifiers.new('Normals','WEIGHTED_NORMAL')
    return obj


def circle(rad,z,t,mat,wire=False):
    if wire:
        bpy.ops.mesh.primitive_torus_add(major_radius=rad,minor_radius=t,location=(0,0,z),
                                        major_segments=96,minor_segments=10)
        bpy.ops.object.shade_smooth()
    else:
        bpy.ops.mesh.primitive_cylinder_add(radius=rad,depth=t,vertices=128,location=(0,0,z))
    return attach(mat)


def render(name,height,width=288):
    cam.data.ortho_scale=height/width*2.045
    s.render.resolution_x=width
    s.render.resolution_y=height
    s.render.filepath=str(OUT/(name+'.webp'))
    bpy.ops.render.render(write_still=True)
    for ob in list(s.objects):
        if ob.type=='MESH':
            bpy.data.objects.remove(ob,do_unlink=True)


for i in range(15):
    tablet(1,1.35,-.018,.042,paper)
    tablet(.996,1.346,0,.02,edge)
    tablet(.968,1.318,.012,.014,foil,.09)
    tablet(.947,1.297,.022,.011,print_ink('worlds',5,3,i),.077)
    render('card-'+str(i),390)
for i in range(16):
    ink=print_ink('court',4,4,i)
    if i<10:
        tablet(1,1,0,.115,brass,.14)
        tablet(.979,.979,.021,.029,foil,.122)
        tablet(.949,.949,.044,.023,edge,.099)
        tablet(.93,.93,.051,.015,ink,.086)
        render('noble-'+str(i),256,256)
    else:
        circle(.975,0,.079,brass)
        circle(.917,.042,.036,ink)
        for r,w,m in [(.945,.039,foil),(.893,.013,foil),(.987,.01,brass)]:
            circle(r,.061,w,m,True)
        render('seat-'+str(i-10),224,224)

for i,m in enumerate(backs):
    for k in range(9):
        tablet(1,1.329,-.03*k-.035,.022,paper if k%2 else brass).rotation_euler.z=.009*sin(k)
    tablet(1,1.33,0,.04,m)
    for t in [.052,.088,.17]:
        tablet(1-t,1.33-t,t*.23,.012,foil)
        tablet(.988-t,1.318-t,t*.23+.005,.009,m)
    for r in [.49,.535,.615]:
        circle(r,.056,.013,foil,True)
    for j in range(16):
        a=pi*j/8
        o=tablet(.32 if j%2 else .485,.028,.061,.017,foil,.018)
        o.rotation_euler.z=a
    for j in range(i+1):
        o=circle(.053,.069,.034,foil)
        o.location.x=(j-i/2)*.187
        o.location.y=.952
    render('back-'+str(i),390)
