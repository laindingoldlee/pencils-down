extends Node3D
# Units are centimetres. Each port is registered to the printed chart.
const PORTS = [Vector2(-32,-16),Vector2(-13,-14),Vector2(8,-17),Vector2(29,-14),
 Vector2(-27,0),Vector2(-6,1),Vector2(16,-2),Vector2(35,1),
 Vector2(-34,14),Vector2(-15,16),Vector2(4,14),Vector2(25,15)]
const Z0 = -4.2
const SHIPS = ["Cinder", "Marigold", "Drift", "Juniper"]
var names = ["Fern", "Otis", "Pip", "You"]
const SPECIES = ["fox", "owl", "raccoon"]
const HEADS = [Vector3(-69,0,-33),Vector3(0,0,-66),Vector3(69,0,-33)]
const INITIAL = [5,2,7,9]
const START_CHIPS = [0,1,11,10]
var loc = INITIAL.duplicate()
var coins = START_CHIPS.duplicate()
var avatars = []
var boats = []
var cards = []
var chips = []
var dice = []
var values = [1,2]
var halos = []
var shadows = []
var want_board = false
var view = 0.
var cam = Camera3D.new()
var clock = 0.
var lightmat = ShaderMaterial.new()
var table
var board
var hud
var selected = -1
var hover = -1
var busy = false
var inspect_id = -1
var sea_level = 1.14
var quality = 4
var looking=false
var look_yaw=0.
var look_pitch=deg_to_rad(-17.75)
var saved_view=0.
var saved_want=false
var saved_hud=false
var look_strip
var voice
var cast
var salon
var lens_pass
var rig
var faux=[]
var skyline
var lens_mode
const CFG="user://studio.cfg"
const LightRig=preload("res://lamplight.gd")
var still = false
var allow_fps = true
var has_moved = false


func _ready():
 get_window().min_size=Vector2i(880,520)
 var shader=Shader.new()
 shader.code="shader_type spatial; render_mode unshaded; void vertex(){COLOR.rgb=pow(max(vec3(.003),COLOR.rgb),vec3(.50))*.97+vec3(.022,.014,.025);} void fragment(){ ALBEDO=COLOR.rgb; }"
 lightmat.shader=shader
 add_child(cam)
 cam.current=true
 cam.near=.5
 cam.far=630
 scene()
 add_characters()
 place_objects()
 ui()
 get_window().size_changed.connect(sync_resolution)
 cam.cull_mask=5
 salon=preload("res://room3d/salon.gd").new()
 add_child(salon)
 salon.build(self)
 var screen_mesh=QuadMesh.new()
 screen_mesh.size=Vector2(2.,2.)
 var effect=ShaderMaterial.new()
 effect.shader=preload("res://room3d/film.gdshader")
 effect.render_priority=124
 lens_pass=part(cam,screen_mesh,effect,Vector3(0,0,-1))
 lens_pass.extra_cull_margin=8192.
 lens_pass.ignore_occlusion_culling=true
 prefs(true)
 lens_mode=preload("res://closeups.gd").new()
 add_child(lens_mode)
 lens_mode.configure(self)
 voice=preload("res://voice/panel.gd").new()
 add_child(voice)
 voice.configure(self)
 cast=preload("res://avatars/cast.gd").new()
 add_child(cast)
 cast.configure(self)
 look_strip=plate(overlay,-255,-61,510,38,.5,1.,"0c1c25dc","e9ba7e75",16)
 txt(look_strip,"Move mouse or arrows to look   ·   L or Esc to return   ·   H to hide",4,0,502,38,15,MILK,SANS)
 look_strip.hide()
 position_camera()
 RenderingServer.frame_pre_draw.connect(update_light)
func update_light():
 if rig and is_inside_tree():rig.update_lighting()
func compare():
 quality=3 if quality==4 else 4
 prefs()
 lens_mode.update_mode()
 feedback("Cinema    ·    U to compare" if quality==4 else "Ultra    ·    U to compare",1.35)
func sync_resolution():
 if quality>=3 and rig:rig.resize()
 if lens_mode and lens_mode.opened:lens_mode.compose()

func mat(color,tex=null):
 var m=StandardMaterial3D.new()
 m.shading_mode=BaseMaterial3D.SHADING_MODE_UNSHADED
 m.albedo_color=Color(color)
 m.texture_filter=BaseMaterial3D.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS_ANISOTROPIC
 if tex!=null: m.albedo_texture=tex
 return m
func part(parent,mesh,m,pos):
 var ob=MeshInstance3D.new()
 ob.mesh=mesh
 ob.material_override=m
 ob.position=pos
 ob.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
 parent.add_child(ob)
 return ob
func cub(parent,pos,dim,c):
 var b=BoxMesh.new()
 b.size=dim
 return part(parent,b,mat(c),pos)
func flat(parent,pos,dim,c,tex=null):
 var q=QuadMesh.new()
 q.size=dim
 var out=part(parent,q,mat(c,tex),pos)
 out.rotation.x=-PI/2.
 return out
func disk(parent,pos,r,h,c):
 var b=CylinderMesh.new()
 b.top_radius=r
 b.bottom_radius=r
 b.radial_segments=96
 b.height=h
 return part(parent,b,mat(c),pos)
func model(parent,file,pos=Vector3.ZERO):
 var detail=parent==spin and quality>=3 and rig!=null
 var root=load(("res://lamp/" if detail else "res://art/")+file+".glb").instantiate()
 parent.add_child(root)
 root.position=pos
 for ob in root.find_children("*","MeshInstance3D",true,false):
  ob.set_meta("model",file)
  ob.material_override=rig.specimen if detail else lightmat
  if detail:ob.lod_bias=8.
  ob.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
 return root
