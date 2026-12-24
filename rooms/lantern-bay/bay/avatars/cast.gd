extends Node
# A seat is a position at the table. Its voice and ship stay put when actors change.
const COUNT=9
const SLOT="res://avatars/slot-%02d.glb"
const ORIGINAL=["Fern","Otis","Pip"]
var room
var panel
var choices=[]
var defaults=[]
var selected=[0,1,2]
var guests={}
var names=ORIGINAL.duplicate()
var caption
var normal_message=""
var light

func configure(main):
 room=main
 defaults=room.avatars.duplicate()
 var found=0
 for i in COUNT:
  if ResourceLoader.exists(SLOT%(i+1)):
   var guest=load_guest(i+1)
   if guest:
    guests[i+3]=guest
    found+=1
  names.append("Guest %02d"%(i+1))
 if found:
  light=DirectionalLight3D.new()
  light.light_cull_mask=4
  light.light_color=Color("ffedd3")
  light.light_energy=1.45
  light.rotation_degrees=Vector3(-48.,-33.,0.)
  add_child(light)
  var moon=DirectionalLight3D.new()
  moon.light_cull_mask=4
  moon.light_color=Color("b7ddff")
  moon.light_energy=.77
  moon.rotation_degrees=Vector3(-18.,141.,0.)
  add_child(moon)
 room.button(room.hud,"Cast    C",459,17,101,44,toggle)
 panel=room.plate(room.overlay,0,0,0,0,0.,0.,"060f1972","00000000",0)
 panel.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
 panel.mouse_filter=Control.MOUSE_FILTER_STOP
 panel.gui_input.connect(func(e):
  if e is InputEventMouseButton and e.pressed:toggle())
 var b=room.plate(panel,-331,-265,662,240,.5,1.,"10232dfb","cba96e9c",18)
 b.mouse_filter=Control.MOUSE_FILTER_STOP
 room.txt(b,"Around the table",27,12,362,46,27,room.MILK,room.SERIF,0)
 room.button(b,"Reset",412,18,98,38,restore)
 room.button(b,"Done",521,18,112,38,toggle,0.,0.,true)
 for i in 3:
  var x=28+i*207
  room.txt(b,["LEFT","ACROSS","RIGHT"][i],x,68,180,24,13,room.BRASS,room.BOLD,0)
  var menu=room.at(OptionButton.new(),b,x,97,192,44,0.,0.,true)
  menu.add_theme_font_override("font",room.BOLD)
  menu.add_theme_stylebox_override("normal",room.style("0a1c26","4a6568",8))
  menu.fit_to_longest_item=false
  for j in names.size():
   var available=j<3 or guests.has(j)
   menu.add_item(names[j] if available else names[j]+"   ·   Empty")
   menu.set_item_disabled(j,not available)
  menu.item_selected.connect(func(j):choose(i,j))
  choices.append(menu)
 room.txt(b,"Pick a character to swap seats. Your friends’ voices stay in place.",29,152,604,34,15,"dceee5",room.SANS,0)
 normal_message="%d of 9 guest models installed. Cast changes are local."%found
 caption=room.txt(b,normal_message,29,184,604,33,15,"a4c1c8",room.SANS,0)
 panel.hide()
 var saved=room.config.get_value("view","cast",[0,1,2])
 if saved is Array and saved.size()==3:
  for i in 3:
   var k=int(saved[i])
   if (k in [0,1,2] or guests.has(k)) and saved.count(k)==1:assign(i,k)
 sync()

func load_guest(number):
 var actor=load(SLOT%number).instantiate()
 if not actor is Node3D:
  actor.free()
  return null
 var anchor=Node3D.new()
 anchor.hide()
 add_child(anchor)
 anchor.add_child(actor)
 var bounds=AABB()
 var empty=true
 for m in anchor.find_children("*","MeshInstance3D",true,false):
  if m.mesh==null:continue
  m.layers=4
  var rect=m.global_transform*m.get_aabb()
  bounds=rect if empty else bounds.merge(rect)
  empty=false
 if empty or bounds.size.y<=.001:
  anchor.free()
  return null
 var scale_factor=minf(52./bounds.size.y,45./maxf(.01,maxf(bounds.size.x,bounds.size.z)))
 actor.position=(actor.position-Vector3(bounds.get_center().x,bounds.position.y,bounds.get_center().z))*scale_factor
 actor.scale*=scale_factor
 return anchor

func toggle():
 panel.visible=not panel.visible
 room.hud.visible=not panel.visible and not room.hud_hidden

func assign(i,k):
 var other=selected.find(k)
 if other>=0:selected[other]=selected[i]
 selected[i]=k

func choose(i,k):
 if k<0 or (k>=3 and not guests.has(k)):return
 assign(i,k)
 sync()
 room.config.set_value("view","cast",selected)
 room.config.save(room.CFG)

func restore():
 selected=[0,1,2]
 choose(0,0)

func sync():
 var spare=[]
 for i in 3:
  if not selected.has(i):spare.append(i)
 for a in defaults:a.actor.hide()
 for g in guests.values():g.hide()
 for i in 3:
  var k=selected[i]
  var original=k<3
  var puppet=defaults[k if original else spare.pop_front()]
  room.avatars[i]=puppet
  var n=puppet.actor if original else guests[k]
  n.position=room.HEADS[i]
  n.rotation=Vector3(0,deg_to_rad([42.,0.,-42.][i]),0)
  n.show()
  room.names[i]=names[k]
  choices[i].select(k)
  if not original:n.position.y-=3.

func _process(_delta):
 if room.still or guests.is_empty():return
 for i in 3:
  if selected[i]<3:continue
  var g=guests[selected[i]]
  var proxy=room.avatars[i].head
  g.position.y=proxy.position.y-24.
  g.rotation.x=.27*proxy.rotation.x
  g.rotation.z=.48*proxy.rotation.z
