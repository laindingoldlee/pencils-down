extends Node
# Authoritative actions already happened. These trajectories only present them.
const Timing=preload("res://tabletop/board/timing.gd")
var paths = {}
var room

func cancel(key):
    if paths.has(key):
        paths[key].kill()
        paths.erase(key)

func show_change(item,destination,cue,delay):
    var key = item.spec.id
    cancel(key)
    Timing.stop_trail(item)
    if room.reduced:
        item.transform = destination
        contact(item,cue)
        return
    var start = item.transform
    var heavy = item.material_name in ["metal","stone"]
    var duration = clampf(item.spec.get("seconds",room.settings.pieceSeconds),.1,2.)
    if cue in ["roll","spin","shuffle"]: duration *= 1.55
    duration /= clampf(room.prefs.values.get("speed",1.),.5,2.)
    var lift = clampf(item.spec.get("liftCm",room.settings.liftCm),0.,30.)
    var height = minf(lift,2.+start.origin.distance_to(destination.origin)*.29)
    if cue in ["open","close","spin","advance","reset_score"]: height = 0.
    if cue in ["roll","flip","reveal"]: height = maxf(4.,height)
    var finish_lid = item.lid.rotation.x if item.lid else 0.
    var finish_spin = item.spin.rotation.y if item.spin else 0.
    var tween = create_tween()
    if start.origin.distance_to(destination.origin)>4. and not item.spec.get("back",false):
        tween.tween_callback(Timing.trail.bind(item,room,duration)).set_delay(delay)
        delay=0.
    paths[key] = tween
    tween.tween_method(func(u):
        var t = Timing.fraction(u,room.settings.motion)
        var rise = maxf(0.,sin(t*PI))
        var hop = rise*(.63 if heavy else 1.)
        var pose = start.interpolate_with(destination,t)
        pose.origin.y += hop*height
        if cue=="roll":
            pose.basis = pose.basis.rotated(Vector3.RIGHT,TAU*t).rotated(Vector3.UP,TAU*t)
            pose.origin.y += 1.3*absf(sin(t*PI*4.))*rise
        elif cue in ["flip","reveal","transform"]:
            pose.basis = pose.basis.rotated(Vector3.FORWARD,PI*(1.-t))
        elif cue=="shuffle":
            pose.origin.x += 2.4*sin(TAU*t*3.)*rise
        elif cue=="spin" and item.spin:
            item.spin.rotation.y = finish_spin+TAU*3.*pow(1.-t,2.)
        elif cue in ["open","close"] and item.lid:
            item.lid.rotation.x = lerpf(0. if cue=="open" else -1.73,finish_lid,t)
        elif item.material_name=="card" and room.settings.motion.secondary:
            pose.basis = pose.basis.rotated(Vector3.UP,.13*rise)
        item.transform = pose
    ,0.,1.,duration).set_delay(delay)
    tween.tween_callback(func():
        paths.erase(key)
        item.transform = destination
        contact(item,cue))

func contact(item,cue):
    var sound = {"roll":"roll","shuffle":"shuffle","flip":"flip","reveal":"flip",
        "rotate":"slide","advance":"slide","capture":"impact"}.get(cue,"land")
    room.sfx.cue(sound,item.global_position,item.material_name)
    if room.prefs.values.impact and cue in ["capture","roll","stack","place"]:
        room.atmosphere.play("physical",item.global_position)
    if item.spec.has("effect") and not room.reduced:
        room.atmosphere.play(item.spec.effect,item.global_position)
    if room.prefs.values.get("haptics",false) and not Input.get_connected_joypads().is_empty():
        Input.start_joy_vibration(Input.get_connected_joypads()[0],.14,.2,.045)
