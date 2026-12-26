"""blender -b -t 4 -P games/abraca-3d/blender/lantern.py
Export rigid props in metres, baked to their pivots. One scene unit = 25 cm.
"""
import sys
from pathlib import Path
sys.dont_write_bytecode=True
sys.path.insert(0,str(Path(__file__).parent))
from workshop import *
random.seed(813)
# Reuse the exact chair from the shared Blender watchroom, origin at the cushion.
bay=OUT.parents[1]/'rooms/lantern-bay/bay'
data=(bay/'tabletop/watchroom.glb').read_bytes()
length=struct.unpack_from('<I',data,12)[0]
model=json.loads(data[20:20+length])
def read(index):
    acc=model['accessors'][index]
    view=model['bufferViews'][acc['bufferView']]
    off=28+length+view.get('byteOffset',0)+acc.get('byteOffset',0)
    fmt={5123:'H',5125:'I',5126:'3f'}[acc['componentType']]
    return list(struct.iter_unpack('<'+fmt,data[off:off+acc['count']*struct.calcsize('<'+fmt)]))
finishes={'Leather':mat('Leather','4c3147'),'Walnut':mat('Walnut','77432a'),'Gilt':gold}
for node in model['nodes']:
    if not node['name'].startswith('Chair0_'):continue
    prim=model['meshes'][node['mesh']]['primitives'][0]
    material=finishes[model['materials'][prim['material']]['name']]
    verts=[(x*3.8,-(z+.79)*3.8,y*3.8) for x,y,z in read(prim['attributes']['POSITION'])]
    ids=[v[0] for v in read(prim['indices'])]
    mesh(verts,list(zip(*[iter(ids)]*3)),material,'Chair')['group']='Chair'
# The moonlit woods are concentric groves. Lower branches and ferns reach the sills.
def paint(name,h):
    return mat(name,h,0,.84)
bark=[paint('Spruce'+str(i),v) for i,v in enumerate(['213447','263b49','192d3c'])]
leaf=[paint('Needle'+str(i),v) for i,v in enumerate(['174552','225862','163941','347064'])]
fern=[paint('Bracken'+str(i),v) for i,v in enumerate(['206359','337664','488976'])]
sky=paint('Lunar','c8f6ff')
for ringN,distance in enumerate([13.9,16,20,25]):
    count=[14,22,32,39][ringN]
    for j in range(count):
        a=(j+R(-.22,.22)+.48)*2*pi/count
        r=distance+R(-1,1)
        p=Vector((sin(a)*r,cos(a)*r,-4))
        if p.y < -7 or (abs(p.x)<1.6 and p.y>0):continue
        thick=R(.115,.37)
        h=R(10,18)
        s=R(-1,1)
        trunk=random.choice(bark)
        slices=[(-.2,2.5),(.8,1.2),(3,1),(6,.83),(h,.25)]
        ob=lathe(p,[(thick*rad,k) for k,rad in slices],trunk,8,'Old pine',False)
        for v in ob.data.vertices:v.co.x+=v.co.z*s*.09
        for k in range(8 if ringN<2 else 4):
            z=R(4.4,13.5);t=R(0,6.28);length=R(.9,2.55)
            foot=p+Vector((z*s*.09,0,z))
            tip=foot+Vector((cos(t)*length,sin(t)*length,R(-.42,1.25)))
            beam(foot,tip,thick*.19,trunk,5)
            for jj in range(2 if ringN<2 else 1):
                pt=tip.lerp(foot,jj*.48)
                spread=length*R(.29,.57)
                verts=[(0,0,.48)]+[(cos(i*pi/7)*spread*R(.55,1.34),sin(i*pi/7)*spread*.61*R(.63,1.42),R(-.55,.06)) for i in range(14)]
                canopy=mesh(verts,[(0,i+1,1+(i+1)%14) for i in range(14)],random.choice(leaf),'Pine bough')
                canopy.location=pt;canopy.rotation_euler.z=t
