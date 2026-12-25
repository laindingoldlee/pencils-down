"""Eight animated, relief-cut magical seals. Blender 4.3, 24 fps. Local +Z faces the viewer.
The same evaluated keyframes are sampled into the real-time effects kit.
Run: blender -b -t 4 --python-exit-code 1 -P blender/spellcraft.py
"""
import bpy as b, math, gzip, json
from math import pi, sin, cos, tau, sqrt, atan2
from mathutils import Vector
from mathutils.geometry import tessellate_polygon
from pathlib import Path
b.ops.wm.read_factory_settings(use_empty=True)
scene=b.context.scene
root=Path(__file__).resolve().parents[1]
N=72
scene.frame_start=1;scene.frame_end=N*8
scene.render.fps=24
scene.render.resolution_x=1080;scene.render.resolution_y=1080;scene.render.resolution_percentage=100
scene.render.engine='CYCLES';scene.cycles.samples=2;scene.cycles.use_denoising=False
scene.world=b.data.worlds.new('Indigo velvet');scene.world.color=(.003,.002,.009)
scene.view_settings.view_transform='Standard'
scene.use_nodes=True
tree=scene.node_tree
fog=tree.nodes.new('CompositorNodeGlare');fog.glare_type='FOG_GLOW';fog.threshold=.65;fog.size=7;fog.quality='HIGH'
tree.links.new(tree.nodes['Render Layers'].outputs[0],fog.inputs[0])
tree.links.new(fog.outputs[0],tree.nodes['Composite'].inputs[0])
lens=b.data.cameras.new('Orthographic seal');lens.type='ORTHO';lens.ortho_scale=3.24
cam=b.data.objects.new('Camera',lens);scene.collection.objects.link(cam);cam.location=(0,0,6);scene.camera=cam
# The seven enamel shades run from a dark foundation to an iridescent edge.
styles=[
 ('古代巨龍','ff2737','ff9737','ffebe0'),('黑暗幽靈','ac4bff','ef82ff','f7ddff'),
 ('甜蜜的夢','ff56ae','ffabd9','fff3d7'),('貓頭鷹','f46422','ffb62e','fff1b2'),
 ('閃電暴風雨','ffc52c','fff68a','e8f3ff'),('暴風雪','229cff','53f3ff','e4ffff'),
 ('火球','ff5916','ffb31d','fff6a8'),('魔法藥水','09cc6c','aafa46','e1ffca')]
def tint(h,f=1):
    return [round((int(h[i:i+2],16)/255)**2.2*f,5) for i in (0,2,4)]
def rot(p,a):
    x,y=p;return (x*cos(a)-y*sin(a),x*sin(a)+y*cos(a))
def orbit(x,y,r,n=32,ry=None,phase=0):
    return [(x+r*cos(phase+tau*i/n),y+(r if ry is None else ry)*sin(phase+tau*i/n)) for i in range(n)]
def star(x,y,r,k=4,a=0,ratio=.28):
    return [(x+cos(i*pi/k+a)*r*(1 if i%2==0 else ratio),y+sin(i*pi/k+a)*r*(1 if i%2==0 else ratio)) for i in range(k*2)]
def smooth(p,n=3,closed=False):
    for _ in range(n):
        q=[] if closed else [p[0]]
        for a,d in zip(p,p[1:]+(p[:1] if closed else [])):
            q += [tuple(.75*x+.25*y for x,y in zip(a,d)),tuple(.25*x+.75*y for x,y in zip(a,d))]
        p=q if closed else q+[p[-1]]
    return p
def part(name,pivot=(0,0),motion='breath'):
    global P
    P={'name':name,'pivot':pivot,'motion':motion,'v':[],'f':[],'m':[]}
    parts.append(P)
def geom(v,f,m):
    off=len(P['v']);x,y=P['pivot']
    P['v'].extend([(a-x,d-y,z) for a,d,z in v])
    P['f'].extend([tuple(i+off for i in face) for face in f]);P['m'].extend([m]*len(f))
def ink(pts,m=5,r=.011,z=.03,closed=False):
    # Six-sided filigree tubes and smoothly tapered extremities.
    n=len(pts);v=[];f=[]
    for i,(x,y) in enumerate(pts):
        j=(i+1)%n if closed else min(i+1,n-1)
        k=i-1 if i or closed else 0
        a=atan2(pts[j][1]-pts[k][1],pts[j][0]-pts[k][0])+pi/2
        t=r if closed else r*(.28+.72*max(0,sin(pi*i/(n-1)))**.48)
        for l in range(6):
            h=t*cos(tau*l/6);v.append((x+h*cos(a),y+h*sin(a),z+t*sin(tau*l/6)))
            if i!=j:
                u=(l+1)%6;f.append((i*6+l,i*6+u,j*6+u,j*6+l))
    geom(v,f,m)
