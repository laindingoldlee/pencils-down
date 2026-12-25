"""Build the timber frame, recessed hearth, windows and fittings. Positive Y faces the woods."""
import sys, json, gzip, random
from pathlib import Path
sys.dont_write_bytecode=True
sys.path.insert(0,str(Path(__file__).resolve().parent))
from workshop import *
from math import hypot,atan2
from mathutils import Matrix
ART=OUT/'public'
random.seed(422)
def artwork(key,power):
    m=mat(key,'ffffff')
    tree=m.node_tree;n=tree.nodes;out=n['Material Output']
    tex=n.new('ShaderNodeTexImage');tex.image=b.data.images.load(str(ART/(key+'.webp')))
    em=n.new('ShaderNodeEmission');em.inputs[1].default_value=power
    tree.links.new(tex.outputs[0],em.inputs[0]);tree.links.new(em.outputs[0],out.inputs[0])
    tex.location=(-500,250);em.location=(-140,250)
    return m
forest=artwork('woods',1.12)
shop=artwork('apothecary',.82)
iron=mat('Forged iron','241b1a',.52,.53)
rust=mat('Red earthenware','9a4324',0,.66)
oak=[mat('Oak '+str(i),v,.01,.72,grain=9) for i,v in enumerate(['73442b','633524','58301c','854d2e','8f5a36','48251b','5b2e19'])]
wall=mat('Ochre plaster','9f7655',0,.87,grain=7)
leaves=[mat('Sage '+str(i),v,.02,.74) for i,v in enumerate(['34502d','446737','75954e','65733a','243e22'])]
violet=mat('Heather petals','a06fbb',.02,.6)
teal=mat('Green tonic','026957',.3,.16,.15)
copper=mat('Copper cauldron','c07135',.6,.35)
lantern=mat('Glow panes','ffb64c',0,.47,3)
rope=mat('Hemp','9a7241',0,.88)
flag=mat('Hearthstone','595456',0,.75,grain=4)
floor=-2.85
radius=7.95
end=3.75
# Local wall coordinates use x along a wall, y towards its exterior, z up.
def frame(angle):
    global X,Y,Q,P
    Q=angle;X=Vector((cos(Q),sin(Q),0));Y=Vector((-sin(Q),cos(Q),0))
    P=lambda x,y,z:X*x+Y*y+Vector((0,0,z))
def block(x,y,z,w,d,h,m,bevel=0,name='Joinery'):
    return box(P(x,y,z),(w,d,h),m,bevel,Q,name)
def batten(start,end,r,m):
    return beam(P(*start),P(*end),r,m,7)
def image_mesh(name,v,f,uv,m):
    ob=mesh(v,f,m,name);lay=ob.data.uv_layers.new(name='Pigment')
    for l in ob.data.loops:lay.data[l.index].uv=uv[l.vertex_index]
    return ob
def vista(y,w,z,h,u,v):
    return image_mesh('Forest beyond the window',[P(x,y,k) for k in [z,z+h] for x in [-w,w]],[(0,1,3,2)],[(x,t) for t in [0,1] for x in [u,v]],forest)
# Each wall is embossed under its artwork. Off-angle views see the depth of the
# mantel, bricks, drawer pulls, cornice, glassware and recessed firebox.
def bay(angle,fire):
    frame(angle)
    w=(radius-end)*sqrt(2);y=(radius+end)/sqrt(2)
    block(0,y+.62,2,w+.1,.2,10,oak[5])
    vs=[];uv=[];fs=[]
    nx,ny=119,105
    for j in range(ny+1):
        for i in range(nx+1):
            u=i/nx;t=j/ny
            if fire:
                arch=hypot((u-.5)*4.84,max(0,t-.247)*4.74)
                d=-.028
                if arch<1:d=.23*(1-arch*arch)
                if 1<arch<1.36:d=-.111
                if .49<t<.589:d=-.234
                if u<.07 or u>.938:d=-.115
                if .07<u<.24 and t<.39 or .755<u<.935 and t<.39:d=.064
                if .16<t<.31 and abs(u-.5)<.103:d-=.14
            else:
                d=.054
                if t<.273:
                    d=-.064
                    if min((u*10)%1,(t*13)%1)<.1:d+=.033
                if min(abs(t-v) for v in [.266,.389,.523,.648,.773,.964])<.012:d=-.122
                if min(u,1-u)<.043:d=-.128
            vs.append(P((u-.5)*w,y+d,floor+t*w))
            uv.append((.003+u*.493 if fire else .501+u*.496,t*.996+.002))
            if i*j:
                a=j*(nx+1)+i;fs.append((a-nx-2,a-nx-1,a,a-1))
    image_mesh('Hearth and copper pot' if fire else 'Apothecary drawers',vs,fs,uv,shop)
    block(0,y,w+floor+.14,w+.15,.47,.31,oak[1],.04)
    if fire:
        block(0,y-.52,floor+.08,4.9,1.18,.16,flag,.045)
        for i in range(3):block((i-1)*1.36,y-.57,floor+.207,1.348,1.04,.13,flag,.035)
        light(P(0,y-.99,-1.54),250,(1,.16,.02),.6)
    for i in [-1,1]:
        block(i*w*.5,y-.03,1.86,.265,.49,9.5,oak[1],.033)
        for z in [-2.5,2.7,3.3]:block(i*w*.5,y-.04,z,.309,.55,.09,iron,.01)
