"""Run with blender -b --factory-startup --python blender/make_pieces.py.
Dimensions are estimated in centimetres. All meshes have a bottom-centred origin.
The generated library contains the 200 non-card pieces from the box inventory.
"""
import bpy, os, json, math, sys, random, bmesh
from mathutils import Vector
from pathlib import Path
from math import sin, cos, pi, radians

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "blender"
GEN = ROOT / "build"
GEN.mkdir(exist_ok=True)
random.seed(47)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene
sc.name="01 • Component library"
sc.unit_settings.system='METRIC'
sc.unit_settings.scale_length=.01
sc.unit_settings.length_unit='MILLIMETERS'
mats={}
def linear(h):
    def convert(c):
        v=int(c,16)/255
        return v/12.92 if v<=.04045 else ((v+.055)/1.055)**2.4
    return tuple(convert(h[i:i+2]) for i in (0,2,4))+(1,)
def color(mat,key,h,wood=True,rough=.37):
    rgba=linear(h)
    mat.use_nodes=True
    mat.diffuse_color=rgba
    mat.roughness=rough
    n=mat.node_tree.nodes
    link=mat.node_tree.links.new
    bs=n.get("Principled BSDF")
    bs.inputs["Base Color"].default_value=rgba
    bs.inputs["Roughness"].default_value=rough
    if not wood:return mat
    bs.inputs["Coat Weight"].default_value=.115
    bs.inputs["Coat Roughness"].default_value=.31
    tc=n.new('ShaderNodeTexCoord');tc.location=(-950,45)
    vec=n.new('ShaderNodeVectorMath');vec.operation='MULTIPLY';vec.location=(-740,40)
    vec.inputs[1].default_value=(14,18,2.4) if key!='Walnut' else (1,19,15)
    link(tc.outputs['Object'],vec.inputs[0])
    noise=n.new('ShaderNodeTexNoise');noise.location=(-535,44)
    noise.inputs['Scale'].default_value=2.75;noise.inputs['Detail'].default_value=3.2
    noise.inputs['Roughness'].default_value=.65;noise.inputs['Distortion'].default_value=.44
    link(vec.outputs[0],noise.inputs['Vector'])
    ramp=n.new('ShaderNodeValToRGB');ramp.location=(-320,60)
    for stop,k,pos in zip(ramp.color_ramp.elements,[.73,1.13],[.19,.8]):
        stop.color=tuple(min(1,x*k) for x in rgba[:3])+(1,);stop.position=pos
    link(noise.outputs[0],ramp.inputs[0]);link(ramp.outputs[0],bs.inputs['Base Color'])
    bump=n.new('ShaderNodeBump');bump.location=(-245,-235)
    bump.inputs['Strength'].default_value=.092;bump.inputs['Distance'].default_value=.006
    link(noise.outputs[0],bump.inputs['Height']);link(bump.outputs[0],bs.inputs['Normal'])
    return mat
def material(key,h,wood=True,rough=.38):
    mats[key]=color(bpy.data.materials.new(key),key,h,wood,rough)
for a,h in [('Crimson','C6292D'),('Cobalt','174691'),('Jade','068455'),('Ochre','F8BA27'),
            ('Spice','FB7112'),('Solari','D3D2C9'),('Water','41C1F3'),('Mentat','262328'),
            ('Walnut','442B20')]:material(a,h)
material('Felt','15322F',False,.81)
material('Paper edge','51382D',False,.73)
material('Gold','D3993F',False,.38)
def printed(name,path,base=None):
    mat=bpy.data.materials.new(name);mat.use_nodes=True
    img=bpy.data.images.load(str(path),check_existing=True)
    nt=mat.node_tree;bs=nt.nodes.get('Principled BSDF')
    tex=nt.nodes.new('ShaderNodeTexImage');tex.image=img;tex.location=(-630,50);tex.extension='CLIP'
    bs.inputs["Roughness"].default_value=.59
    src=tex.outputs['Color']
    if base:
        mix=nt.nodes.new('ShaderNodeMixRGB');mix.location=(-275,105)
        mix.inputs[1].default_value=linear(base)
        nt.links.new(tex.outputs['Alpha'],mix.inputs[0]);nt.links.new(src,mix.inputs[2]);src=mix.outputs[0]
    nt.links.new(src,bs.inputs['Base Color'])
    mats[name]=mat
    return mat
