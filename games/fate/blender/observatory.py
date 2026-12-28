"""Rebuild the FATE observatory with Blender.
Coordinates below are centimetres in Godot orientation. Source uses true metres.
The round table, furniture, colonnade and distant peaks have depth.
"""
import bpy, random
from math import sin, cos, tau, pi
from mathutils import Vector
from collections import defaultdict
from pathlib import Path

bpy.ops.wm.read_factory_settings(use_empty=True)
rng = random.Random(132)
here = Path(__file__).resolve().parent
output = here.parent/'public'
output.mkdir(parents=True, exist_ok=True)
palette = dict(Walnut='85432a', Ebony='3b2020', Teak='ac6239', Ocean='17464c',Slate='374258',Basalt='212737',Edge='706e6c',Stone='54586a',Felt='103254',Cliff='364461',Haze='576888',Peak='263558',Mist='8596b0',Parchment='e5ba71',Gold='dca857',
               Gilt='c08343', Brass='efba63', Steel='283141', Linen='dbc698',
               Port='87362b', Patina='3e7775', Night='122341', Roof='932e23',
               Beacon='ffedd2', Flame='ffcb74', Water='24516a', Rock='304057',
               Ivory='e0cba9', Leather='533c33', Ink='112b46', Moss='445637')
mats = {}
for name, value in palette.items():
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    p = m.node_tree.nodes.get('Principled BSDF')
    m.diffuse_color = tuple((int(value[i:i+2],16)/255)**2.2 for i in (0,2,4))+(1.,)
    p.inputs['Base Color'].default_value = m.diffuse_color
    p.inputs['Metallic'].default_value = .74 if name in ('Brass','Gilt','Steel','Gold') else 0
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

# Velvet, nested brass scales and hand-set constellation studs.
zone='Table'
turn=0
lathe('Felt',0,0,0,[(.023,50.27),(.16,50.11),(.23,49.96)],160)
for r,t in [(49.4,.11),(47.8,.043),(45.1,.09),(44.76,.04),(27.6,.065),(27.25,.025)]:
    hoop('Brass',0,.225,0,r,t,180)
for j in range(180):
    turn=j*tau/180
    box('Gilt',0,.231,46.65,.10,.025,2.1 if j%5==0 else .76)
for j in range(12):
    turn=j*tau/12
    for x,z in [(-6,57),(-3,55.7),(.2,58),(2,56),(5,57.5)]:
        drum('Brass',x,.071,z,.24+rng.random()*.22,.11,12)
    for x,z in [(-.22,54),(.22,54)]:
        box('Brass',x,.056,z,1,.07,.14,0,0)
for j in range(3):
    x=(j-1)*11.6
    turn=0
    for k in [-1,1]:
        box('Gilt',x,.245,k*6.83,9.6,.05,.105)
        box('Gilt',x+k*4.76,.245,0,.105,.05,13.65)
        for side in [-1,1]: drum('Brass',x+k*4.75,.28,side*6.8,.24,.08,12)
zone='Floor'
drum('Basalt',0,-77,0,265,5,72)
for r in (132,136,178,209): hoop('Brass',0,-74.45,0,r,.26,120)
# Vault with individual voussoirs, dressed pillars and deep stone sills
def wedge(mat,r1,r2,a,b,zc=-222,yc=64,depth=22):
    pts=[(r*cos(t),yc+r*sin(t),zc+d) for d in (-depth*.5,depth*.5) for r,t in [(r1,a),(r2,a),(r2,b),(r1,b)]]
    put(mat,pts,[(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)],False,.3)
