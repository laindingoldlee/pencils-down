"""Blender UV projection for the printed game components. Pass the reference directory after --."""
import bpy as b, sys, os, math
from pathlib import Path
refs=Path(sys.argv[-1])
b.ops.wm.read_factory_settings(use_empty=True)
s=b.context.scene;s.render.engine='CYCLES';s.cycles.samples=2;s.cycles.use_denoising=False
s.view_settings.view_transform='Standard';s.render.image_settings.file_format='WEBP'
s.render.image_settings.quality=98;s.render.resolution_percentage=100;s.render.image_settings.color_mode='RGB'
cam=b.data.cameras.new('Repro');cam.type='ORTHO';ob=b.data.objects.new('Repro',cam);s.collection.objects.link(ob);ob.location.z=3;s.camera=ob
def plane(name,img,x,y,w,h,coords):
    pic=b.data.images.load(str(refs/(img+'.webp')),check_existing=True)
    mat=b.data.materials.new(name);mat.use_nodes=True;nodes=mat.node_tree.nodes;link=mat.node_tree.links.new
    im=nodes.new('ShaderNodeTexImage');im.image=pic;im.interpolation='Cubic'
    emit=nodes.new('ShaderNodeEmission');link(im.outputs[0],emit.inputs[0]);link(emit.outputs[0],nodes['Material Output'].inputs[0])
    mesh=b.data.meshes.new(name);obj=b.data.objects.new(name,mesh);s.collection.objects.link(obj);mesh.materials.append(mat)
    rows=len(coords)//2
    mesh.from_pydata([(x+i*w,y-j*h/(rows-1),0) for j in range(rows) for i in range(2)],[],[(j,j+2,j+3,j+1) for j in range(0,len(coords)-2,2)])
    uv=mesh.uv_layers.new(name='Projection')
    for l in mesh.loops:
        u,v=coords[l.vertex_index];uv.data[l.index].uv=(u/pic.size[0],1-v/pic.size[1])
def take(name,x,w,h):
    ob.location.x=x+w/2;ob.location.y=-h/2;cam.ortho_scale=max(w,h)
    s.render.resolution_x=w;s.render.resolution_y=h;s.render.filepath=str(Path(__file__).resolve().parents[1]/'public'/(name+'.webp'))
    b.ops.render.render(write_still=True)
for i,(ref,uv) in enumerate([
 ('dragon',[(265,1196),(415,1201),(244,1405),(416,1408)]),
 ('dragon',[(99,412),(260,410),(95,620),(265,618)]),
 ('owl',[(278,1312),(403,1306),(284,1506),(411,1506)]),
 ('owl',[(213,477),(330,476),(210,655),(327,657)]),
 ('ice',[(243,1053),(347,1058),(336-101,1209),(336,1215)]),
 ('ice',[(311,399),(421,400),(310,531),(425,531)]),
 ('potion',[(191,1010),(279,1011),(190,1142),(279,1142)]),
 ('potion',[(201,362),(297,361),(206,514),(303,513)])
]):
    plane('Spell '+str(i+1),ref,i%4*240,-(i//4)*320,240,320,uv)
take('spellstones',0,960,640)
plane('Tower','board',1450,0,1000,1240,[(256,125),(1064,120),(231,242),(1085,238),(210,352),(1105,349),(188,473),(1127,472),(165,607),(1148,605),(138,751),(1172,747),(106,912),(1200,910),(73,1098),(1228,1094),(16,1333),(1266,1334)])
take('tower',1450,1000,1240)
for i,(x,y) in enumerate([(167,944),(162,1026),(172,1117),(170,1215),(160,1300)]):
    radius=[37,37,35,35,34][i]
    plane('Wizard '+str(i+1),'life',2700+144*i,0,144,144,[(x+u*radius,y+v*radius) for v in [-1,1] for u in [-1,1]])
take('wizards',2700,720,144)
plane('Spells','reference',3700,0,768,552,[(15,10),(1522,4),(23,1095),(1519,1098)])
take('guide',3700,768,552)
b.ops.file.pack_all()
b.ops.wm.save_as_mainfile(filepath='/tmp/SpellPrints.blend',compress=True)
