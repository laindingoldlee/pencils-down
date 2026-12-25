"""Run with blender -b -t 4 -P blender/moira.py from games/moira.
The GLB uses uncompressed geometry and flat PBR base colors for WebGL.
The browser applies localized text, art atlases and dynamic lights.
"""
import bpy
import random, math, os
from math import sin, cos, pi, tau
from mathutils import Vector, Matrix, Euler

bpy.ops.wm.read_factory_settings(use_empty=True)
random.seed(72)
scene = bpy.context.scene
scene.unit_settings.system = 'METRIC'
home = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
palette = {
 'Serpentine':'163338','Inkwell':'091c23','Jade':'246058','Slate':'324043','Verde':'38594d',
 'Bronze':'875332','Gilt':'dda45b','Sun':'ffdb91','Rust':'60322a','Rim':'bd8447',
 'Paper':'ebd198','Parchment':'fff0c0','Incense':'e7bb81','Glow':'fff2bb','Cloak':'e6e2df',
 'Enamel':'168f8b','Poppy':'a6352d','Coral':'e56439','Leaf':'687448','Petal':'fff3ce',
 'Garnet':'601a28','Shadow':'110f15','Column':'93796a','Turquoise':'72ded3'
}
mats={}
for key,v in palette.items():
    mat=bpy.data.materials.new(key)
    mat.diffuse_color=tuple((int(v[i:i+2],16)/255)**2.2 for i in [0,2,4])+(1,)
    metal=key in ['Bronze','Gilt','Sun','Rim','Rust']
    mat.metallic=.69 if metal else .09
    mat.roughness=.29 if metal else .56
    mats[key]=mat

# Assemble into static batches by material. Coordinates are Z up.
class Model:
    def __init__(self,name):
        self.name=name
        self.verts=[]
        self.faces=[]
        self.colors=[]
        self.smooth=[]
    def poly(self,points,faces,c,sm=False):
        n=len(self.verts)
        self.verts.extend(points)
        self.faces.extend([tuple(n+i for i in f) for f in faces])
        self.colors.extend([c]*len(faces))
        self.smooth.extend([sm]*len(faces))
    def finish(self):
        data=bpy.data.meshes.new(self.name)
        data.from_pydata(self.verts,[],self.faces)
        data.update()
        keys=sorted(set(self.colors))
        for key in keys:
            data.materials.append(mats[key])
        for i,f in enumerate(data.polygons):
            f.material_index=keys.index(self.colors[i])
            f.use_smooth=self.smooth[i]
        ob=bpy.data.objects.new(self.name,data)
        scene.collection.objects.link(ob)
        return ob

def lathe(x,y,z,profile,c,n=32,rot=None,flutes=0):
    p=[]
    faces=[]
    for j,(r,h) in enumerate(profile):
        for i in range(n):
            a=i*tau/n
            rad=r*(1+.062*cos(flutes*a+j*.25)) if flutes else r
            v=Vector((rad*cos(a),rad*sin(a),h))
            if rot: v=rot @ v
            p.append(v+Vector((x,y,z)))
            if j:
                a=(j-1)*n+i
                b=(j-1)*n+(i+1)%n
                faces.append((a,b,b+n,a+n))
    m.poly(p,faces,c,True)

def disk(x,y,z,r,h,c,n=48):
    b=min(.03,h*.2,r*.12)
    lathe(x,y,z,[(.00001,0),(r-b,0),(r,b),(r,h-b),(r-b,h),(.00001,h)],c,n)
def bead(x,y,z,r,c,rz=None):
    lathe(x,y,z,[(r*max(.001,cos(i*pi/6)),(rz or r)*sin(i*pi/6)) for i in range(-3,4)],c,12)
def ring(x,y,z,r,w,c,rot=None,n=72):
    lathe(x,y,z,[(r+w*cos(i*tau/8),w*sin(i*tau/8)) for i in range(9)],c,n,rot)
def box(x,y,z,w,d,h,c,angle=0):
    corners=[(-1,-1),(1,-1),(1,1),(-1,1)]
    points=[(x+(u*w*cos(angle)-v*d*sin(angle))*.5,y+(u*w*sin(angle)+v*d*cos(angle))*.5,z+q*h) for q in (0,1) for u,v in corners]
    m.poly(points,[(3,2,1,0),(4,5,6,7)]+[(i,(i+1)%4,(i+1)%4+4,i+4) for i in range(4)],c)
