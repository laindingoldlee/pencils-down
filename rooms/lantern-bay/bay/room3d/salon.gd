extends Node3D
# Centimetres. Small batches share geometry and pass paint/finish in instance colors.
const TIMBER="5d2d1e"
const EDGE="301b1a"
const HONEY="8e4c26"
const BRASS="ce9043"
const IVORY="f6d99e"
const OCEAN="164143"
const SPINES=["b4723c","763026","35455a","733a2e","486350","a25532","20605a","623027","cca063","8e3931","1c3b4c"]
var rng=RandomNumberGenerator.new()
var stacks=[[],[],[],[]]
var glow
var mat
var space=Transform3D.IDENTITY
var table
func build(main):
 table=main
 rng.seed=31457
 mat=ShaderMaterial.new()
 mat.shader=load("res://room3d/interior.gdshader")
 glow=ShaderMaterial.new()
 glow.shader=load("res://room3d/glow.gdshader")
 shell()
 for side in [-1,1]:
  space=Transform3D(Basis(Vector3.UP,-side*PI/2),Vector3(side*223,0,0))
  side_wall()
 space=Transform3D(Basis(Vector3.UP,PI),Vector3(0,0,258))
 end_wall()
 space=Transform3D.IDENTITY
 ceiling()
 flush()

func put(shape,pos,size,hex,kind=0,angles=Vector3.ZERO):
 var color=Color(hex)
 color.a=float(kind)/10.
 var basis=Basis.from_euler(angles)*Basis.from_scale(size)
 stacks[shape].append([space*Transform3D(basis,pos),color])
func box(x,y,z,w,h,d,c,kind=0,rot=Vector3.ZERO):
 put(0,Vector3(x,y,z),Vector3(w,h,d),c,kind,rot)
func cylinder(p,r,h,c,k=0,rot=Vector3.ZERO):
 put(1,p,Vector3(r,h,r),c,k,rot)
func ball(p,s,c,k=0):
 put(2,p,s,c,k)
func ring(p,r,c,k=1,rot=Vector3.ZERO):
 put(3,p,Vector3.ONE*r,c,k,rot)
func flush():
 var cube=BoxMesh.new()
 var cy=CylinderMesh.new()
 cy.height=1.
 cy.top_radius=1.
 cy.bottom_radius=1.
 cy.radial_segments=40
 var sphere=SphereMesh.new()
 sphere.radius=1.
 sphere.height=2.
 sphere.radial_segments=24
 sphere.rings=12
 var hoop=TorusMesh.new()
 hoop.inner_radius=.97
 hoop.outer_radius=1.03
 hoop.rings=64
 hoop.ring_segments=8
 var meshes=[cube,cy,sphere,hoop]
 for i in 4:
  var batch=MultiMesh.new()
  batch.transform_format=MultiMesh.TRANSFORM_3D
  batch.use_colors=true
  batch.mesh=meshes[i]
  batch.instance_count=stacks[i].size()
  for j in stacks[i].size():
   batch.set_instance_transform(j,stacks[i][j][0])
   batch.set_instance_color(j,stacks[i][j][1])
  var o=MultiMeshInstance3D.new()
  o.multimesh=batch
  o.material_override=mat
  o.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
  add_child(o)
 stacks.clear()

func shell():
 for j in 25:
  box(0,-73,-164+18*j,457,3,17.92,["683923","623120","754125","533125"][j%4])
 box(0,130,-172,452,60,4,TIMBER)
 for y in [106,112,140,151]:
  box(0,y,-167,452,6,10,HONEY)
  box(0,y-3.2,-161.7,452,.74,1.05,BRASS,1)
 for side in [-1,1]:
  box(214*side,24,-167,14,207,16,EDGE)
  for z in [-38,40]:
   var p=Vector3(56*side,-36,z)
   cylinder(p,5.3,69,EDGE)
   for y in [-67,-61,-17,-11]:
    cylinder(Vector3(p.x,y,z),6.5,3.,HONEY)
    cylinder(Vector3(p.x,y+1.6,z),6.55,.77,BRASS,1)
 for i in range(11):
  var r=[123,120,118,114,110,104,100,94,91,86,83][i]
  put(1,Vector3(0,-71.+i*.055,54),Vector3(r,.26,r*1.15),["331b1a","a86a36","8b3a2c","ac7544","1b4650","9e6632","252538","cca55c","7c2b24","6a291e","1e4548"][i],2)
 for i in 60:
  var t=TAU*i/60
  box(96*cos(t),-70.32,54+110*sin(t),3,.18,3,IVORY,2,Vector3(0,.785-t,0))
 # A cushion below the camera. No collision meshes are needed for seated movement.
 ball(Vector3(0,-30,93),Vector3(27,4.3,23),"743428",2)
 for s in [-1,1]:cylinder(Vector3(23*s,-52,93),2.5,40,EDGE)