func node(parent,pos):
 var n=Node3D.new()
 parent.add_child(n)
 n.position=pos
 return n
var falloff
func shade(parent,pos,w,d,opacity=.65):
 if not falloff:
  var img=Image.create(96,96,false,Image.FORMAT_RGBA8)
  for i in 96:
   for j in 96:
    var rad=Vector2(i-47.5,j-47.5).length()/48.
    img.set_pixel(i,j,Color(.055,.016,.036,pow(max(0.,1.-rad*rad),2.3)))
  falloff=ImageTexture.create_from_image(img)
 var ob=flat(parent,pos,Vector2(w,d),"ffffff",falloff)
 ob.material_override.transparency=BaseMaterial3D.TRANSPARENCY_ALPHA
 ob.material_override.albedo_color.a=opacity
 faux.append(ob)
 return ob
func scene():
 var cup=model(self,"cup",Vector3(-32,0,32.7))
 cup.rotation.y=.25
 shade(self,Vector3(-31.5,.05,33.),16,16,.96)
 disk(self,Vector3(-32,.12,32.7),5.9,.23,"321c1b")
 disk(self,Vector3(-32,.26,32.7),5.5,.09,"af7039")
 disk(self,Vector3(-32,.35,32.7),5.14,.11,"56402b")
 cup.position.y=.43
 var background=QuadMesh.new()
 background.size=Vector2(516,258)
 skyline=part(self,background,mat("e6e4f0",load("res://art/inn.png")),Vector3(0,-21,-171))
 # Walnut table and brass rim
 table=disk(self,Vector3(0,-2.85,0),86,5.7,"7a462b")
 table.scale.z=.765
 var wood=ShaderMaterial.new()
 wood.shader=load("res://walnut.gdshader")
 table.material_override=wood
 board=node(self,Vector3(0,0,Z0))
 cub(board,Vector3(0,.49,0),Vector3(92.25,.98,52.25),"241d24")
 cub(board,Vector3(0,.73,0),Vector3(92.29,.18,52.29),"c18848")
 flat(board,Vector3(0,1.,0),Vector2(92,52),"ffffff",load("res://art/chart.png"))
 for k in 12:
  var ring=TorusMesh.new()
  ring.inner_radius=3.2
  ring.outer_radius=4.15
  ring.rings=40
  ring.ring_segments=8
  var marker=part(self,ring,mat("ffdf89"),port(k)+Vector3.UP*.16)
  marker.visible=false
  halos.append(marker)
 # Chip racks at the rim, with a small inset recess.
 for i in 4:
  var p=bank(i)
  shade(self,p+Vector3(.5,.08,.5),13,12)
  disk(self,p+Vector3.UP*.25,4.4,.48,"371f20")
  disk(self,p+Vector3.UP*.51,4,.11,"ce8845")
  disk(self,p+Vector3.UP*.62,3.78,.13,"221d27")
  for l in 3:
   model(self,"chip"+str(i),p+Vector3.UP*(.7+l*1.04))
 for side in [-1,1]:
  # flanking library walls and wainscoting seen during a lean
  cub(self,Vector3(side*367,0,-79),Vector3(4,260,210),"2c1918")
 cub(self,Vector3(0,-114,0),Vector3(580,8,580),"271715")
func bank(i):
 return Vector3([-53,-53,53,53][i],0,[5,16,5,16][i])
func port(k):
 return Vector3(PORTS[k].x,sea_level,PORTS[k].y+Z0)
func add_characters():
 for i in 3:
  var n=model(self,SPECIES[i],HEADS[i])
  n.rotation.y=deg_to_rad([42.,0.,-42.][i])
  if i!=1: n.scale=Vector3.ONE*.93
  else: n.scale=Vector3.ONE*1.09
  var head=n.find_child("Head*",true,false)
  var eyes=n.find_child("Eyes*",true,false)
  var paw=n.find_child("PawL*" if i!=0 else "PawR*",true,false)
  var pivot=node(n,Vector3(0,21,0))
  head.reparent(pivot)
  eyes.reparent(pivot)
  var blink=node(pivot,Vector3(0,[31.5,31.,30.2][i]-21.,0))
  eyes.reparent(blink)
  var hand=node(n,Vector3(13 if i==0 else -13,4,15))
  paw.reparent(hand)
  avatars.append({"actor":n,"head":pivot,"eyes":blink,"hand":hand,"point":-10.,"wave":-10.,"nod":-12.,"home":hand.position})
  shade(n,Vector3(0,.055,10),67,55,.68)
  for s in [-1.,1.]:
   shade(n,Vector3(s*13,.086,17),21,25,.84)
func place_objects():
 for i in 4:
  var b=model(self,"boat"+str(i),port(loc[i]))
  b.rotation.y=[.34,-.27,-.42,.04][i]
  b.scale=Vector3.ONE*1.15
  boats.append(b)
  shadows.append(shade(self,b.position+Vector3(.4,-.092,.25),16,9,.85))
 for i in 4:
  var c=model(self,"chip"+str(i),port(coins[i]))
  chips.append(c)
  shadows.append(shade(self,c.position+Vector3(0,-.08,.35),9.5,9.5,.825))
  var p=Vector3((i-1.5)*11.75,.19,30.8+.84*abs(i-1.5))
  var card=node(self,p)
  card.rotation.y=-(i-1.5)*.055
  cub(card,Vector3.ZERO,Vector3(9.6,.34,13.44),"be9061")
  flat(card,Vector3(0,.19,0),Vector2(9.6,13.44),"ffffff",load("res://art/pilot"+str(i)+".png"))
  shade(self,p+Vector3(0,-.14,.65),18,23,.85)
  cards.append(card)
 for i in 2:
  var p=Vector3(28+6*i,2.26,29+2*i)
  var die=model(self,"dice",p)
  die.rotation_degrees=Vector3(-90*i,-16+37*i,0)
  die.scale=Vector3.ONE*1.1
  shade(self,p+Vector3(.45,-2.17,.5),10,10,.9)
  dice.append(die)
