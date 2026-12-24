extends Node
# Only constructed on the first use of Ultra. Shadow casters share their
# parent's transform, including animated pivots, with the render mesh.
const KEY=Vector3(-.93,.82,.21)
const TARGET=Vector3(0,8,-18)
const DEPTH_SIZE=2048
const BUDGET=5500000.
var room
var depth
var viewport
var lamp
var steaming
var steam
var harbor
var figures
var specimen
var printed=[]
var lit=[]
var shells=[]
var changes=[]
var parts={}
var casters=[]
var feet=[]
var enabled=false
var current_time=0.

func material(shader):
 var mat=ShaderMaterial.new()
 mat.shader=load("res://light/"+shader+".gdshader")
 return mat

func add_light(mat):
 mat.set_shader_parameter("world_to_lamp",lamp.global_transform.affine_inverse())
 mat.set_shader_parameter("light_depth",viewport.get_texture())
 lit.append(mat)
 return mat

func replace(ob,what,detail=null,casts=true):
 var new_mesh=ob.mesh if detail==null else detail
 changes.append([ob,ob.material_override,what,ob.mesh,new_mesh,ob.lod_bias])
 if not casts:return
 var caster=MeshInstance3D.new()
 caster.mesh=new_mesh
 caster.material_override=depth
 caster.layers=2
 caster.lod_bias=8.
 caster.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
 ob.add_child(caster)
 casters.append(caster)

func asset(file):
 if not parts.has(file):
  var source=load("res://lamp/"+file+".glb").instantiate()
  var meshes={}
  for m in source.find_children("*","MeshInstance3D",true,false):
   meshes[m.name]=m.mesh
  parts[file]=meshes
  source.free()
 return parts[file]

func configure(main):
 room=main
 room.cam.cull_mask=5
 # An orthographic, lamp-space depth buffer independent of the player's view.
 viewport=SubViewport.new()
 viewport.name="Lamplight"
 viewport.size=Vector2i(DEPTH_SIZE,DEPTH_SIZE)
 viewport.render_target_update_mode=SubViewport.UPDATE_DISABLED
 viewport.disable_3d=false
 viewport.world_3d=room.get_world_3d()
 add_child(viewport)
 lamp=Camera3D.new()
 lamp.cull_mask=2
 lamp.projection=Camera3D.PROJECTION_ORTHOGONAL
 lamp.size=224.
 lamp.near=.5
 lamp.far=358.
 viewport.add_child(lamp)
 lamp.global_position=TARGET+KEY.normalized()*177.
 lamp.look_at(TARGET)
 lamp.current=true
 depth=material("depth")
 figures=add_light(material("figure"))
 specimen=material("figure")
 specimen.set_shader_parameter("shadowed",false)
 harbor=material("harbor")
 var beak=add_light(material("figure"))
 beak.set_shader_parameter("owl_face",true)
 var feathers=[]
 var nap=[]
 for level in [.31,.64,1.]:
  var layer=add_light(material("figure"))
  layer.set_shader_parameter("coat",level)
  nap.append(layer)
  var plume_mat=add_light(material("figure"))
  plume_mat.set_shader_parameter("coat",level)
  plume_mat.set_shader_parameter("owl_face",true)
  feathers.append(plume_mat)
 for ob in room.find_children("*","MeshInstance3D",true,false):
  if ob.layers!=1 or room.preview_3d.is_ancestor_of(ob) or room.cam.is_ancestor_of(ob):continue
  if ob.has_meta("model"):
   var f=ob.get_meta("model")
   var is_owl=f=="owl" and str(ob.name).begins_with("Head")
   replace(ob,beak if is_owl else figures,asset(f)[ob.name])
   if f in room.SPECIES and not str(ob.name).begins_with("Eyes"):
    for layer in (feathers if is_owl else nap):
     var fiber=MeshInstance3D.new()
     fiber.mesh=asset(f)[ob.name]
     fiber.material_override=layer
     fiber.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
     fiber.layers=4
     fiber.hide()
     ob.add_child(fiber)
     shells.append(fiber)
   if str(ob.name).begins_with("Paw"):
    feet.append(ob)
   continue
  if room.halos.has(ob) or ob in room.faux:continue
  var base=ob.material_override
  var m
  if ob==room.table:
   m=add_light(material("table"))
   m.set_shader_parameter("stock",0)
   printed.append(m)
   replace(ob,m,null,false)
  elif ob.mesh is QuadMesh and base.albedo_texture!=null:
   if ob.mesh.size.x>300:
    harbor.set_shader_parameter("inn",base.albedo_texture)
    specimen.set_shader_parameter("room_view",base.albedo_texture)
    replace(ob,harbor,null,false)
   else:
    m=add_light(material("table"))
    m.set_shader_parameter("stock",1 if ob.mesh.size.x>80 else 2)
    m.set_shader_parameter("print_map",base.albedo_texture)
    printed.append(m)
    replace(ob,m,null,false)
  elif ob.mesh is CylinderMesh or (ob.mesh is BoxMesh and ob.mesh.size.x<100.):
   m=add_light(material("table"))
   m.set_shader_parameter("stock",3)
   var tint=base.albedo_color
   m.set_shader_parameter("dye",Vector3(tint.r,tint.g,tint.b))
   replace(ob,m)
 for surface in lit:surface.set_shader_parameter("room_view",harbor.get_shader_parameter("inn"))
 steam=material("vapor")
 var plume=QuadMesh.new()
 plume.size=Vector2(10.,12.)
 steaming=room.part(room,plume,steam,Vector3(-32.,13.03,32.7))
 steaming.name="Steam"
 steam.render_priority=125
 steaming.rotation.y=-.51

