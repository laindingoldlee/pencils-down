"""Rebuild the Lantern Table set. Run in rooms/lantern-bay with Blender 4.3.
Coordinates below are centimetres in Godot orientation. Source uses true metres.
The turntable, furniture, boats and every view beyond the windows have depth.
"""
import bpy, random
from math import sin, cos, tau, pi
from mathutils import Vector
from collections import defaultdict
from pathlib import Path

bpy.ops.wm.read_factory_settings(use_empty=True)
rng = random.Random(132)
here = Path(__file__).resolve().parents[1]
output = here / 'bay/tabletop'
output.mkdir(parents=True, exist_ok=True)
palette = dict(Walnut='85432a', Ebony='3b2020', Teak='ac6239', Ocean='17464c',
               Gilt='c08343', Brass='efba63', Steel='283141', Linen='dbc698',
               Port='87362b', Patina='3e7775', Night='263451', Roof='932e23',
               Beacon='ffedd2', Flame='ffcb74', Water='24516a', Rock='304057',
               Ivory='e0cba9', Leather='8e3724', Ink='183334', Moss='445637')
mats = {}
for name, value in palette.items():
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    p = m.node_tree.nodes.get('Principled BSDF')
    m.diffuse_color = tuple((int(value[i:i+2],16)/255)**2.2 for i in (0,2,4))+(1.,)
    p.inputs['Base Color'].default_value = m.diffuse_color
    p.inputs['Metallic'].default_value = .74 if name in ('Brass','Gilt','Steel') else 0
    p.inputs['Roughness'].default_value = .31 if name in ('Brass','Gilt','Leather') else .58
    if name in ('Flame','Beacon'):
        p.inputs['Emission Color'].default_value = m.diffuse_color
        p.inputs['Emission Strength'].default_value = 5
    mats[name] = m
geo = defaultdict(lambda: [[],[],[]])
zone = 'Gallery'
turn = 0.
def cv(v):
    x,y,z = v
    return Vector((cos(turn)*x+sin(turn)*z, sin(turn)*x-cos(turn)*z,y))*.01

def put(mat, points, faces, smooth=False, bevel=0):
    vertices, polygons, shading = geo[zone,mat,bevel]
    n = len(vertices)
    vertices.extend(cv(v) for v in points)
    for face in faces:
        polygons.append(tuple(n+i for i in face))
        shading.append(smooth and len(face)==4)

def box(mat,x,y,z,w,h,d,edge=0,tilt=0):
    pts = [(x+i*w*cos(tilt)*.5-j*h*sin(tilt)*.5,
            y+j*h*cos(tilt)*.5+i*w*sin(tilt)*.5,z+k*d*.5)
           for k in (-1,1) for j in (-1,1) for i in (-1,1)]
    put(mat,pts,[(0,2,3,1),(4,5,7,6),(0,1,5,4),(3,2,6,7),
                 (1,3,7,5),(0,4,6,2)],False,edge)

def lathe(mat,x,y,z,profile,n=32,vertical=False):
    pts = []
    for height,r in profile:
        for i in range(n):
            t = i*tau/n
            u,v = r*sin(t),r*cos(t)
            pts.append((x+u,y-v,z+height) if vertical else (x+u,y+height,z+v))
    faces = [(j*n+i,j*n+(i+1)%n,(j+1)*n+(i+1)%n,(j+1)*n+i)
             for j in range(len(profile)-1) for i in range(n)]
    if profile[0] != profile[-1]:
        faces.extend([tuple(range(n-1,-1,-1)),tuple(range(len(pts)-n,len(pts)))])
    put(mat,pts,faces,True)

def drum(mat,x,y,z,r,h,n=32,vertical=False):
    lathe(mat,x,y,z,[(-h/2,r),(h/2,r)],n,vertical)

def hoop(mat,x,y,z,r,b,n=40,vertical=False):
    a = [(b*sin(i*tau/6),r+b*cos(i*tau/6)) for i in range(6)]
    lathe(mat,x,y,z,a+[a[0]],n,vertical)

def lamp(x,y,z):
    lathe('Flame',x,y,z,[(-12,3),(-10,6),(-5,7),(6,6),(10,3.6)],16)
    lathe('Gilt',x,y,z,[(-17,1),(-16,3),(-14,4),(-13,7),(-11,8),(-10,6)],24)
    lathe('Gilt',x,y,z,[(9,7),(10,8),(11,8),(13,4),(15,3),(16,1)],24)
    for j in range(6):
        a = tau*j/6
        drum('Steel',x+7*cos(a),y,z+7*sin(a),.54,21,6)
    for h in [-9,1,9]:
        drum('Gilt',x,y+h,z,7.38,1,20)
    hoop('Brass',x,y+19,z,4.3,.69,14,True)

