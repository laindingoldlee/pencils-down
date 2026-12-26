extends Node3D
const ACTORS = ["fox","owl","raccoon"]
const NAMES = ["Fern","Otis","Pip"]
const Cloth = preload("res://light/figure.gdshader")
var kind = -1
var head
var eyes
var hand
var pulse = 2.0
var actor
var rest
var phase = 0.
var wave = false
var style
var effects = preload("res://tabletop/reactions.gd").new()
var is_local = false

func setup(options, mine=false):
    style = options
    is_local = mine
    add_child(effects)
    effects.setup(options)


static func model(asset):
    var obj = load("res://lamp/"+asset+".glb").instantiate()
    for mesh in obj.find_children("*","MeshInstance3D",true,false):
        var finish = ShaderMaterial.new()
        finish.shader = Cloth
        finish.set_shader_parameter("shadowed",false)
        finish.set_shader_parameter("cinematic",true)
        finish.set_shader_parameter("owl_face",asset=="owl" and mesh.name.begins_with("Head"))
        mesh.material_override = finish
        mesh.lod_bias = 4.0
    return obj

func pivot(parent, point, parts):
    var node = Node3D.new()
    parent.add_child(node)
    node.position = point
    for item in parts: item.reparent(node)
    return node

func dress(id,slot):
    if id == kind: return
    if actor:
        actor.free()
        actor = null
    look_stamp = -1
    ghost = false
    expression = ""
    tracking = false
    yaw = 0.
    pitch = 0.
    kind = id
    effects.visible = id>=0
    effects.set_status("")
    effects.started = 2.
    if id < 0: return
    actor = model(ACTORS[id])
    add_child(actor)
    var gaze = actor.find_child("Eyes*",true,false)
    head = pivot(actor,Vector3.UP*21,[actor.find_child("Head*",true,false),gaze])
    eyes = pivot(head,Vector3.UP*([31.5,31.,30.2][id]-21.),[gaze])
    var side = 1 if slot==0 else -1
    mirror = side
    mouth = Wardrobe.ball(head,Vector3(0.,[1.6,3.4,1.85][id],[18.82,19.3,19.14][id]),Vector3(1.83,.7,.21),"321725")
    mouth.visible = false
    rest = Vector3(13*side,4,15)
    hand = pivot(actor,rest,[actor.find_child("PawR*" if side==1 else "PawL*",true,false)])
    phase = slot*1.72
    pulse = 2.

func gesture(social=false):
    wave = social
    pulse = 0.
    effects.trigger(social)

func animate(dt, seconds, reduced, talking):
    if not actor: return
    pulse += dt
    var speed = clampf(look.get("idleRate",1.),.25,2.)
    var temperament = {"calm":.63,"curious":1.,"bold":1.21}.get(look.get("personality","curious"),1.)
    var s = seconds*speed*temperament+phase
    var u = minf(1.,pulse/(.95 if wave else .57))
    var amount = clampf(style.strength,0.,1.5)
    var lift = 0. if reduced or not style.gestures else sin(PI*u)*amount
    var idle = 0. if reduced or not style.idle else amount*temperament
    var talk = 0. if reduced or not style.speaking else amount*float(talking or expression=="speaking")
    eyes.scale.y = 1. if idle==0 else clampf(absf(fmod(s,4.61)-2.54)*10.,.06,1.)
    head.rotation = Vector3(.08+.034*sin(s*1.36)*idle+.105*lift+talk*.04*sin(15*s),
            .108*sin(.77*s)*idle,.039*sin(1.2*s)*idle+.075*lift)
    head.position.z = 0.
    head.position.y = 21.+idle*.35*sin(s*2.)+talk*.42*sin(18*s)
    hand.position = rest+Vector3(0.,2.1,2.35)*lift
    hand.rotation = Vector3(-lift*(1.07 if wave else .61),-.18*lift,
            lift*(sin(6*PI*u)*.48 if wave else .21))
    mouth.visible = talk>0.
    if mouth.visible:
        mouth.scale.y = .25+.51*absf(sin(seconds*15.1)+.48*sin(seconds*7.))
    pose_event(dt,seconds,reduced)
    effects.update(dt,actor.scale*hand.position,talking,reduced,is_local,seconds)
    if not is_local: effects.marker.position.y = 58.*actor.scale.y