for j in range(8):
    zone='Portico'
    turn=tau*j/8
    box('Slate',0,-41,-222,188,67,22,.7)
    box('Edge',0,-5,-222,188,5,26,.8)
    box('Brass',0,-2.1,-210,188,.7,1.5)
    box('Basalt',0,164,-224,187,26,24,.5)
    for k in range(19):
        a,b=k*pi/19+.002,(k+1)*pi/19-.002
        wedge(['Stone','Slate','Stone','Edge'][rng.randrange(4)],73 if k!=9 else 68,88,a,b)
        wedge('Gilt',74.8,76.1,a,b,-210,64,1.4)
        wedge('Gold',81.4,81.83,a,b,-210,64,1.1)
    for side in [-1,1]:
        x=side*83
        box('Stone',x,32,-223,21,65,22,.9)
        lathe('Edge',x,0,-210,[(0,9),(3,10),(6,7),(9,6),(46,5.6),(50,7),(56,9),(62,10)],16)
        for h in (6,9,48,56,60): drum('Brass',x,h,-210,8 if h<55 else 10.35,1.2,24)
        for q in range(5):
            box('Basalt',side*(92-q*3),86+q*15,-222,17+q*8,15,20,.46)
        for h in (15,21,45): drum('Gilt',x,h,-210,6.49,.42,16)
        if (j in (0,3,4,7) or side<0):
            box('Steel',side*74,80,-211,3,3,34,.25)
            lamp(side*74,54,-197)
            drum('Gilt',side*74,88,-197,.5,23,8)
    for h in [152,165]: box('Gilt',0,h,-211,190,1,2)
    for q in range(9):
        x=q*18-72
        drum('Brass',x,159,-210,1.45,1.2,8,True)
    for side in [-1,1]:
        box('Ebony',side*50,171,-114,8,17,236,.7)
        box('Brass',side*50,162,-114,2,1.2,236)
turn=0
zone='Orrery'
drum('Night',0,184,0,252,14,64)
for r,y in [(202,174),(146,169),(92,157),(83,151),(59,125),(55,124),(43,110),(41,109),(32,93)]:
    hoop('Gilt' if r%2 else 'Brass',0,y,0,r,1.2 if r>60 else .67,108)
for i in range(72):
    turn=i*tau/72
    box('Gold',0,124.4,57,.45,1.4,3.6)
    if i%6==0:
        drum('Gilt',0,146,57,.48,44,10)
        drum('Brass',0,112,42,.44,25,10)
    if i%12==0:
        drum('Gold',0,112,36,.32,39,10)
        lathe('Brass',0,95,36,[(-7,.1),(-2,2.2),(0,3),(3,1.2),(8,.3)],12)
        drum('Flame',0,94,36,3.01,1.5,12)
turn=0
for k in [-1,1]:
    turn=k*.63
    hoop('Gold',0,131,0,38,.64,88,True)
    hoop('Gilt',0,131,0,36,.3,88,True)
turn=0
lathe('Beacon',0,131,0,[(-10,.5),(-8,6),(-3,9),(3,9),(8,6),(10,.5)],24)
# Three ridgelines beyond the cliff and a low, rolling cloud layer
for j,(distance,base,scale,mat) in enumerate([(1790,65,370,'Haze'),(1250,-12,210,'Cliff'),(720,-48,129,'Peak')]):
    zone='Range'
    turn=0
    N=240
    peaks=[]
    for k in range(N):
        t=k*tau/N
        h=base+scale*(.25*sin(t*8+j)+.13*sin(t*19+j)+.06*sin(t*42)+rng.uniform(-.055,.055))
        peaks.append((distance*sin(t),h,distance*cos(t)))
    pts=peaks+[(x*.84,-290,z*.84) for x,y,z in peaks]
    put(mat,pts,[(k,(k+1)%N,N+(k+1)%N,N+k) for k in range(N)])
zone='Clouds'
turn=0
N=160
pts=[]
for q in range(13):
    d=255+q*90
    for k in range(N):
        t=k*tau/N
        pts.append((d*sin(t),-83+14*sin(6*t+q*.63)+9*cos(13*t-q)+q*5+3*sin(k*2+q),d*cos(t)))
put('Mist',pts,[(q*N+k,(q+1)*N+k,(q+1)*N+(k+1)%N,q*N+(k+1)%N) for q in range(12) for k in range(N)],True)
zone='Stars'
for k in range(540):
    turn=tau*rng.random()
    d=2100
    drum('Beacon',0,rng.uniform(140,1530),-d,rng.uniform(.52,2.1),1,5,True)
turn=-.38
drum('Beacon',0,142,-900,38,2,80,True)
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
bpy.ops.wm.save_as_mainfile(filepath=str(here/'FATE.blend'),compress=True)
bpy.ops.export_scene.gltf(filepath=str(output/'observatory.glb'), export_format='GLB',
                          export_apply=True,export_normals=True,export_texcoords=False,export_yup=True,
                          export_cameras=False,export_lights=False)