# Broad radiused tabletop, filleted lip and turned pedestal.
zone = 'Table'
lathe('Walnut',0,0,0,[(-12,60),(-10,64),(-7,65),(-6,68),(-4,69),(-1,69),
                       (-.36,68.8),(-.08,68.36),(0,67.7)],128)
for y,r,b in [(-4.8,68.6,.42),(-8.2,64.7,.85),(-.05,65,.28),(-.05,63.8,.12),
              (-.06,51,.23),(-.06,50.4,.14)]:
    hoop('Brass',0,y,0,r,b,128)
lathe('Ebony',0,0,0,[(-74,42),(-71,42),(-70,38),(-66,34),(-62,20),(-59,17),
                      (-53,15),(-42,18),(-34,17),(-28,13),(-24,15),(-18,20),(-12,42)],48)
for y,r in [(-70,39),(-57,16),(-29,14),(-18,21)]:
    drum('Gilt',0,y,0,r,1.7)
for j in range(96):
    turn = tau*j/96
    box('Gilt',0,.012,62,.24,.05,2.7 if j%4==0 else .95)
# Keep the four-chair source composition. Runtime uses Chair0 as the prototype.
for j in range(4):
    zone = 'Chair'+str(j)
    turn = tau*j/4
    box('Leather',0,-25,-80,45,7,40,2)
    for x in [-18,18]:
        drum('Walnut',x,-31,-98,2.27,87,12)
        drum('Gilt',x,12,-98,2.6,2,12)
        drum('Walnut',x,-52,-65,2,45,10)
    box('Walnut',0,-1,-99,43,28,5,1.5)
    box('Leather',0,-1,-96,34,21,4,1.7)

# Fresnel tower lantern room with eight bays, four glazed outlooks and library shelves.
zone = 'Gallery'
for j in range(8):
    turn = tau*j/8
    box('Ocean',0,-32,-232,194,86,6)
    box('Ebony',0,145,-231,195,26,8)
    for x in range(-88,89,16):
        box('Walnut',x,-32,-227,15.35,75,5,.35)
        box('Ebony',x,-33,-224,10,55,1)
    for y,w,h in [(8,24,7),(-64,15,9),(134,21,10),(149,28,8)]:
        box('Teak',0,y,-229,195,h,w,.52)
        box('Gilt',0,y+1,-229+w/2,195,.84,.8)
    box('Ebony',94,38,-225,15,226,18,.65)
    box('Teak',94,41,-215,9,208,4,.5)
    box('Brass',94,42,-212,1.6,200,1)
    box('Walnut',0,146,-113,11,14,226,.5)
    for side in [-1,1]:
        box('Teak',74*side,113,-225,64,8,12,.45,.77*side)
    if j in (0,1,3,7):
        for x in (-48,48):
            box('Walnut',x,70,-231,4.5,122,8,.33)
            box('Gilt',x,70,-226,1.34,122,2)
        box('Ebony',0,104,-232,190,4,7)
        box('Teak',0,102,-229,190,1.6,4)
        for x in ((-74,74) if j in (0,3) else ((-74,) if j==1 else (74,))):
            box('Steel',x,65,-223,4,29,14)
            box('Gilt',x,78,-211,3,3,32)
            lamp(x,54,-197)
        continue
    box('Ink',0,71,-232,187,127,8)
    if j==4:
        drum('Walnut',0,70,-221,51,9,64,True)
        drum('Ivory',0,70,-216,45,2.3,64,True)
        hoop('Brass',0,70,-214,46,1.9,64,True)
        for k in range(60):
            a = tau*k/60
            box('Ebony',37*sin(a),70+37*cos(a),-214,
                2 if k%5==0 else .68,7.5 if k%5==0 else 3,.64,0,-a)
        for a,length in [(.91,23),(-1.08,33)]:
            box('Steel',sin(a)*length*.42,70+cos(a)*length*.42,-212,3,length,1,0,-a)
        drum('Brass',0,70,-211,4,3,18,True)
        for x in (-70,70):
            box('Gilt',x,93,-213,3,3,32)
            lamp(x,69,-199)
        continue
    zone='Books'
    for x in (-85,0,85):
        box('Walnut',x,68,-218,5,125,27,.48)
    for k in range(4):
        y=11+k*30
        box('Teak',0,y,-218,175,3,29,.33)
        box('Brass',0,y,-203,175,.55,.6)
        for s in (-1,1):
            x=4
            while x<74:
                w,h=rng.uniform(4,8),rng.uniform(16,26)
                z=rng.uniform(-211,-207)
                col=rng.choice(['Patina','Ebony','Port','Night','Teak','Moss'])
                box(col,s*(x+w/2),y+1.5+h/2,z-7,w-.22,h,14)
                for off in [4,h,h-2]:
                    box('Gilt',s*(x+w/2),y+off,z,w-.6,.54,.4)
                x+=w
    zone='Gallery'
