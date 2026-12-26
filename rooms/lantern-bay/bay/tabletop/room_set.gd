extends Node3D
const Finish = preload("res://tabletop/finish.gdshader")
const Glow = preload("res://room3d/glow.gdshader")

var seat_template = Node3D.new()
var chairs = []
var lights = []
var set_root
var lamps = []
var deck = []

func build(scene):
    set_root = scene.instantiate()
    add_child(set_root)
    set_root.scale = Vector3.ONE * 100.0
    var finishes = {}
    for mesh in set_root.find_children("*","MeshInstance3D",true,false):
        for i in mesh.mesh.get_surface_count():
            var orig = mesh.mesh.surface_get_material(i)
            if not orig: continue
            var key = orig.resource_name
            if not finishes.has(key):
                var kind = 0
                match key:
                    "Walnut","Teak","Ebony": kind=1
                    "Brass","Gilt","Steel": kind=2
                    "Leather","Port","Moss","Ink","Patina": kind=3
                    "Beacon","Flame": kind=4
                    "Water": kind=5
                    "Rock": kind=6
                    _: continue
                var material = ShaderMaterial.new()
                material.shader = Finish
                material.set_shader_parameter("dye", orig.albedo_color)
                material.set_shader_parameter("material_kind", kind)
                finishes[key] = material
            mesh.set_surface_override_material(i,finishes[key])
    # The Blender set also has three preview copies of this chair.
    seat_template.name = "ChairPrototype"
    add_child(seat_template)
    seat_template.hide()
    for mesh in set_root.find_children("*","MeshInstance3D",true,false):
        if mesh.name.begins_with("Chair0_"):
            mesh.reparent(seat_template)
        elif mesh.name.begins_with("Chair"):
            mesh.free()
        elif mesh.name.begins_with("Table_") or mesh.name.begins_with("Floor_"):
            deck.append(mesh)
    var world = WorldEnvironment.new()
    var env = Environment.new()
    world.environment = env
    env.background_mode = Environment.BG_SKY
    env.sky = Sky.new()
    var sky = ShaderMaterial.new()
    sky.shader = preload("res://tabletop/dusk.gdshader")
    env.sky.sky_material = sky
    env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
    env.ambient_light_color = Color("b4c2de")
    env.ambient_light_energy = .39
    env.reflected_light_source = Environment.REFLECTION_SOURCE_SKY
    add_child(world)
    bulb(Vector3(-21,75,17), Color("ffce92"), 1.16, 205, true)
    bulb(Vector3(68,82,-137), Color("a1d7ff"), .93, 290, false)
    for side in [0,1,3,7]:
        for x in ([-74,74] if side in [0,3] else ([-74] if side==1 else [74])):
            var pos = Vector3(x,54,-197).rotated(Vector3.UP,side*TAU/8)
            bloom(pos,94)
            bulb(pos+Vector3.UP*6,Color("ffb25c"),1.62,110,false)
    for x in [-70,70]:
        var pos = Vector3(x,69,199)
        bloom(pos,95)
        bulb(pos,Color("ffc480"),1.17,143,false)
    bloom(Vector3(0,142,-900).rotated(Vector3.UP,-.38),407)
    for i in 6: bloom(Vector3(0,94,38).rotated(Vector3.UP,i*TAU/6),72)

func bulb(pos,tint,power,reach,shadows):
    var b = OmniLight3D.new()
    b.light_color = tint
    b.position = pos
    b.omni_range = reach
    b.light_energy = power*2.05
    b.omni_attenuation = .39
    b.shadow_enabled = shadows
    b.shadow_bias = .05
    b.shadow_normal_bias = .8
    add_child(b)
    lights.append([b,pos,power,reach])

func bloom(pos,d):
    var a = MeshInstance3D.new()
    a.mesh = QuadMesh.new()
    a.mesh.size = Vector2.ONE*d
    a.material_override = ShaderMaterial.new()
    a.material_override.shader = Glow
    a.position = pos
    a.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
    add_child(a)
    lamps.append([a,pos])

# Distances are in centimetres. Angles always refer to canonical seats.
var factor = 1.
var game_factor = 1.
var area_size = Vector2(32,16)
var shape = "round"
var viewer = 0
var angles = []
var original = {}
var outline = ""

func angle(index):
    return angles[posmod(index,angles.size())]

func relative_angle(offset):
    return fposmod(angle(viewer+offset)-angle(viewer),TAU)

func radius_at(index):
    var a = angle(index)
    return 69.*factor*edge(-sin(a),cos(a))+10.

func edge(x,z):
    match shape:
        "oval":
            return 1./Vector2(x/1.28,z).length()
        "rectangle":
            # Superellipse rounds the sharp corners while preserving the inlay.
            return pow(pow(absf(x)/1.2,10.)+pow(absf(z),10.),-.1)
        "hexagon":
            return 1./maxf(absf(z),absf(x)*sqrt(3.)*.5+absf(z)*.5)
    return 1.