func toggle_look():
 if viewer.visible or menu.visible or voice.panel.visible or lens_mode.opened:return
 looking=not looking
 if looking:
  saved_view=view
  saved_want=want_board
  saved_hud=hud_hidden
  view=0.
  want_board=false
  hud.hide()
  for obj in halos:obj.hide()
  look_yaw=0.
  look_pitch=deg_to_rad(-17.75)
  look_strip.visible=not hud_hidden
  Input.mouse_mode=Input.MOUSE_MODE_CAPTURED
 else:
  Input.mouse_mode=Input.MOUSE_MODE_VISIBLE
  view=saved_view
  want_board=saved_want
  hud_hidden=saved_hud
  hud.visible=not hud_hidden
  look_strip.hide()
 position_camera()
func _notification(what):
 if what in [NOTIFICATION_APPLICATION_FOCUS_OUT,NOTIFICATION_WM_WINDOW_FOCUS_OUT] and looking:toggle_look()
func turn_head(dx,dy):
 look_yaw=wrapf(look_yaw+dx,-PI,PI)
 look_pitch=clampf(look_pitch+dy,deg_to_rad(-88.),deg_to_rad(88.))
 cam.rotation=Vector3(look_pitch,look_yaw,0)
func position_camera():
 var ratio=get_viewport().get_visible_rect().size.aspect()
 var expand=max(1.,1.70/ratio)
 var t=smoothstep(0.,1.,view)
 var ang=lerpf(17.75,72.,t)
 var dist=lerpf(100.,88.,t)*expand
 var center=Vector3(0,lerpf(13.35,1.,t),lerpf(-8.,3.4,t))
 cam.position=center+Vector3(0,sin(deg_to_rad(ang)),cos(deg_to_rad(ang)))*dist
 cam.rotation_degrees=Vector3(-ang,0,0)
 cam.fov=lerpf(55.,53.,t)
 if looking:turn_head(0.,0.)
func animate_crew():
 for i in 3:
  var a=avatars[i]
  var u=clock+1.74*i
  var w=clamp((clock-a.wave)/1.25,0.,1.)
  var n=clamp((clock-a.nod)/.93,0.,1.)
  var nod=sin(TAU*n)*sin(PI*n)
  var hi=sin(PI*w)
  var look=clamp((clock-a.nod)*3.,0.,1.)*clamp(3.-(clock-a.nod),0.,1.)
  var eyes=clamp(abs(fmod(u,4.6+i*.27)-2.6)*9.,.065,1.)
  if still: eyes=1.
  a.eyes.scale.y=eyes
  a.head.rotation=Vector3(.073+.039*sin(u*1.4)+.19*nod+.21*look,[-.135,0.,.135][i]+.115*sin(.81*u)+look*[.42,.1,-.42][i],.04*sin(u*1.06)+hi*.109)
  a.head.position.y=21.+.36*sin(u*2.)+hi
  a.hand.rotation.x=-1.32*hi
  a.hand.rotation.z=sin(6*PI*w)*.53*hi
  var reach=sin(PI*clamp((clock-a.point)/.86,0.,1.))
  var toward=(a.actor.to_local(follow_pos)-a.home).normalized()
  a.hand.position=a.home+Vector3(0,3.6*hi,1.7*hi)+reach*(toward*4.1+Vector3.UP*3.3)
  a.hand.rotation.y=toward.x*reach*.44

# The interaction layer uses projections of the actual models. A small margin around
# each silhouette keeps hit areas generous without precision dragging.
var history=[]
var die_poses = [Vector3.ZERO, Vector3(-90,0,0),Vector3(0,0,90),Vector3(0,0,-90),Vector3(90,0,0),Vector3(180,0,0)]
var turn_mode=false
var text_until=0.
var flash_text=""
var last_selected = -1
var follow_pos=Vector3.ZERO
func hit(pos):
 var closest=-1
 var best=1.0
 for i in 4:
  var screen=cam.unproject_position(Vector3(cards[i].position.x,1.7,cards[i].position.z))
  var a=Vector2(56,56).lerp(Vector2(43,64),view)
  a.x=abs(cam.unproject_position(Vector3(cards[i].position.x+5.8,1.7,cards[i].position.z)).x-screen.x)
  var d=(pos-screen).abs()/a
  if max(d.x,d.y)<=1.:return 20+i
 for i in 2:
  if cam.unproject_position(dice[i].position).distance_to(pos)<34:return 30+i
 for i in 4:
  var bp=cam.unproject_position(bank(i)+Vector3.UP*2.2)
  if bp.distance_to(pos)<32:return 24+i
 for i in 12:
  var p=cam.unproject_position(port(i))
  var delta=pos-p
  var radius=Vector2(42,23+view*14)
  var rating=(delta/radius).length_squared()
  if loc.has(i):
   var sail=cam.unproject_position(port(i)+Vector3.UP*8.3)
   var on_mast=Geometry2D.get_closest_point_to_segment(pos,p,sail)
   rating=minf(rating,.24+((pos-on_mast)/Vector2(25,14)).length_squared())
  if rating<best:
   closest=i
   best=rating
 if closest>=0:return closest
 if view<.4:
  for i in 3:
   var p=cam.unproject_position(HEADS[i]+Vector3.UP*29)
   var d=(pos-p)/(Vector2(102,130) if i==1 else Vector2(120,150))
   if d.length_squared()<1.:return 40+i
 return -1