def fill(p,m=2,z=0,line=5,w=.012):
    n=len(p);v=[Vector((x,y,z)) for x,y in p]
    f=tessellate_polygon([v])
    if f and not isinstance(f[0][0],int):f=[tuple(v.index(a) for a in face) for face in f]
    geom(v,f,m)
    if line!=None:ink(p,line,w,z+.004,True)
def dot(x,y,r,m=5,z=.11,ry=None):
    fill(orbit(x,y,r,22,ry),m,z,None)
def wing(side,kind):
    s=side
    part(('West' if s<0 else 'East')+' wing',(.19*s,.015),'wing'+str(s))
    def sidepath(q):return [(x*s,y) for x,y in q]
    if kind=='wyrm':
        q=[(.13,.07),(.36,.45),(.76,.64),(.64,.42),(.94,.49),(.8,.28),(.98,.26),(.77,-.12),(.64,-.04),(.54,-.11),(.48,-.29),(.34,-.19),(.2,-.38)]
        fill(sidepath(q),1,-.19,3,.017)
        for a,d in [((.76,.64),(.2,.05)),((.94,.49),(.54,-.11)),((.98,.26),(.64,-.04))]:
            ink(sidepath([a,(.45,.225),d]),4,.013,-.167)
    else:
        for i in range(5):
            x=.99-i*.078;y=.49-i*.19
            q=[(.135,.15-i*.088),(.54,.15-i*.097),(x,y),(x-.074,y-.19),(.395,-.10-i*.085),(.14,-.118-i*.058)]
            fill(sidepath(q),i%2+1,-.155+.017*i,4,.011)
            ink(sidepath([(.285,-.016-i*.069),(.45,.04-i*.111),(x-.075,y-.094)]),5,.01,-.142+.017*i)
def halo():
    part('Astrolabe • moving dial',motion='spin')
    for r,w,m in [(1.037,.008,4),(1.115,.012,3),(1.274,.006,4)]:ink(orbit(0,0,r,112),m,w,-.31,True)
    for j in range(48):
        a=j*tau/48
        if j%6==0:
            fill([rot(p,a) for p in [(1.07,0),(1.193,.05),(1.37,0),(1.193,-.05)]],1,-.26,4,.009)
            fill([rot(p,a) for p in star(1.198,0,.06)],5,-.23,None)
        else:
            ink([rot((1.114,0),a),rot((1.151 if j%3 else 1.21,0),a)],5,.011,-.25)
    part('Counter-rotating arc',motion='retro')
    for j in range(4):
        a=j*pi/2
        ink([rot((1.34,0),a+.24+i*.034) for i in range(29)],4,.008,-.32)
        fill([rot(p,a+.09) for p in star(1.34,0,.094)],5,-.24,None)
        for k in range(4):
            x,y=rot((1.34,0),a+1.239+.057*k);dot(x,y,.021-k*.003,4,-.31)
def dragon():
    wing(1,'wyrm');wing(-1,'wyrm')
    part('Scarlet wyrm')
    q=[(-.21,-.68),(-.23,-.49),(-.5,-.54),(-.387,-.284),(-.67,-.32),(-.43,-.04),(-.684,.076),(-.43,.16),(-.57,.35),(-.35,.314),(-.48,.67),(-.024,.48),(.12,.73),(.148,.47),(.396,.28),(.45,.12),(.745,-.013),(.69,-.21),(.457,-.235),(.36,-.147),(.24,-.185),(.494,-.295),(.56,-.426),(.32,-.41),(.015,-.25),(.115,-.463),(.395,-.63),(.098,-.605),(-.047,-.79)]
    fill(q,2,0,5,.014)
    fill([(-.205,.1),(-.458,.54),(-.07,.35),(.23,.286),(.321,.136),(.03,.166)],1,.02,4,.009)
    fill([(.003,.225),(.287,.17),(.34,.082),(.15,.09)],5,.045,None)
    dot(.195,.152,.021,0,.07,.042);dot(.59,-.04,.026,0,.05)
    for x in [.45,.58]:fill([(x,-.188),(x+.036,-.281),(x+.066,-.18)],5,.044,None)
    ink(smooth([(-.202,-.566),(-.307,-.128),(-.06,.111),(.077,-.068),(-.145,-.209)]),4,.024,.06)
    for i in range(3):
        ink([(-.2+i*.067,-.264-i*.124),(-.078+i*.067,-.302-i*.124)],5,.019,.058)
    part('Ember breath',(.68,-.17),'pulse')
    for i in range(3):
        fill(star(.743+.107*i,-.256-.094*i,.071-.013*i),4+i%2,.048,None)