turn=0
drum('Walnut',0,158,0,257,9,32)
zone='Floor'
drum('Walnut',0,-78,0,257,8,32)
zone='Gallery'
for r in (24,38,50):
    hoop('Brass',0,119,0,r,1.4,64)
for j in range(6):
    turn=tau*j/6
    drum('Gilt',0,136,38,1.1,35,10)
    box('Teak',0,119,25,2,3,50)
    lamp(0,94,38)
turn=0
zone='Headland'
drum('Water',0,-156,0,4100,2,64)
for i in range(64):
    turn=tau*i/64
    d=rng.uniform(1600,2650)
    h=rng.uniform(56,163)
    lathe('Rock',0,-162,-d,[(0,420),(h*.55,rng.uniform(170,310)),(h,42)],7)
    if i%5==0:
        for k in range(6):
            x=rng.uniform(-140,140)
            y=rng.uniform(-108,-84)
            box('Rock',x,y-35,-d+292,43,95,30)
            lathe('Night',x,y+10,-d+292,[(0,32),(22,3)],5)
            box('Flame',x,y,-d+309,6,6,4)
turn=-.38
lathe('Rock',0,-160,-900,[(0,194),(55,144),(89,62),(90,43)],12)
lathe('Ivory',0,-70,-900,[(0,43),(7,43),(11,39),(184,24)],32)
for i in [29,98,165]:
    lathe('Roof',0,-70,-900,[(i,40-i*.086),(i+27,40-(i+27)*.086)],32)
for i in [0,32,66,98]:
    box('Flame',0,i-44,-863-i*.086,8,15,4)
lathe('Steel',0,116,-900,[(-5,25),(2,40),(6,40),(8,30)],32)
drum('Beacon',0,142,-900,20,38,32)
for j in range(10):
    a=tau*j/10
    drum('Steel',24*sin(a),143,-900+24*cos(a),1.3,44,6)
lathe('Roof',0,164,-900,[(-2,30),(2,30),(18,7),(30,1)],24)
turn=0

# Keep one editable object for each material and part of the room.
for (group,material,edge), (verts,faces,smooth) in geo.items():
    mesh=bpy.data.meshes.new(group+'_'+material)
    mesh.from_pydata(verts,[],faces)
    mesh.materials.append(mats[material])
    for f,shading in zip(mesh.polygons,smooth):
        f.use_smooth=shading
    mesh.update()
    obj=bpy.data.objects.new(mesh.name,mesh)
    bpy.context.collection.objects.link(obj)
    if edge:
        bevel=obj.modifiers.new('Soft joinery','BEVEL')
        bevel.width=edge*.01
        bevel.segments=2
        bevel.harden_normals=True
        normals=obj.modifiers.new('Stable highlights','WEIGHTED_NORMAL')
        normals.keep_sharp=True

def aim(obj,target):
    obj.rotation_euler=(Vector(target)-obj.location).to_track_quat('-Z','Y').to_euler()
bpy.ops.object.camera_add(location=(0,-1.05,.49))
cam=bpy.context.object
cam.data.lens=19
aim(cam,(0,0,.15))
scene=bpy.context.scene
scene.camera=cam
scene.world=bpy.data.worlds.new('Evening')
scene.world.color=(.055,.095,.19)
for loc,power,size,color in [((-.54,-.3,1.12),40,1.0,(1,.67,.39)),
                             ((.44,2.6,1.6),110,2.6,(.38,.67,1))]:
    bpy.ops.object.light_add(type='AREA',location=loc)
    light=bpy.context.object
    light.data.energy=power
    light.data.color=color
    light.data.shape='DISK'
    light.data.size=size
    aim(light,(0,0,0))
scene.render.engine='CYCLES'
scene.cycles.samples=14
scene.render.resolution_x=1280
scene.render.resolution_y=720
scene.render.resolution_percentage=100
bpy.ops.wm.save_as_mainfile(filepath=str(here/'source/Watchroom.blend'),compress=True)
bpy.ops.export_scene.gltf(filepath=str(output/'watchroom.glb'), export_format='GLB',
                          export_apply=True,export_texcoords=False,export_yup=True,
                          export_cameras=False,export_lights=False)