def leaf(x,y,z,a,l,w,h,c,bend=0):
    p=[]
    for u,v,k in [(0,0,0),(.27,-.86,0),(.62,-1,.24),(1,0,.7),(.62,1,.24),(.27,.86,0),(.42,0,1)]:
        p.append((x+l*u*cos(a)-w*v*sin(a),y+l*u*sin(a)+w*v*cos(a),z+h*k+u*bend))
    m.poly(p,[(i,(i+1)%6,6) for i in range(6)],c)
def flower(x,y,z,size):
    c=random.choice(['Poppy','Petal','Coral','Garnet'])
    for j in range(2):
        for k in range(7):
            leaf(x,y,z+.04*j,k*tau/7+j*.4,size*(1-j*.3),size*.46,-.023,c,.1+j*.04)
    bead(x,y,z+.13,.054,'Sun')

m=Model('Altar')
box(0,0,-.48,26,19,.42,'Inkwell')
disk(0,0,-.22,7.68,.19,'Bronze',144)
disk(0,0,-.10,7.51,.10,'Serpentine',144)
for r,w,c in [(7.48,.044,'Rim'),(7.22,.018,'Gilt'),(6.64,.024,'Bronze'),(6.52,.009,'Sun'),(6.05,.02,'Rim'),(4.32,.014,'Bronze'),(4,.009,'Gilt'),(2.23,.012,'Gilt'),(2.13,.023,'Bronze')]:
    ring(0,0,0,r,w,c,n=160)
for i in range(144):
    a=i*tau/144
    box(6.91*cos(a),6.91*sin(a),0,.34 if i%3==0 else .15,.044 if i%3==0 else .021,.012,'Rim',a)
    if i%3==0:
        leaf(6.41*cos(a),6.41*sin(a),.007,a+pi-.45,.33,.065,.013,'Gilt')
        leaf(6.41*cos(a),6.41*sin(a),.007,a+pi+.45,.33,.065,.013,'Bronze')
for k in range(12):
    a=k*tau/12
    box(3.02*cos(a),3.02*sin(a),.006,5.95,.012,.006,'Rim',a)
# Paired gates, shallow entrance stairs, brass concentric orrery.
for y in [-1.69,1.05]:
    for i in range(3):disk(0,y,i*.075,1.56-i*.13,.08,'Bronze' if i==1 else 'Slate',72)
    for r in [1.27,1.2,.87,.79]:
        ring(0,y,.23,r,.018,'Gilt')
    disk(0,y,.227,.78,.024,'Jade')
    for i in range(32):
        a=i*tau/32
        box(.99*cos(a),y+.99*sin(a),.236,.18,.025,.012,'Gilt',a)
for r,w,c in [(1.24,.065,'Bronze'),(1.15,.038,'Sun'),(1.04,.026,'Rim'),(.86,.019,'Gilt'),(.56,.027,'Sun'),(.46,.019,'Bronze'),(.22,.04,'Gilt')]:
    ring(0,1.14,1.56,r,w,c,Matrix.Rotation(1.02,3,'X'))
for i in range(24):
    a=i*tau/24
    rot=Matrix.Rotation(1.02,3,'X')
    v=rot @ Vector((1.08*cos(a),1.08*sin(a),0))
    bead(v.x,1.14+v.y,1.56+v.z,.045 if i%2 else .065,'Sun' if i%3 else 'Enamel')
    v=rot @ Vector((.61*cos(a),.61*sin(a),0))
    lathe(v.x,1.14+v.y,1.56+v.z,[(.012,-.425),(.026 if not i%3 else .012,0),(.012,.425)],'Gilt',6,rot @ Matrix.Rotation(a,3,'Z') @ Matrix.Rotation(pi/2,3,'Y'))
