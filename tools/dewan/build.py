"""Dewan tabletop studies. Use Blender 4.3+ in background mode."""
import sys
import math
import json
from pathlib import Path
from math import pi, sin, cos, radians as rad
import bpy
from mathutils import Vector, Matrix

args = sys.argv[sys.argv.index('--')+1:]
root = Path(args[0]).resolve()
quality = args[1] if len(args)>1 else 'preview'
outline = json.loads((root/'outline.json').read_text())
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.name = 'Dewan | tabletop'
sc.unit_settings.system='METRIC'
sc.unit_settings.scale_length=.01
sc.unit_settings.length_unit='MILLIMETERS'
sc.render.engine='CYCLES'
sc.cycles.use_denoising=False
sc.cycles.use_adaptive_sampling=True
sc.cycles.adaptive_threshold=.024
sc.cycles.adaptive_min_samples=5
sc.cycles.samples=96 if quality=='final' else 12
sc.cycles.max_bounces=4
sc.cycles.diffuse_bounces=2
sc.cycles.glossy_bounces=2
sc.cycles.sample_clamp_indirect=3
sc.render.image_settings.file_format='PNG'
sc.render.resolution_percentage=100
sc.render.film_transparent=False
sc.render.use_persistent_data=True
sc.view_settings.view_transform='AgX'
sc.view_settings.look='AgX - Medium High Contrast'
sc.view_settings.exposure=-.77
sc.world=bpy.data.worlds.new('North light')
sc.world.use_nodes=True
sc.world.node_tree.nodes.get('Background').inputs[0].default_value=(.85,.9,1,1)
sc.world.node_tree.nodes.get('Background').inputs[1].default_value=.35

def group(name):
    a=bpy.data.collections.new(name)
    sc.collection.children.link(a)
    return a
pawns=group('01   Camps • beech')
land=group('02   Territory • mounted board')
tiles=group('03   Story & berries')
extras=group('04   Display copies')
studio=group('05   Studio')
masters=[]
def rgb(value):
    return tuple(((int(value[i:i+2],16)/255+.055)/1.055)**2.4 for i in (0,2,4))+(1,)
def mult(q,f):
    return tuple(min(v*f,1) for v in q[:3])+(1,)
def surface(title,color,rough=.45):
    m=bpy.data.materials.new(title)
    m.diffuse_color=rgb(color)
    m.use_nodes=True
    graph=m.node_tree
    bs=graph.nodes.get('Principled BSDF')
    bs.location=(460,190)
    graph.nodes.get('Material Output').location=(790,190)
    bs.inputs['Roughness'].default_value=rough
    bs.inputs['Base Color'].default_value=m.diffuse_color
    bs.inputs['Specular IOR Level'].default_value=.31
    return m,bs

def node(m,typ,x,y,**props):
    n=m.node_tree.nodes.new('ShaderNode'+typ)
    n.location=(x,y)
    for name,v in props.items():setattr(n,name,v)
    return n

def link(m,a,b):
    m.node_tree.links.new(a,b)
def noise(m,vec,scale,detail,x,y,dist=.12):
    n=node(m,'TexNoise',x,y)
    n.inputs['Scale'].default_value=scale
    n.inputs['Roughness'].default_value=.63
    n.inputs['Detail'].default_value=detail
    n.inputs['Distortion'].default_value=dist
    link(m,vec,n.inputs[0])
    return n.outputs[0]
def stretch(m,vec,scales,x,y):
    k=node(m,'VectorMath',x,y,operation='MULTIPLY')
    link(m,vec,k.inputs[0]);k.inputs[1].default_value=scales
    return k.outputs[0]
def tint(m,f,colors,x,y):
    n=node(m,'ValToRGB',x,y)
    link(m,f,n.inputs[0])
    pal=n.color_ramp.elements
    for i,(v,code) in enumerate(colors):
        el=pal[i] if i<2 else pal.new(v)
        el.position=v
        el.color=rgb(code) if isinstance(code,str) else code
    return n.outputs[0]
def bump(m,bs,f,strength,distance):
    n=node(m,'Bump',215,-155)
    n.inputs['Strength'].default_value=strength
    n.inputs['Distance'].default_value=distance
    link(m,f,n.inputs['Height'])
    link(m,n.outputs[0],bs.inputs['Normal'])
