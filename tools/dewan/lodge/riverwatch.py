"""Riverwatch. Model dimensions in centimetres before export."""
import bpy,random,math
from math import sin,cos,pi,radians
from mathutils import Vector as V
from pathlib import Path
P=Path(__file__).resolve().parent
out=P.parents[2]/'games/dewan/public/art'
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene;sc.unit_settings.system='METRIC';sc.unit_settings.scale_length=.01
rng=random.Random(7119);rand=rng.uniform;pick=rng.choice
T=pi*2
def tone(s,fac=1):
    if isinstance(s,str):s=[(c/255)**2.2 for c in bytes.fromhex(s)]
    return tuple(min(1,c*fac) for c in s[:3])+(1,)
groups={}; G='Lodge'
def facet(ps,c):
    v,f,a=groups.setdefault(G,([],[],[]))
    f.append(tuple(range(len(v),len(v)+len(ps))));v.extend(ps)
    a.extend([tone(c)]*len(ps))
def loft(low,high,c,end=True):
    for i in range(len(low)):
        facet([low[i-1],low[i],high[i],high[i-1]],c)
    if end:facet(high,c);facet(low[::-1],tone(c,.68))
def rod(a,b,r,c,n=8,tip=None):
    axis=(V(b)-V(a)).normalized();u=axis.orthogonal().normalized();v=axis.cross(u)
    def path(p,k):return [V(p)+k*(u*cos(T*j/n)+v*sin(T*j/n)) for j in range(n)]
    loft(path(a,r),path(b,tip if tip is not None else r),c)
def drum(x,y,z,r,h,c,n=12,r2=None):rod((x,y,z),(x,y,z+h),r,c,n,r2)
def box(x,y,z,w,d,h,c,a=0):
    X=V((cos(a)*w*.5,sin(a)*w*.5,0));Y=V((-sin(a)*d*.5,cos(a)*d*.5,0))
    def ring(k):return [V((x,y,k))+j*X+l*Y for j,l in [(-1,-1),(1,-1),(1,1),(-1,1)]]
    loft(ring(z-h*.5),ring(z+h*.5),c)
def polar(r,a,z=0):return V((r*cos(a),r*sin(a),z))
def ring(r,w,z,c,n=240):
    for j in range(n):
        a=T*j/n;b=T*(j+1)/n
        facet([polar(r,a,z),polar(r+w,a,z),polar(r+w,b,z),polar(r,b,z)],c)
def tree(x,y,z,r):
    global G
    drum(x,y,z,r*.025,r*.62,'51382d',5)
    for i in range(4):
        drum(x,y,z+(.17+i*.17)*r,r*(.235-i*.031),r*(.45-i*.027),pick(['24443c','365b41','375949','536645','496146']),7,.001)
def lamp(x,y,h):
    global G
    old=G;G='Hardware'
    rod((x,y,h+19),(x,y,231),.39,'765336',6)
    for i in (0,15):
        drum(x,y,h+i,5.6,2,'663e1f',8,5.1)
        drum(x,y,h+i+.57,5.8,.53,'efb251',8)
    drum(x,y,h+17,6,4.5,'7a5024',8,1.3)
    for i in range(4):drum(x+4.8*cos(i*pi/2),y+4.8*sin(i*pi/2),h, .42,16,'4b2b1d',6)
    G='Light';drum(x,y,h+1.3,4.8,14.6,'ffce73',8);G=old
# Hand-turned pedestal and walnut lip.
G='Walnut'
for z,r,h,q in [(-74,48,3,46),(-71,42,5,35),(-66,27,9,19),(-57,19,29,15),(-28,15,14,40),(-14,64,4,77),(-10,79,4,84),(-6,84,5,85),(-1,85,.93,84.4)]:
    drum(0,0,z,r,h,'66371f',144,q)
G='Veneer'
for k in range(36):
    for j in range(5):
        a=T*(k+j/5)/36;b=T*(k+(j+1)/5)/36
        facet([polar(76.65,a,-.04),polar(84.38,a,-.04),polar(84.38,b,-.04),polar(76.65,b,-.04)],tone('914f2c',.85+.16*sin(k*3.654)))
G='Felt';drum(0,0,-.23,76.91,.23,'17504b',240)
G='Hardware'
for z,r,h,r2 in [(-7,83.61,.67,84.3),(-2,84.94,.5,85.15),(-64,25,.72,24),(-30,15.4,.82,15.5)]:
    drum(0,0,z,r,h,'d89b4e',192,r2)
for rr,w in [(84,.29),(83.45,.087),(76.74,.49),(77.67,.093),(74.7,.085),(74.2,.041),(48.8,.054),(49.25,.039)]:
    ring(rr,w,.012,'dda95b')
for j in range(180):
    a=T*j/180
    box(80.63*cos(a),80.63*sin(a),.015,2.56 if j%5==0 else .76,.092,.042,'e2b563',a)
    if not j%15:
        for kk in (0,1):
            y=81.9+kk*.78
            facet([polar(y-.31,a,.044),polar(y,a-.004,.044),polar(y+.31,a,.044),polar(y,a+.004,.044)],'ffe3a0')