def collection(parent,name):
    col=bpy.data.collections.new(name);parent.children.link(col);return col
def polygon(name,pts,height,vertical=False,bevel=.045,segments=3):
    count=len(pts)
    vertices=[(x,y,z) if not vertical else (x,height/2-z,y) for z in (0,height) for x,y in pts]
    faces=[tuple(reversed(range(count))),tuple(range(count,count*2))]
    for i in range(count):
        j=(i+1)%count
        faces.append((i,j,j+count,i+count))
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata(vertices,[],faces);mesh.update()
    bm=bmesh.new();bm.from_mesh(mesh)
    bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
    if bevel:
        bmesh.ops.bevel(bm,geom=list(bm.edges),offset=bevel,segments=segments,profile=.5,
                        affect='EDGES',clamp_overlap=True)
    bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
    assert all(e.is_manifold for e in bm.edges),name
    lo=min(p.co.z for p in bm.verts)
    for p in bm.verts:p.co.z-=lo
    for f in bm.faces:f.smooth=False
    bm.to_mesh(mesh);bm.free();mesh.update()
    return mesh
def rect(w,d):return [(-w/2,-d/2),(w/2,-d/2),(w/2,d/2),(-w/2,d/2)]
def ring(d,k=32):return [(cos(i*2*pi/k)*d*.5,sin(i*2*pi/k)*d*.5) for i in range(k)]
def mirror(path):return path+[(-x,y) for x,y in path[::-1] if x!=0]
def tile(name,diam,icon,base,kind=40):
    mesh=polygon(name,ring(diam,kind),.164,bevel=.018,segments=2)
    mesh.materials.append(mats['Paper edge'])
    ident={'Family Atomics':'atomics','First player':'first'}.get(name)
    if not ident:
        family,faction=name.split(' • ')
        ident=family+'-'+str(factions.index(faction))
    mesh.materials.append(printed(name+' • Ink',GEN/('face-'+ident+'.png')))
    uv=mesh.uv_layers.new(name='Face')
    for p in mesh.polygons:
        if p.normal.z>.91:p.material_index=1
        for i in p.loop_indices:
            x,y,_=mesh.vertices[mesh.loops[i].vertex_index].co
            uv.data[i].uv=(.5+x/(diam*1.01),.5+y/(diam*1.01))
    return mesh
web={}
def make(name,points,h,upright=False,b=.047,s=3):
    if name not in web: web[name]=polygon(name+" • browser",points,h,upright,b,1)
    mesh=polygon(name,points,h,upright,b,s)
    mesh.materials.append(mats['Crimson'])
    return mesh
def create(col,key,mesh,paint,x,y,z=0,deg=0):
    ob=bpy.data.objects.new(key,mesh);col.objects.link(ob)
    ob.location=(x,y,z);ob.rotation_euler[2]=radians(deg)
    if paint:
        ob.material_slots[0].link='OBJECT';ob.material_slots[0].material=mats[paint]
    return ob