def mix(m,a,b,fac,x,y,kind='MIX'):
    n=node(m,'MixRGB',x,y,blend_type=kind)
    n.inputs[0].default_value=fac
    link(m,a,n.inputs[1]);link(m,b,n.inputs[2])
    return n.outputs[0]

def wood(name,ink):
    m,bs=surface(name,ink,.315)
    bs.inputs['Coat Weight'].default_value=.14
    bs.inputs['Coat Roughness'].default_value=.29
    coord=node(m,'TexCoord',-1250,140).outputs['Object']
    v=stretch(m,coord,(.17,2.8,3.2),-1000,230)
    grain=noise(m,v,7,3,-745,270,.43)
    pores=noise(m,coord,109,2,-745,-140)
    val=mix(m,grain,pores,.32,-470,20)
    f=rgb(ink)
    ramp=tint(m,val,[(.27,mult(f,.51)),(.435,mult(f,.90)),(.57,mult(f,1.04)),(.74,mult(f,1.34))],-110,300)
    link(m,ramp,bs.inputs['Base Color'])
    bump(m,bs,val,.31,.0055)
    return m

def chipboard():
    m,bs=surface('Cut edge • recycled board','88735e',.72)
    v=node(m,'TexCoord',-950,130).outputs['Object']
    f=noise(m,stretch(m,v,(.4,.4,4.7),-770,160),22,2,-540,160)
    specks=noise(m,v,128,2,-540,-150)
    f=mix(m,f,specks,.42,-300,65)
    col=tint(m,f,[(.26,'49372e'),(.5,'826b55'),(.74,'c9ad88')],-55,250)
    link(m,col,bs.inputs[0])
    bump(m,bs,f,.52,.009)
    return m
edge=chipboard()
def printed(title,file,rough=.46):
    m,bs=surface(title,'efe3c4',rough)
    bs.inputs['Coat Weight'].default_value=.052
    bs.inputs['Coat Roughness'].default_value=.37
    im=node(m,'TexImage',-400,360)
    im.image=bpy.data.images.load(str(root/(file+'.png')),check_existing=True)
    im.interpolation='Cubic'
    link(m,im.outputs[0],bs.inputs[0])
    tc=node(m,'TexCoord',-800,-20)
    f=noise(m,tc.outputs['Object'],115,2,-500,-80)
    bump(m,bs,f,.19,.0022)
    return m

def desk():
    m,bs=surface('Studio • smoked walnut','413027',.42)
    tc=node(m,'TexCoord',-1450,90).outputs['Object']
    vec=stretch(m,tc,(.17,1.4,1),-1220,290)
    long=noise(m,vec,.92,5,-960,370,.86)
    pore=noise(m,stretch(m,tc,(.085,1.4,1),-1220,-10),14,4,-960,10,.5)
    p=noise(m,tc,85,2,-930,-310)
    tex=mix(m,pore,p,.25,-670,-130)
    f=mix(m,long,tex,.44,-430,260)
    pal=tint(m,f,[(.19,'201716'),(.37,'362420'),(.52,'513832'),(.61,'674a39'),(.78,'846653')],-150,270)
    link(m,pal,bs.inputs[0])
    bump(m,bs,tex,.35,.008)
    return m
def build_mesh(name,verts,faces,slots,index,collection):
    me=bpy.data.meshes.new(name)
    me.from_pydata([tuple(v*.1 for v in p) for p in verts],[],faces)
    me.update()
    for m in slots:me.materials.append(m)
    for f,i in zip(me.polygons,index):f.material_index=i
    obj=bpy.data.objects.new(name,me)
    collection.objects.link(obj)
    return obj
def bevel(o,radius,count,angle):
    be=o.modifiers.new('Pressed radius','BEVEL')
    be.width=radius*.1;be.segments=count;be.limit_method='ANGLE'
    be.angle_limit=rad(angle)
    be.harden_normals=True
    be.use_clamp_overlap=True
    be.miter_outer='MITER_ARC'
    n=o.modifiers.new('Face normals','WEIGHTED_NORMAL')
    n.keep_sharp=True
    n.weight=65

