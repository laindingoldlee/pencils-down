"""Materials, shared primitives and gaming pieces. Run with Blender 4.3 in background."""
import bpy as b, math, random, os, sys, struct, gzip, json
from math import sin,cos,pi,sqrt,radians
from mathutils import Vector,Euler
from pathlib import Path
OUT=Path(__file__).resolve().parents[1]
b.ops.wm.read_factory_settings(use_empty=True)
S=b.context.scene
random.seed(136)
R=random.uniform
def mat(name,color,metal=0,rough=.42,glow=0,grain=0):
    m=b.data.materials.new(name);m.use_nodes=True
    c=tuple(((int(color[i:i+2],16)/255)**2.2) for i in [0,2,4])+(1,)
    m.diffuse_color=c; m.metallic=metal; m.roughness=rough
    n=m.node_tree.nodes; link=m.node_tree.links.new
    p=n.get('Principled BSDF')
    for k,v in [('Base Color',c),('Metallic',metal),('Roughness',rough),('Emission Color',c),('Emission Strength',glow)]:p.inputs[k].default_value=v
    if grain:
        tex=n.new('ShaderNodeTexNoise'); tex.inputs['Scale'].default_value=grain; tex.inputs['Detail'].default_value=5
        co=n.new('ShaderNodeTexCoord');link(co.outputs['Object'],tex.inputs[0])
        bump=n.new('ShaderNodeBump');bump.inputs['Strength'].default_value=.22;bump.inputs['Distance'].default_value=.012
        link(tex.outputs[0],bump.inputs['Height']);link(bump.outputs[0],p.inputs['Normal'])
        mix=n.new('ShaderNodeMixRGB');mix.inputs[1].default_value=tuple(v*.23 for v in c[:3])+(1,);mix.inputs[2].default_value=c
        link(tex.outputs[0],mix.inputs[0]);link(mix.outputs[0],p.inputs['Base Color'])
    return m
gold=mat('Antique brass','d39742',.78,.27);shine=mat('Polished edge','ffda86',.74,.21)
wood=mat('Walnut','643022',.08,.39,grain=9)
ebony=mat('Ebonised oak','301920',.11,.32,grain=12)
night=mat('Indigo marble','383453',.16,.38,grain=15)
wax=mat('Beeswax','ffdda4',0,.65)
flame=mat('Taper flame','ffaf42',0,.3,12);star=mat('Starlight','bdeaff',0,.35,5)
plum=mat('Velvet','571935',0,.64,grain=50)
def mesh(verts,faces,m,name='Detail',bev=0,smooth=False):
    me=b.data.meshes.new(name);me.from_pydata(verts,[],faces);me.materials.append(m)
    ob=b.data.objects.new(name,me);S.collection.objects.link(ob)
    if smooth:
        for p in me.polygons:p.use_smooth=True
    if bev:
        mod=ob.modifiers.new('Worn edge','BEVEL');mod.width=bev;mod.segments=3;mod.harden_normals=True
        ob.modifiers.new('Weighted normals','WEIGHTED_NORMAL')
    return ob
def box(p,size,m,bev=0,ang=0,name='Cabinet'):
    x,y,z=[a/2 for a in size]
    v=[(i*x,j*y,k*z) for k in [-1,1] for i,j in [(-1,-1),(1,-1),(1,1),(-1,1)]]
    f=[(3,2,1,0),(4,5,6,7)]+[(i,(i+1)%4,(i+1)%4+4,i+4) for i in range(4)]
    ob=mesh(v,f,m,name,bev);ob.location=p;ob.rotation_euler[2]=ang;return ob
def lathe(p,rz,m,n=32,name='Turning',smooth=True):
    v=[(r*cos(i*2*pi/n),r*sin(i*2*pi/n),z) for r,z in rz for i in range(n)]
    f=[(j*n+i,j*n+(i+1)%n,(j+1)*n+(i+1)%n,(j+1)*n+i) for j in range(len(rz)-1) for i in range(n)]
    ob=mesh(v,f,m,name,smooth=smooth);ob.location=p;return ob
def rod(p,r,h,m,n=24,name='Post'):
    return lathe(p,[(0,-h/2),(r,-h/2),(r,-h*.495),(r,h*.495),(r,h/2),(0,h/2)],m,n,name)
def ring(p,r,t,m,n=48,rot=(0,0,0)):
    o=lathe(p,[(r+t*cos(i*pi/4),t*sin(i*pi/4)) for i in range(9)],m,n,'Filigree')
    o.rotation_euler=rot;return o
def ball(p,r,m,n=16):
    return lathe(p,[(r*cos(a*pi/12),r*sin(a*pi/12)) for a in range(-6,7)],m,n,'Orb')
def beam(p,q,r,m,n=8):
    a=Vector(p);d=Vector(q)-a
    o=rod(a+d*.5,r,d.length,m,n);o.rotation_euler=d.to_track_quat('Z','Y').to_euler();return o