func set_active(value):
 if value==enabled:return
 enabled=value
 viewport.render_target_update_mode=SubViewport.UPDATE_ALWAYS if value else SubViewport.UPDATE_DISABLED
 for o in casters:o.visible=value
 for swap in changes:
  var ob=swap[0]
  ob.mesh=swap[4] if value else swap[3]
  ob.material_override=swap[2] if value else swap[1]
  ob.lod_bias=8. if value else swap[5]
 for ob in room.faux:ob.visible=not value
 steaming.visible=value
 if value:update_lighting()

func resize():
 if not enabled:return
 var vp=room.get_viewport()
 var px=room.get_window().size
 var factor=clampf(sqrt(BUDGET/maxf(1.,float(px.x)*px.y)),1.,1.5)
 vp.scaling_3d_scale=factor
 room.mode_label.text="%.0f%% 3D resolution   /   4× MSAA   /   Soft shadows + AO"%[factor*100.]

 if room.quality==4:room.mode_label.text="Cinema   /   %.0f%% 3D   /   4× MSAA   /   60 FPS cap"%[factor*100.]
func cinema(on):
 for shell in shells:shell.visible=on
 for m in lit+[specimen,harbor]:m.set_shader_parameter("cinematic",on)

func positions(objects):
 var points=PackedVector3Array()
 for ob in objects:points.append(ob.global_position)
 return points

func update_lighting():
 if not enabled:return
 var t=current_time
 var fire=1.+.014*sin(t*2.71)+.006*sin(t*5.55)+.01*sin(t*1.07)
 steam.set_shader_parameter("seconds",t)
 harbor.set_shader_parameter("flame",1.+(fire-1.)*3.8)
 for m in lit:m.set_shader_parameter("flame",fire)
 var paw=PackedVector3Array()
 for ob in feet:
  if not ob.is_visible_in_tree():
   paw.append(Vector3(0,1000,0))
   continue
  var s=-1 if str(ob.name).begins_with("PawL") else 1
  paw.append(ob.to_global(Vector3(13*s,3,19)))
 var h=positions(room.boats)
 var c=positions(room.chips)
 var d=positions(room.dice)
 var p=positions(room.cards)
 for m in printed:
  m.set_shader_parameter("hull",h)
  m.set_shader_parameter("coin",c)
  m.set_shader_parameter("throws",d)
  m.set_shader_parameter("paper",p)
  m.set_shader_parameter("paw",paw)
