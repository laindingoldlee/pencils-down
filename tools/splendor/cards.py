"""Run blender -b -P tools/splendor/cards.py from the project root.
Artwork in prints/ supplies the ink. Browser text sits over the renders so the
exact values, focus rings and Chinese/English labels stay sharp when enlarged.
"""
from pathlib import Path
from math import sin, cos, pi
import bpy

ROOT = Path(__file__).resolve().parent
OUT = ROOT.parents[1] / 'shared/splendor/public/art'
OUT.mkdir(parents=True, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
s = bpy.context.scene
s.render.engine = 'CYCLES'
s.cycles.samples = 18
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


def print_ink(atlas, cols, rows, index, frame=None):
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
    width=height=1-margin*2
    x=y=margin
    color=img.outputs['Color']
    if frame:
        # Fill the inset with an undistorted crop, accounting for the camera tilt.
        # Anchors run from the bottom (0) to the top (1) of each print.
        anchor=[.38,.49,.43,.35,.49, .35,.55,.61,.58,.46, .64,.91,.61,.56,.85][index]
        w,h=img.image.size
        source=(w/cols)/(h/rows)
        target=frame[0]/(frame[1]*cos(cam.rotation_euler.x))
        width*=min(1,target/source)
        height*=min(1,source/target)
        x=(1-width)/2
        y+=anchor*(1-margin*2-height)
        # Mute the printed scene alone, preserving paper, foil and gem colours.
        grey=node.new('ShaderNodeRGBToBW')
        mix=node.new('ShaderNodeMixRGB')
        mix.inputs[0].default_value=.37
        link(color,grey.inputs[0])
        link(color,mix.inputs[1])
        link(grey.outputs[0],mix.inputs[2])
        color=mix.outputs[0]
        surface.inputs['Emission Strength'].default_value=.24
    mapping.inputs['Location'].default_value=((index%cols+x)/cols,
        (rows-1-index//cols+y)/rows,0)
    mapping.inputs['Scale'].default_value=(width/cols,height/rows,1)
    link(pos.outputs['Generated'],mapping.inputs[0])
    link(mapping.outputs[0],img.inputs[0])
    link(color,surface.inputs['Base Color'])
    link(color,surface.inputs['Emission Color'])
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
    cam.data.ortho_scale=max(1,height/width)*2.045
    s.render.resolution_x=width
    s.render.resolution_y=height
    s.render.filepath=str(OUT/(name+'.webp'))
    bpy.ops.render.render(write_still=True)
    for ob in list(s.objects):
        if ob.type=='MESH':
            bpy.data.objects.remove(ob,do_unlink=True)


# All printed developments share a raised gilt rule and recessed window.
# Y coordinates are half-card widths. The browser typesets the values
# on the blank cartouche, so the same physical stock works in every tier.
def vellum():
    m = material('Mottled vellum', (.80,.60,.33), 0, .81)
    tree = m.node_tree
    new = tree.nodes.new
    surface = tree.nodes.get('Principled BSDF')
    grain = new('ShaderNodeTexNoise')
    grain.inputs['Scale'].default_value = 9
    grain.inputs['Detail'].default_value = 6
    grain.inputs['Roughness'].default_value = .72
    pigment = new('ShaderNodeValToRGB')
    lo, hi = pigment.color_ramp.elements
    lo.position, lo.color = .23, (.43,.21,.075,1)
    hi.position, hi.color = .73, (1,.86,.61,1)
    tree.links.new(grain.outputs['Fac'], pigment.inputs[0])
    tree.links.new(pigment.outputs[0], surface.inputs['Base Color'])
    bump = new('ShaderNodeBump')
    bump.inputs['Strength'].default_value = .17
    bump.inputs['Distance'].default_value = .009
    tree.links.new(grain.outputs['Fac'], bump.inputs['Height'])
    tree.links.new(bump.outputs[0], surface.inputs['Normal'])
    return m

parchment = vellum()
umber = material('Walnut ink', (.12,.036,.009), .09, .6)
burnish = material('Burnished leaf', (.98,.60,.18), .44,.29)

def ornament(x,y,size,z,mat):
    o = tablet(size,size,z,.012,mat,.002)
    o.rotation_euler.z = pi/4
    o.location.xy = x,y

def development(i):
    tablet(1,1.35,-.018,.065,paper)
    tablet(.996,1.346,0,.02,umber)
    tablet(.98,1.33,.01,.012,parchment,.097)
    tablet(.942,1.292,.016,.008,umber,.076)
    tablet(.919,1.269,.022,.008,burnish,.066)
    tablet(.895,1.245,.028,.008,parchment,.055)
    def window(x,y,z,m):
        o = tablet(x,y,z,.011,m,.033)
        o.location.y = -.333
    window(.912,.940,.035,umber)
    window(.886,.909,.042,burnish)
    frame=(.865,.888)
    window(*frame,.051,print_ink('worlds',5,3,i,frame))
    for sign in [-1,1]:
        # Engraved flourishes on the header. Keep corners free for the numbers.
        rule = tablet(.096,.009,.038,.01,brass,.004)
        rule.location.xy = sign*.232,.927
        ornament(sign*.297,.927,.024,.054,umber)
        ornament(sign*.895,.580,.075,.059,umber)
        ornament(sign*.895,.580,.05,.065,burnish)
        for yy in (-1.20,.535):
            ornament(sign*.825,yy,.072,.065,brass)
            ornament(sign*.825,yy,.05,.075,burnish)
            ornament(sign*.825,yy,.023,.081,umber)
    for j in range(4):
        blade = tablet(.144 if j%2==0 else .098,.024,.042,.011,brass,.017)
        blade.location.y = .927
        blade.rotation_euler.z = j*pi/4
    ornament(0,.927,.06,.057,burnish)
    ornament(0,.927,.033,.065,umber)
    render('card-'+str(i),520,384)

def fortress(index, color):
    # Three flared roofs, gold ridge caps, lacquered shutters and a carved foot.
    enamel=material('Vitreous lacquer',color,.26,.25)
    side=material('Glazed eaves',tuple(v*.47 for v in color),.16,.33)
    def block(x,y,z,w,d,h,m):
        o=tablet(w,d,z+h*.5,h,m,min(.027,d*.35,w*.35))
        o.location.xy=x,y
    def roof(z,r):
        # Join four concentric squares with gently swept-up corners.
        verts=[]
        for k,h in [(1,0),(1,.044),(.77,.09),(.57,.18)]:
            for j in range(4):
                a=j*pi/2
                for i in range(12):
                    v=i/6-1
                    verts.append((r*k*(cos(a)-v*sin(a)),r*k*(sin(a)+v*cos(a)),z+h+.096*k**4*v**4))
        faces=[]
        for layer in range(3):
            lo=layer*48
            for i in range(48):
                j=(i+1)%48
                faces.append((lo+i,lo+j,lo+j+48,lo+i+48))
        faces.extend([tuple(range(144,192)),tuple(reversed(range(48)))])
        mesh=bpy.data.meshes.new('Swept roof')
        mesh.from_pydata(verts,[],faces)
        obj=bpy.data.objects.new('Gold-edged roof',mesh)
        s.collection.objects.link(obj)
        for m in [burnish,side,enamel]:
            mesh.materials.append(m)
        for p in mesh.polygons:
            p.material_index=min(p.index//48,2)
        b=obj.modifiers.new('Trim','BEVEL')
        b.width=.009
        b.segments=3
    block(0,0,-.926,.69,.69,.1,brass)
    block(0,0,-.847,.68,.68,.062,burnish)
    for j,(z,r) in enumerate([(-.82,.754),(-.252,.608),(.213,.467)]):
        h=.415-j*.043
        block(0,0,z+h/2,r*.69,r*.69,h,enamel)
        for col in [-1,0,1]:
            for wall in [-1,1]:
                d=r*.688*wall
                u=col*.39*r
                for w,y,mat in [(.103,.014,burnish),(.072,.025,edge)]:
                    block(u,d+y*wall,z+h*.5,w*r,.013,h*(.72 if mat==burnish else .61),mat)
                    block(d+y*wall,u,z+h*.5,.013,w*r,h*(.72 if mat==burnish else .61),mat)
        roof(z+h-.02,r)
    block(0,0,.746,.258,.258,.067,burnish)
    block(0,0,.804,.223,.223,.08,enamel)
    block(0,0,.872,.206,.055,.068,burnish)
    cam.location=(4.5,-14,3.2)
    cam.rotation_euler=(-cam.location).to_track_quat('-Z','Y').to_euler()
    render('fort-'+str(index),236,196)

def special_pieces():
    # Landscapes on thick tablets and engraved, enamelled towers.
    for i in range(0 if "--towers" in sys.argv else 12):
        tablet(1,.46,.00,.09,umber,.08)
        tablet(.98,.44,.018,.02,burnish,.07)
        tablet(.951,.409,.035,.02,edge,.06)
        ink=print_ink('worlds',5,3,[10,12,11,14,13,6,9,3,7,5,1,2][i])
        transform=next(n for n in ink.node_tree.nodes if n.type=='MAPPING')
        transform.inputs['Scale'].default_value.y*=.365
        transform.inputs['Location'].default_value.y+=.118
        tablet(.94,.398,.045,.012,ink,.048)
        render('place-'+str(i),138,300)
    for j,mat in enumerate([(.76,.065,.032),(.025,.37,.86),(.017,.54,.24),(1.0,.38,.033)]):
        fortress(j,mat)

import sys
if '--accessories' in sys.argv:
    special_pieces()
    sys.exit(0)
only = '--developments' in sys.argv
for i in range(15):
    development(i)
if only:
    sys.exit(0)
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

special_pieces()
