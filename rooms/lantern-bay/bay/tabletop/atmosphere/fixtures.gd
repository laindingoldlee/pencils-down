extends Node3D
# Modular dressings for the Blender Watchroom. Keep the central play area clear.
var fabrics = []
var flames = []
var windows = []
var finishes = {}
var cube = BoxMesh.new()
var bead = SphereMesh.new()
var post = CylinderMesh.new()
var arc = TorusMesh.new()

func _init():
    cube.size = Vector3.ONE
    bead.radial_segments = 12
    bead.rings = 6
    post.radial_segments = 18
    post.height = 1.
    arc.outer_radius = 1.
    arc.inner_radius = .95
    arc.rings = 64
    arc.ring_segments = 6

func put(holder,shape,pos,dimensions,color,light=0.):
    var node = MeshInstance3D.new()
    node.mesh = shape
    holder.add_child(node)
    node.position = pos
    node.scale = dimensions
    node.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
    var key = [color,light]
    if not finishes.has(key):
        var mat = StandardMaterial3D.new()
        mat.albedo_color = Color(color)
        mat.roughness = .62
        if light>0.:
            mat.emission_enabled = true
            mat.emission = mat.albedo_color
            mat.emission_energy_multiplier = light
        finishes[key] = mat
    node.material_override = finishes[key]
    return node

func drape(holder,x,c):
    var mesh = PlaneMesh.new()
    mesh.orientation = PlaneMesh.FACE_Z
    mesh.subdivide_width = 32
    mesh.subdivide_depth = 18
    mesh.size = Vector2(27.,106.)
    var panel = MeshInstance3D.new()
    panel.mesh = mesh
    panel.position = Vector3(x,75,-201)
    holder.add_child(panel)
    var cloth = ShaderMaterial.new()
    cloth.shader = preload("res://tabletop/atmosphere/fabric.gdshader")
    cloth.set_shader_parameter("tint",Color(c))
    panel.material_override = cloth
    fabrics.append(cloth)

func build(theme, light):
    for j in [0,1,3,7]:
        var panel = Node3D.new()
        add_child(panel)
        windows.append(panel)
        panel.rotation.y = TAU*j/8.
        if theme=="tavern":
            put(panel,cube,Vector3(0,126,-198),Vector3(189,4,4),"ab733d")
            for x in [-76,76]:
                drape(panel,x,"702233")
            for x in [-46,46]:
                put(panel,post,Vector3(x,17,-202),Vector3(13,11,13),"754225")
                for y in [14,20]: put(panel,post,Vector3(x,y,-202),Vector3(14,.85,14),"3b2928")
        if theme=="tea":
            for x in [-82,82]: drape(panel,x,"2f665d")
            for x in [-59,59]:
                put(panel,cube,Vector3(x,72,-211),Vector3(7,123,4),"332219")
            for y in [31,47,63,79,95,111]:
                for x in [-74,74]:
                    put(panel,cube,Vector3(x,y,-207),Vector3(32,1.2,2),"6f442d")
            for x in [-27,27]:
                put(panel,post,Vector3(x,113,-186),Vector3(.86,39,.86),"271314")
                put(panel,bead,Vector3(x,91,-186),Vector3(15,19,15),"fff0cf",1.)
                for y in [83,91,99]:
                    put(panel,post,Vector3(x,y,-186),Vector3(15 if y==91 else 9,.67,15 if y==91 else 9),"c47d3e")
        if theme=="space":
            put(panel,arc,Vector3(0,68,-189),Vector3.ONE*56,"78d7ee",1.4).rotation.x=PI*.5
            for y in [22.,120.]:
                put(panel,cube,Vector3(0,y,-191),Vector3(182,1.24,1.87),"87e9fe",1.6)
            for x in [-73,73]:
                put(panel,post,Vector3(x,66,-179),Vector3(3,112,3),"8fbce0",.4)
        if light=="candles":
            for x in [-34,-28,28,34]:
                var h = 9. if abs(x)>30 else 14.
                put(panel,post,Vector3(x,11.+h*.5,-207),Vector3(4,h,4),"ffe5b1")
                var flame = put(panel,bead,Vector3(x,13.+h,-207),Vector3(2,5,2),"ffad3b",2.2)
                flames.append([flame,flame.scale])
    if light=="fireplace":
        var hearth = Node3D.new()
        add_child(hearth)
        hearth.position = Vector3(0,5.,-192.)
        put(hearth,cube,Vector3(0.,20.,0.),Vector3(75,42,9),"421d15")
        put(hearth,cube,Vector3(0.,19.,5.),Vector3(63,35,7),"260d09")
        put(hearth,cube,Vector3(0.,42.,0.),Vector3(85,5,21),"6e4030")
        for i in 15:
            var x = float(i-7)*4.
            var h = 10.+10.*cos(x*.11)+float(i%3)*5.
            var flame = put(hearth,bead,Vector3(x,8.+h*.28,10.+i%3),Vector3(6,h,5),"ff8a27" if i%2 else "ffd769",1.87)
            flames.append([flame,flame.scale])
        for i in 2: put(hearth,cube,Vector3(0,4.+i*3.,13.),Vector3(55.,5.,5.),"542415").rotation.z=(i-.5)*.19

func update(t,enabled):
    for mat in fabrics:
        mat.set_shader_parameter("wind",1. if enabled else 0.)
        mat.set_shader_parameter("seconds",t)
    var j = 0
    for data in flames:
        data[0].scale.y = data[1].y*(1.+(.21*sin(j+8.*t)+.13*cos(.74*j+14.*t) if enabled else 0.))
        j += 1
