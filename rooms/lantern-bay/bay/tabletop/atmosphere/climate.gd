extends Node3D
const Fixtures = preload("res://tabletop/atmosphere/fixtures.gd")
const Rain = preload("res://tabletop/atmosphere/precipitation.gdshader")
const THEMES = ["lighthouse","tavern","tea","space"]
const TIMES = ["morning","noon","sunset","midnight"]
const TIERS = ["low","medium","high","ultra"]
const CLOUDS = {"clear":0.,"rain":.66,"storm":.89,"snow":.58,"fog":.77}
const LIGHTS = {"lanterns":"ffce92","fireplace":"ff873a","sunlight":"fff3da","candles":"ffab55"}
var room
var tier = 3
var weather = "clear"
var light = "lanterns"
var theme = "lighthouse"
var world
var materials = []
var base_colors = []
var fixtures
var dust
var rain
var factor = 1.
var motion = true
var tick = 0.
var elapsed = 0.
var next_strike = 8.4
var flash = 0.
var thunder = 0.
var exposure = 1.
var key_strength = 1.
var sunlight = Color.WHITE
var last = []

func setup(stage):
    room = stage
    for child in stage.decor.get_children():
        if child is WorldEnvironment: world = child.environment
    for data in stage.decor.lights: base_colors.append(data[0].light_color)
    for mesh in stage.decor.set_root.find_children("*","MeshInstance3D",true,false):
        for i in mesh.mesh.get_surface_count():
            var material = mesh.get_surface_override_material(i)
            if material is ShaderMaterial and material.shader==stage.decor.Finish and not material in materials:
                materials.append(material)

func configure(values):
    var new_factor = room.decor.set_root.scale.x*.01
    var fingerprint = [values.duplicate(true),new_factor]
    if last==fingerprint: return
    last = fingerprint
    factor = new_factor
    scale = Vector3.ONE*factor
    tier = maxi(0,TIERS.find(values.get("quality","ultra")))
    var time = maxi(0,TIMES.find(values.get("time","sunset")))
    theme = values.get("theme","lighthouse")
    weather = values.get("weather","clear")
    light = values.get("light","lanterns")
    motion = values.get("motion",true)
    exposure = [1.1,1.14,1.,.79][time]*lerpf(1.,.86,CLOUDS.get(weather,0.))
    sunlight = Color(["f5d7aa","e9f4ff","b4c2de","8298cb"][time])
    key_strength = {"sunlight":1.13,"fireplace":1.16,"lanterns":1.,"candles":.87}.get(light,1.)
    if world:
        var sky = world.sky.sky_material
        sky.set_shader_parameter("daylight",time)
        sky.set_shader_parameter("cloud",CLOUDS.get(weather,0.))
        sky.set_shader_parameter("orbital",theme=="space")
        world.ambient_light_color = sunlight
        world.fog_enabled = weather in ["fog","snow","storm"]
        world.fog_mode = Environment.FOG_MODE_DEPTH
        world.fog_depth_begin = 268.*factor
        world.fog_depth_end = (1200. if weather=="fog" else 2200.)*factor
        world.fog_density = {"fog":.77,"snow":.39,"storm":.26}.get(weather,0.)
        world.fog_light_color = Color("c6d4da") if time!=3 else Color("475e7a")
    room.get_viewport().msaa_3d = [Viewport.MSAA_DISABLED,Viewport.MSAA_2X,Viewport.MSAA_4X,Viewport.MSAA_4X][tier]
    var tint = [Vector3(1.22,1.31,1.24),Vector3(1.26,1.34,1.55),Vector3.ONE,Vector3(.45,.54,.82)][time]
    for material in materials:
        material.set_shader_parameter("detail_tier",tier)
        material.set_shader_parameter("set_scale",factor)
        material.set_shader_parameter("style",maxi(0,THEMES.find(theme)))
        material.set_shader_parameter("air_tint",tint)
    for i in room.decor.lights.size():
        var lamp = room.decor.lights[i][0]
        lamp.shadow_enabled = i==0 and tier>=1
        lamp.shadow_bias = .05 if tier>=2 else .095
        var tint_color = Color(LIGHTS.get(light,LIGHTS.lanterns))
        if theme=="space": tint_color = Color("76d8ff")
        lamp.light_color = tint_color if i==0 else base_colors[i].lerp(tint_color,.0 if light=="lanterns" and theme=="lighthouse" else .53)
        if i==1: lamp.light_color = base_colors[i].lerp(sunlight,.0 if time==2 else .68)
    for data in room.decor.lamps:
        if data[1].length()>450.: data[0].visible = theme!="space"
    for mesh in room.decor.set_root.find_children("*","MeshInstance3D",true,false):
        if mesh.name.begins_with("Books_"): mesh.visible = tier>0 and theme!="space"
        if mesh.name.begins_with("Headland_"): mesh.visible = theme!="space"
    if fixtures: fixtures.free()
    fixtures = Fixtures.new()
    add_child(fixtures)
    fixtures.build(theme,light)
    if rain: rain.free()
    if dust: dust.free()
    rain = null
    dust = null
    if weather in ["snow","rain","storm"]: rain = particles(1 if weather=="snow" else 2)
    if tier>=2 and motion: dust = particles(0)
    next_strike = elapsed + 7.5
    flash = 0.
    thunder = 0.
    update(0.)

