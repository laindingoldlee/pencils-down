extends Node3D
# Construct only the recipient's visible face. No remote paths or scene names.
const Bold = preload("res://fonts/DMSans_700Bold.ttf")
const Serif = preload("res://fonts/Lora_400Regular.ttf")
const GOLD = "e9b966"
const DARK = "122c34"
const CREAM = "fff1cb"
var extent = Vector3(6.,.5,6.)
var material_name = "wood"
var spec = {}
var spin
var lid

func finish(color):
    var m = StandardMaterial3D.new()
    m.albedo_color = Color.from_string(str(color),Color("345a63"))
    m.metallic = .68 if color==GOLD else .02
    m.roughness = .23 if color==GOLD else .56
    return m

func mesh(geo,location,color):
    var model = MeshInstance3D.new()
    model.mesh = geo
    model.position = location
    model.material_override = finish(color)
    add_child(model)
    return model

func box(w,h,d,x,y,z,color):
    var geo = BoxMesh.new()
    geo.size = Vector3(w,h,d)
    return mesh(geo,Vector3(x,y,z),color)

func disc(radius,height,y,color,x=0.,z=0.,points=32,top=-1.):
    var geo = CylinderMesh.new()
    geo.top_radius = radius if top<0. else top
    geo.bottom_radius = radius
    geo.radial_segments = points
    geo.height = height
    return mesh(geo,Vector3(x,y,z),color)

func type_on(text,size,x,y,z,color=CREAM):
    var title = Label3D.new()
    title.font = Bold
    title.text = str(text).left(26)
    title.font_size = 70
    title.outline_size = 0
    title.pixel_size = size/70.
    title.modulate = Color(color)
    title.rotation.x = -PI*.5
    title.position = Vector3(x,y,z)
    title.render_priority = 126
    title.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
    add_child(title)
    return title

func mat(w,d,tag):
    extent = Vector3(w,.26,d)
    box(w,.18,d,0,.09,0,DARK)
    box(w-.25,.06,d-.25,0,.2,0,GOLD)
    box(w-.43,.04,d-.43,0,.24,0,"225150")
    type_on(tag,1.,0,.29,d*.5-.85,GOLD)

func card(tint,title,value,back):
    material_name = "card"
    var depth = .21 if spec.kind=="card" else 1.75
    extent = Vector3(7.,depth+.1,10.)
    box(7.,depth,10.,0,depth*.5,0,CREAM)
    box(6.7,.03,9.7,0,depth+.02,0,GOLD)
    box(6.38,.03,9.38,0,depth+.04,0,tint)
    disc(2.24,.03,depth+.06,GOLD,0,0,8)
    disc(2.07,.03,depth+.08,DARK,0,0,8)
    if back:
        for a in 2:
            var star = box(2.,.035,2.,0,depth+.1,0,GOLD)
            star.rotation.y = PI*.25*a
        disc(.68,.03,depth+.14,tint)
        for s in [-1,1]:
            box(4.,.04,.08,0,depth+.08,3.69*s,GOLD)
    else:
        type_on(value,2.3,0,depth+.14,0,GOLD).font = Serif
        type_on(title.left(14),minf(.95,9./maxi(title.length(),1)),0,depth+.09,3.38)
        for s in [-1,1]:
            type_on(value,1.,-2.37*s,depth+.09,-3.78*s).rotation.y = PI if s==-1 else 0.