func project_deck():
    if shape==outline: return
    outline = shape
    for part in deck:
        if not part.name.begins_with("Table_"): continue
        if not original.has(part): original[part] = part.mesh
        var source = original[part]
        if shape=="round":
            part.mesh = source
            continue
        # Transform the actual Blender tabletop and trim from the original
        # vertex arrays every time, leaving the central pedestal round.
        var result = ArrayMesh.new()
        for j in source.get_surface_count():
            var data = source.surface_get_arrays(j)
            var verts = data[Mesh.ARRAY_VERTEX]
            var normals = data[Mesh.ARRAY_NORMAL]
            for k in verts.size():
                var p = verts[k]
                var v = Vector2(p.x,p.z)
                if v.length()<.48: continue
                var dir = v.normalized()
                var scale_xz = edge(dir.x,dir.y)
                verts[k] = Vector3(p.x*scale_xz,p.y,p.z*scale_xz)
                if normals==null: continue
                # Inverse transpose for the warped surface's lateral normals.
                var tangent = Vector2(-dir.y,dir.x)
                var d = dir+tangent*.001
                var slope = (edge(d.x,d.y)-scale_xz)*1000./scale_xz
                var normal = Vector2(normals[k].x,normals[k].z)
                normal = (normal - tangent*slope*normal.dot(dir))/scale_xz
                normals[k] = Vector3(normal.x,normals[k].y,normal.y).normalized()
            data[Mesh.ARRAY_VERTEX] = verts
            data[Mesh.ARRAY_NORMAL] = normals
            result.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES,data)
            result.surface_set_material(j,source.surface_get_material(j))
        part.mesh = result

func configure(n,settings):
    viewer = 0
    var layout = settings.get("layout",{})
    shape = layout.get("shape","round")
    var seating = layout.get("seating","even")
    var board_size = clampf(layout.get("boardRadiusCm",49.),25.,120.)
    area_size = Vector2(clampf(layout.get("personalWidthCm",32.),24.,90.),
        clampf(layout.get("personalDepthCm",16.),12.,52.))
    angles.clear()
    var split = ceili(n*.5)
    for i in n:
        var a = TAU*i/n
        if seating=="adjacent":
            # Pull small groups to one side. Preserve legroom at large counts.
            a = TAU*i/(n+mini(3,n))
        elif seating=="opposite":
            a = TAU*((i/2)+(split if i%2 else 0))/n
        elif seating=="teams":
            var side = i>=split
            a = (PI if side else 0.)+(i-split if side else i)*PI/(split+.6)
        angles.append(a)
    var rim = board_size+area_size.y+4.
    var edge_gap = 2.+maxf(0.,area_size.x-32.)*.2
    rim += edge_gap-2.
    for i in n:
        for j in i:
            var chord = 2.*absf(sin((angle(i)-angle(j))*.5))
            rim = maxf(rim,settings.seatSpacingCm/chord)
            rim = maxf(rim,(area_size.x+1.)/chord+area_size.y+edge_gap)
    factor = rim/69.
    game_factor = (rim-area_size.y-edge_gap-2.)/49.
    if area_size==Vector2(32.,16.) and board_size==49.: game_factor = factor
    project_deck()
    for seat in chairs: seat.free()
    chairs.clear()
    set_root.scale = Vector3.ONE*100.*factor
    for mesh in deck: mesh.scale.y = 1./factor
    for i in n:
        var seat = seat_template.duplicate()
        add_child(seat)
        seat.show()
        seat.rotation.y = PI-angle(i)
        seat.position = Vector3(0,0,79.-radius_at(i)).rotated(Vector3.UP,seat.rotation.y)
        chairs.append(seat)
    for data in lights:
        data[0].position = data[1]*factor
        data[0].omni_range = data[3]*factor
        data[0].light_energy = data[2]*2.05*pow(factor,.39)
    for data in lamps:
        data[0].position = data[1]*factor
        data[0].scale = Vector3.ONE*factor

func orient(stage,seat):
    viewer = maxi(0,seat)
    rotation.y = angle(viewer)
    stage.game.rotation.y = rotation.y
    stage.game.scale = Vector3.ONE*game_factor
    stage.board.rotation.y = rotation.y
    stage.radius_cm = radius_at(viewer)
    stage.local_crew.position = Vector3(0,0,stage.radius_cm)
    for i in stage.crew.size():
        var turn = relative_angle(i+1)
        var point = Vector3(0,0,radius_at(viewer+i+1)).rotated(Vector3.UP,-turn)
        stage.crew[i].position = point
        stage.crew[i].rotation.y = PI-turn-.25*sin(turn)
        stage.HEADS[i] = point
        stage.voice.mix.sources[i].position = point+Vector3.UP*29.
    stage.position_audio()
