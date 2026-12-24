extends SceneTree
var room
func _initialize():
 call_deferred("begin")
func tap(p,btn=1):
 for pressed in [true,false]:
  var ev=InputEventMouseButton.new()
  ev.position=p
  ev.global_position=p
  ev.button_index=btn
  ev.pressed=pressed
  root.push_input(ev,true)
func verify(ok,description):
 if not ok:
  push_error(description)
  quit(1)
 else:print("PASS ",description)
func begin():
 room=load("res://room.tscn").instantiate()
 root.add_child(room)
 for j in 4:await process_frame
 verify(room.avatars.size()==3 and room.boats.size()==4 and room.cards.size()==4,"packed models spawned")
 for d in [Vector2i(1280,720),Vector2i(1366,768),Vector2i(1024,768)]:
  root.size=d
  for j in 2:await process_frame
  for v in [1.,0.]:
   room.want_board=v>0.
   room.view=v
   room.position_camera()
   for i in 12:verify(room.hit(room.cam.unproject_position(room.port(i)))==i,"port "+str(i+1)+" at "+str(d)+" view "+str(v))
   for i in 4:verify(room.hit(room.cam.unproject_position(room.cards[i].position))==20+i,"card "+str(i))
 tap(room.cam.unproject_position(room.cards[1].position),2)
 verify(room.inspect_id==1,"right-click inspection")
 tap(room.choose.get_global_rect().get_center())
 verify(room.selected==1,"selected from inspection")
 tap(room.cam.unproject_position(room.port(4)))
 for j in 25:await process_frame
 verify(room.loc[1]==4,"moved Marigold")
 tap(room.rolling.get_global_rect().get_center())
 for j in 34:await process_frame
 verify(not room.busy,"roll complete")
 tap(room.nav.get_global_rect().get_center())
 for j in 16:await process_frame
 verify(room.view==1.,"board view")
 print("PASSED PACK TEST")
 quit()
