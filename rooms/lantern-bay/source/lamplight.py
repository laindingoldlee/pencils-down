# Lantern Bay · original characters & table pieces, Blender 4.3
# Work in camera-facing coordinates (x right, y up, z toward the table).
# Build articulated objects, bake soft light and contact shading to vertex colours.
import bpy, os, sys, math, random, time, bmesh
from math import pi,sin,cos,exp,sqrt
from mathutils import Vector as V, Matrix
from mathutils.bvhtree import BVHTree
from collections import defaultdict
random.seed(33)
D=os.path.abspath('bay/lamp')
os.makedirs(D,exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
def cv(v): return V((v[0],-v[2],v[1]))
def xyz(v): return V((v[0],v[2],-v[1]))
pal=dict(cream='ffefd0',bone='ede1bf',paper='fff3d5',black='1f1820',lip='3b2220',obsidian='161527',glint='ffffff',mustard='ec9b28',gold='f5b84f',red='c8342c',coral='f55a36',light='ffce89',peach='f39660',rust='a63919',fox='ed6623',eyebrow='5f271d',coffee='4a2a26',mocha='70412b',owl='985536',feather='c9894c',tan='e9ba7b',raccoon='838791',pale='a6a9ae',iron='413e4a',band='24212f',jade='087d72',aqua='40bda7',pine='074f4d',blue='315b94',indigo='203052',sky='58a7d4',vermilion='cc3624',berry='87262b',lemon='ffc32d',lagoon='1da792',navy='183451',milk='fff9df')
def color(c):return tuple(int(pal.get(c,c)[i:i+2],16)/255 for i in (0,2,4))
parts=[];grp='Body';all_roots=[]
def add(o,c,smooth=True):
 for f in o.data.polygons:f.use_smooth=smooth
 parts.append((o,c,grp));return o
def ball(c,p,s,rot=0,n=24):
 n=int(n*1.65) if max(s)>2 else (int(n*1.4) if max(s)>.6 else n)
 bpy.ops.mesh.primitive_uv_sphere_add(segments=n,ring_count=max(8,int(n*.60)),location=cv(p))
 o=bpy.context.object
 o.scale=(s[0],s[2],s[1]);o.rotation_euler.y=rot
 return add(o,c)
def form(c,rs,n=40): # rings bottom up (height,rx,rz,depth,x)
 # Smooth the long profiles of the crew without rounding mechanical edges.
 if grp=='Head' and len(rs)>7:
  rr=[V((*r,*[0]*(5-len(r)))) for r in rs]
  rs=[]
  for k in range(len(rr)-1):
   a,b,c1,d=rr[max(0,k-1)],rr[k],rr[k+1],rr[min(k+2,len(rr)-1)]
   rs.append(b)
   m=(b+c1)*.5+((c1-a)+(b-d))*.0625
   m[1]=max(.05,m[1]);m[2]=max(.05,m[2])
   rs.append(m)
  rs.append(rr[-1])
 n=round(n*1.75)
 verts=[];faces=[]
 for j,r in enumerate(rs):
  y,a,b,z,x=(*r,*[0]*(5-len(r)))
  for i in range(n):
   t=2*pi*i/n
   verts.append(cv((x+a*sin(t),y,z+b*cos(t))))
   if j:
    k=(j-1)*n+i;l=(j-1)*n+(i+1)%n
    faces.append((k,l,l+n,k+n))
 faces+=[list(reversed(range(n))),list(range(len(verts)-n,len(verts)))]
 m=bpy.data.meshes.new('Profile');m.from_pydata(verts,[],faces);m.update()
 o=bpy.data.objects.new('Profile',m);bpy.context.collection.objects.link(o)
 return add(o,c)
def stroke(c,pts,r,n=8,cyclic=False):
 # tube using a smoothly transported frame
 n=max(n,12) if type(r)==list or r>=.18 else n
 v=[];f=[]
 for j,p in enumerate(pts):
  t=(cv(pts[(j+1)%len(pts) if cyclic else min(j+1,len(pts)-1)])-cv(pts[j-1 if j or cyclic else 0])).normalized()
  if j==0:a=t.orthogonal().normalized()
  a=(a-a.dot(t)*t).normalized();b=t.cross(a)
  for i in range(n):
   k=i*pi*2/n;v.append(cv(p)+(r[j] if type(r)==list else r)*(cos(k)*a+sin(k)*b))
   if j or cyclic:
    l=((j-1)%len(pts))*n+i;m=((j-1)%len(pts))*n+(i+1)%n
    f.append((l,m,j*n+(i+1)%n,j*n+i))
 if not cyclic:f += [list(reversed(range(n))),list(range(len(v)-n,len(v)))]
 mesh=bpy.data.meshes.new('Piping');mesh.from_pydata(v,[],f);mesh.update()
 o=bpy.data.objects.new('Piping',mesh);bpy.context.collection.objects.link(o)
 return add(o,c)
def line(c,p,q,r,n=10):return stroke(c,[p,q],r,n)
def hoop(c,p,w,d,r,n=80):
 return stroke(c,[(p[0]+w*cos(i*2*pi/n),p[1],p[2]+d*sin(i*2*pi/n)) for i in range(n)],r,8,True)
def smile(x,y,z,w):
 stroke('lip',[(x+w*t/10,y+.71*(t/10)**2,z-.38*(t/10)**2) for t in range(-10,11)],.16)
def scarf(c,c2):
 ball(c,(0,17.7,.4),(14,4.4,12.3),.05,32)
 ball(c,(0,15.6,1),(13.3,3.1,12.1),-.12,32)
 ball(c2,(-7,10.4,11.8),(2.65,6.9,1.7),.27)
 ball(c,(-6,10.5,12.3),(2.8,6.7,1.5),.3)
 for i in range(2):
  line('gold',(-10+i*.32,5.8+i*1.1,13.47),(-5.6+i*.32,4.4+i*1.1,13.47),.24)
 ball(c,(-5,15.4,12.5),(3.5,3.7,2.2),.15)
def torso(a):
 global grp
 grp='Body'
 coat=['pine','berry','indigo'][a]
 form(coat,[(-21,15,11),(-3,17.8,12.4),(4,17.7,12.5),(9,17,12),(13,15,10.7),(16,10,8),(17,7,6)])
 for s in [-1,1]:
  # arm and sleeve positioned towards the table
  ball(coat,(s*15.8,4.4,3.6),(5.15,8.2,7.3),s*.22)
  ball(coat,(s*15,3.55,9.6),(5.6,4.4,7.4),0)
  ball(['jade','vermilion','blue'][a],(s*14,3.72,14.1),(5.5,4.0,3.35),0)
  grp='PawL' if s<0 else 'PawR'
  paw=['coffee','mocha','band'][a]
  ball(paw,(s*13,3.2,18.1),(5,3.4,5.75))
  for k in range(3):
   ball(paw,(s*(10.4+k*2.55),2.53,21.7-(k-1)**2*.65),(1.72,2.38,2.8),0,16)
  ball(paw,(s*9.5,3.45,18.8),(2,2.2,3),0,16)
  grp='Body'
 if a==0:
  for s in [-1,1]:
   stroke('jade',[(s*9,14,9),(s*5,9,11.9),(s*.2,3,12.4)],.52)
  scarf('mustard','rust')
  for i in range(6):
   x=-7.81+i*.68
   line('mustard',(x,5.6-.22*i,13.28),(x-.37,4.14-.21*i,13.51),.21)
  for i in range(2):
   line('cream',(-9.38+i*.32,6.41+i*.86,13.77),(-5.41+i*.32,5.18+i*.86,13.77),.115)
  for k in range(2):
   ball('gold',(2.3,4.1+4.9*k,12.55),(.81,.81,.38))
   ball('coffee',(2.3,4.1+4.9*k,12.87),(.42,.42,.19))
 elif a==1:
  ball('bone',(0,10.5,10),(6.9,8,3.3))
  for s in [-1,1]:ball('jade',(s*3.3,13.75,13.1),(3.6,2.9,1.35),s*-.19)
  ball('pine',(0,13.75,14.2),(1.6,1.8,1.21))
  for side in [-1,1]:
   stroke('red',[(side*9,14,9.7),(side*6.5,11,11.7),(side*10,9.3,10.65),(side*4.1,3.3,12.8)],.45)
   line('gold',(side*4.1,3.3,12.74),(side*10,9.3,10.61),.16)
  for j in [6,9]:ball('gold',(0,j,13.2),(.72,.72,.44),0,12)
 else:
  ball('blue',(0,16.1,-.5),(18,6,13))
  for s in [-1,1]:
   stroke('blue',[(s*13,16,7),(s*9,14,10),(s*5,13,11.9),(0,12,12.4)],[3.7,3,2.8,1.7])
   line('bone',(s*5,13,13.4),(s*4,6,13.1),.26)
   line('gold',(s*4,6.8,13.1),(s*4,5.6,13.1),.4)
def eye(s,x,y,z,r,a):
 global grp
 grp='Eyes'
 ball('coffee',(s*x,y,z),(1.09*r,1.09*r,.66*r),0,24)
 ball(['mocha','gold','mocha'][a],(s*x,y,z+.10*r),(r,r,.67*r),0,24)
 u=s*(x-.05*r);v=y+.065*r
 ball('obsidian',(u,v,z+.34*r),(.83*r,.85*r,.56*r),0,24)
 ball('glint',(u-.27*r,v+.29*r,z+.85*r),(.256*r,.256*r,.112*r),0,16)
 ball('paper',(u+.34*r,v-.27*r,z+.83*r),(.106*r,.106*r,.07*r),0,12)
 grp='Head'
def fox():
 global grp
 grp='Head'
 for s in [-1,1]:
  form('fox',[(34,6,4,0,s*10),(39,6.5,5.2,0,s*11),(47,3.7,3.7,.7,s*13.3),(51.5,1.7,1.7,1,s*14.85),(52.5,.6,.6,1,s*15),(52.7,.06,.06,1,s*15)],20)
  form('coffee',[(45.9,4.48,4.21,.7,s*13.22),(51.4,2,2,1,s*14.7),(52.7,1,1,1,s*15),(53,.1,.1,1,s*15)],20)
  form('peach',[(37,3,1,4.3,s*10.9),(41,4.1,1.24,4.35,s*11.3),(46.7,.2,.6,3.4,s*14.5)],20)
 form('fox',[(18,.4,.45),(19,7,7),(21,11.4,9.7),(24,15.65,12.2),(27,17.7,13.4),(30,17.4,13.77),(34,16.6,13.25),(37,15.4,12.34),(40,13.25,11),(42,10,8.6),(43.5,5.7,5.3),(44,.2,.2)],48)
 for s in [-1,1]:
  for i in range(2):
   form('cream' if not i else 'fox',[(21+i*4,5,5,4,s*10),(24+i*4,5,4.8,4,s*13.2),(27.4+i*4,.1,.1,3,s*20)],20)
  ball('cream',(s*8.65,24.5,8.7),(8.65,4.55,4.45),-s*.30)
  eye(s,7.65,31.5,12.05,2.45,0)
  ball('eyebrow',(s*8,36.1,10.75),(2.65,.67,.7),-s*.21,16)
  ball('peach',(s*11.3,27.88,11.3),(2.4,.85,.52),s*.18,18)
 ball('cream',(0,23.65,12.6),(8.9,5.5,6.15),0,32)
 ball('fox',(0,28,13.3),(5.45,3.7,4.2),0,28)
 smile(0,22.6,18.72,3.36)
 ball('black',(0,26.35,17.52),(3.06,2.03,1.97))
 ball('pale',(-.94,27.2,19.12),(.79,.29,.24))
 for s in [-1,1]:
  for j in range(3):ball('tan',(s*(4+j*.8),24.8-(j%2)*1.15,18.18-j*.35),(.27,.27,.25),0,10)
def owl():
 global grp
 grp='Head'
 ball('owl',(0,31,0),(19,16.6,14.5),0,40)
 for s in [-1,1]:
  form('owl',[(35,6.4,7,0,s*10.65),(41,4.2,5.4,0,s*13.2),(47.3,.95,1.3,-2,s*17.4),(48,.01,.01,-2,s*18)],20)
  ball('tan',(s*7.65,30.45,8.24),(10.25,11.85,6.1),-s*.15)
  ball('cream',(s*7.35,30.25,9.01),(9.4,10.75,6.4),-s*.15)
  eye(s,7.51,31,14.72,4.47,1)
  ball('mocha',(s*7.35,39.3,12.14),(4.7,.9,1.01),-s*.18)
  for k in range(2):
   stroke(['coffee','gold'][k],[(s*7.9+7.27*cos(t*pi/24),30.62+7.27*sin(t*pi/24),18.25+.25*k) for t in range(48)],[.49,.30][k],8,True)
  line('coffee',(s*15.1,30.7,18.3),(s*18.96,32,2),.37)
  for j in range(3):ball('feather',(s*(12.2-j*1.5),24.65-(j%2),13.64+j*.26),(.61,1.06,.48),s*.4,12)
 for i in range(-1,2):ball('feather',(3*i,43+abs(i),9.68-.68*abs(i)),(1,2,.8),-i*.48,14)
 stroke('gold',[(-1,31,18.4),(0,31.5,18.6),(1,31,18.4)],.35)
 form('mustard',[(22,.14,.14,17),(25,2.4,2.55,16.9),(27,2.88,3.55,16.05),(28.5,1.56,1.92,15.6),(29,.03,.03,15.6)],24)
def raccoon():
 global grp
 grp='Head'
 for s in [-1,1]:
  for j,c in enumerate(['pale','band','peach']):
   ball(c,(s*13.6,40,2+j*1.95),(6.3-j*1.36,6.69-j*1.49,4.6-1.16*j),-s*.49)
 form('raccoon',[(17,.1,.1),(17.9,7,7),(20,13,11),(23,17.2,13.4),(26,19.2,14.1),(29,19.4,14.3),(33,17.5,14),(36,16.6,13.4),(40,14.8,12),(42,12.6,10.4),(44,9.4,8.4),(45.5,4.1,4.1),(45.9,.1,.1)],48)
 for s in [-1,1]:
  ball('bone',(s*8,23.86,9),(10.65,4.9,5.4),s*-.10)
  ball('cream',(s*8.3,32.1,9.8),(9.7,6.3,5.12),s*.22)
  ball('band',(s*8.68,29.2,10.47),(10,6.1,5.84),s*.45,32)
  eye(s,7.44,30.2,16,2.65,2)
  ball('iron',(s*8.55,37.6,11.78),(2.6,.78,.76),s*.12,18)
 ball('cream',(0,24.2,14.1),(7.5,5.1,5.1),0,32)
 smile(0,22.85,19.03,3.15)
 ball('black',(0,26.65,18.09),(2.87,1.91,1.8))
 ball('pale',(-.96,27.35,19.54),(.7,.27,.22))
 # fisherman's knit cap with ribbing
 form('vermilion',[(39,16.9,14.2),(43,16,13.4),(46,14.1,12.4),(49,10.7,9),(50.8,6.75,6),(51.45,.1,.1)])
 form('red',[(38.6,16.6,13.9),(39,17.7,14.8),(42.9,17,14.5),(43.4,15.6,13)])
 for j in range(68):
  a=pi*j/34
  line('vermilion',(17.6*cos(a),39.3,14.85*sin(a)),(16.85*cos(a),42.8,14.51*sin(a)),.39,6)
 ball('mustard',(0,51.82,0),(3.78,3.5,3.85))
 ball('bone',(0,41,14.82),(2.26,2,0.6))
 line('gold',(-1.14,41.47,15.46),(1.14,41.47,15.46),.18)
 line('navy',(0,40,15.46),(0,42.12,15.46),.19)
 stroke('navy',[(-1.23,40.83,15.44),(-.77,40.2,15.49),(0,39.95,15.51),(.77,40.2,15.49),(1.23,40.83,15.44)],.18)
 for side in [-1,1]:
  for i in range(3):
   ball('bone',(side*(6.2+1.11*i),10.9-.22*i,12.01-.41*i),(.36,.4,.26),0,10)
def ship(c):
 global grp
 grp='Hull'
 form(c,[(.05,2.45,1.13),(.2,2.7,1.31),(1.4,3.74,1.71),(1.62,3.74,1.71)],28)
 hoop('gold',(0,1.44,0),3.72,1.7,.095)
 ball('coffee',(0,1.57,0),(3.52,.18,1.56))
 line('mocha',(-.23,1.6,0),(-.23,7.68,0),.138)
 ball('gold',(-.23,7.71,0),(.22,.22,.22),0,12)
 form('cream',[(2,1.22,.18,0,-1.78),(2.2,1.22,.23,0,-1.78),(3.9,.77,.48,.06,-1.39),(6.38,.04,.04,0,-.58)],18)
 form(c,[(1.97,1.47,.18,0,1.62),(2.28,1.53,.27,0,1.65),(3.78,1.18,.5,0,1.43),(5.1,.76,.43,0,1),(6.84,.025,.025,0,.14)],22)
 form(c,[(6.94,.05,.08,0,-.4),(7.28,.92,.12,0,-1.25),(7.65,.06,.08,0,-.4)],12)
 for s in [1,-1]:
  stroke('gold',[(.35,2.4,s*.178),(1.45,2.41,s*.32),(2.92,2.5,s*.17)],.075,6)
 # Brass-rimmed ports, forestays, a keel stripe and deck furniture.
 hoop('gold',(0,.31,0),2.81,1.39,.051)
 line('gold',(-.23,7.56,0),(-3.55,1.67,0),.032,6)
 line('gold',(-.23,7.56,0),(3.55,1.67,0),.032,6)
 for side in [1,-1]:
  for i in [-1,0,1]:
   x=i*1.26
   z=side*1.565*sqrt(1-(x/3.23)**2)
   ball('gold',(x,.886,z),(.278,.278,.085),0,18)
   ball('navy',(x,.886,z+side*.065),(.185,.185,.073),0,16)
   ball('light',(x-.06,.96,z+side*.117),(.069,.055,.047),0,10)
  for i in range(5):
   x=-2+i*.98
   line('gold',(x,1.63,side*.93),(x,1.89,side*.93),.033,6)
  line('gold',(-2,1.89,side*.93),(1.92,1.89,side*.93),.034,6)
def die():
 global grp
 grp='Die'
 bpy.ops.mesh.primitive_cube_add(size=4)
 b=bpy.context.object
 be=b.modifiers.new('edges','BEVEL');be.width=.42;be.segments=11
 bpy.ops.object.modifier_apply(modifier=be.name)
 mod=b.modifiers.new('Weighted normals','WEIGHTED_NORMAL')
 bpy.ops.object.modifier_apply(modifier=mod.name)
 add(b,'milk',False)
 for k,(axis,s) in enumerate([(1,1),(2,1),(0,1),(0,-1),(2,-1),(1,-1)]):
  points=[(0,0)] if k%2==0 else []
  if k>=1:points+=[(-1,1),(1,-1)]
  if k>=3:points+=[(1,1),(-1,-1)]
  if k==5:points+=[(-1,0),(1,0)]
  for x,y in points:
   p=[x,y];p.insert(axis,s*2.006);d=[.355,.355];d.insert(axis,.067)
   ball('vermilion' if k==0 else 'navy',p,d,0,12)
def token(c):
 global grp
 grp='Chip'
 form(c,[(.04,2.46,2.46),(.14,2.54,2.54),(.98,2.54,2.54),(1.10,2.45,2.45)])
 hoop('gold',(0,.61,0),2.54,2.54,.082)
 hoop('cream',(0,1.095,0),2,2,.059)
 for s in [-1,1]:
  line('cream',(0,1.12,-1.29),(s*.75,1.12,.23),.134)
  line('cream',(0,1.12,1.29),(s*.75,1.12,.23),.134)
 for i in range(32):
  t=i*pi/16
  ball('gold',(2.235*cos(t),1.095,2.235*sin(t)),(.071,.046,.071),0,8)
 hoop('gold',(0,.92,0),2.536,2.536,.047)
 hoop('gold',(0,.25,0),2.536,2.536,.047)
def cup():
 global grp
 grp='Cup'
 # A glazed, footed mug with a curved handle, rim and coffee surface.
 form('lagoon',[(.03,3.6,3.6),(.33,3.97,3.97),(1.,4.27,4.27),(6.75,4.58,4.58),(7.05,4.6,4.6),(7.25,4.48,4.48),(7.25,4.15,4.15),(6.5,4.1,4.1)],48)
 hoop('bone',(0,7.23,0),4.36,4.36,.24)
 hoop('gold',(0,1.1,0),4.29,4.29,.083)
 hoop('cream',(0,6.56,0),4.57,4.57,.113)
 form('coffee',[(6.57,4.15,4.15),(6.69,4.15,4.15)])
 hoop('mocha',(0,6.69,0),4.04,4.04,.127)
 for i in range(14):
  t=.3+.34*sin(i*37);d=3.2+.49*sin(i*3);rr=.10+.04*sin(i*39)
  ball('tan',(d*cos(t),6.708,d*sin(t)),(rr,.036,rr),0,10)
 stroke('bone',[(-4.1-2.81*sin(i*pi/24),3.97+2.19*cos(i*pi/24),0) for i in range(25)],.67,18)
 for j in range(24):
  t=pi*j/12;v=pi/24
  pts=[(4.54*cos(t-v),4.46,4.54*sin(t-v)),(4.49*cos(t),3.4,4.49*sin(t)),(4.54*cos(t+v),4.46,4.54*sin(t+v))]
  stroke('bone',pts,.131)

def lin(a):return ((a+.055)/1.055)**2.4 if a>.04045 else a/12.92
def surface_class(name,group,c):
 # Encoded in the fourth vertex channel. The material shader reads this
 # independently of the radiance and visibility in the first three.
 if c=='glint': return 7
 if c=='gold':return 3
 if name=='cup':return 6 if c in ('coffee','mocha','tan') else 5
 if name=='dice':return 8
 if name.startswith('chip'):return 4
 if name.startswith('boat'):return 4 if c not in ('cream','mocha','coffee') else 9
 if group=='Eyes' or c=='black':return 2
 if group=='Body' or (name=='raccoon' and c in ('red','vermilion','mustard')):return 1
 return 0
def bake(name,big=False):
 print(name,flush=True)
 bpy.context.view_layer.update()
 vs=[];fs=[];data=defaultdict(list)
 for o,c,g in parts:
  m=o.data;mat=o.matrix_world.copy()
  norm=mat.to_3x3().inverted().transposed()
  verts=[mat@v.co for v in m.vertices]
  ns=[(norm@v.normal).normalized() for v in m.vertices]
  polys=[tuple(p.vertices) for p in m.polygons];l=len(vs)
  vs+=verts;fs.extend([tuple(k+l for k in f) for f in polys])
  data[g].append((verts,ns,polys,c))
 tree=BVHTree.FromPolygons(vs,fs)
 for o,c,g in parts:bpy.data.objects.remove(o,do_unlink=True)
 parts.clear()
 root=bpy.data.objects.new(name,None);bpy.context.collection.objects.link(root)
 # Golden angle hemisphere samples over the full model and all parts.
 rays=[V((sin(i*2.39996)*sqrt(1-((i+.5)/48)**2),cos(i*2.39996)*sqrt(1-((i+.5)/48)**2),(i+.5)/48)) for i in range(48)]
 for g,objects in data.items():
  verts=[];faces=[];cols=[]
  for pts,ns,polys,c in objects:
   base=color(c);l=len(verts)
   verts.extend(pts);faces.extend([tuple(k+l for k in f) for f in polys])
   for p,n in zip(pts,ns):
    x,y,z=xyz(n)
    occ=0
    rot=V((0,0,1)).rotation_difference(n)
    pp=p+n*(.049 if big else .014)
    reach=5.9 if big else 1.03
    for ray in rays:
     d=tree.ray_cast(pp,rot@ray,reach)[3]
     if d is not None:occ+=(1-d/reach)
    ao=max(.46,1-.0163*occ)
    if c=='glint':ao=1
    cols.extend([min(1,max(.01,t*ao)) for t in base]+[surface_class(name,g,c)/16.])
  m=bpy.data.meshes.new(g);m.from_pydata(verts,[],faces);m.update()
  for f in m.polygons:f.use_smooth=True
  att=m.color_attributes.new(name='Light',type='FLOAT_COLOR',domain='POINT')
  att.data.foreach_set('color',cols)
  obj=bpy.data.objects.new(g,m);bpy.context.collection.objects.link(obj)
  obj.parent=root
  obj.data.materials.append(paint)
 bpy.ops.object.select_all(action='DESELECT')
 for obj in [root,*root.children]: obj.select_set(True)
 bpy.context.view_layer.objects.active=root
 bpy.ops.export_scene.gltf(filepath=D+'/'+name+'.glb',export_format='GLB',use_selection=True,export_vertex_color='ACTIVE',export_materials='NONE',export_all_vertex_colors=True,export_active_vertex_color_when_no_material=True)
 root.location=(len(all_roots)%3*55,60*(len(all_roots)//3),0)
 all_roots.append(root)
paint=bpy.data.materials.new('Studio albedo with ambient occlusion');paint.use_nodes=True
nt=paint.node_tree;v=nt.nodes.new('ShaderNodeVertexColor');v.layer_name='Light'
em=nt.nodes.new('ShaderNodeEmission');nt.links.new(v.outputs[0],em.inputs[0]);nt.links.new(em.outputs[0],nt.nodes.get('Material Output').inputs[0])
bpy.context.scene.view_settings.view_transform='Standard'
if __name__=='__main__':
 for a,fn in enumerate([fox,owl,raccoon]):
  torso(a);fn();bake(fn.__name__,True)
 for i,c in enumerate(['coral','lemon','sky','lagoon']):
  ship(c);bake('boat'+str(i));token(c);bake('chip'+str(i))
 die();bake('dice')
 cup();bake('cup',True)
 bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath('source/Lamplight.blend'),compress=True)
