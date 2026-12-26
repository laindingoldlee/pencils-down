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
    var s = seconds+phase
    var u = minf(1.,pulse/(.95 if wave else .57))
    var amount = clampf(style.strength,0.,1.5)
    var lift = 0. if reduced or not style.gestures else sin(PI*u)*amount
    var idle = 0. if reduced or not style.idle else amount
    var talk = 0. if reduced or not style.speaking else amount*float(talking)
    eyes.scale.y = 1. if idle==0 else clampf(absf(fmod(s,4.61)-2.54)*10.,.06,1.)
    head.rotation = Vector3(.08+.034*sin(s*1.36)*idle+.105*lift+talk*.04*sin(15*s),
            .108*sin(.77*s)*idle,.039*sin(1.2*s)*idle+.075*lift)
    head.position.y = 21.+idle*.35*sin(s*2.)+talk*.42*sin(18*s)
    hand.position = rest+Vector3(0.,2.1,2.35)*lift
    hand.rotation = Vector3(-lift*(1.07 if wave else .61),-.18*lift,
            lift*(sin(6*PI*u)*.48 if wave else .21))
    effects.update(dt,hand.position,talking,reduced,is_local,seconds)
