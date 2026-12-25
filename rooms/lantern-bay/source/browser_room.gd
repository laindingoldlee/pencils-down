# Bake the existing salon's instanced geometry, never player state.
# Run from the repo root with Godot 4.8. Output path is the first user argument.
extends SceneTree
class Capture:
 extends "res://room3d/salon.gd"
 var original
 func flush():
  original=stacks.duplicate()
  super.flush()
func _initialize():
 call_deferred("begin")
func append_vec(list,v):
 list.append(roundi(v.x*1000.))
 list.append(roundi(v.y*1000.))
 list.append(roundi(v.z*1000.))
func begin():
 var salon=Capture.new()
 root.add_child(salon)
 salon.build(null)
 var batches=[]
 for obj in salon.get_children():
  if not obj is MultiMeshInstance3D:continue
  var batch=obj.multimesh
  var arr=batch.mesh.surface_get_arrays(0)
  var soup=[]
  for i in arr[Mesh.ARRAY_VERTEX].size():
   append_vec(soup,arr[Mesh.ARRAY_VERTEX][i])
   append_vec(soup,arr[Mesh.ARRAY_NORMAL][i])
  var instances=[]
  for j in batch.instance_count:
   var m=salon.original[batches.size()][j][0]
   var c=salon.original[batches.size()][j][1]
   for d in [m.basis.x,m.basis.y,m.basis.z,m.origin]:append_vec(instances,d)
   instances.append(c.to_rgba32())
  batches.append([soup,Array(arr[Mesh.ARRAY_INDEX]),instances])
 var file=FileAccess.open(OS.get_cmdline_user_args()[0],FileAccess.WRITE)
 file.store_line(JSON.stringify(batches))
 print("Wrote ",batches.size()," mesh groups.")
 quit()
