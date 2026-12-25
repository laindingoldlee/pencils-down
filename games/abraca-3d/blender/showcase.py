"""Compose a fully editable three-seat scene out of the workshop prototypes."""
from pathlib import Path
import bpy as b
from math import sin, cos, pi, atan2
from mathutils import Vector
ART = Path(__file__).resolve().parents[1]/'public'
b.ops.wm.open_mainfile(filepath='/tmp/SpellTable.blend')
s=b.context.scene
def photo(name):
    im=b.data.images.load(str(ART/(name+'.webp')))
    m=b.data.materials.new(name);m.use_nodes=True
    nodes=m.node_tree.nodes;link=m.node_tree.links.new
    p=nodes.get('Principled BSDF')
    tex=nodes.new('ShaderNodeTexImage');tex.image=im;tex.location=(-500,250)
    for key in ['Base Color','Emission Color']:link(tex.outputs[0],p.inputs[key])
    p.inputs['Emission Strength'].default_value=.24
    p.inputs['Roughness'].default_value=.46
    return m
tower,spells,faces,guide=map(photo,['tower','spellstones','wizards','guide'])
def print_on(parent,m,p,w,h,i=0,nx=1,ny=1,up=False,round=False):
    if round:b.ops.mesh.primitive_circle_add(vertices=48,radius=.5,fill_type='NGON')
    else:b.ops.mesh.primitive_plane_add(size=1)
    obj=b.context.object;obj.name='Print '+m.name+' '+str(i+1)
    obj.parent=parent;obj.location=p;obj.scale=(w,h,1);obj.rotation_euler[0]=pi/2 if up else 0
    obj.data.materials.append(m);uv=obj.data.uv_layers.active or obj.data.uv_layers.new()
    for loop in obj.data.loops:
        co=obj.data.vertices[loop.vertex_index].co
        uv.data[loop.index].uv=((co.x+.5+i%nx)/nx,1-(i//nx+.5-co.y)/ny)
    return obj
def piece(name,p,a=0,tilt=0,size=1):
    ref=b.data.objects[name];copy=ref.copy();s.collection.objects.link(copy)
    for o in ref.children:
        detail=o.copy();detail.parent=copy;s.collection.objects.link(detail)
    copy.location=p;copy.rotation_euler=(tilt,0,a);copy.scale=(size,)*3
    return copy
print_on(b.data.objects['board'],tower,(0,0,.055),2.52,2.934)
aide=print_on(None,guide,(-1.85,-2.62,.012),1.05,.76);aide.rotation_euler.z=-.32
for idx,hand in enumerate([[0]*5,[1,2,3,4,5],[5,6,7,8,4]]):
    a=-idx*pi*2/3;x=2.38*sin(a);y=-2.38*cos(a)
    for j,n in enumerate(hand):
        d=(j-2)*.475
        stone=piece('stone',(x+d*cos(a),y+d*sin(a),.032),pi if not idx else (-.42 if idx==2 else .42),-.32 if idx else -.15)
        if n:print_on(stone,spells,(0,-.095,.298),.356,.45,n-1,4,2,True)
    for j in range(6):
        d=(j%3-1)*.27;r=2.80+(j//3)*.266
        coin=piece('life',(r*sin(a)+d*cos(a),-r*cos(a)+d*sin(a),.009))
        print_on(coin,faces,(0,0,.02475),.251,.251,idx,5,1,round=True)
    score=piece('score',((idx-1)*.204,-1.66,.01))
    m=b.data.materials.new('Wizard '+str(idx));m.diffuse_color=[(1,.01,.22,1),(.07,.25,1,1),(.78,1,.018,1)][idx]
    chip=score.children[0];chip.material_slots[0].link='OBJECT';chip.material_slots[0].material=m
for i in range(4):piece('stone',(.025+.255*(i%2),-.55-(i//2)*.344,.114),0,pi/2,.515)
for j in range(11):piece('stone',(1.54+(j%2)*.28,.14-((j>>1)%2)*.38,.068+j//4*.117),0,pi/2,.6)
for n,j in [(8,0),(8,1),(8,2),(7,0),(6,0),(4,0)]:
    o=piece('stone',((.154+j*.1-.5)*2.525,(.5-(8.5-n)/8)*2.936-.15,.114),0,-pi/2,.51)
    print_on(o,spells,(0,-.095,.298),.356,.45,n-1,4,2,True)
for name in ['stone','score','life']:
    o=b.data.objects[name]
    for ob in list(o.children)+[o]:b.data.objects.remove(ob,do_unlink=True)
dice=b.data.objects['die'];dice.location=(.74,-.52,.165);dice.rotation_euler.z=.25
for j,norm in enumerate([(0,0,1),(0,0,-1),(1,0,0),(-1,0,0),(0,-1,0),(0,1,0)]):
    font=b.data.curves.new('Die number','FONT');font.body=str(j//2+1);font.size=.135;font.align_x='CENTER';font.align_y='CENTER';font.extrude=.00035
    o=b.data.objects.new('Pip',font);s.collection.objects.link(o);o.parent=dice;o.location=.104*Vector(norm)
    o.rotation_euler=Vector(norm).to_track_quat('Z','Y').to_euler();o.data.materials.append(b.data.materials['Deboss'])

def arrange(name,placements):
    for i,(x,y,z,a,scale) in enumerate(placements):
        ob=piece(name,(x,y,z)) if i else b.data.objects[name]
        ob.location=(x,y,z);ob.rotation_euler=(0,0,a);ob.scale=(scale,)*3

arrange('crystals',[(-3.43,.48,0,0,1.08),(3.44,.5,0,0,.82),(-2.75,-2.05,0,0,.89),(2.49,-2.38,0,0,1.1)])
taper_spots=[(-2.53,2.22,0,0,1.12),(2.54,2.17,0,0,.96),(-3.33,-.82,0,0,.69),(3.33,-.92,0,0,.82)]
arrange('tapers',taper_spots)
arrange('books',[(2.03,2.82,0,-.28,.9),(-1.94,2.94,0,.35,.9)])
arrange('elixir',[(2.03,2.82,.41,0,.95),(-1.94,2.94,.41,0,.95)])
col=b.data.collections.new('Woodland cottage');s.collection.children.link(col)
with b.data.libraries.load('/tmp/Cottage.blend',link=False) as (source,dest):
    dest.objects=[n for n in source.objects if not n.startswith('View')]
for obj in dest.objects:
    if obj:col.objects.link(obj)
world=b.data.worlds.new('Woodland dusk');s.world=world;world.color=(.053,.06,.08)
s.camera.location=(0,-6.46,2.865);s.camera.rotation_euler=(Vector((0,0,.37))-s.camera.location).to_track_quat('-Z','Y').to_euler();s.camera.data.lens=23.2
s.render.engine='CYCLES';s.cycles.samples=24;s.cycles.max_bounces=4;s.cycles.use_denoising=False
s.render.resolution_x=1920;s.render.resolution_y=1200;s.render.resolution_percentage=100
s.view_settings.view_transform='AgX';s.view_settings.look='AgX - Medium High Contrast'
for ob in s.objects:
    if ob.type=='LIGHT' and ob.name not in col.objects:ob.data.energy=410
for x,y,_,_,scale in taper_spots:
    l=b.data.lights.new('Firelight','POINT');l.energy=9;l.color=(1,.38,.083);l.shadow_soft_size=.145
    o=b.data.objects.new('Firelight',l);o.location=(x,y,.83*scale);s.collection.objects.link(o)
for area in b.context.screen.areas:
    if area.type=='VIEW_3D':
        area.spaces.active.region_3d.view_perspective='CAMERA'
        area.spaces.active.shading.color_type='TEXTURE'
        area.spaces.active.overlay.show_overlays=False
b.ops.object.select_all(action='DESELECT');b.ops.file.pack_all()
b.ops.wm.save_as_mainfile(filepath='/tmp/WitchCottage.blend',compress=True)