func lantern(x,y,z):
 var p=Vector3(x,y,z)
 ball(p,Vector3(7.2,11.,7.2),IVORY,5)
 for h in [-10.,10.]:
  cylinder(p+Vector3.UP*h,7.4,2.7,EDGE)
  cylinder(p+Vector3.UP*(h+.97),7.78,.83,BRASS,1)
  ball(p+Vector3.UP*(h*1.12),Vector3(5.6,3.6,5.6),BRASS,1)
 for i in 6:
  cylinder(p+Vector3(cos(i*PI/3.)*7.1,0,sin(i*PI/3.)*7.1),.43,20.,BRASS,1)
 var q=QuadMesh.new()
 q.size=Vector2(94,94)
 var fire=MeshInstance3D.new()
 fire.mesh=q
 fire.material_override=glow
 fire.position=space*(p+Vector3(0,0,5))
 fire.layers=4
 add_child(fire)
func casework(x,w):
 box(x,30,1,w,206,5,"25161a")
 for s in [-1,1]:
  box(x+s*w*.5,32,12,6.5,207,24,TIMBER)
  box(x+s*w*.5,32,24.7,3,203,1,HONEY)
  for y in [-63,-28,122,131]:
   box(x+s*w*.5,y,14,10,4.2,28,HONEY)
   box(x+s*w*.5,y+1.5,28,10,.6,.45,BRASS,1)
 for k in 6:
  var y=-69+k*36
  box(x,y,13,w,3,26,TIMBER)
  box(x,y,26.1,w,2.3,1.1,HONEY)
  box(x,y+.6,26.75,w,.24,.2,BRASS,1)
  if k==0:
   for s in [-1,1]:
    box(x+s*w*.22,y+18,23,w*.42,31,3,TIMBER)
    box(x+s*w*.22,y+18,25,w*.35,25,2,EDGE)
    box(x+s*w*.22,y+18,26,w*.31,21,.6,HONEY)
    ball(Vector3(x+s*4,y+18,26.5),Vector3.ONE*1.22,BRASS,1)
   continue
  if k==5:continue
  var xx=x-w*.5+4.
  var stop=x+w*.5-4.
  if rng.randf()<.43:
   var p=Vector3(stop-10,y+2,14)
   var glaze=["317971","c1b082","244568","953b26"][rng.randi_range(0,3)]
   ball(p+Vector3.UP*9,Vector3(7,9,7),glaze,4)
   cylinder(p+Vector3.UP*18,3.2,8,glaze,4)
   for iy in [21.,22.3]:cylinder(p+Vector3.UP*iy,3.9,.71,BRASS,1)
   stop-=20.
  while xx<stop-4.:
   var wid=rng.randf_range(3.2,6.7)
   var h=rng.randf_range(20.,31.)
   var front=rng.randf_range(18.,23.9)
   var c=SPINES[rng.randi()%SPINES.size()]
   box(xx+wid*.5,y+1.5+h*.5,front-7.,wid-.24,h,14,c,3)
   for off in [4.,h-1.,h-2.1]:
    box(xx+wid*.5,y+off,front,wid-.46,.42,.22,BRASS,1)
   box(xx+wid*.5,y+h*.66,front,wid*.72,5.,.21,EDGE)
   for iy in 3:box(xx+wid*.5,y+h*.66+iy-1.,front+.15,wid*rng.randf_range(.3,.61),.26,.14,IVORY,1)
   xx+=wid
 box(x,116,13,w+8,7,32,HONEY)
 box(x,121,14,w+11,3,34,EDGE)