def light(p,power,c,r):
    d=b.data.lights.new('Glow','POINT');d.energy=power;d.color=c;d.shadow_soft_size=r
    o=b.data.objects.new('Glow',d);S.collection.objects.link(o);o.location=p;return o
def candle(p,h,rad,lit=True):
    x,y,z=p
    lathe(p,[(0,0),(rad*1.9,0),(rad*2,.25*rad),(rad*1.3,.43*rad),(rad*1.17,.9*rad),(0,.9*rad)],gold)
    lathe(p,[(rad,.6*rad),(rad,h*.96),(rad*.95,h),(rad*.86,h*1.01),(0,h*.94)],wax)
    rod((x,y,z+h),rad*.06,rad*.5,ebony,8)
    lathe((x,y,z+h),[(0,rad*.12),(rad*.28,rad*.25),(rad*.35,rad*.52),(rad*.23,rad*.93),(0,rad*1.85)],flame,12,'Flame')
    if lit:light((x,y,z+h+rad*.9),14,(1,.38,.08),.085)
def camera(pos):
    d=b.data.cameras.new('Lens');cam=b.data.objects.new('View',d);S.collection.objects.link(cam);cam.location=pos;S.camera=cam;return cam
def settings(w,h,n):
    S.render.engine='CYCLES';S.cycles.samples=n;S.cycles.max_bounces=3;S.cycles.use_denoising=False;S.cycles.sample_clamp_indirect=2
    S.render.resolution_x=w;S.render.resolution_y=h;S.render.resolution_percentage=100
    S.view_settings.view_transform='AgX';S.view_settings.look='AgX - Medium High Contrast'
    S.render.image_settings.file_format='PNG';S.render.image_settings.color_mode='RGB'
    S.use_nodes=True;nodes=S.node_tree.nodes
    gl=nodes.new('CompositorNodeGlare');gl.glare_type='FOG_GLOW';gl.quality='HIGH';gl.size=8;gl.threshold=1.05
    S.node_tree.links.new(nodes.get('Render Layers').outputs[0],gl.inputs[0]);S.node_tree.links.new(gl.outputs[0],nodes.get('Composite').inputs[0])
