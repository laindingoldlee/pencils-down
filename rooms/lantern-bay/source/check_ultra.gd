extends SceneTree
var room
var failed=false
func _initialize():call_deferred("begin")
func tap(p,btn=1):
 for pressed in [true,false]:
  var ev=InputEventMouseButton.new()
  ev.position=p
  ev.global_position=p
  ev.button_index=btn
  ev.pressed=pressed
  root.push_input(ev,true)
func key(code,ctrl=false):
 for down in [true,false]:
  var e=InputEventKey.new()
  e.pressed=down
  e.ctrl_pressed=ctrl
  e.keycode=code
  root.push_input(e,true)
func verify(ok,msg):
 if not ok:
  failed=true
  push_error("FAIL "+msg)
 else:print("PASS ",msg)
func frames(n):
 for i in n:await process_frame
func begin():
 room=load("res://room.tscn").instantiate()
 root.add_child(room)
 await frames(2)
 if "--safe" in OS.get_cmdline_user_args():
  verify(room.quality==1 and room.rig==null,"safe launch without Ultra allocation")
  key(KEY_U)
 verify(room.quality==4 and room.rig.enabled,"Cinema initialized")
 verify(room.lens_pass.visible and room.rig.shells.size()==36,"Cinema fibers + film")
 key(KEY_T)
 verify(room.voice.panel.visible and not room.voice.mix.armed and not room.voice.mix.active,"voice off at startup")
 key(KEY_V)
 verify(not room.voice.mix.active,"push-to-talk gated before opt-in")
 key(KEY_ESCAPE)
 key(KEY_C)
 verify(room.cast.panel.visible and room.cast.choices[0].item_count==12,"cast and nine guest slots")
 room.cast.choose(0,1)
 verify(room.names[0]=="Otis" and room.names[1]=="Fern" and room.avatars[0].actor.position==room.HEADS[0],"seats swap")
 room.cast.restore()
 key(KEY_ESCAPE)
 key(KEY_L)
 var pivot=room.cam.position
 room.turn_head(PI*.5,PI)
 verify(room.looking and room.cam.position==pivot and room.look_pitch<PI/2.,"look up without moving")
 await frames(1)
 var ear=room.voice.mix.listener
 verify(is_equal_approx(ear.rotation.y,room.look_yaw),"listener follows head")
 room.turn_head(PI*1.5,-TAU)
 verify(room.cam.position==pivot and absf(room.look_yaw)<.0001 and room.look_pitch>-PI/2.,"full turn and lower pitch")
 key(KEY_ESCAPE)
 verify(not room.looking and Input.mouse_mode==Input.MOUSE_MODE_VISIBLE,"released mouse")
 key(KEY_U)
 verify(room.quality==3 and not room.lens_pass.visible and not room.rig.shells[0].visible,"Ultra restored")
 verify(room.rig.casters.size()>32 and room.rig.feet.size()==6,"animated occluders")
 verify(root.msaa_3d==Viewport.MSAA_4X and is_equal_approx(root.scaling_3d_scale,1.5),"MSAA and supersampling")
 verify(root.anisotropic_filtering_level==4,"16x surface filtering")
 verify(room.rig.viewport.get_texture().get_size()==Vector2(2048,2048),"shadow map")
 tap(room.gear.get_global_rect().get_center())
 verify(room.menu.visible,"settings")
 for q in [2,0,1,3]:
  tap(room.quality_buttons[q].get_global_rect().get_center())
  verify(room.quality==q and room.rig.enabled==(q==3),"switched "+str(q))
  verify(room.faux[0].visible==(q!=3),"contact shadow mode "+str(q))
  await frames(1)
 key(KEY_ESCAPE)
 root.size=Vector2i(900,540)
 await frames(2)
 key(KEY_P)
 var lens=room.lens_mode
 verify(lens.opened and lens.quad.visible,"close-up lens")
 tap(lens.next.get_global_rect().get_center())
 verify(lens.index==1,"next button")
 key(KEY_LEFT)
 verify(lens.index==0,"previous via keyboard")
 tap(Vector2(630,276),4)
 verify(lens.zoom<1.,"lens zoom")
 for i in 6:
  key(KEY_RIGHT)
  await frames(1)
  verify(lens.index==(i+1)%6,"view "+str(i+1))
 key(KEY_U)
 verify(room.quality==4 and lens.quad.visible and not room.lens_pass.visible,"A/B in lens")
 key(KEY_U)
 verify(room.quality==3 and lens.quad.visible,"Ultra lens restored")
 key(KEY_H)
 verify(not lens.panel.visible,"clean frame")
 key(KEY_ESCAPE)
 verify(not lens.opened and room.hud.visible,"table restored")
 key(KEY_SPACE)
 await frames(9)
 verify(room.view==1.,"board camera")
 var overhead=room.cam.transform
 key(KEY_L)
 room.turn_head(2.8,-1.)
 key(KEY_L)
 verify(room.want_board and room.cam.transform.is_equal_approx(overhead),"board camera restored after look")
 tap(room.cam.unproject_position(room.cards[0].position),2)
 verify(room.inspect_id==0 and room.preview_3d.msaa_3d==Viewport.MSAA_4X,"enhanced inspector")
 await frames(2)
 tap(room.choose.get_global_rect().get_center())
 verify(room.selected==0,"selection from Inspect")
 tap(room.cam.unproject_position(room.port(8)))
 await frames(5)
 verify(room.busy and room.boats[0].position.y>3.,"lift mid-move")
 var h=room.rig.printed[1].get_shader_parameter("hull")
 verify(h[0].distance_to(room.boats[0].global_position)<.02,"AO followed moving hull")
 await frames(11)
 verify(room.loc[0]==8 and not room.busy,"landed")
 key(KEY_Z,true)
 await frames(16)
 verify(room.loc[0]==5 and room.history.is_empty(),"undo")
 var a=room.rig.viewport.get_texture().get_image().get_data()
 key(KEY_R)
 await frames(4)
 var b=room.rig.viewport.get_texture().get_image().get_data()
 verify(room.dice[0].position.y>4. and a!=b,"lamp depth changes during roll")
 await frames(17)
 verify(not room.busy,"dice settled")
 for i in 2:
  var normals=[Vector3.UP,Vector3.BACK,Vector3.RIGHT,Vector3.LEFT,Vector3.FORWARD,Vector3.DOWN]
  verify((room.dice[i].quaternion*normals[room.values[i]-1]).dot(Vector3.UP)>.999,"pips face up")
 key(KEY_F11)
 await frames(2)
 verify(room.is_full(),"full screen")
 key(KEY_F11)
 await frames(2)
 verify(not room.is_full(),"window mode")
 print("ULTRA TESTS FINISHED ", "FAIL" if failed else "PASS")
 quit(int(failed))