func piece_at(k):
 if k>=20 and k<28:return k-20
 if k<0 or k>=12:return -1
 if loc.has(k):return loc.find(k)
 if coins.has(k):return coins.find(k)+4
 return -1
func title_of(id):
 if id<0:return ""
 if id<4:return SHIPS[id]
 return SHIPS[id-4]+" token"
func select_id(id):
 if busy:return
 selected=id if selected!=id else -1
 if selected>=0:
  flash_text=""
  text_until=0.
  if selected%4<3:avatars[selected%4].nod=clock
func feedback(s,sec=2.35):
 flash_text=s
 text_until=clock+sec
func act(target,peek=false):
 if busy:return
 var id=piece_at(target)
 if target>=40 and target<=42:
  avatars[target-40].wave=clock
  feedback(names[target-40]+" waves back")
  return
 if target in [30,31]:
  if peek:inspect(8+target-30)
  else:roll()
  return
 if id>=0:
  if peek:inspect(id)
  else:select_id(id)
  return
 if selected>=0 and target>=0 and target<12:
  move_to(selected,target)
 elif selected>=0:selected=-1
 elif target>=0:feedback("Choose a ship or token first")
func move_to(id,k,undo=false):
 if busy or loc.has(k) or coins.has(k):return
 var old=loc[id] if id<4 else coins[id-4]
 if not undo: history.append([id,old])
 last_selected=id
 selected=-1
 var a=port(old)
 var b=port(k)
 var ob=boats[id] if id<4 else chips[id-4]
 var start=ob.position
 var old_yaw=ob.rotation.y
 var finish=old_yaw
 if id<4:
  loc[id]=k
  finish=clamp((b.x-a.x)*.009,-.37,.37)
 else:
  coins[id-4]=k
 busy=true
 var duration=clamp(a.distance_to(b)*.007+.4,.45,.86)
 var actor=id%4
 if actor<3:
  avatars[actor].nod=clock
  avatars[actor].point=clock
 follow_pos=b
 var anim=create_tween()
 anim.tween_method(func(t):
  var f=smoothstep(.0,1.,t)
  var h=4*t*(1.-t)
  ob.position=start.lerp(b,f)+Vector3.UP*(7.5*h)
  ob.rotation.y=lerp_angle(old_yaw,finish,f)
  ob.rotation.z=sin(t*TAU)*.102
  shadows[id].position=a.lerp(b,f)+Vector3(.5,-.074,.35)
  shadows[id].material_override.albedo_color.a=.82-.55*h,
  0.,1.,.14 if still else duration)
 await anim.finished
 ob.rotation.z=0
 ob.position=b
 busy=false
 has_moved=true
 feedback(("Undid move" if undo else title_of(id)+" at harbor "+str(k+1))+"   ·   "+("Ctrl + Z to undo" if history.size() else "Ready"))
func undo_move():
 if busy:return
 if history.is_empty():
  feedback("No moves to undo")
  return
 var old=history.pop_back()
 move_to(old[0],old[1],true)
func reset():
 if busy:return
 turn_mode=false
 glass.text="Inspect"
 loc=INITIAL.duplicate()
 coins=START_CHIPS.duplicate()
 history.clear()
 selected=-1
 has_moved=false
 for i in 4:
  boats[i].position=port(loc[i])
  boats[i].rotation=Vector3(0,[.34,-.27,-.42,.04][i],0)
  chips[i].position=port(coins[i])
  shadows[i].position=boats[i].position+Vector3(0,-.08,.35)
  shadows[i+4].position=chips[i].position+Vector3(0,-.08,.35)
 for i in 2:
  values[i]=i+1
  dice[i].rotation_degrees=Vector3(-90*i,-16+37*i,0)
 feedback("Table reset")
func roll():
 if busy:return
 last_selected=-1
 turn_mode=false
 glass.text="Inspect"
 busy=true
 selected=-1
 var tw=create_tween().set_parallel()
 for i in 2:
  var d=dice[i]
  var p=d.position
  var v=randi_range(1,6)
  values[i]=v
  var current=d.quaternion
  var dest=Quaternion(Vector3.UP,randf_range(-.54,.54))*Quaternion.from_euler(die_poses[v-1]*PI/180.)
  var axis=Vector3(randf_range(-1.,1.),.72,randf_range(-1.,1.)).normalized()
  tw.tween_method(func(t):
   var p1=t/.62 if t<.62 else ((t-.62)/.25 if t<.87 else (t-.87)/.13)
   var height=4*p1*(1-p1)*(12 if t<.62 else (3.7 if t<.87 else 1.1))
   d.position=p+Vector3((i*2-1)*2.,0,-1.4)*sin(PI*t)+Vector3.UP*height
   d.quaternion=Quaternion(axis,TAU*2.*(1.-pow(1.-t,2.3)))*current.slerp(dest,smoothstep(0.,.9,t)),
   0.,1.,.12 if still else .89+i*.106)
 for a in avatars:a.nod=clock+.22
 await tw.finished
 busy=false
 feedback("Dice     %s  +  %s   =   %s" % [values[0],values[1],values[0]+values[1]],4.)
