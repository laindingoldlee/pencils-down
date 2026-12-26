"""Regenerate with Blender 4.3: blender -b -t 4 -P tools/dune/chamber/chamber.py
Authoring dimensions in centimetres. The glTF export is in metres, Y up.
The wall, vault and seating gallery share a single editable 60-degree bay.
"""
from pathlib import Path
from math import pi, sin, cos, sqrt, tau, asin
import bpy

SRC = Path(__file__).resolve().parent
OUT = SRC.parents[2] / 'games/dune/public/room.glb'
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = 'METRIC'
scene.unit_settings.length_unit = 'CENTIMETERS'
scene.world = bpy.data.worlds.new('Night air')
scene.world.color = (.05,.12,.23)

def finish(name, color, metal=0, rough=.58):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes.get('Principled BSDF')
    rgb = tuple((int(color[i:i+2],16)/255)**2.2 for i in (0,2,4)) + (1,)
    m.diffuse_color = rgb
    for k,v in [('Base Color',rgb),('Metallic',metal),('Roughness',rough)]:
        b.inputs[k].default_value = v
    return m

wall=finish('Strata','215474')
gallery=finish('Intaglio','315367')
vault=finish('Vault','142d48')
sky=finish('Oculus','ceefff')
floor=finish('Dais','506885',.14,.56)
ink=finish('Channels','0c1c2c',.25,.56)
steel=finish('Pewter','96b2c5',.52,.39)
basalt=finish('Basalt','1c3346',.15,.54)
lamp=finish('Opal','d5f6ff')
wood=finish('Ebony','192c39',.18,.44)
foil=finish('Inlay','a69c83',.66,.36)
field=finish('Obsidian','172733',.13,.46)
etch=finish('Engraving','627384',.46,.45)

class Shape:
    """Rows run radially outward or up, rings run counter-clockwise."""
    def __init__(self, name):
        self.name=name
        self.v=[]; self.f=[]; self.faces=[]; self.uv=[]; self.mats=[]
    def patch(self, rows, mats, smooth=False):
        idx = len(self.v)
        n = len(rows[0])
        for j,row in enumerate(rows):
            for i,(pos,uv) in enumerate(row):
                self.v.append(tuple(c*.01 for c in pos)); self.uv.append(uv)
                if i and j:
                    a=idx+j*n+i
                    # Triangle fans share the same central point. Drop the repeated
                    # corner here so an exported fan has no degenerate triangles.
                    points={self.v[k]:k for k in (a-n-1,a-1,a,a-n)}
                    if len(points)<3: continue
                    self.f.append(tuple(points.values()))
                    m=mats[j-1] if isinstance(mats,list) else mats
                    if m not in self.mats: self.mats.append(m)
                    self.faces.append((self.mats.index(m),smooth))
    def wheel(self, profile, mats, n=32, start=-pi/6, sweep=pi/3, smooth=False,
              at=(0,0), uv=None):
        rows=[]
        for j,(r,h) in enumerate(profile):
            row=[]
            for i in range(n+1):
                t=i/n; a=start+sweep*t
                x=at[0]+r*cos(a); y=at[1]+r*sin(a)
                row.append(((x,y,h),uv(t,r,h) if uv else (t,j/len(profile))))
            rows.append(row)
        self.patch(rows,mats,smooth)
    def commit(self, copies=1, radius=0, first=0):
        mesh=bpy.data.meshes.new(self.name)
        mesh.from_pydata(self.v,[],self.f)
        for m in self.mats: mesh.materials.append(m)
        layer=mesh.uv_layers.new()
        for face,(i,smooth) in zip(mesh.polygons,self.faces):
            face.material_index=i; face.use_smooth=smooth
            for k in face.loop_indices:
                layer.data[k].uv=self.uv[mesh.loops[k].vertex_index]
        mesh.update()
        for i in range(copies):
            a=first+tau*i/copies
            obj=bpy.data.objects.new(self.name,mesh)
            scene.collection.objects.link(obj)
            obj.rotation_euler.z=a
            obj.location=(radius*.01*cos(a),radius*.01*sin(a),0)
        return obj

# Concentric stone pavement. Narrow dark risers on the two outer steps.
d=Shape('Stone court')
rings=[(.001,-76),(130,-76),(252,-76),(288,-76),(289,-76.4),(290,-76.4),
       (291,-76),(302,-76),(302,-69.5),(303,-68.5),(398,-68.5),(399,-69),
       (400,-69),(401,-68.5),(426,-68.5),(426,-62),(427,-61),(512,-61),
       (546,-61),(610,-61),(628,-61),(635,-62),(648,-62)]
d.wheel(rings,[ink if j in (4,7,11,14) else steel if j in (8,15) else floor
               for j in range(len(rings)-1)],n=128,start=0,sweep=tau,
               uv=lambda t,r,h:(t,r/648))