def pendant(x,y,z,scale=1):
    p=P(x,y,z);s=scale
    rod(p,.165*s,.5*s,lantern,8)
    for k in [-1,1]:
        lathe(p,[(.014,k*.434*s),(.124*s,k*.34*s),(.239*s,k*.267*s),(.212*s,k*.218*s),(.187*s,k*.215*s)],iron,8,'Lantern cap',False)
        ring(p+Vector((0,0,k*.21*s)),.177*s,.014*s,gold,12)
    for i in range(8):
        a=pi*i/4+Q
        rod(p+Vector((.166*s*cos(a),.166*s*sin(a),0)),.012*s,.535*s,iron,6)
    batten((x,y,z+.4*s),(x,y,5.92),.013,iron)
    light(p,28,(1,.36,.075),.24)
def sprigs(x,y,z,L,down=False):
    sign=-1 if down else 1
    vs=[];fs=[];slot=[]
    for i in range(12):
        ang=i*2.4
        base=P(x,y,z);side=X*cos(ang)+Y*sin(ang)
        d=(Vector((0,0,sign*R(.59,1.03)))+side*R(.09,.42))*L
        beam(base,base+d,.006,leaves[0],5)
        for k in range(8):
            st=base+d*(.19+.084*k)
            vec=side*((-1)**k)
            direction=(vec*.119+Vector((0,0,.113*sign)))*L
            edge=Vector((-side.y,side.x,R(-.8,.8)))*.047*L
            center=st+direction*.49
            v=len(vs)
            vs.extend([st,center+edge,st+direction,center-edge,center+Vector((0,0,.032*L))])
            fs.extend([(v,v+1,v+2,v+4),(v,v+4,v+2,v+3)])
            slot.extend([random.randrange(5),random.randrange(5)])
        if down:
            v=len(vs)
            for t in [0,.05,.12,.22]:
                for j in range(5):
                    a=2*pi*j/5
                    vs.append(base+d*(1.0+t)+(cos(a)*X+sin(a)*Y)*L*(.014 if t>.16 else .034))
            for k in range(15):
                j=v+k;fs.append((j,j+5,v+(k//5+1)*5+(k+1)%5,v+k//5*5+(k+1)%5));slot.append(5)
    ob=mesh(vs,fs,leaves[0],'Dried lavender' if down else 'Fresh sage')
    for m in leaves[1:]+[violet]:ob.data.materials.append(m)
    for p,mi in zip(ob.data.polygons,slot):p.material_index=mi
    if down:
        batten((x,y,z),(x,y,4.5),.012,rope)
        for k in range(3):ring(P(x,y,z-.025*k),.063,.013,rope,10)
    else:
        lathe(P(x,y,z-.31),[(.15,0),(.19,.24),(.212,.248),(.217,.303),(.167,.318),(.15,.28),(.01,.25)],rust,16,'Planter')
def window(angle,main):
    frame(angle)
    y=radius
    sill=-.87 if main else -.42
    block(0,y,(sill+floor)*.5,7.58,.24,sill-floor,oak[3])
    for j in range(15):
        block((j-7)*.5,y-.155,(sill+floor)*.5,.492,.113,sill-floor,random.choice(oak),.006,'Wainscoting')
    block(0,y-.24,sill-.074,7.76,.78,.19,oak[2],.025,'Deep oak sill')
    block(0,y-.13,sill-.241,7.54,.291,.154,oak[4])
    block(0,y,5.12,7.6,.35,3.7,wall,.03)
    block(0,y-.17,3.41,7.83,.52,.3,oak[2],.02)
    for side in [-1,1]:
        block(3.64*side,y-.1,1.83,.375,.52,9.39,oak[1],.03)
        block(3.39*side,y-.045,1.15,.092,.25,4.38,oak[4])
        block(3.25*side,y-.04,1.15,.049,.18,4.38,gold)
        for k in range(8):
            t=k*pi/16;u=(k+1)*pi/16
            batten((side*(2.09+1.31*cos(t)),y-.02,2+1.33*sin(t)),(side*(2.09+1.31*cos(u)),y-.02,2+1.33*sin(u)),.074,oak[2])
        for x in [1.17,2.48]:
            block(x*side,y,(3.34+sill)*.5,.108,.225,3.34-sill,oak[0],.018)
            for z in [sill+.1,2.41,3.21]:block(x*side,y,z,.156,.261,.099,gold)
        for x in [3.38,1.16]:
            rod(P(x*side,y-.145,sill+.34),.016,.49,shine,8)
    for z in [2.4,.01]:
        block(0,y+.013,z,6.89,.172,.072,oak[2],.008)
    # Small diamond leadlights in the transom, clear view through the main panes.
    for j in range(-7,8):
        for side in [-1,1]:
            batten((j*.432,y+.073,2.4),((j+.95*side)*.432,y+.073,3.305),.014,iron)
    if main:
        for x in [-3.1,3.03]:
            pendant(x,y-.71,1.42 if x<0 else 1.78,1.22)
            sprigs(x*.86,y-.3,sill+.34,.98)
            for j in range(3):
                candle(P((1 if x>0 else -1)*(1.52+.32*j),y-.34,sill+.025),R(.28,.62),.072,j==1)
        for x,z,l in [(-2.69,3.2,1.15),(-2.12,3.21,.84),(2.37,3.2,1.19),(2.88,3.26,.8)]:
            sprigs(x,y-.5,z,l,True)
        # A hanging stained-brass moon with a star drop.
        batten((0,y-.32,2.52),(0,y-.32,3.37),.009,gold)
        ring(P(0,y-.32,2.08),.47,.024,gold,48,(pi/2,0,0))
        for i in range(10):
            t=i*pi/5
            ball(P(.477*cos(t),y-.32,2.08+.477*sin(t)),.033,shine,7)
        for j in range(23):
            t=j*pi/22
            rod(P(-.248*sin(t),y-.32,2.08+.32*cos(t)),.011+.075*sin(t)**1.6,.042,shine,8)
        batten((0,y-.32,1.61),(0,y-.32,1.38),.011,gold)
        lathe(P(0,y-.32,1.32),[(0,-.14),(.064,0),(0,.1)],teal,6,'Charm',False)
    else:
        sprigs(-1.9,y-.3,sill+.34,1)
        pendant(2.28,y-.3,1.05)
    vista(11.65,9.55,-4.38,8.34,0 if main else 1,1 if main else 0)
# The fire and pantry share a common level with the sill and table.
bay(pi/4,True);bay(-pi/4,False)
window(0,True);window(pi/2,False);window(-pi/2,False)
for a in [3*pi/4,-3*pi/4,pi]:
    frame(a);y=radius if a==pi else (radius+end)/sqrt(2)
    w=7.6 if a==pi else (radius-end)*sqrt(2)
    block(0,y,2.22,w+.1,.27,10.15,wall)
    for x in [w*.5,-w*.5]:block(x,y-.15,1.52,.38,.45,9.1,oak[1],.012)
    for z in [-2.56,-.41,2.8,5.6]:block(0,y-.15,z,w,.34,.21,oak[0],.018)
    if a==pi:
        for i in range(-4,5):
            block(.4*i,y-.21,-.15,.394,.16,5.4,random.choice(oak),.013,'Door')
        for z in [-2.25,1.93]:block(0,y-.36,z,3.69,.13,.225,iron,.024)
        ring(P(1.17,y-.45,-.24),.17,.024,gold,24,(pi/2,0,0))
        for j in [-1,1]:pendant(2.64*j,y-.65,.91)
    else:
        for h in range(4):
            z=-1.96+1.115*h
            block(0,y-.38,z,5.47,.64,.112,oak[2])
            for j in range(15):
                x=(j-7)*.345
                lathe(P(x,y-.43,z+.064),[(0,0),(.124,0),(.152,.11),(.123,R(.25,.36)),(.048,.472),(.05,.56),(.06,.57),(.06,.6),(0,.6)],random.choice([teal,plum,night,rust,copper]),10,'Tincture')
        pendant(-1.6,y-1.05,.98)
frame(0)
for j in range(-16,17):
    y=.497*j
    bound=min(radius+.45,11.93-abs(y))
    block(0,y,floor-.101,bound*2,.491,.19,random.choice(oak),.013,'Floor oak')
    for side in [-1,1]:
        for dist in [3.1,6.56]:
            if dist<bound:rod((side*dist,y+.16,floor-.003),.021,.012,iron,7)
for j in range(-4,5):
    block(j*1.79,0,6.22,.25,16.5,.44,oak[1],.019)
block(0,0,6.57,16.8,16.8,.39,oak[5])
for j in [-1,0,1]:block(0,j*5.5,5.91,16.7,.25,.33,oak[2],.02)
lathe((0,0,floor),[(0,.02),(4.86,.02),(4.92,.009),(4.92,0)],plum,88,'Round rug',False)
for r in [4.39,4.48,4.74,4.79]:ring((0,0,floor+.022),r,.012,rope,100)
# Pedestal tied to the same datum as the playing surface.
lathe((0,0,0),[(0,floor+.03),(1.64,floor+.03),(1.68,-2.63),(.98,-2.42),(.55,-2.35),(.57,-2.22),(.37,-2.1),(.43,-1.25),(.72,-1.07),(.72,-.89),(1.96,-.27)],oak[0],48,'Pedestal')
for x in [-1,1]:
    light((x*4.7,3.6,1.24),230,(1,.5,.26),1.3)
light((0,6.4,2.74),480,(.43,.82,1),2)
light((0,-2.8,4.21),570,(.95,.75,.6),2)
cam=camera((0,-6.6,3.6));cam.data.lens=25
cam.rotation_euler=(Vector((0,0,.39))-cam.location).to_track_quat('-Z','Y').to_euler()
settings(1680,1050,24)
b.ops.file.pack_all()
b.ops.wm.save_as_mainfile(filepath='/tmp/Cottage.blend',compress=True)
# Normal, position and image UV per corner, grouped by material to bound draw calls.
b.context.view_layer.update();dg=b.context.evaluated_depsgraph_get()
palette={};batches={}
for ob in S.objects:
    if ob.type!='MESH':continue
    ev=ob.evaluated_get(dg);me=ev.to_mesh();me.calc_loop_triangles()
    matx=ev.matrix_world;rot=matx.to_3x3().inverted().transposed()
    pv=[matx@v.co for v in me.vertices];uv=me.uv_layers.active;ns=me.corner_normals
    factor=(sum(ord(c) for c in ob.name)%741)/741
    for tri in me.loop_triangles:
        m=me.materials[tri.material_index];key=m.name
        if key not in palette:palette[key]=[round(c,5) for c in m.diffuse_color[:3]]+[round(m.metallic,3),round(m.roughness,3)]
        vs,ix=batches.setdefault(key,({},[]))
        for j,k in zip(tri.vertices,tri.loops):
            p=pv[j];n=rot@ns[k].vector
            if uv:u,v=uv.data[k].uv
            else:
                q=me.vertices[j].co
                u,v=(q.z*.4,q.x*.9+factor) if ob.dimensions.z>max(ob.dimensions.x,ob.dimensions.y) else (q.x*.23+factor,(q.y+q.z)*.63+factor)
            vals=tuple(round(a,5) for a in (p.x,p.z,-p.y,n.x,n.z,-n.y,u,v))
            ix.append(vs.setdefault(vals,len(vs)))
    ev.to_mesh_clear()
data={k:([x for vertex in vs for x in vertex],ix) for k,(vs,ix) in batches.items()}
(ART/'cottage.bin').write_bytes(gzip.compress(json.dumps([palette,data],separators=(',',':')).encode(),compresslevel=6,mtime=0))