func refresh_pieces(delta):
 var hover_piece=piece_at(hover)
 for i in 12:
  var id=piece_at(i)
  var pick=selected>=0 and id==-1
  var highlight=(selected>=0 and id==selected) or (id!=-1 and id==hover_piece)
  var strong=hover==i or highlight
  var ring=halos[i]
  ring.visible=(highlight or pick or strong) and not busy
  if ring.visible:
   ring.scale=Vector3.ONE*(1.23 if strong else (1.01 if still else 1.01+.064*sin(clock*4.)))
   ring.material_override.albedo_color=Color("fff8ce" if strong else "ffaf19")
 for i in 4:
  var card=cards[i]
  var highlighted=hover==i+20 or selected==i
  var speed=1. if still else min(1.,delta*17)
  card.position.y=lerp(card.position.y,3.1 if highlighted else .19,speed)
  card.rotation.x=lerp(card.rotation.x,(.31 if view<.5 else .05) if highlighted else 0.,speed)
  if not busy:
   boats[i].position.y=lerp(boats[i].position.y,sea_level+(1.15 if selected==i else 0.),speed)
   chips[i].position.y=lerp(chips[i].position.y,sea_level+(1.35 if selected==i+4 else 0.),speed)
func cue():
 if busy:return "Moving piece…" if last_selected>=0 else "Rolling…"
 if turn_mode: return "Click a card, piece or die to inspect   ·   Esc to cancel"
 if selected>=0: return title_of(selected)+"   ·   Choose a gold ring   ·   Esc to cancel"
 if text_until>clock:return flash_text
 if hover in [30,31]:return "Roll both dice    ·    Right-click to inspect"
 if hover in [40,41,42]:return "Wave to "+names[hover-40]
 if hover>=0:
  var id=piece_at(hover)
  if id>=0: return title_of(id)+"    ·    Click to move    ·    Right-click to inspect"
  return "Harbor "+str(hover+1)+"    ·    Choose a ship or token"
 if has_moved:return "Select a piece to move it    ·    Ctrl + Z to undo"
 return "Click a card or ship, then a numbered harbor"

# HUD uses logical pixels, independently from the rendering resolution.
const SANS=preload("res://fonts/DMSans_400Regular.ttf")
const BOLD=preload("res://fonts/DMSans_700Bold.ttf")
const SERIF=preload("res://fonts/Lora_400Regular.ttf")
const MILK="fff2d4"
const BRASS="ffce86"
const NAVY="10212af5"
var overlay
var menu
var viewer
var nav
var status
var gear
var glass
var frames
var top
var bottom
var rolling
var mode_label
var quality_buttons=[]
var motion_toggle
var fps_toggle
var wind_toggle
var preview_pic
var preview_3d
var spin
var spin_world
var readout
var display_name
var inspect_caption
var spin_hint
var choose
var surface
var frame_countdown=0.
var last_ui=""
var hud_hidden=false
var config=ConfigFile.new()
var picked_drag=false

func at(control,parent,x,y,w,h,ax=0.,ay=0.,block=false):
 parent.add_child(control)
 control.anchor_left=ax
 control.anchor_right=ax
 control.anchor_top=ay
 control.anchor_bottom=ay
 control.offset_left=x
 control.offset_top=y
 control.offset_right=x+w
 control.offset_bottom=y+h
 control.mouse_filter=Control.MOUSE_FILTER_STOP if block else Control.MOUSE_FILTER_IGNORE
 return control
func style(c,edge,r=10):
 var s=StyleBoxFlat.new()
 s.bg_color=Color(c)
 s.border_color=Color(edge)
 s.set_border_width_all(1)
 s.set_corner_radius_all(r)
 return s
func plate(parent,x,y,w,h,ax=0.,ay=0.,bg=NAVY,edge="f4dfa340",r=11):
 var p=at(Panel.new(),parent,x,y,w,h,ax,ay)
 p.add_theme_stylebox_override("panel",style(bg,edge,r))
 return p
func txt(parent,value,x,y,w,h,size=16,col=MILK,font=SANS,align=1,ax=0.,ay=0.):
 var l=at(Label.new(),parent,x,y,w,h,ax,ay)
 l.add_theme_font_override("font",font)
 l.add_theme_font_size_override("font_size",size)
 l.add_theme_color_override("font_color",Color(col))
 l.text=value
 l.horizontal_alignment=align
 l.vertical_alignment=1
 return l
func pic(parent,texture,x,y,w,h):
 var im=at(TextureRect.new(),parent,x,y,w,h)
 im.expand_mode=TextureRect.EXPAND_IGNORE_SIZE
 im.stretch_mode=TextureRect.STRETCH_KEEP_ASPECT_CENTERED
 im.texture=texture
 return im
func button(parent,value,x,y,w,h,fn,ax=0.,ay=0.,featured=false):
 var b=at(Button.new(),parent,x,y,w,h,ax,ay,true)
 b.text=value
 b.mouse_default_cursor_shape=Control.CURSOR_POINTING_HAND
 b.focus_mode=Control.FOCUS_NONE
 b.add_theme_font_override("font",BOLD)
 b.add_theme_font_size_override("font_size",16)
 b.add_theme_stylebox_override("normal",style("ffd188" if featured else NAVY,"ffdfaa90" if featured else "f5d8a35e"))
 b.add_theme_stylebox_override("hover",style("ffe2a9" if featured else "244452","ffd387"))
 b.add_theme_stylebox_override("pressed",style("e0a353" if featured else "366067","ffdea7"))
 for state in ["font_color","font_hover_color","font_pressed_color"]:
  b.add_theme_color_override(state,Color("172731" if featured else MILK))
 b.pressed.connect(fn)
 return b
