extends SceneTree
var room
var target
func _initialize():
 target=OS.get_environment("LANTERN_SHOTS")
 if target.is_empty():target=OS.get_user_data_dir().path_join("motion")
 DirAccess.make_dir_recursive_absolute(target)
 call_deferred("record")
func record():
 seed(523)
 room=load("res://room.tscn").instantiate()
 root.add_child(room)
 room.quality=4
 room.still=false
 room.prefs()
 room.hud_hidden=true
 room.hud.hide()
 for i in 3:await process_frame
 for i in 156:
  match i:
   3:room.act(40)
   14:room.roll()
   45:room.toggle_view()
   62:room.act(20)
   72:room.act(8)
   97:room.undo_move()
   119:room.toggle_view()
   124:room.act(42)
  await RenderingServer.frame_post_draw
  var img=root.get_texture().get_image()
  img.save_png(target.path_join("%04d.png"%i))
  if i%20==0:print("Recorded frame ",i)
  await process_frame
 quit()
