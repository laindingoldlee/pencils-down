"""Bake the projected front print in Blender. The source photo stays local."""
from pathlib import Path
import sys
import bpy

args = sys.argv[sys.argv.index('--')+1:]
root = Path(args[0]).resolve()
photo = Path(args[1]).resolve()
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.render.engine = 'CYCLES'
sc.cycles.samples = 1
sc.cycles.use_denoising = False
bpy.ops.mesh.primitive_plane_add(size=2)
obj = bpy.context.object
mesh = obj.data
mat = bpy.data.materials.new('Photographic projection')
mat.use_nodes = True
obj.data.materials.append(mat)
nodes = mat.node_tree.nodes
links = mat.node_tree.links
nodes.clear()
def node(t,x,y):
    n = nodes.new('ShaderNode'+t)
    n.location = (x,y)
    return n
original = node('TexImage',-700,0)
original.image = bpy.data.images.load(str(photo))
w,h = original.image.size
assert (w,h)==(1536,2048), 'Use the full portrait photograph or supply your own flattened print as build/miner.png'
projection = mesh.uv_layers.new(name='Project')
for i,loop in enumerate(mesh.loops):
    x,y,z = mesh.vertices[loop.vertex_index].co
    # Allow a narrow bleed inside the trim on the four sides.
    a=(x+1)*.5
    b=(y+1)*.5
    u=(218+1003*a)*(1-b)+(252+946*a)*b
    v=(1811+11*a)*(1-b)+(635-3*a)*b
    projection.data[i].uv = (u/w,1-v/h)
uv = node('UVMap',-930,0)
uv.uv_map = 'Project'
links.new(uv.outputs[0],original.inputs[0])
gain = node('VectorMath',-400,0)
gain.operation = 'MULTIPLY'
gain.inputs[1].default_value=(1.32,1.34,1.35)
links.new(original.outputs[0],gain.inputs[0])
sat = node('HueSaturation',-160,0)
sat.inputs['Saturation'].default_value=1.055
links.new(gain.outputs[0],sat.inputs['Color'])
emit = node('Emission',100,0)
links.new(sat.outputs[0],emit.inputs[0])
out = node('OutputMaterial',340,0)
links.new(emit.outputs[0],out.inputs[0])
target = node('TexImage',80,-330)
target.image = bpy.data.images.new('Mine · ink',1000,1200,alpha=False)
nodes.active = target
mesh.uv_layers.active_index=0
mesh.uv_layers[0].active_render=True
bpy.ops.object.bake(type='EMIT',margin=0,uv_layer=mesh.uv_layers[0].name)
target.image.filepath_raw=str(root/'miner.png')
target.image.file_format='PNG'
target.image.save()