func veil():
 var bg=ColorRect.new()
 overlay.add_child(bg)
 bg.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
 bg.color=Color("060f19bc")
 bg.visible=false
 bg.gui_input.connect(func(e):
  if e is InputEventMouseButton and e.pressed: close_dialogs())
 return bg
func ui():
 var layer=CanvasLayer.new()
 add_child(layer)
 overlay=Control.new()
 layer.add_child(overlay)
 overlay.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
 overlay.mouse_filter=Control.MOUSE_FILTER_IGNORE
 hud=Control.new()
 overlay.add_child(hud)
 hud.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
 hud.mouse_filter=Control.MOUSE_FILTER_IGNORE
 top=plate(hud,18,16,195,49)
 pic(top,preload("res://art/anchor.svg"),7,6,37,37)
 txt(top,"Lantern Bay",54,0,140,48,21,MILK,SERIF,0)
 frames=txt(hud,"", -261,17,126,40,15,"f0ffdd",BOLD,2,1.)
 frames.add_theme_color_override("font_shadow_color",Color.BLACK)
 frames.add_theme_constant_override("shadow_offset_y",2)
 gear=button(hud,"Settings", -118,16,100,43,toggle_menu,1.)
 button(hud,"Look    L",343,17,106,44,toggle_look)
 button(hud,"Close-ups    P", -260,16,132,43,func():lens_mode.enter(),1.)
 frames.offset_left=-379
 frames.offset_right=-273
 nav=button(hud,"Board view     Space",18,-64,199,46,toggle_view,0.,1.,true)
 glass=button(hud,"Inspect", -244,-64,106,46,start_inspect,1.,1.)
 rolling=button(hud,"Roll    R", -129,-64,111,46,roll,1.,1.)
 bottom=plate(hud,-235,-39,470,33,.5,1.,"101e25ed","ffffff26",16)
 status=txt(bottom,"",0,-1,470,34,15,MILK,BOLD)
 menu=veil()
 var box=plate(menu,-308,-304,616,608,.5,.5,"10232d","d7aa7380",19)
 box.mouse_filter=Control.MOUSE_FILTER_STOP
 txt(box,"Table settings",33,21,411,48,30,MILK,SERIF,0)
 button(box,"Done",487,24,96,41,close_dialogs)
 txt(box,"GRAPHICS",34,83,149,35,14,BRASS,BOLD,0)
 for i in 5:
  quality_buttons.append(button(box,["Low","Balanced","High","Ultra","Cinema"][i],126+93*i,82,89,41,func():quality=i; prefs()))
 mode_label=txt(box,"",34,130,550,27,15,"c9d6d4",SANS,0)
 motion_toggle=button(box,"",33,170,196,41,func(): still=!still; prefs())
 fps_toggle=button(box,"",239,170,145,41,func(): allow_fps=!allow_fps; prefs())
 wind_toggle=button(box,"",394,170,188,41,full_screen)
 plate(box,33,233,550,1,0.,0.,"ffffff25","ffffff25",0)
 txt(box,"AT THE TABLE",34,245,290,33,14,BRASS,BOLD,0)
 var keys=["Click","Right-click  /  I","Space","R   /   Ctrl + Z","F11   /   H","Esc"]
 var effects=["Choose a piece, then an open harbor.","Inspect a piece. Drag it to turn it.","Switch between seat and board.","Roll the dice   /   undo a move.","Full screen   /   hide the controls.","Cancel, close, or open settings."]
 for i in keys.size():
  txt(box,keys[i],34,282+31*i,154,31,16,BRASS,BOLD,0)
  txt(box,effects[i],196,282+31*i,392,31,16,MILK,SANS,0)
 txt(box,"P   /   U",34,469,154,31,16,BRASS,BOLD,0)
 txt(box,"Close-ups   /   compare Ultra and Cinema.",196,469,392,31,16,MILK,SANS,0)
 button(box,"Reset table",34,533,160,45,func():reset();close_dialogs())
 button(box,"Quit",209,533,104,45,func():get_tree().quit())
 button(box,"Back to table",411,533,171,45,close_dialogs,0.,0.,true)
 viewer=veil()
 var shell=plate(viewer,-386,-268,772,536,.5,.5,"10232d","cda672c0",21)
 shell.mouse_filter=Control.MOUSE_FILTER_STOP
 preview_pic=pic(shell,null,32,30,340,476)
 spin_world=plate(shell,30,30,341,476,0.,0.,"1d3940","f2cd7d77",14)
 preview_3d=SubViewport.new()
 preview_3d.size=Vector2i(570,600)
 preview_3d.own_world_3d=true
 preview_3d.transparent_bg=true
 preview_3d.render_target_update_mode=SubViewport.UPDATE_DISABLED
 spin_world.add_child(preview_3d)
 spin=node(preview_3d,Vector3.ZERO)
 var eye=Camera3D.new()
 preview_3d.add_child(eye)
 eye.position=Vector3(0,6,16)
 eye.look_at(Vector3.ZERO)
 eye.fov=39
 eye.current=true
 surface=pic(shell,preview_3d.get_texture(),389,135,350,240)
 surface.mouse_filter=Control.MOUSE_FILTER_STOP
 surface.mouse_default_cursor_shape=Control.CURSOR_DRAG
 surface.gui_input.connect(drag_piece)
 readout=txt(shell,"",408,43,225,27,14,BRASS,BOLD,0)
 display_name=txt(shell,"",407,76,330,54,35,MILK,SERIF,0)
 button(shell,"Close",649,31,89,40,close_dialogs)
 inspect_caption=txt(shell,"",409,180,310,177,20,MILK,SANS,0)
 inspect_caption.autowrap_mode=TextServer.AUTOWRAP_WORD_SMART
 spin_hint=txt(shell,"Drag to turn",392,386,340,30,16,"c1d2d2")
 choose=button(shell,"Select ship",408,447,329,54,confirm_piece,0.,0.,true)