shape={
'agent':make('Agent • upright',mirror([(.492,0),(.389,.32),(.362,.602),(.676,.93),(.409,1.55),(.303,1.59),(.141,1.981),(.084,2.028)]),.755,True,.057,4),
'mentat':make('Mentat • upright',[(-.59,0),(-.44,.39),(-.56,1.03),(-.52,1.35),(-.26,1.79),(-.32,2.08),(-.42,2.14),(-.42,2.26),(.20,2.39),(.38,2.35),(.38,2.19),(.551,2.05),(.383,1.99),(.33,1.64),(.137,1.58),(.411,1.003),(.569,0)],.79,True,.046),
'cube':make('Troop • cube',rect(.805,.805),.805,b=.067),
'water':make('Water • drop',mirror([(0,-.666),(.176,-.633),(.355,-.529),(.471,-.371),(.508,-.177),(.483,.023),(.391,.223),(.23,.455),(.098,.646),(.032,.79)]),.591,b=.048),
'spice-1':make('Spice • one',ring(1.059,6),.399,b=.038),
'spice-5':make('Spice • five',ring(1.623,6),.621,b=.05),
'solari-1':make('Solari • one',ring(1.032),.373,b=.04),
'solari-5':make('Solari • five',ring(1.535),.622,b=.05),
'score':make('Score • disc',ring(1.16),.41,b=.044),
'councilor':make('Council • disc',ring(1.397),.36,b=.045),
'control':make('Control • banner',[(-.621,-.66),(0,-.34),(.621,-.66),(.621,.66),(-.621,.66)],.28,b=.032),
'combat':make('Combat • octagon',ring(1.312,8),.405,b=.044),
'dreadnought':make('Dreadnought • Ix',[(-1.246,-.343),(-.952,-.638),(.374,-.638),(.608,-.521),(.997,-.519),(1.282,-.223),(1.27,.3),(.797,.387),(.445,.773),(-.024,.773),(-.191,.547),(-.974,.322),(-1.246,.034)],.692,b=.065),
'freighter':make('Freighter • Ix',mirror([(.067,-.808),(.718,-.608),(.721,-.467),(.239,-.131),(.137,.72)]),.496,b=.039),
'research':make('Research • Immortality',ring(1.098,6),.45,b=.035),
'tleilaxu':make('Tleilaxu • Immortality',ring(1.041),.43,b=.043),
'atomics':tile('Family Atomics',1.705,'genetic-marker','251F24',6),
'first':tile('First player',2.615,'makers','6B3D22'),
}
factions=['emperor','spacing-guild','bene-gesserit','fremen']
for j,f in enumerate(factions):
    for k,d in [('alliance',2.312),('baron',1.233),('snooper',1.37)]:
        shape[k+'-'+str(j)]=tile(k+' • '+f,d,f,['352D22','511C1A','452B55','11435D'][j],8 if k=='alliance' else 36)


# Export evaluated local positions and corner normals in browser Y-up space.
# The runtime retains the exact outlines and bevels and uses its own player colours.
def export_geometry():
    meshes={}
    for key,mesh in shape.items():
        if key.startswith(('alliance-','baron-','snooper-')):continue
        mesh=web.get(mesh.name,mesh)
        mesh.calc_loop_triangles()
        pts=[];lut={};indices=[]
        for tri in mesh.loop_triangles:
            for j in tri.loops:
                loop=mesh.loops[j];p=mesh.vertices[loop.vertex_index].co;n=loop.normal
                row=tuple(round(v*10000) for v in [p.x,p.z,-p.y,n.x,n.z,-n.y])
                if row not in lut:lut[row]=len(pts)//6;pts.extend(row)
                indices.append(lut[row])
        meshes[key]={'v':pts,'i':indices}
    (OUT/'pieces.json').write_text(json.dumps(meshes,separators=(',',':')))
export_geometry()
library=collection(sc.collection,"Inventory • 200 physical pieces")
counts={}
records=[]
def put(col,sku,key,paint,x,y,a=0,z=0):
    i=counts[sku]=counts.get(sku,0)+1
    ob=create(col,key.title()+' • '+str(i).zfill(2)+' • '+(paint or 'Print'),shape[key],paint,x,y,z,a)
    ob['inventory_id']=sku
    ob['variant']=key
    ob['set']=sku.split('-')[0]
    records.append(dict(id=sku,mesh=key,finish=paint or 'ink',object=ob.name))
    return ob