def ccw(ring):
    area=sum(x*v-y*u for (x,y),(u,v) in zip(ring,ring[1:]+ring[:1]))
    return ring if area>0 else ring[::-1]
def panel(name,points,w,h,t,face,back,collection):
    ring=ccw([(x,-y) for x,y in points])
    n=len(ring)
    verts=[(x,y,z) for z in [0,t] for x,y in ring]
    faces=[tuple(reversed(range(n))),tuple(range(n,2*n))]
    faces+=[(i,(i+1)%n,n+(i+1)%n,n+i) for i in range(n)]
    obj=build_mesh(name,verts,faces,[face,back,edge],[1,0]+[2]*n,collection)
    uv=obj.data.uv_layers.new(name='Print')
    for f in obj.data.polygons:
        for k in f.loop_indices:
            x,y,z=verts[obj.data.loops[k].vertex_index]
            uv.data[k].uv=(.5+(x if f.index!=0 else -x)/w,.5+y/h)
    for e in obj.data.edges:
        if e.vertices[0]//n==e.vertices[1]//n:e.use_edge_sharp=True
    for f in obj.data.polygons:f.use_smooth=f.index>=2
    bevel(obj,.098,3,48)
    obj['thickness_mm']=t;obj['dewan_id']=name
    masters.append(obj)
    return obj
def arc(cx,cy,xr,yr,a,b,n):
    return [(cx+xr*cos(rad(a+i*(b-a)/n)),cy+yr*sin(rad(a+i*(b-a)/n))) for i in range(n+1)]
def story_shape():
    pts=[(-24,22.8),(-24,-24.3)]+arc(-22.6,-24.3,1.4,1.4,181,257,8)[1:]
    pts += [(x,-28.8+.0060*x*x) for x in [-21,-18,-15,-12,-10,-8,-6,-4.5]]
    pts +=[(-4.13,-28.54)]+arc(0,-28.85,3.98,3.52,168,12,34)
    pts += [(4.13,-28.54)]+[(x,-28.8+.0060*x*x) for x in [4.5,6,8,10,12,15,18,21]]
    pts += arc(22.6,-24.3,1.4,1.4,283,360,8)
    pts += arc(18,22.8,6,6,0,90,16)+arc(-18,22.8,6,6,90,180,16)[:-1]
    return pts
def camp(name,ring,ink):
    ring=ccw(ring);n=len(ring)
    verts=[(x,y,z) for y in [-4,4] for x,z in ring]
    faces=[tuple(range(n)),tuple(reversed(range(n,2*n)))]
    faces += [(i,n+i,n+(i+1)%n,(i+1)%n) for i in range(n)]
    o=build_mesh(name,verts,faces,[wood(name+' • satin paint',ink)],[0]*(n+2),pawns)
    for f in o.data.polygons:f.use_smooth=f.index>=2
    for e in o.data.edges:
        i,j=e.vertices
        if i//n==j//n:e.use_edge_sharp=True
        else:
            k=i%n;a=Vector(ring[k-1]);b=Vector(ring[k]);d=Vector(ring[(k+1)%n])
            e.use_edge_sharp=(b-a).angle(d-b)>rad(24)
    bevel(o,.215,4,24)
    o['dewan_id']=name;o['finish']='painted wood'
    masters.append(o);return o

def place(o,x,y,z,angle=0,flip=False):
    o.location=Vector([x,y,z])*.1
    o.rotation_euler=(0,pi if flip else 0,rad(angle))
    return o
def copy_of(src):
    o=src.copy();extras.objects.link(o)
    return o
def transformed(x,y,a,px,py):
    return (x+cos(rad(a))*px-sin(rad(a))*py,y+sin(rad(a))*px+cos(rad(a))*py)