func drag_piece(e):
 if e is InputEventMouseButton and e.button_index==MOUSE_BUTTON_LEFT:picked_drag=e.pressed
 if e is InputEventMouseMotion and Input.is_mouse_button_pressed(MOUSE_BUTTON_LEFT):
  spin.rotation.y+=e.relative.x*.018
  spin.rotation.x=clamp(spin.rotation.x+e.relative.y*.012,-1.4,1.4)
  picked_drag=true
func inspect(id):
 if id<0 or busy:return
 for child in spin.get_children():
  child.queue_free()
 inspect_id=id
 turn_mode=false
 glass.text="Inspect"
 picked_drag=false
 var sailor=id<4
 var die=id>=8
 preview_pic.visible=sailor
 spin_world.visible=not sailor
 preview_3d.render_target_update_mode=SubViewport.UPDATE_ALWAYS
 var ob=model(spin,"dice" if die else ("boat" if sailor else "chip")+str(id%4))
 ob.position.y=0. if die else (-3.72 if sailor else -.6)
 ob.scale=Vector3.ONE*(1.36 if die else (1. if sailor else 1.55))
 spin.rotation=Vector3(.5 if die or not sailor else -.06,-.46,0)
 if die:ob.quaternion=dice[id-8].quaternion
 if sailor:
  preview_pic.texture=load("res://art/pilot"+str(id)+".png")
  surface.position=Vector2(388,137)
  surface.size=Vector2(350,240)
  readout.text=("YOUR SHIP" if id==3 else names[id].to_upper()+"’S SHIP")+"     /     PORT "+str(loc[id]+1)
 else:
  surface.position=Vector2(30,78)
  surface.size=Vector2(341,363)
  readout.text="DICE   /   "+str(id-7) if die else "TOKEN   /   PORT "+str(coins[id-4]+1)
  inspect_caption.text="The top faces show %d and %d.\n\nRoll both dice to try another throw."%values if die else "This marker belongs to "+names[id-4]+". Place it on any open harbor marked with a gold ring."
 display_name.text="Roll of "+str(values[0]+values[1]) if die else title_of(id)
 inspect_caption.visible=!sailor
 choose.text="Roll both dice" if die else ("Select ship" if sailor else "Select token")
 hud.visible=false
 viewer.visible=true
func confirm_piece():
 var id=inspect_id
 close_dialogs()
 if id>=8:roll()
 else:
  selected=-1
  select_id(id)
func close_dialogs():
 viewer.hide()
 menu.hide()
 inspect_id=-1
 preview_3d.render_target_update_mode=SubViewport.UPDATE_DISABLED
 hud.visible=not hud_hidden
func toggle_menu():
 if menu.visible or viewer.visible:close_dialogs()
 else:
  hud.hide()
  menu.show()
  wind_toggle.text="Windowed" if is_full() else "Full screen"
func start_inspect():
 if busy:return
 if selected>=0:
  inspect(selected)
 else:
  turn_mode=!turn_mode
  glass.text="Cancel" if turn_mode else "Inspect"
func toggle_view():
 want_board=!want_board
 nav.text="Seat view     Space" if want_board else "Board view     Space"
func is_full():return get_window().mode in [Window.MODE_FULLSCREEN,Window.MODE_EXCLUSIVE_FULLSCREEN]
func full_screen():
 get_window().mode=Window.MODE_WINDOWED if is_full() else Window.MODE_FULLSCREEN
 wind_toggle.text="Windowed" if is_full() else "Full screen"
func prefs(read=false):
 if read:
  if config.load(CFG)==OK:
   quality=clampi(config.get_value("view","quality",4),0,4)
   allow_fps=config.get_value("view","fps",true)
   still=config.get_value("view","reduce_motion",false)
  elif config.load("user://ultra.cfg")==OK or config.load("user://table.cfg")==OK:
   allow_fps=config.get_value("view","fps",true)
   still=config.get_value("view","reduce_motion",false)
   config.clear()
  if "--safe" in OS.get_cmdline_user_args():quality=1
 else:
  config.set_value("view","quality",quality)
  config.set_value("view","fps",allow_fps)
  config.set_value("view","reduce_motion",still)
  config.save(CFG)
 var ultra=quality>=3
 if ultra and not rig:
  rig=LightRig.new()
  add_child(rig)
  rig.configure(self)
 if rig:
  rig.set_active(ultra)
  rig.cinema(quality==4)
 lens_pass.visible=quality==4 and (not lens_mode or not lens_mode.opened)
 var vp=get_viewport()
 if not ultra:vp.scaling_3d_scale=[.74,1.,1.][quality]
 vp.msaa_3d=[Viewport.MSAA_DISABLED,Viewport.MSAA_DISABLED,Viewport.MSAA_4X,Viewport.MSAA_4X,Viewport.MSAA_4X][quality]
 vp.anisotropic_filtering_level=4 if ultra else 2
 vp.texture_mipmap_bias=-.24 if ultra else 0.
 preview_3d.msaa_3d=Viewport.MSAA_4X if ultra else Viewport.MSAA_DISABLED
 preview_3d.size=Vector2i(912,960) if ultra else Vector2i(570,600)
 Engine.max_fps=[30,60,90,90,60][quality]
 for i in 5:
  quality_buttons[i].add_theme_stylebox_override("normal",style("2c514e" if i==quality else NAVY,BRASS if i==quality else "ebd5af47"))
 if ultra:sync_resolution()
 else:mode_label.text=["74% 3D resolution   /   30 FPS cap   /   Full-resolution controls","Native resolution   /   60 FPS cap   /   No multisampling","Native resolution   /   90 FPS cap   /   4× anti-aliasing"][quality]
 motion_toggle.text="Motion    "+("Reduced" if still else "Full")
 fps_toggle.text="FPS    "+("Shown" if allow_fps else "Hidden")
 frames.visible=allow_fps
