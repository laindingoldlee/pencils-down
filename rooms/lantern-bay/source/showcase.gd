# Run with the packed game to capture paired, native 1080p screenshots.
extends SceneTree
var room
var out
func _initialize():
 out=OS.get_environment("LANTERN_SHOTS")
 if out.is_empty():out=OS.get_user_data_dir().path_join("shots")
 DirAccess.make_dir_recursive_absolute(out)
 call_deferred("begin")
func snap(label):
 for i in 2:await process_frame
 var im=root.get_texture().get_image()
 var err=im.save_png(out.path_join(label+".png"))
 print(label," size ",im.get_size()," 3D scale ",root.scaling_3d_scale," status ",err)
func begin():
 room=load("res://room.tscn").instantiate()
 root.add_child(room)
 root.size=Vector2i(1920,1080)
 room.hud_hidden=true
 room.hud.hide()
 room.still=false
 room.set_process(false)
 room.clock=.45
 room.animate_crew()
 for q in [3,4]:
  room.quality=q
  room.prefs()
  room.view=0.
  room.position_camera()
  room.refresh_pieces(1.)
  await snap(str(q)+"-table")
  room.view=1.
  room.position_camera()
  await snap(str(q)+"-chart")
  room.lens_mode.index=0
  room.lens_mode.enter()
  room.lens_mode.panel.hide()
  for i in 6:
   await snap(str(q)+"-"+str(i))
   room.lens_mode.step(1)
  room.lens_mode.leave()
 # Six square views share the exact seated eye point. Avoid screen-space
 # effects here so they do not vignette or blur across the cube boundaries.
 room.view=0.
 room.position_camera()
 room.lens_pass.hide()
 root.size=Vector2i(1536,1536)
 room.cam.fov=90.
 for i in 6:
  room.cam.rotation_degrees=[Vector3.ZERO,Vector3(0,-90,0),Vector3(0,180,0),Vector3(0,90,0),Vector3(90,0,0),Vector3(-90,0,0)][i]
  await snap("cube"+str(i))
 quit()