def ghost():
    part('Wandering soul',motion='ghost')
    q=[(-.32,-.15),(-.546,.07),(-.65,.347),(-.53,.292),(-.31,.16),(-.321,.475),(-.154,.694),(.145,.73),(.397,.576),(.414,.19),(.618,.303),(.721,.42),(.64,.07),(.39,-.085),(.36,-.52),(.07,-.731),(-.39,-.734),(-.6,-.51),(-.427,-.322),(-.22,-.41),(-.32,-.543),(-.431,-.479),(-.315,-.601),(.006,-.49),(-.026,-.327)]
    fill(smooth(q,2,True),1,0,5,.017)
    for s in [-1,1]:
        dot(.161*s,.316,.054,5,.075,.081);dot(.155*s,.329,.024,0,.08,.039)
        dot(.243*s,.199,.036,4,.06,.018)
    ink(smooth([(-.075,.18),(0,.098),(.075,.18)]),5,.015,.075)
    ink(smooth([(.334,.032),(.268,-.486),(-.024,-.628),(-.277,-.64)]),4,.019,.041)
    part('Will-o-wisps',motion='retro')
    for j in range(3):
        a=tau*j/3;ink([rot((.89,0),a-.037*i) for i in range(15)],3,.016,.01)
        fill([rot(p,a) for p in star(.89,0,.088,4,.2)],5,.024,None)
def dream():
    wing(-1,'feather');wing(1,'feather')
    part('Dream foal',motion='dream')
    fill([(-.36,.42),(-.56,.127),(-.406,.15),(-.619,-.226),(-.42,-.19),(-.47,-.58),(-.257,-.5),(-.23,-.69),(.261,-.66),(.084,-.145),(.352,-.298),(.588,-.22),(.646,-.027),(.348,.32),(.23,.453),(.035,.5),(-.242,.699),(-.245,.461)],2,0,5,.016)
    fill([(.155,.387),(.475,.82),(.351,.292)],4,.026,5,.01)
    for i in range(3):
        ink([(.232+.055*i,.435+.079*i),(.33+.041*i,.4+.09*i)],2,.018,.054)
    ink(smooth([(-.347,.395),(.044,.518),(-.287,.127),(-.4,.142),(-.509,-.09),(-.086,.043),(-.36,-.266),(-.368,-.487)]),4,.048,.06)
    ink(smooth([(.005,.176),(.093,.031),(.242,.146)]),5,.023,.064)
    dot(.507,-.087,.024,1,.064)
    for x,y,r in [(-.419,.603,.093),(-.055,-.441,.089),(.54,.469,.071)]:fill(star(x,y,r),5,.087,None)
def owl():
    wing(1,'feather');wing(-1,'feather')
    part('Owl • body')
    fill(smooth([(-.368,.091),(-.29,-.463),(-.18,-.6),(-.172,-.779),(0,-.664),(.195,-.78),(.15,-.599),(.345,-.43),(.36,.066)],1,True),1,-.045,4)
    for i in range(3):
        for j in range(3-i):
            x=(j-1+i*.5)*.15;y=-.133-i*.125;ink([(x-.063,y),(x,y-.087),(x+.057,y)],4,.018,.01)
    part('Owl • searching eyes',(0,.26),'watch')
    fill([(-.5,.635),(-.252,.505),(0,.571),(.252,.505),(.5,.635),(.414,.34),(.458,.156),(.315,-.048),(0,-.193),(-.315,-.048),(-.458,.156),(-.414,.34)],2,.045,5,.012)
    for s in [-1,1]:
        x=s*.202;dot(x,.211,.184,0,.068);dot(x,.211,.147,4,.074);dot(x,.211,.091,0,.085);dot(x-.028,.253,.034,5,.094)
        ink([(.006*s,.26),(.228*s,.428),(.438*s,.559)],5,.025,.09)
    fill([(-.064,.097),(0,-.062),(.064,.097),(0,.172)],5,.113,None)