for j in range(12):
    a=T*(j+.5)/12
    for sign in (-1,1):
        facet([polar(47,a,.02),polar(49,a-.013*sign,.02),polar(52.4,a,.02)],'c99a53' if sign==1 else 'ffdc8c')
        facet([polar(49,a,.02),polar(49,a-.044*sign,.02),polar(48.64,a,.02)],'e7b971')
# Octagonal raised lookout. The chair faces across open, brace-framed scenery.
G='Lodge'
for j in range(-18,19):box(0,17*j,-77,644,16.7,5,pick(['794c33','70432e','613d2e','754b32']))
for j in range(8):
    a=(j+.5)*pi/4;x,y,_=polar(264,a)
    box(x,y,88,19,19,327,'65351e',a)
    for z in [-35,9,149,181,214]:
        box(x,y,z,22,22,8,'3b2d24',a);box(x,y,z+3.4,23,23,1.15,'d2984b',a)
    for sign in [-1,1]:
        target=polar(252,a+sign*.30,174)
        rod((x,y,108),target,7,'824626',6)
        rod((x*.962,y*.962,108),(target.x*.96,target.y*.96,174),1,'d8914a',5)
    rod((x,y,174),(0,0,280),10,'583520',8)
    b=j*pi/4
    def plank(r,t,z,w,d,h,c):
        v=polar(r,b)+polar(t,b+pi/2)
        box(v.x,v.y,z,d,w,h,c,b)
    for z,w,h in [(-55,11,38),(7,11,6),(177,19,15),(193,10,22)]:
        plank(244,0,z,212,w,h,'724328')
    for z in (3,180,12):plank(244,0,z,205,12,1,'bd864e')
    for k in range(-4,5):plank(244,k*23,-17,2.6,4.8,42,'965b35')
    for k in range(-6,7):
        p=polar(247,b)+polar(14.8*k,b+pi/2)
        facet([V((p.x,p.y,205)),V((p.x-14.8*sin(b),p.y+14.8*cos(b),205)),V((0,0,278))],pick(['513522','593728','643e29']))
    if j%2==1:
        for k in range(-4,5):plank(248,19*k,69,19,5,245,pick(['825038','824d2e','6b3d24','734528']))
        # Field library, charts and leather-bound survey notebooks.
        for k in [-78,78,0]:plank(230,k,48,5,29,179,'4c2d1f')
        for row in range(4):
            z=-32+row*39;plank(230,0,z,160,29,5,'75452b')
            for side in [-1,1]:
                q=5
                while q<68:
                    w=rand(4,10);h=rand(16,32);d=rand(214,218)
                    plank(d+9,side*(q+w/2),z+2+h/2,w-.34,18,h,pick(['83402a','3b5242','803328','aa753f','bc8551','334948','4b342b']))
                    for zz in [z+6,z+h-2]:plank(d-.17,side*(q+w/2),zz,w-.45,.47,.8,'d5ab6e')
                    q+=w
        plank(227,0,124,173,33,6,'5e3624')
        for k in (-55,-35,56):
            q=polar(226,b)+polar(k,b+pi/2)
            drum(q.x,q.y,127,6,10,'bd6138',12,9);drum(q.x,q.y,137,9,8,'d27f4c',12,4)
            drum(q.x,q.y,145,4,3,'865939',12)
    for s in (-1,1):
        q=polar(204,b)+polar(69*s,b+pi/2)
        lamp(q.x,q.y,rand(46,64))
        if j%2==0:
            for k in range(8):
                y=s*(88-4*k);floor=rand(28,39)+k*4
                plank(227,y,(177+floor)*.5,5,2,177-floor,pick(['8e3923','bb6132','bc6539','9d492e']))
                plank(227,y,floor+3,5,2.2,2,'e5b368')
# Exterior gorge seen between pine trees. Layered cliffs use separate sediment bands.
G='Gorge'
for j in range(4):
    b=j*pi/2
    for k in range(2):
        x,y,z=polar(381+43*k,b+(-.54 if not k else .55),-209)
        tree(x,y,z,rand(233,357))
# Three ridgelines with different profiles and a low river cut.
sky_rng = random.Random(83)
for layer,dist in enumerate([2140,1870,1560]):
    base=[148,78,27][layer]
    prev=None
    for kk in range(441):
        a=T*kk/440
        rare=.62+.38*abs(cos(a))
        h=base+rare*(61*sin(a*9+layer)+54*sin(a*17+1.8*layer)+21*cos(a*31+layer*4)+12*sin(91*a))
        h+=sky_rng.uniform(-8,8)
        edge=polar(dist,a,h)
        ledge=polar(dist-72,a,h-94+22*cos(a*39))
        low=polar(dist-190,a,-224)
        if prev:
            d=1.28 if h<prev[0].z else .89
            col=['c48878','9b686c','745861'][layer]
            facet([prev[1],ledge,edge],tone(col,d))
            facet([prev[1],edge,prev[0]],tone(col,d*1.09))
            facet([prev[2],low,ledge,prev[1]],tone(col,.86))
        prev=(edge,ledge,low)
