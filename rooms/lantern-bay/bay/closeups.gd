extends Node
const CAPTIONS=["Cinder","Fern","Otis","Pip","The dice","Coffee break"]
var room
var panel
var heading
var mode
var opened=false
var index=0
var zoom=1.
var lens
var quad
var show_ui=true
var home_hud
var previous
var next
var done

func configure(main):
 room=main
 panel=Control.new()
 room.overlay.add_child(panel)
 panel.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
 panel.mouse_filter=Control.MOUSE_FILTER_IGNORE
 var strip=room.plate(panel,-386,-80,772,62,.5,1.,"0c1c25ed","ffdfaa6a",16)
 previous=room.button(strip,"‹",11,10,47,42,func():step(-1))
 heading=room.txt(strip,"",62,8,172,46,21,room.MILK,room.SERIF)
 next=room.button(strip,"›",238,10,47,42,func():step(1))
 mode=room.button(strip,"",298,10,150,42,room.compare)
 room.txt(strip,"Scroll to zoom   ·   H to hide",453,10,205,42,14,"c1d7d9")
 done=room.button(strip,"Back",663,10,98,42,leave,0.,0.,true)
 panel.hide()
 lens=ShaderMaterial.new()
 lens.shader=load("res://light/portrait.gdshader")
 lens.render_priority=120
 var mesh=QuadMesh.new()
 mesh.size=Vector2(2.,2.)
 quad=room.part(room.cam,mesh,lens,Vector3(0,0,-1))
 quad.extra_cull_margin=8192.
 quad.ignore_occlusion_culling=true
 quad.hide()

func enter():
 if opened or room.busy or room.viewer.visible:return
 if room.menu.visible:room.close_dialogs()
 opened=true
 home_hud=room.hud_hidden
 room.hud.hide()
 room.hover=-1
 room.refresh_pieces(1.)
 for ring in room.halos:ring.hide()
 show_ui=true
 panel.show()
 Input.set_default_cursor_shape(Input.CURSOR_ARROW)
 step(0)
func leave():
 opened=false
 room.skyline.scale.x=1.
 room.lens_pass.visible=room.quality==4
 quad.hide()
 panel.hide()
 room.hud_hidden=home_hud
 room.hud.visible=not home_hud
 room.position_camera()
func update_mode():
 room.lens_pass.visible=room.quality==4 and not opened
 lens.set_shader_parameter("cinematic",room.quality==4)
 quad.visible=opened and room.quality>=3
 mode.text="Try Ultra    U" if room.quality==4 else "Try Cinema    U"
func step(direction):
 index=posmod(index+direction,CAPTIONS.size())
 zoom=1.
 heading.text=room.names[index-1] if index in [1,2,3] else CAPTIONS[index]
 update_mode()
 compose()
func compose():
 room.skyline.scale.x=1.48 if index in [1,3,4,5] else 1.
 var target=Vector3.ZERO
 var offset=Vector3.ZERO
 var fov=31.
 var aperture=1.
 var focus_offset=0.
 match index:
  0:
   var yaw=room.boats[0].rotation.y
   target=room.boats[0].position+Vector3(0,4.08,0)
   offset=Vector3(1.5,8.2,34).rotated(Vector3.UP,clampf(yaw,-.34,.34))
   fov=25.
   aperture=1.15
  1,2,3:
   var i=index-1
   target=room.HEADS[i]+Vector3([.5,0.,-.5][i],[24.7,25.2,24.7][i],6.)
   offset=[Vector3(43,8,70),Vector3(-13,6,92),Vector3(-43,9,72)][i]
   fov=39.
   focus_offset=-7.
   aperture=.96
  4:
   target=Vector3(31,3.6,30)
   offset=Vector3(-14,10,30)
   fov=29.
   aperture=1.1
  5:
   target=Vector3(-30.8,5.15,32.7)
   offset=Vector3(11.5,13.,28.)
   fov=31.
   aperture=1.1
 var ratio=room.get_viewport().get_visible_rect().size.aspect()
 var camera=room.cam
 camera.position=target+offset
 camera.look_at(target)
 camera.fov=fov*zoom*clampf(1.6/ratio,1.,1.2)
 lens.set_shader_parameter("focus",offset.length()+focus_offset)
 lens.set_shader_parameter("aperture",aperture)
func action(e):
 if e is InputEventKey and e.pressed and not e.echo:
  match e.keycode:
   KEY_ESCAPE,KEY_P:leave()
   KEY_LEFT:step(-1)
   KEY_RIGHT,KEY_SPACE:step(1)
   KEY_U:room.compare()
   KEY_H:
    show_ui=!show_ui
    panel.visible=show_ui
   KEY_R:room.roll()
   KEY_F11:room.full_screen()
 if e is InputEventMouseButton and e.pressed and e.button_index in [MOUSE_BUTTON_WHEEL_UP,MOUSE_BUTTON_WHEEL_DOWN]:
  zoom=clampf(zoom*(.925 if e.button_index==MOUSE_BUTTON_WHEEL_UP else 1.08108),.64,1.08)
  compose()