def storm():
    part('Thunderhead',motion='ghost')
    p=[]
    for x,y,r,start,end in [(-.486,.223,.223,pi*1.5,pi*.56),(-.149,.295,.34,pi*.98,.32),(.369,.281,.219,pi*.92,.102),(.549,.145,.166,pi*.602,-pi*.5)]:
        p.extend([(x+r*cos(start+(end-start)*i/11),y+r*sin(start+(end-start)*i/11)) for i in range(12)])
    fill(p,6,0,5,.018)
    ink(smooth([(-.554,.182),(-.486,.375),(-.348,.224),(-.295,.443),(-.034,.502),(.101,.301)]),5,.014,.042)
    for s in [-1,1]:
        part('Fork '+str(s),(.255*s,.09),'pulse')
        fill([(x+.245*s,y+(.11 if s==-1 else 0)) for x,y in [(-.046,.11),(.191,.118),(.024,-.246),(.195,-.236),(-.188,-.85),(-.03,-.392),(-.206,-.39)]],3,.054,5,.016)
def frost():
    part('Hoarfrost',motion='ice')
    for j in range(6):
        a=j*pi/3
        fill([rot(p,a) for p in [(0,.04),(.094,.385),(0,.95),(-.094,.385)]],2,0,5,.012)
        for s in [-1,1]:
            for y in [.264,.487]:
                ink([rot((0,y),a),rot((.19*s,y+.174),a),rot((.24*s,y+.306),a)],4,.023,.03)
        fill([rot(p,a) for p in [(.22,.41),(.31,.431),(.39,.675),(.21,.49)]],3,.01,5,.008)
    fill(orbit(0,0,.277,6,phase=pi/2),1,.05,4,.014)
    fill(star(0,0,.24,6,pi/2,.43),5,.073,None)
def comet():
    part('Solar flare',motion='flame')
    q=[(-.64,-.236),(-.514,.21),(-.373,.093),(-.091,.506),(-.129,.24),(.382,.773),(.31,.539),(.772,.835),(.519,.18),(.779,.339),(.482,-.193),(.572,-.14),(.302,-.499),(-.046,-.75),(-.388,-.685)]
    fill(q,2,0,4,.016)
    fill([(-.586,-.243),(-.264,.115),(-.278,-.146),(.412,.446),(.134,-.066),(.51,.062),(.012,-.561),(-.378,-.529)],3,.018,None)
    part('Fireball core',(-.204,-.294),'pulse')
    fill(orbit(-.204,-.294,.398),3,.031,5,.014)
    fill(smooth([(-.494,-.276),(-.24,-.149),(-.218,-.307),(.088,-.01),(-.008,-.512),(-.37,-.578)],2,True),5,.063,None)
    for x,y in [(-.75,.15),(-.279,.684),(.569,-.413)]:fill(star(x,y,.077),5,.07,None)
def potion():
    part('Alchemy • bottle',motion='dream')
    p=[(-.177,.501),(-.177,.28)]+[(.557*cos(t),-.195+.544*sin(t)) for t in [1.98+i*(tau+pi-3.96)/38 for i in range(39)]]+[(.177,.28),(.177,.501)]
    fill(p,1,0,5,.016)
    fill([(-.219,.66),(.219,.66),(.136,.45),(-.136,.45)],2,-.021,4,.009)
    fill([(-.266,.526),(.266,.526),(.266,.426),(-.266,.426)],3,.027,5,.012)
    q=[(.477*cos(t),-.195+.466*sin(t)) for t in [pi-.071+i*(pi+.142)/33 for i in range(34)]]
    fill(q+[(.18,-.27),(-.18,.001)],2,.031,4,.011)
    ink(smooth([(-.262,.164),(-.395,.018),(-.426,-.163)]),5,.021,.058)
    fill([(x,y-.424) for x,y in [(-.04,.18),(.04,.18),(.04,.044),(.174,.044),(.174,-.043),(.04,-.043),(.04,-.16),(-.04,-.16),(-.04,-.043),(-.174,-.043),(-.174,.044),(-.04,.044)]],5,.062,None)
    part('Elixir bubbles',motion='bubble')
    for x,y,r in [(.25,.024,.069),(.057,.153,.043),(-.332,.58,.059),(.328,.54,.04),(.239,.684,.068)]:
        ink(orbit(x,y,r,18),4,.01,.056,True);dot(x-r*.34,y+r*.3,r*.23,5,.09)
