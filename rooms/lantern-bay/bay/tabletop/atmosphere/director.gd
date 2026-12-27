extends Node3D
var room
var climate = preload("res://tabletop/atmosphere/climate.gd").new()
var bursts = preload("res://tabletop/atmosphere/bursts.gd").new()
var stamp = 0
var target
var focus = 0.
var item_focus = 0.
var last_tier = -1
var last_look = {}
const ACCENTS = ["ffda82","75e4cb","ff927a","a9c7fa","e9b1ff"]
const TRAILS = {"attack":"electricity","damage":"physical","loss":"darkness",
    "win":"celebration","reward":"divine","buy":"magic","cheer":"celebration"}

func setup(stage):
    room = stage
    room.decor.add_child(climate)
    climate.setup(room)
    add_child(bursts)
    apply()

func apply():
    if not room: return
    var env = room.settings.get("environment",{})
    climate.configure(env)
    room.sfx.configure(room.settings.get("audio",{}),env)
    var look = room.settings.get("avatar",{})
    if last_look!=look or last_tier!=climate.tier:
        stamp += 1
        last_look = look.duplicate(true)
        last_tier = climate.tier
    sync()

func sync():
    bursts.configure(climate.tier,room.settings.effects.sparks and not room.reduced and not room.replaying,room.settings.effects.strength)
    for i in room.link.capacity:
        var p = person(i)
        if p and p.actor and (p.look_stamp!=stamp or p.get_meta("seat",-1)!=i):
            var props = last_look.duplicate()
            props.merge(props.get("seats",{}).get(str(i),{}),true)
            if props.get("colors",false) and not props.has("accent"): props.accent = ACCENTS[i%ACCENTS.size()]
            p.customize(props)
            for node in p.actor.find_children("*","MeshInstance3D",true,false):
                node.lod_bias = [.5,1.,2.,4.][last_tier]
                var mat = node.get_meta("opaque",node.material_override)
                if mat is ShaderMaterial and mat.shader==p.Cloth:
                    mat.set_shader_parameter("cinematic",last_tier>=2)
            p.look_stamp = stamp
            p.set_meta("seat",i)

func person(seat):
    if not room or seat<0 or seat>=room.link.capacity: return null
    var index = posmod(seat-maxi(0,room.link.seat),room.link.capacity)
    if index==0: return room.local_crew
    return room.crew[index-1] if index<=room.crew.size() else null

func snapshot(board,initial):
    if not room: return
    sync()
    if initial or room.replaying:
        bursts.clear()
        focus = 0.
        item_focus = 0.
        target = null
        for i in room.link.capacity:
            var p = person(i)
            if p:
                p.expression = ""
                p.pulse = 2.
                p.effects.started = 2.
                p.attend(null)
        return
    var events = board.get("avatarEvents",{})
    if events is Dictionary:
        for key in events:
            if str(key).is_valid_int(): react(int(key),events[key])

func follow(item,seconds=1.25):
    if not room or room.replaying or not is_instance_valid(item) or not item is Node3D: return
    if not item.is_inside_tree() or not item.is_visible_in_tree(): return
    target = item
    focus = clampf(seconds,.1,3.)
    # The board may start flight just before the stage announces that same action.
    item_focus = .1

func action(seat,social):
    if not room or room.replaying: return
    var p = person(seat)
    if not p or not p.actor: return
    room.sfx.cue("rustle",p.global_position+Vector3.UP*17.,"cloth","avatars")
    if item_focus>0. and not social: return
    target = p.global_position+Vector3.UP*29. if social else room.global_position
    if not social and "pieces" in room.game and room.game.pieces is Array and seat<room.game.pieces.size():
        var piece = room.game.pieces[seat]
        if piece is Node3D: target = piece
    focus = 1.25

func react(seat,event):
    if not room or room.replaying or not event is String: return false
    var p = person(seat)
    if not p or not p.actor: return false
    var rules = room.settings.get("avatar",{}).get("reactions",{})
    var actual = rules.get(event,event)
    if not p.react(actual): return false
    if actual in TRAILS:
        play(TRAILS[actual],p.to_global(p.hand.position+Vector3.UP*4.))
    if actual in ["turn","urgent","win"]: room.sfx.announce(actual)
    return true

func play(kind,point):
    if not room or room.replaying or room.reduced or not room.settings.effects.sparks: return false
    return bursts.emit(kind,point)

func _process(dt):
    if not room: return
    sync()
    climate.update(dt)
    focus = maxf(0.,focus-dt)
    item_focus = maxf(0.,item_focus-dt)
    var now = Time.get_ticks_msec()
    var mix = room.voice.mix
    var talking = mix.sending if "sending" in mix else mix.active
    var speaker = room.local_crew if talking else null
    for i in mini(room.crew.size(),mix.last_active.size()):
        if mix.last_active[i]>now and not mix.mute[i]:
            speaker = room.crew[i]
            break
    room.sfx.dialogue(speaker!=null)
    var point = null
    if focus>0.:
        if target is Vector3: point = target
        elif is_instance_valid(target) and target.is_inside_tree() and target.is_visible_in_tree(): point = target.global_position
    if speaker: point = speaker.global_position+Vector3.UP*30.
    for i in room.link.capacity:
        var p = person(i)
        if not p or not p.actor: continue
        p.attend(null if speaker==p or room.replaying else point)