d.commit()

# Cut a tapering half-well into each bay. The strata bow down at its throat.
R=635
H=349
w=Shape('Vault recess')
rows=[]
for j in range(78):
    v=j/77
    h=-76+v*(H+76)
    k=max(0,(h-8)/(H-8))
    width=119*sqrt(max(0,1-(1-k)**2))*(1.045-.21*k**6)
    row=[]
    for i in range(-32,33):
        # Sample the concave cross section by angle, keeping vertices on the
        # tangent at both lips instead of stair-stepping a rectangular grid.
        q=abs(i)/20
        lip=asin(max(.1,width)/R)
        b=lip*sin(min(1,q)*pi/2)+max(0,q-1)*(pi/6-lip)/.6
        a=b if i>0 else -b
        t=a/(pi/3)+.5
        hollow=width*max(0,cos(min(1,q)*pi/2))
        rough=(sin(11*h+2*sin(17*a))+sin(h*23+4*a)+sin(36*a+h*.18))*.53
        y=h-hollow*.185*sin(k*pi)
        r=R+hollow+rough*sin(v*pi)*cos(a*3)
        row.append(((r*cos(a),r*sin(a),y),(t,v)))
    rows.append(row)
w.patch(rows,wall,True)
# Roof aperture and a continuous ceiling ring.
w.wheel([(R+145,H+.2),(R-125,H+.2),(R-128,H),(490,H),(410,371),(310,400),
         (208,414),(142,418),(140,422),(84,428),(.001,431)],
        [vault]*10,32,smooth=True,uv=lambda t,r,h:(t,r/800))
# Large tapered light throats. Aperture surface fitted over the cut in the wall.
w.wheel([(.001,H-1.5),(56,H-2),(84,H-1.5),(97,H-1),(102,H-.6),(103,H-.2)],
        sky,n=48,start=0,sweep=tau,smooth=True,at=(R-5,0),
        uv=lambda t,r,h:(t,r/103))
w.commit(6,first=pi/6)

g=Shape('Curved gallery')
for side in (-1,1):
    a= .079 if side>0 else -pi/6
    da=pi/6-.079
    # Backless stone bench, salt-white light beneath its lip.
    profile=[(625,-61),(609,-60),(604,-56),(604,-21),(603,-17),(594,-16),
       (550,-16),(543,-12),(542,-5),(543,-3),(545,-2),(580,-1),
       (602,-1),(608,1),(608,5),(609,6),(615,6),(617,5),(619,0),(637,0)]
    # Run from floor up the front and then over the top.
    g.wheel(profile,[basalt,ink,gallery,ink,steel,ink,basalt,basalt,steel,basalt,
          lamp,basalt,basalt,basalt,steel,lamp,steel,ink,basalt],12,a,da,
          uv=lambda t,r,h:(t,(h+56)/35))
    # Carved shadow grooves under the cantilever.
    g.wheel([(604,-55),(601,-54),(601,-53),(604,-52),(603.9,-49),(603,-48),
             (603,-47),(604,-46)], [basalt,ink,basalt,gallery,ink,steel,ink],
            12,a,da,uv=lambda t,r,h:(t,(h+56)/35))
    # End panels close exposed radial cuts.
    for edge in [a if side>0 else a+da]:
        for (r1,h1),(r2,h2) in zip(profile,profile[1:]):
            def b(r,h): return ((r*cos(edge),r*sin(edge),h),(r*.02,h*.02))
            g.patch([[b(r1,h1),b(r2,h2)],[b(635,h1),b(635,h2)]],basalt)
    for n in range(2):
        t=side*(.19+n*.23)
        g.wheel([(1,-8),(43,-9),(44,-12),(42,-16),(28,-23),(15,-26),
                 (12,-27),(8,-25),(1,-25)],
                [ink,steel,basalt,steel,basalt,steel,ink,ink],
                n=16,start=0,sweep=tau,at=(555*cos(t),555*sin(t)),smooth=True)
g.wheel([(630,-61),(629,-53),(631,-51),(635,-51)], [ink,lamp,steel])
g.commit(6,first=pi/6)

# The eight clipped edges of the table. The board rests flush at height zero.
def polygon(pad):
    a,b,c=108-pad,92-pad,22-pad*(2-sqrt(2))
    return [(a,b-c),(a-c,b),(-a+c,b),(-a,b-c),(-a,-b+c),(-a+c,-b),
            (a-c,-b),(a,-b+c),(a,b-c)]