for i in range(82):
    a=R(-1.96,1.96);r=R(12.9,17.5)
    p=Vector((sin(a)*r,cos(a)*r,-2.25))
    o=ball(p,R(.55,1.58),random.choice(leaf),8)
    o.scale=(1.3,1,R(.54,1.08))
    for j in range(8):
        t=R(0,6.28);size=R(.4,1.55)
        f=mesh([(0,0,0),(.51,-.213,.57),(.51,.21,.57),(.62,0,.67),(1,0,.63)],[(0,1,3),(0,3,2),(1,4,3),(2,3,4)],random.choice(fern),'Fern')
        f.location=p+Vector((0,0,.61));f.scale*=size;f.rotation_euler.z=t
ball((1.42,26,3.85),1.56,sky,24)
# Projecting bottle rails, amber vials and a suspended kettle at the masonry bays.
for side in [-1,1]:
    a=side*pi/4
    def loc(x,y,z):
        t=8.273+y
        return (cos(a)*x-sin(a)*t,sin(a)*x+cos(a)*t,z)
    oak=paint('Shelf','54301c')
    if side<0:
        for row,level in enumerate([-.607,.247,1.001,1.751]):
            box(loc(0,-.229,level),(5.32,.34,.068),oak,.012,a)
            for col in range(10):
                if (col+row)%3:continue
                x=(col-4.5)*.491;z=level+.04
                h=R(.21,.38)
                lathe(loc(x,-.25,z),[(0,0),(.11,0),(.125,.04),(.125,h),(.06,h+.06),(.06,h+.14),(.082,h+.15),(.082,h+.18),(0,h+.18)],random.choice([gold,oak,leaf[1]]),10)
                ring(loc(x,-.25,z+h+.14),.081,.012,gold,10)
    else:
        iron=mat('Kettle','342935',.59,.45)
        for x in [-.45,.45]:beam(loc(x,-.23,-1.35),loc(0,-.18,-.47),.019,iron)
        lathe(loc(0,-.25,-1.88),[(0,0),(.28,0),(.426,.167),(.44,.36),(.38,.55),(.44,.59),(.45,.64),(.37,.64),(.32,.55),(0,.51)],iron,28)
        ring(loc(0,-.25,-1.27),.436,.019,gold)
# A stitched, slouched velvet hat, with an asymmetric point and brass band.
velvet=mat('Velvet','493770',.05,.76)
verts=[];faces=[]
for j,(z,r,dx) in enumerate([(0,.14,0),(.01,.81,0),(.045,.825,0),(.083,.54,0),(.19,.47,0),(.47,.34,.04),(.71,.224,.1),(.88,.15,.24),(.92,.085,.42),(.81,.014,.58)]):
    for i in range(32):
        a=i*pi/16
        verts.append((dx+r*cos(a),r*sin(a),z+sin(a*2+.6)*r**3*.124))
        k=j*32+i
        if j:faces.append((k-32,j*32+(i+1)%32-32,j*32+(i+1)%32,k))
mesh(verts,faces,velvet,'Velvet',smooth=True)['group']='Hat'
lathe((0,0,0),[(.546,.088),(.522,.124),(.469,.21),(.46,.223)],gold,32)['group']='Hat'
for t in range(3):
    ring((0,0,.11+t*.052),.536-.031*t,.012,gold,32)['group']='Hat'
# Bake draw batches after modifiers, without putting Blender source data on the web.
b.context.view_layer.update()
dg=b.context.evaluated_depsgraph_get()
batches={}
for ob in list(S.objects):
    if ob.type!='MESH':continue
    ev=ob.evaluated_get(dg);me=ev.to_mesh()
    m=ob.data.materials[0];group=ob.get('group','Set')
    vs,fs=batches.setdefault((group,m),([],[]))
    n=len(vs)
    vs.extend([(ev.matrix_world@v.co)*.25 for v in me.vertices])
    fs.extend([tuple(i+n for i in f.vertices) for f in me.polygons])
    ev.to_mesh_clear()
b.ops.object.select_all(action="SELECT")
b.ops.object.delete(use_global=False)
for (group,m),(vs,fs) in batches.items():
    mesh(vs,fs,m,group+'_'+m.name,smooth=m.name.startswith(('Lunar','Velvet','Kettle')))
b.ops.export_scene.gltf(filepath=str(OUT/'public'/'grove.glb'),export_format='GLB',export_yup=True,export_texcoords=False,export_normals=True,export_materials='EXPORT')