func _unhandled_input(e):
 if cast.panel.visible:
  if e is InputEventKey and e.pressed and not e.echo and e.keycode in [KEY_C,KEY_ESCAPE]:cast.toggle()
  return
 if voice.panel.visible:
  if e is InputEventKey and e.pressed and not e.echo and e.keycode==KEY_ESCAPE:voice.toggle()
  return
 if looking:
  if e is InputEventMouseMotion:turn_head(-e.relative.x*.0031,-e.relative.y*.0031)
  if e is InputEventMouseButton and e.button_index==MOUSE_BUTTON_MIDDLE and e.pressed:toggle_look()
  if e is InputEventKey and e.pressed and not e.echo:
   if e.keycode in [KEY_L,KEY_ESCAPE]:toggle_look()
   elif e.keycode==KEY_H:look_strip.visible=not look_strip.visible
   elif e.keycode==KEY_U:compare()
   elif e.keycode==KEY_F11:full_screen()
   elif e.keycode==KEY_T:
    toggle_look()
    voice.toggle()
  return
 if not lens_mode.opened and not viewer.visible and not menu.visible:
  if e is InputEventMouseButton and e.button_index==MOUSE_BUTTON_MIDDLE and e.pressed:
   toggle_look()
   return
  if e is InputEventKey and not e.echo and e.pressed:
   if e.keycode==KEY_C:
    cast.toggle()
    return
   if e.keycode==KEY_L:
    toggle_look()
    return
   if e.keycode==KEY_T:
    voice.toggle()
    return
 if lens_mode.opened:
  lens_mode.action(e)
  return
 if e is InputEventKey and e.pressed and not e.echo:
  if e.keycode==KEY_P and not viewer.visible:
   lens_mode.enter()
   return
  if e.keycode==KEY_U and not viewer.visible:
   compare()
   return
  if e.keycode==KEY_F11:full_screen();return
  if menu.visible or viewer.visible:
   if e.keycode in [KEY_ESCAPE,KEY_I,KEY_SPACE]:close_dialogs()
   if e.keycode==KEY_ENTER and viewer.visible:confirm_piece()
   return
  match e.keycode:
   KEY_SPACE:toggle_view()
   KEY_R:roll()
   KEY_H:
    hud_hidden=!hud_hidden
    hud.visible=!hud_hidden
   KEY_I:
    if hover in [30,31] or piece_at(hover)>=0:act(hover,true)
    else:start_inspect()
   KEY_Z:
    if e.ctrl_pressed or e.meta_pressed:undo_move()
   KEY_ESCAPE:
    if turn_mode:turn_mode=false;glass.text="Inspect"
    elif selected>=0:selected=-1
    elif hud_hidden:hud_hidden=false;hud.show()
    else:toggle_menu()
 if e is InputEventMouseButton and e.pressed:
  if viewer.visible or menu.visible:return
  if e.button_index in [MOUSE_BUTTON_LEFT,MOUSE_BUTTON_RIGHT]:
   var target=hit(e.position)
   var peek=turn_mode or e.button_index==MOUSE_BUTTON_RIGHT
   turn_mode=false
   glass.text="Inspect"
   act(target,peek)
func _process(delta):
 if not is_node_ready() or not hud:return
 clock+=delta
 if quality>=3 and rig and not still:rig.current_time+=delta
 if quality==4:
  lens_pass.material_override.set_shader_parameter("close_shot",lens_mode.opened)
  lens_pass.material_override.set_shader_parameter("frame_time",0. if still else floor(clock*24.))
 if looking:
  var dx=float(Input.is_key_pressed(KEY_LEFT))-float(Input.is_key_pressed(KEY_RIGHT))
  var dy=float(Input.is_key_pressed(KEY_UP))-float(Input.is_key_pressed(KEY_DOWN))
  position_camera()
  turn_head(dx*delta*1.85,dy*delta*1.45)
  if not still:animate_crew()
  return
 if voice.panel.visible or cast.panel.visible:return
 if lens_mode.opened:
  if not still:animate_crew()
  return
 if viewer.visible:
  if not picked_drag and not still:spin.rotation.y+=delta*.31
  return
 if menu.visible:return
 view=move_toward(view,1. if want_board else 0.,1. if still else delta*2.1)
 position_camera()
 if not still:animate_crew()
 elif still:
  for a in avatars:
   a.head.rotation=Vector3.ZERO
   a.eyes.scale.y=1.
   a.hand.position=a.home
   a.hand.rotation=Vector3.ZERO
 var point=get_viewport().get_mouse_position()
 hover=hit(point) if not get_viewport().gui_get_hovered_control() and not hud_hidden else -1
 if hud_hidden: hover=-1
 Input.set_default_cursor_shape(Input.CURSOR_POINTING_HAND if hover>=0 else Input.CURSOR_ARROW)
 refresh_pieces(delta)
 var message=cue()
 if message!=last_ui:
  status.text=message
  last_ui=message
 frame_countdown-=delta
 if frame_countdown<=0.:
  frames.text=str(roundi(Engine.get_frames_per_second()))+" FPS" if clock>1.5 else ""
  frame_countdown=.5