func particles(mode):
    var rng = RandomNumberGenerator.new()
    rng.seed = 1663+mode
    var draw = MultiMeshInstance3D.new()
    var multimesh = MultiMesh.new()
    multimesh.transform_format = MultiMesh.TRANSFORM_3D
    multimesh.use_custom_data = true
    multimesh.instance_count = ([0,0,46,106][tier] if mode==0 else [104,240,550,1040][tier])
    if mode==2:
        var streak = BoxMesh.new()
        streak.size = Vector3(.33,6.,.31)
        multimesh.mesh = streak
    else:
        var bead = SphereMesh.new()
        bead.radius = .095 if mode==0 else .57
        bead.height = bead.radius*2.
        bead.radial_segments = 6
        bead.rings = 3
        multimesh.mesh = bead
    var shader = ShaderMaterial.new()
    shader.shader = Rain
    shader.set_shader_parameter("mode",mode)
    shader.set_shader_parameter("wind",1.55 if weather=="storm" else .82)
    draw.material_override = shader
    draw.multimesh = multimesh
    draw.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
    draw.custom_aabb = AABB(Vector3(-480.,-12.,-480.),Vector3(960.,225.,960.))
    add_child(draw)
    for i in multimesh.instance_count:
        var p = Vector3(rng.randf_range(-140.,140.),rng.randf_range(8.,99.),rng.randf_range(-180.,120.))
        if mode>0:
            p = Vector3(rng.randf_range(-146.,146.),0.,rng.randf_range(-392.,-253.))
            p = p.rotated(Vector3.UP,[0.,1.,3.,7.][i%4]*TAU/8.)
        multimesh.set_instance_transform(i,Transform3D(Basis.IDENTITY,p))
        multimesh.set_instance_custom_data(i,Color(rng.randf(),rng.randf(),0.))
    return draw

func update(delta):
    if not fixtures: return
    var moving = motion and not room.reduced and not room.replaying
    if moving:
        elapsed += delta
        if weather=="storm" and elapsed>=next_strike:
            next_strike = elapsed+randf_range(12.,21.)
            flash = 1.
            thunder = .92
        flash = maxf(0.,flash-delta*2.7)
        if thunder>0.:
            thunder -= delta
            if thunder<=0.: room.sfx.cue("thunder",global_position+Vector3(0,124,-192))
    else:
        flash = 0.
        thunder = 0.
    tick += delta
    if delta!=0. and tick<1./[12.,18.,28.,50.][tier]: return
    tick=0.
    var t = elapsed if moving else 0.
    var flicker = .009 if light=="lanterns" else (.0 if light=="sunlight" else .059)
    var glow = 1.+flicker*(sin(t*8.6)+.41*sin(t*13.7))
    if world: world.ambient_light_energy = .39*exposure+flash*.26
    for material in materials:
        var kind = material.get_shader_parameter("material_kind")
        if kind==5: material.set_shader_parameter("wave_time",t)
        if kind in [1,4]: material.set_shader_parameter("warm_glow",glow*key_strength)
    for i in room.decor.lights.size():
        var b = room.decor.lights[i]
        var level = exposure*(glow*key_strength if i!=1 else 1.+flash*1.65)
        b[0].light_energy = b[2]*2.05*pow(factor,.39)*level
    if rain:
        rain.visible = moving
        rain.material_override.set_shader_parameter("seconds",t)
    if dust:
        dust.visible = moving
        dust.material_override.set_shader_parameter("seconds",t)
    fixtures.update(t,moving)