gold=camp('camp-saffron',[(-8,0),(-2.57,0)]+arc(0,.0,2.51,2.67,180,0,22)[1:-1]+[(2.57,0),(8,0)]+arc(0,2.15,8,8.3,0,180,44),'ffb400')
red=camp('camp-coral',[(-7.45,0),(-2.8,0)]+arc(0,.0,2.8,2.9,180,0,16)[1:-1]+[(2.8,0),(7.45,0),(7.45,4.25),(8.5,4.6),(8,6.4),(3.25,10.1),(1.8,10.75),(-1.8,10.75),(-3.25,10.1),(-8,6.4),(-8.5,4.6),(-7.45,4.25)],'e33a4d')
teal=camp('camp-teal',[(-8.5,0),(-3.6,0),(0,3.7),(3.6,0),(8.5,0),(7.8,5.0),(.45,11.8),(-.45,11.8),(-7.8,5)],'008691')
plum=camp('camp-plum',[(-8,0),(-3.1,0),(-2.35,2.85),(2.35,2.85),(3.1,0),(8,0),(6.45,9.55),(5.75,10.16),(-5.75,10.16),(-6.45,9.55)],'582d65')
kraft=surface('Reverse • unprinted kraft','d1be94',.62)[0]
cut=[(x/10,y/10) for x,y in outline['contour']]
start=panel('territory-start',cut,112,112,1.95,printed('Home & badlands','start'),kraft,land)
river=panel('territory-river',cut,112,112,1.95,printed('River & forest','river'),kraft,land)
fruit=printed('Golden berry','berry',.41)
berry=panel('berry',[(x/10,y/10) for x,y in outline['star']],18,18,1.75,fruit,fruit,tiles)
reverse=printed('Story • reverse','reverse',.43)
story=panel('story-miners',story_shape(),48,57.6,1.82,printed('Story • crystal miners','miner',.43) if (root/'miner.png').exists() else reverse,reverse,tiles)
story['points']=8
story['cost']='4 badlands + 1 crystal'

# A nested pair, with a separate physical stack of tokens.
A=(-31,-2,-12)
B=(*transformed(*A,-16,48*math.sqrt(3)),A[2])
place(start,*A[:2],0,A[2]);place(river,*B[:2],0,B[2])
place(gold,*A[:2],1.955,-12)
place(red,*transformed(*A,-32,0),1.955,16)
place(teal,*transformed(*B,32,0),1.955,-28)
place(plum,*transformed(*B,-32,0),1.955,22)
for j in range(2):
    o=berry if j==0 else copy_of(berry)
    place(o,*transformed(*B,24,-8*math.sqrt(3)),1.955+1.751*j,26+j*16)
place(story,51,-4,.002,-9)
for i in range(5):
    place(copy_of(story),54+cos(i*3.1)*.65,66+sin(i*2.6)*.5,1.821*(i+1),[10,5,9,14,7][i],True)
for j,(x,y,a) in enumerate([(19.5,27.5,30),(16,44.5,73)]):
    place(copy_of(berry),x,y,0,a)
ground=build_mesh('Smoked walnut',[(-2000,-2000,0),(2000,-2000,0),(2000,2000,0),(-2000,2000,0)],[(0,1,2,3)],[desk()],[0],studio)
ground.rotation_euler.z=rad(21)

def lamp(name,pos,target,size,energy,color):
    data=bpy.data.lights.new(name,'AREA')
    data.shape='RECTANGLE'
    data.size,data.size_y=size
    data.energy=energy
    data.color=color
    obj=bpy.data.objects.new(name,data)
    studio.objects.link(obj)
    obj.location=pos
    obj.rotation_euler=(Vector(target)-obj.location).to_track_quat('-Z','Y').to_euler()
    return obj
lamp('Window | over silk',(-16,4,16),(0,0,0),(8,12),7100,(1.0,.894,.765))
lamp('Edge | cool skylight',(2,16,13),(0,0,0),(16,4),3200,(.76,.885,1.0))
lamp('Softbox | right',(7,-14,8),(0,0,0),(12,15),2200,(1,.91,.79))