def kit():
    colors={}; pieces={}; start=0
    def save(name,where):
        nonlocal start
        b.context.view_layer.update()
        dg=b.context.evaluated_depsgraph_get()
        parts={}
        obs=list(S.collection.objects)[start:]
        parent=b.data.objects.new(name,None);S.collection.objects.link(parent)
        for ob in obs:
            if ob.type!='MESH':continue
            ev=ob.evaluated_get(dg);me=ev.to_mesh();me.calc_loop_triangles()
            matrix=ev.matrix_world; normal=matrix.to_3x3().inverted().transposed()
            m=me.materials[0];key=m.name
            colors[key]=[*[round(k,5) for k in m.diffuse_color[:3]],round(m.metallic,3),round(m.roughness,3)]
            vs,ix=parts.setdefault(key,({},[]))
            vert=[matrix@v.co for v in me.vertices];normals=me.corner_normals
            for tri in me.loop_triangles:
                for idx,j in zip(tri.vertices,tri.loops):
                    p=vert[idx];n=normal@normals[j].vector
                    values=tuple(round(v,5) for v in (p.x,p.z,-p.y,n.x,n.z,-n.y))
                    ix.append(vs.setdefault(values,len(vs)))
            ev.to_mesh_clear();ob.parent=parent
        parent.location=where
        pieces[name]={k:([x for v in vs for x in v],ix) for k,(vs,ix) in parts.items()}
        start=len(S.collection.objects)
    def emboss(x,y,z,r,m,points=5):
        v=[(x,y-.005,z)]+[(x+r*(1 if i%2==0 else .46)*sin(pi*i/points),y,z+r*(1 if i%2==0 else .46)*cos(pi*i/points)) for i in range(2*points)]
        mesh(v,[(0,i+1,(i+1)%(2*points)+1) for i in range(2*points)],m,'Stamp')
    stone=mat('Obsidian','222938',.18,.33,grain=72)
    rim=mat('Anthracite','546178',.21,.42)
    ink=mat('Deboss','090a15',.12,.48)
    ivory=mat('Bone','ffefd6',0,.27)
    paper=mat('Parchment','d6a969',.03,.78)
    bottle=mat('Emerald glass','079880',.38,.13);amethyst=mat('Amethyst','8651f5',.3,.16,.23)
    cloth=mat('Midnight baize','204341',0,.89,grain=92)
    top=mat('Walnut veneer','96562c',.04,.42,grain=32)
    lathe((0,0,0),[(0,-.29),(3.64,-.29),(3.85,-.22),(3.91,-.12),(3.91,-.04),(3.88,0),(3.72,0),(3.7,-.009),(0,-.009)],wood,144)
    rod((0,0,-.012),3.72,.024,top,144)
    for r,z,t,m in [(3.87,-.17,.029,gold),(3.912,-.09,.011,shine),(3.82,0,.022,gold),(3.72,.002,.008,shine),(3.26,0,.009,gold),(3.2,0,.006,gold)]:
        ring((0,0,z),r,t,m,144)
    rod((0,0,.001),2.975,.008,cloth,144)
    for r in [2.97,2.89,2.17,2.12]:ring((0,0,.005),r,.005,gold,112)
    for j in range(96):
        a=pi*j/48
        for r in [3.23,2.935]:
            box((r*cos(a),r*sin(a),.006),(.022 if j%4 else .046,.012,.006),shine,0,a)
    for j in range(12):
        a=pi*j/6
        box((3.49*cos(a),3.49*sin(a),.002),(.42,.009,.006),gold,0,a)
        for r in [3.33,3.64]:box((r*cos(a),r*sin(a),.006),(.064,.064,.009),shine,0,a+.785)
    save('table',(0,0,0))
    box((0,0,.027),(2.53,2.94,.054),night,.014,name='Folded board')
    save('board',(0,0,.005))
    box((0,0,.298),(.433,.187,.596),stone,.038,name='Spell stone')
    for x in [-1,1]:box((x*.194,-.091,.298),(.037,.018,.515),stone,.008)
    for z in [.05,.546]:box((0,-.091,z),(.37,.018,.044),stone,.008)
    for x,z,r in [(-.024,.369,.107),(.079,.229,.06),(-.074,.183,.041)]:
        emboss(x,.095,z,r,rim);emboss(x,.096,z,r*.8,ink)
    save('stone',(0,-2.31,.005))
    for name,r,h in [('life',.128,.024),('score',.079,.042)]:
        lathe((0,0,0),[(0,0),(r-.004,0),(r,.004),(r,h-.004),(r-.004,h),(0,h)],ivory,32,name+' disc',False)
        save(name,(1.46 if name=='life' else 1.72,0,.01))
    box((0,0,0),(.207,.207,.207),ivory,.032,name='Ivory die')
    save('die',(.34,-.32,.165))
    for x,y,h,r in [(0,0,.78,.09),(.19,-.17,.44,.068),(-.15,-.13,.29,.047)]:
        candle((x,y,.008),h,r,False)
        for i in range(8):
            a=R(0,6.28);d=R(0,.32)*h
            lathe((x+cos(a)*r*.94,y+sin(a)*r*.94,h-d),[(0,-.01),(.011,0),(.012,d),(.005,d+.008)],wax,7)
    save('tapers',(-2.32,2.48,0))
    for j,(w,h,d,a) in enumerate([(.72,.85,.16,.09),(.65,.91,.125,-.13),(.56,.73,.14,.18)]):
        z=[0,.17,.305][j];leather=[plum,night,ebony][j]
        box((0,0,z+d/2),(w-.026,h-.04,d-.023),paper,.01,a,'Gilt pages')
        for zz in [z+.01,z+d-.01]:box((0,0,zz),(w,h,.027),leather,.008,a,'Leather')
        def loc(x,y,z):return (x*cos(a)-y*sin(a),x*sin(a)+y*cos(a),z)
        box(loc(-w/2,0,z+d/2),(.056,h,d),leather,.022,a,'Spine')
        for y in [-.44,-.36,.36,.44]:box(loc(-w/2,y*h,z+d/2),(.066,.022,d+.01),gold,.014,a)
        for side in [-1,1]:
            box(loc(0,side*(h*.5-.052),z+d+.005),(w-.08,.009,.005),shine,0,a)
            box(loc(side*(w*.5-.043),0,z+d+.005),(.009,h-.1,.005),shine,0,a)
        ring((0,0,z+d+.006),w*.26,.007,gold)
    save('books',(2.32,2.42,0))
    lathe((0,0,0),[(0,0),(.12,0),(.162,.056),(.17,.134),(.152,.21),(.065,.296),(.058,.38),(.073,.39),(.073,.418),(.047,.418),(.045,.35)],bottle,32)
    rod((0,0,.425),.046,.088,wood);ring((0,0,.39),.069,.008,gold)
    ring((0,0,.301),.067,.011,shine)
    save('elixir',(2.32,2.42,.45))
    for j in range(8):
        a=j*2.4;r=.061*sqrt(j);h=R(.15,.36) if j else .46
        crystal=lathe((cos(a)*r,sin(a)*r,0),[(.063,0),(.065,h*.75),(.011,h)],amethyst,5,'Geode',False)
        crystal.rotation_euler=(0,r*2.2,a)
    save('crystals',(-3.41,0,.002))
    with open(OUT/'public/kit.bin','wb') as f:
        f.write(gzip.compress(json.dumps([colors,pieces],separators=(',',':')).encode(),mtime=0))
    cam=camera((0,-5,5));cam.rotation_euler=(.78,0,0)
    light((0,0,3),210,(1,.84,.6),1.4)
    b.ops.wm.save_as_mainfile(filepath='/tmp/SpellTable.blend',compress=True)
if 'pieces' in sys.argv:kit()
