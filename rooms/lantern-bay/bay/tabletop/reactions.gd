extends Node3D
# Cosmetic only. Games can replace this node without changing the transport.
var hand_light
var marker
var sparks = []
var status = ""
var status_color = Color.WHITE
var started = 1.
var bright = false
var focus = Vector3.ZERO
var tint = Color.WHITE
var speech = Color.WHITE
var style

func glow(color):
    var m = StandardMaterial3D.new()
    m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
    m.albedo_color = color
    m.emission_enabled = true
    m.emission = color
    m.emission_energy_multiplier = .45
    return m

func part(shape, finish):
    var node = MeshInstance3D.new()
    node.mesh = shape
    node.material_override = finish
    node.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
    add_child(node)
    node.hide()
    return node

func circle(radius,color):
    var hoop = TorusMesh.new()
    hoop.rings = 48
    hoop.ring_segments = 6
    hoop.inner_radius = radius-.22
    hoop.outer_radius = radius+.22
    return part(hoop,glow(color))

func setup(options):
    style = options
    tint = Color.from_string(options.accent,Color("ffcd79"))
    speech = Color.from_string(options.speakingColor,Color("75e4cb"))
    hand_light = circle(5.9,speech)
    marker = circle(7.,tint)
    var crystal = SphereMesh.new()
    crystal.radius = .48
    crystal.height = 1.9
    crystal.radial_segments = 4
    crystal.rings = 1
    var finish = glow(tint)
    for i in 10: sparks.append(part(crystal,finish))

func set_status(next):
    # Only accept semantic names. No asset paths, scripts or state from another client.
    status = next if next in ["turn","shield","stunned","winner","disconnected","eliminated","thinking","urgent"] else ""
    status_color = {"turn":tint,"shield":Color("77ceff"),"stunned":Color("e391fe"),"winner":Color("fff79d"),"urgent":Color("ff835c"),"eliminated":Color("afe9ff"),"disconnected":Color("a2acbd")}.get(status,tint)
    marker.material_override.albedo_color = status_color
    marker.material_override.emission = status_color

func trigger(celebrate=false):
    bright = celebrate
    started = 0.

func update(dt, point, speaking, reduced, local, time):
    started += dt
    focus = point+Vector3.UP*1.6
    var amount = clampf(style.strength,0.,1.5)
    hand_light.visible = speaking and style.speaking and amount>0.
    hand_light.position = focus+Vector3.UP*1.2
    hand_light.scale = Vector3.ONE*(1. if reduced else 1.+.06*sin(time*10.)*amount)
    marker.visible = status!=""
    marker.position = Vector3(0,55.,0) if not local else focus+Vector3.UP*2.6
    marker.rotation.x = .31 if not local else .0
    marker.scale = Vector3.ONE*(1. if reduced else 1.+amount*.065*sin(time*4.))
    var emit = style.sparks and not reduced and amount>0.
    var u = minf(1., started/(1.15 if bright else .62))
    if aura:
        aura.visible = emit
        aura.position = focus
        aura.rotation.y = time*.94
    for i in sparks.size():
        var o = sparks[i]
        var permanent = status=="winner" or status=="stunned"
        o.visible = emit and (permanent or u<1.)
        if not o.visible: continue
        var a = TAU*i/sparks.size()+(.8*time if permanent else u)
        var r = 6.+(7. if bright else 3.)*u
        var y = sin(u*PI)*(.7+float(i%3)*.25)*(12. if bright else 7.)
        o.position = focus+Vector3(r*cos(a),y,r*sin(a))
        o.scale = Vector3.ONE*amount*sin(PI*u)
        if permanent:
            o.position = marker.position + Vector3(9.*cos(a),1.5*sin(3.*a),9.*sin(a))
            o.scale = Vector3.ONE*amount*(1. if i%2==0 else .57)
        o.rotation.z = a

func set_accent(value):
    if not value is String: return
    tint = Color.from_string(value,Color("ffcd79"))
    sparks[0].material_override.albedo_color = tint
    sparks[0].material_override.emission = tint
    set_status(status)

var aura
var aura_name = ""
func set_aura(value):
    if value==aura_name: return
    aura_name = value
    if aura: aura.free()
    aura = null
    var palette = preload("res://tabletop/atmosphere/bursts.gd").STYLES
    if not palette.has(value): return
    var batch = MultiMesh.new()
    batch.transform_format = MultiMesh.TRANSFORM_3D
    batch.use_colors = true
    var star = SphereMesh.new()
    star.radius = .44
    star.height = 1.7
    star.radial_segments = 4
    star.rings = 2
    var finish = StandardMaterial3D.new()
    finish.vertex_color_use_as_albedo = true
    finish.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
    star.material = finish
    batch.mesh = star
    batch.instance_count = 12
    for i in 12:
        var a = i*TAU/12.
        var p = Vector3(cos(a)*12.,sin(a*3.)*3.,sin(a)*10.)
        batch.set_instance_color(i,Color(palette[value][i%2]))
        batch.set_instance_transform(i,Transform3D(Basis(Vector3.FORWARD,a),p))
    aura = MultiMeshInstance3D.new()
    aura.multimesh = batch
    aura.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
    add_child(aura)