def animate(ob,p):
    x,y=p['pivot'];k=p['motion']
    for j in sorted(set([0,1,5,10,14,18,21,25,28,32,36,40,44,48,52,56,60,63,68,70,71])):
        t=j/N
        s=max(.0001,min(1,(t-.226)/.166,(.804-t)/.193))
        s=s*s*(3-2*s)
        s*=1+.064*sin(t*18+.2)
        a=h=w=dx=dy=dz=0
        if k=='spin':a=-2.22*t;s*=1.012
        elif k=='retro':a=2.96*t
        elif k=='ice':a=-3.47*t
        elif k=='pulse':s*=1+.157*cos(43*t)
        elif k=='ghost':dy=.084*sin(21*t);a=.097*sin(17*t)
        elif k=='dream':a=.13*cos(20*t);dy=.069*sin(16*t)
        elif k=='bubble':dy=(t-.37)*.65;dx=.043*sin(42*t)
        elif k=='watch':a=.217*sin(t*24)
        elif k=='flame':a=.105*sin(42*t);dx=.036*cos(32*t);dy=dx
        elif k.startswith('wing'):
            sign=1 if k=='wing1' else -1
            w=sign*(.2+.64*cos(t*37));a=sign*.257*sin(37*t)
        else:dy=.032*sin(t*20)
        ob.location=((x+dx)*s,(y+dy)*s,dz)
        ob.scale=(s,)*3;ob.rotation_euler=(h,w,a)
        for prop in ('location','scale','rotation_euler'):ob.keyframe_insert(data_path=prop,frame=start+j)
    for frame,hide in [(0,True),(start,False),(start+N,True)]:
        ob.hide_render=hide;ob.hide_viewport=hide
        for key in ('hide_render','hide_viewport'):ob.keyframe_insert(data_path=key,frame=frame)
    for fc in ob.animation_data.action.fcurves:
        if not fc.data_path.startswith('hide'):
            for key in fc.keyframe_points:key.interpolation='BEZIER';key.handle_left_type='AUTO_CLAMPED';key.handle_right_type='AUTO_CLAMPED'
def bake(obj):
    obj.data.calc_loop_triangles()
    # Export indexed triangle vertices. IDs index the same seven Blender enamel materials.
    lookup={};verts=[];ix=[]
    for t in obj.data.loop_triangles:
        for i in t.vertices:
            key=(i,t.material_index)
            if key not in lookup:
                lookup[key]=len(lookup)
                verts.extend([round(x,5) for x in obj.data.vertices[i].co]+[key[1]])
            ix.append(lookup[key])
    return dict(name=obj.name,v=verts,i=ix,keys=[])
pack=[]
for idx,(label,a,d,h) in enumerate(styles):
    start=idx*N+1
    scene.timeline_markers.new(str(idx+1)+' '+label,frame=start)
    col=b.data.collections.new('0%d • %s'%(idx+1,label));scene.collection.children.link(col)
    parts=[]
    halo()
    [dragon,ghost,dream,owl,storm,frost,comet,potion][idx]()
    palette=[[.012,.003,.029],tint(a,.174),tint(a,.607),tint(a,1.37),tint(d,1.26),tint(h,1.21),tint('423586',.44)]
    mats=[]
    for i,rgb in enumerate(palette):
        mat=b.data.materials.new(label+' • '+str(i));mat.use_nodes=True;mat.diffuse_color=(*rgb,1)
        t=mat.node_tree;em=t.nodes.new('ShaderNodeEmission');em.inputs[0].default_value=(*rgb,1)
        t.links.new(em.outputs[0],t.nodes['Material Output'].inputs[0])
        mats.append(mat)
    batch=[]
    for p in parts:
        me=b.data.meshes.new(p['name']);me.from_pydata(p['v'],[],p['f'])
        for mat in mats:me.materials.append(mat)
        for f,m in zip(me.polygons,p['m']):f.material_index=m
        ob=b.data.objects.new(p['name'],me);col.objects.link(ob)
        animate(ob,p)
        batch.append((ob,bake(ob)))
    for f in range(start,start+N):
        scene.frame_set(f)
        for ob,data in batch:data['keys'].append([round(x,5) for row in ob.matrix_world for x in row[:4]][:12])
    pack.append(dict(label=label,colors=[a,d,h],palette=palette,parts=[o for _,o in batch]))
scene.frame_set(36)
for area in b.context.screen.areas:
    if area.type=='VIEW_3D':
        area.spaces.active.region_3d.view_perspective='CAMERA'
        area.spaces.active.shading.color_type='MATERIAL'
        area.spaces.active.shading.light='FLAT'
        area.spaces.active.overlay.show_overlays=False
(root/'public'/'seals.bin').write_bytes(gzip.compress(json.dumps(pack,separators=(',',':')).encode(),compresslevel=7,mtime=0))
b.ops.wm.save_as_mainfile(filepath='/tmp/Spellcraft.blend',compress=True)
if '--proof' in __import__('sys').argv:
    scene.render.resolution_percentage=30
    for i in range(8):
        scene.frame_set(i*N+36);scene.render.filepath='/tmp/sigil-'+str(i+1)+'.png';b.ops.render.render(write_still=True)