def camera(name,target,width,az,elev,lens,aperture,ratio):
    data=bpy.data.cameras.new(name)
    cam=bpy.data.objects.new(name,data)
    studio.objects.link(cam)
    data.lens=lens
    data.clip_start=.01
    data.clip_end=400
    dist=width*.1*lens/36
    aim=Vector(target)*.1
    az=rad(az);elev=rad(elev)
    cam.location=aim+Vector((cos(elev)*sin(az),-cos(az)*cos(elev),sin(elev)))*dist
    cam.rotation_euler=(aim-cam.location).to_track_quat('-Z','Y').to_euler()
    data.dof.use_dof=aperture>0
    data.dof.aperture_fstop=aperture or 5.6
    data.dof.focus_distance=dist
    # Blender's aperture is specified for metres, the stage is in cm.
    if aperture>0:data.dof.aperture_fstop=aperture/100
    cam['ratio']=ratio
    return cam
views=[
  camera('Tabletop',(-4,26,3.2),198,6,42,62,23,1.48),
  camera('Camp',(-34,2,6.5),88,11,28,75,14,1.72),
  camera('Story',(46,22,2),122,-17,53,62,26,1.04),
  camera('Territories',(-7,37,2),213,10,79,74,0,1.08)
]
def set_camera(cam):
    sc.camera=cam
    sc.render.resolution_x=2048 if quality=='final' else 900
    sc.render.resolution_y=round(sc.render.resolution_x/cam['ratio'])
    sc.render.filepath=str(root/('Dewan-'+cam.name+'.png'))
for i,cam in enumerate(views):
    mark=sc.timeline_markers.new(cam.name,frame=1+10*i)
    mark.camera=cam
sc.frame_end=31
set_camera(views[0])
if quality=='final' or quality=='export':
    bpy.ops.object.select_all(action='DESELECT')
    # glTF uses metres. Convert evaluated copies only, retaining editable bevels.
    exported=[]
    finishes={}
    deps=bpy.context.evaluated_depsgraph_get()
    bpy.context.view_layer.update()
    for o in masters:
        me=bpy.data.meshes.new_from_object(o.evaluated_get(deps),preserve_all_data_layers=True,depsgraph=deps)
        me.transform(Matrix.Scale(.01,4))
        # glTF cannot represent Cycles noise. Give each exported finish its
        # physical base colour, roughness and coat, keeping bitmap ink maps.
        for index,src in enumerate(list(me.materials)):
            if src is edge or o in (gold,teal,red,plum):
                if src.name not in finishes:
                    simple=src.copy()
                    simple.name=src.name+' | glTF'
                    pbr=simple.node_tree.nodes.get('Principled BSDF')
                    for channel in ('Base Color','Normal'):
                        for item in list(pbr.inputs[channel].links):
                            simple.node_tree.links.remove(item)
                    pbr.inputs[0].default_value=src.diffuse_color
                    finishes[src.name]=simple
                me.materials[index]=finishes[src.name]
        obj=bpy.data.objects.new(o.name+'_export',me)
        obj.location=o.location*.01;obj.rotation_euler=o.rotation_euler
        for k in o.keys():obj[k]=o[k]
        sc.collection.objects.link(obj)
        obj.select_set(True)
        exported.append(obj)
    bpy.ops.export_scene.gltf(filepath=str(root/'Dewan.glb'),export_format='GLB',use_selection=True,export_extras=True,export_yup=True,export_animations=False,export_image_format='JPEG',export_jpeg_quality=94)
    for obj in exported:
        me=obj.data
        bpy.data.objects.remove(obj,do_unlink=True)
        bpy.data.meshes.remove(me)
    for simple in finishes.values():bpy.data.materials.remove(simple)
    for o in masters:
        o.asset_mark()
    for area in bpy.context.screen.areas:
        if area.type=='VIEW_3D':
            space=area.spaces.active
            space.overlay.show_overlays=False
            space.shading.type='SOLID'
            space.shading.color_type='TEXTURE'
            space.region_3d.view_perspective='CAMERA'
            space.region_3d.view_camera_zoom=18
    bpy.ops.file.pack_all()
    sc.render.filepath='//Dewan-'
    sc.render.resolution_x=2048;sc.render.resolution_y=1321
    sc.cycles.samples=96
    bpy.ops.wm.save_as_mainfile(filepath=str(root/'Dewan.blend'),compress=True)
if quality!='export':
    for i,cam in enumerate(views):
        if args[2:] and cam.name not in args[2:]:continue
        sc.frame_set(1+10*i)
        set_camera(cam)
        bpy.ops.render.render(write_still=True)