# Reactions layer over the seat. No root motion ever moves an assigned seat.
const Wardrobe = preload("res://tabletop/atmosphere/wardrobe.gd")
const EMOTES = ["turn","thinking","buy","attack","damage","loss","reward",
    "speaking","urgent","eliminated","win","disconnected","wave","cheer","nod"]
var look = {}
var expression = ""
var expression_age = 0.
var duration = 0.
var gaze_point = Vector3.ZERO
var tracking = false
var yaw = 0.
var pitch = 0.
var mouth
var accessory
var ghost = false
var look_stamp = -1
var mirror = 1.

func customize(values):
    look = values
    if not actor: return
    var size = clampf(look.get("size",1.),.8,1.1)
    actor.scale = Vector3(size,clampf(look.get("height",1.),.8,1.1),size)
    var was_ghost = ghost
    Wardrobe.ghost(self,false)
    Wardrobe.outfit(self)
    Wardrobe.ghost(self,was_ghost)
    effects.set_accent(look.get("accent",style.accent))
    effects.set_aura(look.get("aura","none"))

func react(event):
    if not event in EMOTES or not actor: return false
    expression = event
    expression_age = 0.
    duration = {"thinking":3.1,"urgent":1.7,"win":2.25,"eliminated":3.,
        "disconnected":3.,"nod":.63,"damage":.67,"attack":.78}.get(event,1.14)
    if event in ["buy","attack","reward","wave","win","cheer"]:
        gesture(event in ["wave","win","cheer"])
    return true

func attend(world_point):
    tracking = world_point is Vector3
    if tracking: gaze_point = world_point

func pose_event(dt,seconds,reduced):
    expression_age += dt
    if expression_age>=duration: expression = ""
    var pinned = effects.status
    var emote = expression if expression!="" else pinned
    var weight = 1.
    if expression!="":
        var u = clampf(expression_age/duration,0.,1.)
        weight = smoothstep(0.,.19,u)*(1.-smoothstep(.65,1.,u))
    var pose = 0. if reduced or not style.gestures else weight*clampf(style.strength,0.,1.5)
    var target_yaw = 0.
    var target_pitch = 0.
    var gaze = not reduced and style.strength>0. and tracking and look.get("gaze",true)
    if gaze:
        var v = to_local(gaze_point)-Vector3.UP*31.
        target_yaw = clampf(atan2(v.x,v.z),-.61,.61)
        target_pitch = clampf(atan2(-v.y,maxf(1.,Vector2(v.x,v.z).length())),-.14,.38)
    var blend = 1. if reduced else 1.-exp(-10.*dt)
    yaw = lerpf(yaw,target_yaw,blend)
    pitch = lerpf(pitch,target_pitch,blend)
    head.rotation += Vector3(pitch,yaw,0.)
    Wardrobe.ghost(self, emote=="eliminated" and not is_local)
    match emote:
        "turn","buy","nod":
            head.rotation.x += pose*.21
            head.position.z += pose*1.9
        "thinking":
            head.rotation.z += pose*mirror*.18
            hand.position += Vector3(-3.7*mirror,4.8,.6)*pose
            hand.rotation.x -= .93*pose
        "attack":
            hand.position.z += 5.*pose
            head.rotation.x += pose*.31
        "damage","stunned":
            head.rotation.z += .27*pose
            head.rotation.x -= .23*pose
            eyes.scale.y *= 1.-.6*minf(1.,pose)
        "loss","disconnected":
            head.rotation.x += .43*pose
            head.rotation.y -= .18*pose
            eyes.scale.y *= 1.-.94*minf(1.,pose)
        "reward","winner","cheer","win":
            head.rotation.x -= .24*pose
            head.position.y += 1.4*pose
            hand.position.y += 3.1*pose
        "urgent":
            head.rotation.y += pose*.24*sin(seconds*8.)
