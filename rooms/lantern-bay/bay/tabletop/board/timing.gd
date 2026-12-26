extends RefCounted
# Movement only affects presentation. Exact endpoints and IDs belong to the rules.
static func fraction(u,options):
    var lead=clampf(options.get("anticipation",.06),0.,.25)
    var settle=clampf(options.get("overshoot",.018),0.,.09)
    var split=.82 if settle>.0001 else 1.
    if u<lead: return -.018*sin(PI*u/lead)
    if u>split: return lerpf(1.+settle,1.,smoothstep(split,1.,u))
    return smoothstep(lead,split,u)*(1.+settle)

static func trail(piece,stage,time):
    if not stage or stage.reduced or stage.replaying or not stage.settings.effects.sparks or stage.settings.effects.strength<=0.: return
    if not stage.prefs.values.trails or stage.atmosphere.climate.tier==0: return
    var key="MotionTrail"
    var cloud=piece.get_node_or_null(key)
    if cloud:
        cloud.restart()
    else:
        cloud=CPUParticles3D.new()
        cloud.name=key
        cloud.local_coords=false
        cloud.amount=14
        cloud.lifetime=.24
        cloud.direction=Vector3.UP
        cloud.spread=65.
        cloud.initial_velocity_min=1.
        cloud.initial_velocity_max=4.
        cloud.gravity=Vector3(0,-9,0)
        cloud.scale_amount_min=.28
        cloud.scale_amount_max=.58
        var curve=Curve.new()
        curve.add_point(Vector2(0.,1.))
        curve.add_point(Vector2(1.,0.))
        cloud.scale_amount_curve=curve
        var gem=SphereMesh.new()
        gem.radius=.64
        gem.height=1.28
        gem.radial_segments=6
        gem.rings=2
        var surface=StandardMaterial3D.new()
        surface.shading_mode=BaseMaterial3D.SHADING_MODE_UNSHADED
        surface.albedo_color=Color.from_string(stage.settings.effects.accent,Color("ffcd79"))
        gem.material=surface
        cloud.mesh=gem
        cloud.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
        piece.add_child(cloud)
        cloud.position.y=1.
    cloud.emitting=true
    var previous=cloud.get_meta("timer",false)
    if previous is Tween and previous.is_valid(): previous.kill()
    var timer=cloud.create_tween()
    timer.tween_interval(time)
    timer.tween_callback(cloud.set.bind("emitting",false))
    cloud.set_meta("timer",timer)

static func stop_trail(piece):
    if is_instance_valid(piece):
        var cloud=piece.get_node_or_null("MotionTrail")
        if cloud: cloud.free()