players=['Crimson','Cobalt','Jade','Ochre']
for j,paint in enumerate(players):
    col=collection(library,'Player '+str(j+1)+' • '+paint)
    y=3.6-3.07*j
    for i in range(3):put(col,'base-player-agent','agent',paint,-14.55+1.6*i,y,8)
    for i in range(16):put(col,'base-player-cube','cube',paint,-9.73+.943*(i%8),y-.47+.94*(i//8))
    for i in range(3):put(col,'base-player-control-marker','control',paint,-1.85+1.45*i,y)
    put(col,'base-player-score-marker','score',paint,2.62,y+.63)
    put(col,'base-player-combat-marker','combat',paint,2.62,y-.73)
    put(col,'base-player-councilor-token','councilor',paint,4.31,y)
    for i in range(2):put(col,'ix-player-dreadnought','dreadnought',paint,6.68+2.8*i,y)
    put(col,'ix-player-freighter','freighter',paint,11.97,y)
    put(col,'immortality-player-research-token','research',paint,13.64,y+.65)
    put(col,'immortality-player-tleilaxu-token','tleilaxu',paint,13.64,y-.65)
    put(col,'immortality-player-family-atomics-token','atomics',None,15.38,y)
bank=collection(library,'Shared • supply')
for i in range(20):
    put(bank,'base-token-spice-1','spice-1','Spice',-14.82+1.167*(i%10),8.66+1.22*(i//10),0)
    put(bank,'base-token-solari-1','solari-1','Solari',-1.55+1.16*(i%10),8.66+1.22*(i//10))
for i in range(3):put(bank,'base-token-spice-5','spice-5','Spice',-14.5+1.92*i,6.96)
for i in range(4):put(bank,'base-token-solari-5','solari-5','Solari',-1.28+1.9*i,6.96)
for i in range(15):put(bank,'base-token-water','water','Water',10.61+1.193*(i%5),6.44+1.74*(i//5),-9)
put(bank,'base-token-mentat','mentat','Mentat',7.92,6.67,-8)
tokens=collection(library,'Cardboard • faction counters')
for i in range(4):
    put(tokens,'base-token-alliance-token','alliance-'+str(i),None,-14.34+2.68*i,-8.89)
    put(tokens,'base-token-baron-harkonnen-token','baron-'+str(i),None,-2.98+1.66*i,-8.89)
    put(tokens,'ix-token-snooper-token','snooper-'+str(i),None,4.7+1.78*i,-8.89)
put(tokens,'base-token-first-player-marker','first',None,14.12,-8.89)
inventory=json.loads((ROOT.parent/'Dune-Imperium-Inventory.json').read_text())
expected={v['id']:v['copies'] for v in inventory['accessories'] if v['group'] in ['player','token']}
assert counts==expected,(counts,expected)
assert len(records)==200
(OUT/'inventory.json').write_text(json.dumps({'unit':'cm','counts':counts,'pieces':records},indent=2)+'\n')
print('Verified 200 inventory objects',flush=True)
bpy.context.view_layer.update()
# GLB gets a lacquer base colour. The editable Blender file retains the wood shader.
bpy.ops.object.select_all(action='SELECT')
saved=[]
for mat in mats.values():
    if mat.name in ('Felt','Paper edge','Gold') or mat.name.endswith('Ink'):continue
    bs=mat.node_tree.nodes.get('Principled BSDF')
    for pin in ['Base Color','Normal']:
        for link in list(bs.inputs[pin].links):
            saved.append((mat,link.from_socket,link.to_socket));mat.node_tree.links.remove(link)
try:
    bpy.ops.export_scene.gltf(filepath=str(OUT/'Dune-Pieces.glb'),export_format='GLB',use_selection=True,
        export_extras=True,export_cameras=False,export_lights=False,export_yup=True,export_animations=False)
finally:
    for mat,a,b in saved:mat.node_tree.links.new(a,b)
bpy.ops.object.select_all(action='DESELECT')
def base(col,x,y,z,w,d,h,paint,bev=.03):
    return create(col,paint,make(paint,rect(w,d),h,b=bev),paint,x,y,z)
def printed_plane(col,label,path,x,y,z,w,d):
    mesh=bpy.data.meshes.new(label)
    mesh.from_pydata([(a,b,0) for a,b in rect(w,d)],[],[(0,1,2,3)])
    uv=mesh.uv_layers.new(name='Board UV')
    for i,v in enumerate([(0,0),(1,0),(1,1),(0,1)]):uv.data[i].uv=v
    mesh.materials.append(printed(label,path))
    return create(col,label,mesh,None,x,y,z)
def aim(obj,target):
    obj.rotation_euler=(Vector(target)-obj.location).to_track_quat('-Z','Y').to_euler()
def studio(s,pos,target,lens,size,samples=14,focus=0):
    s.render.engine='CYCLES'
    s.cycles.samples=samples;s.cycles.max_bounces=4;s.cycles.use_denoising=False
    s.cycles.device='CPU';s.render.image_settings.file_format='PNG';s.render.resolution_percentage=100
    s.render.resolution_x,s.render.resolution_y=size
    s.view_settings.exposure=-.38
    s.view_settings.view_transform='AgX';s.view_settings.look='AgX - Medium High Contrast'
    w=bpy.data.worlds.new('Studio • silk');w.use_nodes=True
    w.node_tree.nodes['Background'].inputs[0].default_value=(.52,.63,.78,1)
    w.node_tree.nodes['Background'].inputs[1].default_value=.36;s.world=w
    studio=collection(s.collection,'Studio')
    def light(label,location,color,energy,dim):
        ld=bpy.data.lights.new(label,'AREA')
        ob=bpy.data.objects.new(label,ld);studio.objects.link(ob);ob.location=location;aim(ob,target)
        ld.energy=energy;ld.shape='DISK';ld.size=dim;ld.color=color
    light('Softbox • apricot',(-14,-7,21),(1,.88,.72),7400,12.5)
    light('Softbox • white rim',(8,13,15),(.87,.93,1),3600,10)
    light('Bounce • fill',(13,-9,13),(.89,.93,1),1250,16)
    cd=bpy.data.cameras.new('Macro')
    cam=bpy.data.objects.new('Macro',cd);studio.objects.link(cam);s.camera=cam;cam.location=pos
    cd.lens=lens;cd.clip_start=.01;cd.clip_end=500
    aim(cam,target)
    if focus:cd.dof.use_dof=True;cd.dof.focus_distance=(Vector(pos)-Vector(target)).length;cd.dof.aperture_fstop=focus
    return studio
studio1=studio(sc,(0,-23,49),(0,-.28,.44),48,(1760,1160),72)
base(studio1,0,0,-.65,80,66,.6,'Walnut')
base(studio1,.46,0,-.075,34.9,23.4,.062,'Gold',.015)
base(studio1,.46,0,-.02,34.67,23.18,.02,'Felt',.006)
stage=bpy.data.scenes.new("02 • Arrakeen")
stage.unit_settings.system='METRIC';stage.unit_settings.scale_length=.01;stage.unit_settings.length_unit='MILLIMETERS'
studio2=studio(stage,(3.5,-21.1,13.8),(-1.02,.10,.75),49,(1850,1140),132,.125)
table=collection(stage.collection,"Board • Ix and Immortality")
# The hero shot is centered on Carthag, Arrakeen and the Imperial Basin.
cx,cy=833,471
unit=.0428
base(table,0,0,-.6,170,170,.345,'Felt')
base(table,(900-cx)*unit,(cy-600)*unit,-.26,1800*unit,1200*unit,.255,'Paper edge')
printed_plane(table,'Integrated board',ROOT/'build/both.webp',(900-cx)*unit,(cy-600)*unit,0,1800*unit,1200*unit)
demo=collection(stage.collection,"Pieces • demonstration")
def at(kind,col,x,y,turn=0,z=.008):
    return create(demo,kind,shape[kind],col,(x-cx)*unit,(cy-y)*unit,z,turn)
at('agent','Crimson',750,388,16)
at('agent','Cobalt',949,345,-20)
at('agent','Ochre',940,526,-16)
at('agent','Jade',711,603,12)
at('agent','Ochre',554,487,6)
at('agent','Jade',852,179,-14)
at('control','Cobalt',930,406,-1)
at('control','Crimson',725,446,0)
at('control','Ochre',916,590,0)
for i,(x,y,a) in enumerate([(841,576,3),(865,575,15),(852,601,-9),(882,604,1)]):
    at('cube','Crimson',x,y,a)
for x,y,h in [(635,549,-8),(657,551,7),(633,580,19)]:at('cube','Jade',x,y,h)
for x,y,a in [(989,623,4),(1021,617,11),(1005,596,-12)]:at('spice-1','Spice',x,y,a)
for x,y,a in [(617,395,-25),(644,397,5)]:at('water','Water',x,y,a)
at('solari-5','Solari',860,275,20)
at('solari-1','Solari',891,288,-13)
for i in range(3):at('cube','Cobalt',830+23*i,310,random.uniform(-4,4))
at('dreadnought','Ochre',791,653,9)
for x,y in [(798,556),(779,578)]:at('cube','Ochre',x,y,-7)
bpy.context.window.scene=sc
for area in bpy.context.screen.areas:
    if area.type=='VIEW_3D':
        area.spaces.active.region_3d.view_perspective='CAMERA'
        area.spaces.active.shading.color_type='MATERIAL'
        area.spaces.active.overlay.show_overlays=False
bpy.ops.file.pack_all()
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'Dune-Pieces.blend'),compress=True)
for scene,name in [(stage,'Dune-Arrakeen'),(sc,'Dune-Components')]:
    scene.render.filepath=str(GEN/(name+'.png'))
    if '--draft' in sys.argv:
        scene.render.resolution_percentage=52;scene.cycles.samples=5
    bpy.ops.render.render(write_still=True,scene=scene.name)

