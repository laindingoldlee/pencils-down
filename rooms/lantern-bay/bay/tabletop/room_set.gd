extends Node3D
const Finish = preload("res://tabletop/finish.gdshader")
const Glow = preload("res://room3d/glow.gdshader")

func build(scene):
    var set_root = scene.instantiate()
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

func bloom(pos,d):
    var a = MeshInstance3D.new()
    a.mesh = QuadMesh.new()
    a.mesh.size = Vector2.ONE*d
    a.material_override = ShaderMaterial.new()
    a.material_override.shader = Glow
    a.position = pos
    a.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
    add_child(a)