func side_wall():
 box(0,40,-4,528,238,7,OCEAN,2)
 for x in [-211,-119,119,211]:
  if abs((space*Vector3(x,0,0)).z+5.)<190. or (space*Vector3(x,0,0)).z>0:
   casework(x,84.)
 for h in [-63,-13,123,140]:
  box(0,h,1,515,6,12,TIMBER)
  box(0,h+3.,7.1,509,.86,.5,BRASS,1)
 for x in [-66,66]:
  box(x,31,7,9,204,17,EDGE)
  box(x,49,17,1.7,64,2,BRASS,1)
  box(x,28,22,2,2,18,BRASS,1)
  lantern(x,43,30)
 var p=Vector3(0,56,4)
 var rot=Vector3(PI/2,0,0)
 cylinder(p,47.,4,EDGE,0,rot)
 cylinder(p+Vector3(0,0,3),41.,3,"16313a",4,rot)
 for r in [28,32,42,46]:ring(p+Vector3(0,0,5),r,BRASS,1,rot)
 for i in 8:
  var t=i*TAU/8.
  var hand=Vector3(cos(t),sin(t),0.)
  cylinder(p+hand*25.+Vector3(0,0,8),1.5,48,HONEY,0,Vector3(0,0,t-PI/2))
  ball(p+hand*50.+Vector3(0,0,8),Vector3.ONE*3.,BRASS,1)
 cylinder(p+Vector3(0,0,10),7.5,5,BRASS,1,rot)
 for i in range(-6,7):
  box(10*i,-40,4,8.8,48,4,TIMBER)
  box(10*i,-40,6,6.4,41,.4,HONEY)

func end_wall():
 box(0,36,-5,455,237,9,"134148",2)
 for side in [-1,1]:
  casework(160*side,102)
  box(99*side,34,7,11,210,18,EDGE)
  for i in [-2,0,2]:box(99*side+i,36,16,1,185,.93,HONEY)
  box(76*side,60,4,5,46,6,TIMBER)
  box(76*side,51,17,2,2,29,BRASS,1)
  lantern(76*side,64,29)
 for y in [-65,-4,118,134]:
  box(0,y,4,206,6,12,TIMBER)
  box(0,y+.58,11,206,1,1,BRASS,1)
 var p=Vector3(0,56,6)
 var rot=Vector3(PI/2,0,0)
 cylinder(p,49.,9,EDGE,0,rot)
 cylinder(p+Vector3(0,0,4),45.,7,HONEY,0,rot)
 cylinder(p+Vector3(0,0,9),41.,2,"edd9a5",3,rot)
 for r in [44.,41.,30.]:
  ring(p+Vector3(0,0,10.8),r,BRASS,1,rot)
 for i in 60:
  var t=i*TAU/60.
  var bold=i%5==0
  put(0,p+Vector3(sin(t)*35,cos(t)*35,11),Vector3(1.95 if bold else .51,7 if bold else 2,.55),EDGE,2,Vector3(0,0,-t))
 for m in [[-.83,23.,3.],[1.03,33.,2.]]:
  var t=m[0]
  put(0,p+Vector3(sin(t),cos(t),0.)*m[1]*.43+Vector3(0,0,12),Vector3(m[2],m[1],1.5),"15262d",1,Vector3(0,0,-t))
 ball(p+Vector3(0,0,14),Vector3(3.6,3.6,2.2),BRASS,1)
 # Upholstered reading bench
 box(0,-51,33,177,12,51,TIMBER)
 box(0,-49,59,173,1.3,1.4,BRASS,1)
 for x in [-76,76]:
  for z in [16,44]:cylinder(Vector3(x,-64,z),4.3,16,EDGE)
  ball(Vector3(x,-31,34),Vector3(12,18,25),"74392c",2)
 for j in range(-2,3):
  ball(Vector3(28*j,-23,19),Vector3(20,25,11),"87382b",2)
  ball(Vector3(28*j,-40,39),Vector3(21,8,25),"ab4e34",2)
  for y in [-16,-29]:
   ball(Vector3(j*28,y,29.7),Vector3.ONE*1.64,BRASS,1)
 for i in 9:box(0,143+i*1.7,-2,443,2,19.+i,TIMBER)
func ceiling():
 for k in 22:
  box(-220+k*21,155,44,20.84,4,437,["50281e","63321e","41221e"][k%3])
 for k in 6:
  var z=-164.+k*83.
  box(0,141,z,455,16,14,EDGE)
  box(0,132,z,455,3,16,HONEY)
  box(0,130,z,455,1.,7.,BRASS,1)
  for side in [-1.,1.]:
   box(184*side,110,z,103,10,12,HONEY,0,Vector3(0,0,.68*side))
 for z in [43.,192.]:
  cylinder(Vector3(0,123,z),1.26,56,BRASS,1)
  cylinder(Vector3(0,149,z),16,5,TIMBER)
  for r in [12.,21.,32.]:ring(Vector3(0,110,z),r,BRASS)
  for i in 5:
   var t=TAU*i/5.
   cylinder(Vector3(16*cos(t),110,z+16*sin(t)),.96,32,BRASS,1,Vector3(0,-t,PI/2))
   lantern(31*cos(t),96,z+31*sin(t))