func build(data):
    spec = data.duplicate()
    name = "Component"
    var title = str(data.get("title",data.kind.capitalize()))
    var value = str(data.get("value","")).left(5)
    var ink = str(data.get("color","94492e"))
    var back = data.get("back",false)
    match data.kind:
        "card","deck":
            card("214368" if back else ink,title,value,back)
        "die":
            material_name = "dice"
            extent = Vector3(4.,4.,4.)
            box(4.,4.,4.,0,2.,0,CREAM)
            var side = clampi(int(data.get("value",1)),1,6)
            # Opposite faces always total seven.
            var faces = [side,7-side,1 if side in [2,3,4,5] else 2,0,0,0]
            faces[3] = 7-faces[2]
            for i in range(1,7):
                if not i in faces:
                    faces[4] = i
                    faces[5] = 7-i
                    break
            var rotations = [Vector3.ZERO,Vector3(PI,0,0),Vector3(PI*.5,0,0),
                Vector3(-PI*.5,0,0),Vector3(0,0,-PI*.5),Vector3(0,0,PI*.5)]
            for i in 6:
                var n = faces[i]
                var dots = []
                if n%2: dots.append(Vector2.ZERO)
                if n>=2: dots.append_array([Vector2(-1,-1),Vector2(1,1)])
                if n>=4: dots.append_array([Vector2(-1,1),Vector2(1,-1)])
                if n==6: dots.append_array([Vector2(-1,0),Vector2(1,0)])
                for p in dots:
                    var pip = disc(.32,.032,0,ink if n==1 else DARK,0,0,12)
                    pip.rotation = rotations[i]
                    pip.position = pip.basis*Vector3(p.x*1.09,2.,p.y*1.09)+Vector3.UP*2.
        "token","marker":
            material_name = "metal"
            extent = Vector3(5.,.85,5.)
            disc(2.5,.64,.32,GOLD)
            disc(2.29,.08,.67,ink)
            disc(1.78,.08,.72,DARK)
            type_on(value,1.85,0,.78,0,GOLD)
        "tile":
            extent = Vector3(7.,.64,7.)
            disc(3.5,.53,.27,GOLD,0,0,6)
            disc(3.24,.11,.55,ink,0,0,6)
            type_on(value,2.,0,.64,0)
        "tracker":
            extent = Vector3(10.,1.7,4.)
            box(10.,.56,4.,0,.28,0,DARK)
            for i in 10: box(.085,.12,1.,i-4.5,.6,-.9,GOLD)
            disc(.45,.93,1.1,ink,int(data.get("value",0))%10-4.5,-.9)
            type_on(value,1.55,0,.66,.94,GOLD)
        "wheel":
            extent = Vector3(10.,1.5,10.)
            disc(5.,.58,.29,GOLD)
            disc(4.82,.16,.64,DARK)
            for i in 8:
                var a = i*TAU/8.
                type_on(i+1,1.34,3.74*sin(a),.82,-3.74*cos(a),CREAM if i%2 else GOLD)
            spin = Node3D.new()
            add_child(spin)
            var needle = box(.47,.27,2.91,0,1.,-1.39,ink)
            needle.reparent(spin,false)
            spin.rotation.y = -TAU*(int(data.get("value",1))-1)/8.
            disc(.52,.77,1.,GOLD)
        "container":
            extent = Vector3(7.,3.8,5.)
            box(7.,2.86,5.,0,1.43,0,"653729")
            box(6.4,.08,4.4,0,2.87,0,DARK)
            for i in 3: disc(.88,.18,2.96,GOLD,1.7*(i-1))
            lid = Node3D.new()
            add_child(lid)
            lid.position = Vector3(0,3.18,-2.5)
            box(7.,.52,5.,0,0,2.5,ink).reparent(lid,false)
            for x in [-2.4,2.4]:
                box(.48,.62,5.07,x,0,2.5,GOLD).reparent(lid,false)
                box(.48,2.88,5.07,x,1.44,0,GOLD)
            lid.rotation.x = -1.73 if data.get("open",false) else 0.
        _:
            extent = Vector3(4.5,6.6,4.5)
            disc(2.25,.65,.33,GOLD)
            disc(2.,3.8,2.4,ink,0.,0.,32,.77)
            disc(1.45,.33,3.9,GOLD)
            var head = SphereMesh.new()
            head.radius = 1.23
            head.height = 2.46
            mesh(head,Vector3.UP*5.28,ink)
    material_name = data.get("material",material_name)