table=Shape('Carved apron')
profile=[(5.3,-.38),(5.28,.15),(5.14,.35),(4.6,.35),(4.5,.21),(4.1,.21),
   (3.95,.42),(3.65,.6),(1.1,.6),(.6,.45),(.2,.17),(0,-.3),(0,-1.35),
   (.28,-1.64),(.6,-1.7),(.6,-2.1),(.15,-2.2),(0,-2.4),(0,-3.72),(.3,-4),
   (1.65,-4.2),(1.72,-5.2),(1.9,-5.4),(1.9,-11.4),(1.72,-11.7),
   (1.72,-12.55),(2.12,-13.1),(3.94,-14.5),(4.2,-14.9),(5.1,-15.4),(6,-15.6),
   (11,-15.6),(11,-17),(12,-17.3),(13,-18),(14,-18), (14,-19),(15,-19.3),(48,-19.3)]
rim=[wood]*(len(profile)-1)
for j in [1,3,5,9,11,13,19,21,23,25,28,31,35]:
    rim[j]=foil if j in (1,5,13,21,23,28) else steel
rim[22]=etch
table.patch([[((x,y,h),(i, h/-15)) for i,(x,y) in enumerate(polygon(d))]
             for d,h in profile],rim)
table.patch([[((x*k,y*k,-19.3),(x/90,y/90)) for x,y in polygon(48)] for k in [1,0]],wood)
table.commit()
mat=Shape('Playing surface')
# Fan reaches beyond inner lip to prevent hairline cracks at grazing angles.
mat.patch([[((x*k,y*k,0),(x*k/216+.5,y*k/184+.5)) for x,y in polygon(5.25)]
           for k in [0,1]],field)
mat.commit()

# Small stepped feet and longitudinal lines of engraved brass on the apron.
legs=Shape('Turned feet')
for x in (-85,85):
    for y in (-69,69):
        p=[(.001,-13),(14,-13),(14,-17),(11,-18),(10,-20),(10,-22),
           (9,-23),(9,-25),(7,-28),(6.8,-30),(6,-31),(6,-34),(6.4,-35),
           (6.4,-37),(6,-38),(5.1,-42),(4.5,-63),(4.6,-64),(5,-65),
           (5,-66),(4.8,-67),(4.5,-68),(4,-72),(4,-75),(4.4,-75.5),(4.4,-76)]
        legs.wheel(p,[foil if j in (4,9,13,17,19,23) else steel if j in (5,7) else wood
                       for j in range(len(p)-1)],n=12,start=pi/12,sweep=tau,at=(x,y))
legs.commit()
# Cantilevered recessed plaques, the four seats have identical ornamentation.
panels=Shape('Chased borders')
for (x1,y1),(x2,y2) in zip(polygon(1.82),polygon(1.82)[1:]):
    length=((x2-x1)**2+(y2-y1)**2)**.5
    def vertex(x,h,k=0):
        return ((x1+(x2-x1)*x/length+(y2-y1)*k/length,
                 y1+(y2-y1)*x/length-(x2-x1)*k/length,h),(x/14,h/6))
    for center in ([length/2] if length<40 else [length*.18,length*.5,length*.82]):
        size=length*(.39 if length<40 else .105)
        rows=[]
        for s,k in [(0,0),(.33,.29),(.59,.29),(.81,.08)]:
            a,b=center-size+s,center+size-s
            top,bot=-5.7-s,-11.1+s
            rows.append([vertex(x,h,k) for x,h in [(a,bot),(b,bot),(b,top),(a,top),(a,bot)]])
        panels.patch(rows,[wood,foil,wood])
        panels.patch([[vertex(x,h,.073) for x in (a,b)] for h in (bot,top)],wood)
        for i in range(-4,5):
            u=center+i*size*.192
            delta=.93+.28*cos(i*pi/2)
            panels.patch([[vertex(u+dx+dy*.43,h,.095) for dx in (-.17,.17)]
                          for dy,h in [(-1,-8.4-delta),(1,-8.4+delta)]],steel)
            panels.patch([[vertex(u+dx-dy*.43+.97,h,.095) for dx in (-.17,.17)]
                          for dy,h in [(-1,-8.4-delta),(1,-8.4+delta)]],foil)
panels.commit()

# Install a preview camera and area key in the authoring file only.
from mathutils import Vector
bpy.ops.object.camera_add(location=(0,-5.95,.58))
cam=bpy.context.object
cam.rotation_euler=(Vector((0,0,-.15))-cam.location).to_track_quat('-Z','Y').to_euler()
cam.data.lens=26; scene.camera=cam
bpy.ops.object.light_add(type='AREA',location=(-1,-1.5,3.2))
key=bpy.context.object
key.data.energy=440; key.data.shape='DISK'; key.data.size=3.7
key.rotation_euler=(-key.location).to_track_quat('-Z','Y').to_euler()
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(SRC/'Chamber.blend'),compress=True)
bpy.ops.export_scene.gltf(filepath=str(OUT), export_format='GLB',export_yup=True,
        export_cameras=False,export_lights=False,export_texcoords=True,
        export_normals=True,export_materials='EXPORT')