bead(0,1.14,1.56,.184,'Turquoise')
for sign in (-1,1):
    for j in range(3):
        x,y=sign*(6.6+j*.6),2.4+j*.9
        disk(x,y,0,.63,.19,'Bronze')
        disk(x,y,.18,.53,.14,'Rim')
        lathe(x,y,.3,[(.47,0),(.4,.12),(.41,.22),(.32,.27),(.29,2.9),(.4,3),(.5,3.2)],'Column',48,None,12)
        for z in [.55,3.24,3.36]:ring(x,y,z,.39,.046,'Gilt')
    for side in (-1,1):
        for n in range(27):
            x=sign*(5.92+random.uniform(0,1.45))
            y=side*(1.62+random.random()*2.93)
            z=random.uniform(0,.15)
            for j in range(5):
                leaf(x,y,z,random.random()*tau,.29+random.random()*.5,.112,.14,random.choice(['Leaf','Jade','Verde']),random.random()*.29)
            if n%3==0:flower(x,y,z+.18,random.uniform(.14,.31))
        for j in range(3):
            x=sign*(5.99+.37*j)
            y=side*(1.28+.48*j)
            h=random.uniform(.53,1.52)
            disk(x,y,.025,.24,.081,'Bronze',20)
            ring(x,y,.11,.21,.022,'Gilt',n=24)
            disk(x,y,.1,.145,h,'Incense',24)
            for i in range(7):
                a=i*tau/7
                r=random.uniform(.03,.16)
                bead(x+.137*cos(a),y+.137*sin(a),h+.09-r,.023,'Paper',r)
            bead(x,y,h+.22,.062,'Glow',.16)
    for j in range(9):
        x=sign*(.94+.21*sin(j*1.7)); y=1.05+.06*j
        leaf(x,y,.34+j*.107,j*2,.38,.104,.12,'Leaf',.16)
        if j%3==0:flower(x,y,.42+j*.107,.195)
    for j in range(18):
        x=sign*(1.5+random.random()*4.35)
        y=random.choice([-1,1])*(3.4+random.random()*.94)
        leaf(x,y,.024,random.random()*tau,.16,.052,.028,random.choice(['Poppy','Coral','Petal']))
m.finish()
m=Model('Tablet')
for z,w,d,h,c in [(0,1.92,2.97,.076,'Rust'),(.076,1.93,2.985,.025,'Sun'),(.101,1.9,2.95,.05,'Bronze'),(.151,1.86,2.91,.022,'Gilt')]:
    box(0,0,z,w,d,h,c)
for sx in [-1,1]:
    for sy in [-1,1]:
        bead(.917*sx,1.421*sy,.174,.03,'Sun')
tablet=m.finish()
m=Model('Pilgrim')
disk(0,0,0,.276,.078,'Bronze')
ring(0,0,.085,.243,.034,'Gilt',n=36)
disk(0,0,.074,.236,.063,'Cloak')
lathe(0,0,.125,[(.197,0),(.22,.032),(.175,.13),(.127,.36),(.133,.41),(.182,.54),(.16,.605),(.053,.67),(.001,.68)],'Cloak',56,None,9)
for z,r in [(.166,.214),(.505,.138),(.532,.132),(.73,.129)]:
    ring(0,0,z,r,.016,'Sun',n=32)
for s in [-1,1]:
    bead(.151*s,0,.582,.063,'Gilt',.139)
    bead(.094*s,-.115,.564,.061,'Cloak',.11)
bead(0,.014,.863,.152,'Cloak',.198)
bead(0,-.082,.865,.106,'Shadow',.131)
ring(0,-.125,.86,.107,.013,'Gilt',Matrix.Rotation(pi/2,3,'X'),32)
bead(0,-.177,.849,.044,'Sun',.093)
lathe(.201,-.14,.13,[(.014,0),(.014,.81)],'Sun',8)
bead(.201,-.14,.967,.047,'Gilt',.087)
ring(0,.14,.913,.196,.013,'Sun',Matrix.Rotation(pi/2,3,'X'),32)
pawn=m.finish()
bpy.ops.export_scene.gltf(filepath=os.path.join(home,'public','altar.glb'),export_format='GLB',export_yup=True,export_texcoords=False,export_normals=True,export_materials='EXPORT')
for i in range(8):
    ob=tablet if i==0 else tablet.copy()
    if i: scene.collection.objects.link(ob)
    ob.location=([-4.62,-2.45,2.45,4.62][i%4],1.64 if i<4 else -1.64,.035)
for i in range(4):
    ob=pawn if i==0 else pawn.copy()
    if i:scene.collection.objects.link(ob)
    ob.location=((i-1.5)*.61,-1.75,.26)
for x,y,z,energy,size,col in [(-5,-2,9,1200,5,(1,.73,.47)),(4,2,7,900,4,(.48,.78,1))]:
    bpy.ops.object.light_add(type='AREA',location=(x,y,z))
    lamp=bpy.context.object
    lamp.data.energy=energy
    lamp.data.shape='DISK'
    lamp.data.size=size
    lamp.data.color=col
bpy.ops.object.camera_add(location=(0,-10.5,15.8))
scene.camera=bpy.context.object
scene.camera.rotation_euler=(Vector((0,0,.28))-scene.camera.location).to_track_quat('-Z','Y').to_euler()
scene.camera.data.lens=48
scene.render.engine='CYCLES'
scene.cycles.samples=24
scene.render.resolution_x=1800
scene.render.resolution_y=1050
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(home,'blender','Moira.blend'),compress=True)
