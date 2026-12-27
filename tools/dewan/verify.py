"""Run with Blender against the saved scene."""
import itertools
import bpy
import bmesh
from mathutils.bvhtree import BVHTree

graph = bpy.context.evaluated_depsgraph_get()
models = {}
masters = []
for obj in bpy.context.scene.objects:
    if obj.type != 'MESH' or not obj.get('dewan_id'):
        continue
    if obj.asset_data:
        masters.append(obj['dewan_id'])
    evaluated = obj.evaluated_get(graph)
    mesh = bmesh.new()
    mesh.from_mesh(evaluated.data)
    mesh.transform(evaluated.matrix_world)
    assert mesh.calc_volume() > 0, obj.name
    assert all(e.is_manifold for e in mesh.edges), obj.name
    models[obj.name] = BVHTree.FromBMesh(mesh)
    mesh.free()

assert len(set(masters)) == 8, masters
assert len(models) == 16
for a,b in itertools.combinations(models,2):
    assert not models[a].overlap(models[b]), (a,b)
for image in bpy.data.images:
    if image.source == 'FILE' and image.users:
        assert image.packed_file, image.name
print('Eight unique assets. All components are closed and clear of each other.')