# Small survey cairns and slender rock needles upstream.
for sign in (-1,1):
    for side in (-1,1):
        for i in range(8):
            x=side*(117+sky_rng.uniform(-56,92))
            y=sign*sky_rng.uniform(1140,1460)
            r=sky_rng.uniform(14,51)
            top=sky_rng.uniform(-8,134)
            drum(x,y,-146,r*1.82,top+146,'b06547',9,r)
            drum(x,y,top-19,r*1.062,6,'d68056',9,r)
            drum(x,y,top,r*1.22,7,'e08b56',9,r)
            drum(x,y,top+7,r*.87,5,'806c46',9,r*.77)
        for j in range(9):
            x=side*sky_rng.uniform(5,175)
            box(x,sign*sky_rng.uniform(536,1302),-114,sky_rng.uniform(11,81),sky_rng.uniform(1,4),.17,'ffe7b5')
for _ in range(92):rand(157,390)
for k in range(41):
    a=T*(k+rand(-.33,.33))/41
    dist=rand(862,1470);x,y,_=polar(dist,a);r=rand(68,182);z=rand(23,262)
    if abs(x)<170:continue
    c=pick(['ce8358','c07658','b07052','db9260','ebad77'])
    shapes=[1+rand(-.2,.2) for i in range(13)]
    def loop(rr,zz):
        return [(x+cos(i*T/13)*rr*s,y+sin(i*T/13)*rr*s,zz+6*sin(i*53+k)) for i,s in enumerate(shapes)]
    before=loop(r*2,-680)
    for h,rr,v in [(-262,1.24,.63),(-175,1.02,.92),(-162,.93,.78),(-158,.92,1.2),(-50,.84,.92),(-43,.81,1.24),(-24,.82,.87),(-21,.86,.97),(-9,.87,1.13),(0,.77,1.31)]:
        after=loop(r*rr,z+h);loft(before,after,tone(c,v),False);before=after
    facet(before,tone(c,1.45))
G='River'
drum(0,0,-123,1390,8,'359ca3',112)
for k in range(140):
    x=rand(-940,940);y=rand(393,1262)
    box(x,y,-114,rand(1,53),rand(.9,2.4),.5,'b5e0d3')
G='Gorge'
for s in [-1,1]:
 for j in range(46):
    y=rand(-1130,1130);x=s*rand(262,663)+sin(.007*y)*132
    z=rand(-109,2) if abs(y)>310 else -125
    drum(x,y,-489,132,z+489,pick(['ae6746','a96242','ce764a']),8,93)
    drum(x,y,z-2,97,7,'777b43',8,92)
    for i in range(5):tree(x+rand(-61,61),y+rand(-61,61),z,rand(34,87))
for side in (-1,1):
    for i in range(13):
        x=rand(-360,360)
        if abs(x)<113:continue
        y=side*rand(427,820)
        h=rand(-60,-25)
        drum(x,y,-140,61,h+140,'904623',9,43)
        drum(x,y,h-4,44,5,'aba64a',9,45)
        for j in range(5):tree(x+rand(-26,26),y+rand(-30,30),h,rand(36,79))
for name,(verts,faces,colors) in groups.items():
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata([tuple(v*.01 for v in p) for p in verts],[],faces)
    mesh.update()
    co=mesh.color_attributes.new(name='Color',type='BYTE_COLOR',domain='CORNER')
    co.data.foreach_set('color',[v for c in colors for v in c])
    mat=bpy.data.materials.new(name);mat.use_nodes=True
    attr=mat.node_tree.nodes.new('ShaderNodeVertexColor');attr.layer_name='Color'
    bs=mat.node_tree.nodes.get('Principled BSDF')
    mat.node_tree.links.new(attr.outputs['Color'],bs.inputs['Base Color'])
    bs.inputs['Roughness'].default_value=.44 if name in ['Hardware','Veneer'] else .84
    if name=='Hardware':bs.inputs['Metallic'].default_value=.4
    if name=='Light':
        bs.inputs['Emission Color'].default_value=(1,.46,.09,1);bs.inputs['Emission Strength'].default_value=2
    mesh.materials.append(mat)
    obj=bpy.data.objects.new(name,mesh);sc.collection.objects.link(obj)
sc.unit_settings.scale_length=1
bpy.ops.export_scene.gltf(filepath=str(out/'riverwatch.glb'),export_format='GLB',export_vertex_color='ACTIVE',export_animations=False)
sc.world=bpy.data.worlds.new('Golden afternoon');sc.world.color=(.6,.71,.78)
bpy.ops.object.light_add(type='SUN',location=(1,2,3));bpy.context.object.rotation_euler=(.7,-.39,-.33);bpy.context.object.data.energy=2.7
bpy.ops.object.camera_add(location=(0,-1.25,.76));sc.camera=bpy.context.object
sc.camera.rotation_euler=(V((0,0,.12))-sc.camera.location).to_track_quat('-Z','Y').to_euler()
sc.camera.data.lens=26
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(P/'Riverwatch.blend'),compress=True)
