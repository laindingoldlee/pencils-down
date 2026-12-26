extends RefCounted
var room
var desk
var mode = "seated"
var seat = 0
var subject
var motion = .35
var auto_follow = false
var low = .8
var high = 1.5
var zoom = 1.
var progress = 1.
var origin
var start_fov
var previous = "seated"
var remaining = 0.
var clock = 0.
var target = Vector3.ZERO

func build(stage,owner):
    room = stage
    desk = owner
    configure()

func configure():
    var config = room.settings.get("camera",{})
    motion = clampf(config.get("transition",.35),0.,2.)
    auto_follow = config.get("autoFollow",false)
    low = clampf(config.get("minZoom",.8),.6,1.)
    high = clampf(config.get("maxZoom",1.5),1.,3.)

func start():
    configure()
    origin = room.cam.global_transform
    start_fov = room.cam.fov
    progress = 1. if room.reduced or motion<=.001 else 0.

func select(next,index=-1):
    if next not in ["seated","overhead","personal","opponent","inspect","follow","cinematic","spectator"]:
        return false
    if next=="inspect" and not desk.items.has(desk.selected): return false
    if next=="personal" and room.link.spectating:
        next = "opponent"
        index = 0
    start()
    seat = maxi(0,room.link.seat)
    if next=="opponent": seat = posmod(index if index>=0 else seat+1,room.link.capacity)
    if next=="inspect" and mode!="inspect": previous = mode
    mode = next
    remaining = 0.
    zoom = 1.
    room.lean = false
    return true

func track(node):
    configure()
    subject = node
    if not is_instance_valid(node): return
    target = node.global_position
    if mode=="follow":
        if remaining>0.: remaining = maxf(1.1,room.settings.pieceSeconds+.8)
        return
    if not auto_follow or room.reduced or room.looking or mode not in ["seated","overhead"]: return
    previous = mode
    select("follow")
    remaining = maxf(1.1,room.settings.pieceSeconds+.8)

func advance(dt):
    clock += dt
    if progress<1.:
        progress = 1. if room.reduced else minf(1.,progress+dt/maxf(.001,motion))
    if mode=="inspect" and not desk.items.has(desk.selected): select("seated")
    if remaining>0.:
        remaining -= dt
        if remaining<=0.: select(previous)
    if mode=="follow" and is_instance_valid(subject) and subject.is_inside_tree():
        target = subject.global_position if room.reduced else target.lerp(subject.global_position,1.-exp(-16.*dt))

func magnify(multiplier):
    start()
    zoom = clampf(zoom*multiplier,low,high)

func pose():
    if not room or room.looking: return
    var cam = room.cam
    var factor = room.table_scale
    var ratio = room.get_viewport().get_visible_rect().size.aspect()
    var fit = maxf(1.,1.4/ratio)
    var at = Vector3.ZERO
    var direction = Vector3(0,1,.03)
    var fov = 52.
    var distance = 94.*factor
    var center = room.decor.radius_at(maxi(0,room.link.seat))
    match mode:
        "seated":
            # Retain the original seat/lean composition for the round table.
            if room.decor.shape!="round":
                cam.position.z += (center-69.*factor-10.)*(1.-room.view)
                cam.look_at(Vector3.UP*lerpf(14.,1.,room.view)*factor)
        "personal","opponent":
            at = desk.pads[seat].global_position
            var outward = desk.pads[seat].global_basis.z.normalized()
            direction = Vector3.UP+outward*.27
            distance = maxf(room.decor.area_size.x/ratio,room.decor.area_size.y)*1.59
            fov = 46.
        "inspect":
            if not desk.items.has(desk.selected): return
            var obj = desk.items[desk.selected]
            at = obj.global_position+Vector3.UP*obj.extent.y*obj.scale.y*.4
            var elevated = obj.spec.kind in ["card","deck","tile","tracker","wheel"]
            direction = Vector3.UP+obj.global_basis.z.normalized()*(.075 if elevated else .66)
            distance = 2.21*obj.scale.x*maxf(obj.extent.x/ratio,maxf(obj.extent.z,obj.extent.y))
            fov = 44.
        "follow":
            at = target
            direction = Vector3(0,1,.75)
            distance = 75.*factor
        "cinematic":
            var a = .47 if room.reduced else clock*.117
            direction = Vector3(sin(a),.85,cos(a))
            distance = 107.*factor
            at = Vector3.UP*6.*factor
        "spectator":
            direction = Vector3(0,1,.53)
            distance = 131.*factor
            fov = 64.
        "overhead":
            at.z = 7.*factor
            distance = 157.*factor
            fov = 64.
    if mode!="seated":
        # Keep the lens below the hanging practicals. Fit narrower windows by FOV.
        var max_height = maxf(5.,87.*factor-at.y)
        direction = direction.normalized()
        var actual = minf(distance,max_height/direction.y)
        var compensate = fit if mode not in ["personal","opponent","inspect"] else 1.
        fov = rad_to_deg(2.*atan(tan(deg_to_rad(.5*fov))*distance/actual*compensate))
        cam.global_position = at+direction*actual
        cam.look_at(at)
        cam.fov = fov
    cam.fov = clampf(rad_to_deg(2.*atan(tan(deg_to_rad(cam.fov*.5))/zoom)),20.,125.)
    if progress<1.:
        var blend = smoothstep(0.,1.,progress)
        cam.global_transform = origin.interpolate_with(cam.global_transform,blend)
        cam.fov = lerpf(start_fov,cam.fov,blend)
