extends "res://tabletop/kit.gd"
@export var adapter: Script
@export var interior: PackedScene
const Crew = preload("res://tabletop/crew.gd")
const HEADS = [Vector3(-79,0,0),Vector3(0,0,-79),Vector3(79,0,0)]
const Link = preload("res://tabletop/link.gd")
var link = Link.new()
var voice = preload("res://voice/panel.gd").new()
var sfx = preload("res://tabletop/sound.gd").new()
var decor = preload("res://tabletop/room_set.gd").new()
var cam = Camera3D.new()
var crew = []
var local_crew = Crew.new()
var game
var revision = -1
var practicing = false
var looking = false
var look_pitch = -.297
var look_yaw = 0.
var view = 0.
var lean = false
var reduced = false
var hud_hidden = false
var overlay = CanvasLayer.new()
var hud = Control.new()
var status
var mode
var cast_button
var sound_button
var motion_button
var banner
var film
var age = 0.
var note = ""
var until = 0.
var config = ConfigFile.new()
const PREFS = "user://lantern-table.cfg"

func _ready():
    get_window().min_size = Vector2i(960,640)
    var saved_cap = Engine.max_fps
    var saved_msaa = get_viewport().msaa_3d
    tree_exiting.connect(func():
        Engine.max_fps = saved_cap
        get_viewport().msaa_3d = saved_msaa)
    Engine.max_fps = 60
    config.load(PREFS)
    reduced = config.get_value("view","reduced",false)
    link.avatar = clampi(int(config.get_value("view","avatar",0)),0,2)
    add_child(decor)
    decor.build(interior)
    add_child(cam)
    cam.current = true
    cam.near = 1.35
    cam.far = 5400.
    get_viewport().msaa_3d = Viewport.MSAA_4X
    var quad = MeshInstance3D.new()
    quad.mesh = QuadMesh.new()
    quad.mesh.size = Vector2(2,2)
    quad.position.z = -1.
    quad.extra_cull_margin = 8192.
    quad.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
    film = ShaderMaterial.new()
    film.shader = preload("res://tabletop/lens.gdshader")
    film.render_priority = 124
    quad.material_override = film
    cam.add_child(quad)
    add_child(sfx)
    sfx.set_muted(config.get_value("view","muted",false))
    for i in 3:
        var character = Crew.new()
        add_child(character)
        character.position = HEADS[i]
        character.rotation.y = [1.32,0.,-1.32][i]
        crew.append(character)
    add_child(local_crew)
    local_crew.position = Vector3(0,0,79)
    local_crew.rotation.y = PI
    game = adapter.new()
    add_child(game)
    link.game_id = game.GAME_ID
    game.build(self)
    controls()
    add_child(voice)
    voice.link.free()
    voice.link = link
    voice.entry_label = "Friends  T"
    voice.configure(self,"One invite shares the table, characters and spatial voice.")
    voice.mix.listener.position = Vector3(0,36,79)
    for player in voice.mix.sources: player.bus = sfx.VOICE
    link.changed.connect(roster)
    link.snapshot.connect(receive)
    link.wave.connect(gesture.bind(true))
    link.denied.connect(reject)
    roster()
    pose()

func seat_badge_position(slot, size):
    # Keep labels clear of input targets, especially when leaning over the board.
    var y = 78. if slot==1 or view>.35 else size.y*.65
    return Vector2([19.,size.x*.5-82.,size.x-183.][slot],y)

func roster():
    if link.seat >= 0 or practicing: return
    practicing = true
    revision = -1
    for i in 3:
        crew[i].dress(i,i)
        crew[i].pulse = 2.
    game.rotation.y = 0.
    decor.rotation.y = 0.
    game.apply(game.practice(),true)
    note = ""

func receive(msg):
    if link.seat<0 or int(msg.revision)<=revision: return
    var initial = revision<0
    practicing = false
    revision = int(msg.revision)
    game.rotation.y = link.seat*PI/2
    decor.rotation.y = game.rotation.y
    for i in 3:
        var id = int(msg.avatars[(link.seat+i+1)%4])
        crew[i].dress(id,i)
    link.avatar = int(msg.avatars[link.seat])
    game.apply(msg.board,initial)
    if not initial and msg.cue=="act": gesture(int(msg.actor))
    if not initial and msg.cue=="avatar": gesture(int(msg.actor),true)

func request(move):
    if link.sock:
        if revision<0 or not link.send_command({"op":"act","revision":revision,"move":move}):
            reject("Connecting to the table…")
        return
    var result = game.local_action(move)
    if result.is_empty():
        reject("That move is unavailable.")
        return
    game.apply(result.board,false)
    gesture(result.actor)

func gesture(actor,social=false):
    var slot = Link.relative_slot(maxi(0,link.seat),actor)
    if slot>=0:
        crew[slot].gesture(social)
    else:
        local_crew.gesture(social)
    if slot<0 and social:
        notify("You waved at the table")
        if link.seat<0: crew[1].gesture(true)

func wave():
    if link.seat<0: gesture(0,true)
    else: link.send_command({"op":"wave"})

func notify(message):
    note = message
    until = age+1.8

func reject(message):
    notify(message)
    sfx.cue("deny",Vector3(0,0,38))

func cycle():
    if link.sock and link.seat<0: return
    var id = (link.avatar+1)%3
    if link.seat>=0: link.send_command({"op":"avatar","avatar":id})
    else: link.avatar = id
    config.set_value("view","avatar",id)
    config.save(PREFS)
    notify("Your avatar     /     "+Crew.NAMES[id]+" the "+Crew.ACTORS[id].capitalize())

func controls():
    add_child(overlay)
    overlay.add_child(hud)
    hud.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
    hud.mouse_filter = Control.MOUSE_FILTER_IGNORE
    var brand = plate(hud,18,17,192,44,0.,0.,NAVY,"f5d8a35e")
    var title = txt(brand,game.TITLE,6,0,180,44,21,MILK,SERIF)
    title.text_overrun_behavior = TextServer.OVERRUN_TRIM_ELLIPSIS
    cast_button = button(hud,"",344,17,153,44,cycle)
    button(hud,"Wave   W",508,17,101,44,wave)
    sound_button = button(hud,"",-279,17,119,44,toggle_sfx,1.)
    motion_button = button(hud,"",-149,17,131,44,toggle_motion,1.)
    var bar = plate(hud,-334,-83,668,66,.5,1.,NAVY,"d8b67499",17)
    status = txt(bar,"",8,5,652,30,18,MILK,BOLD)
    mode = txt(bar,"",8,34,652,24,14,BRASS,SANS)
    banner = plate(overlay,-197,-54,394,38,.5,1.)
    txt(banner,"Move mouse or arrows    /    Esc to return",0,0,394,38,15,MILK,SANS)
    banner.hide()

func toggle_sfx():
    sfx.set_muted(not sfx.muted)
    config.set_value("view","muted",sfx.muted)
    config.save(PREFS)

func toggle_motion():
    reduced = not reduced
    config.set_value("view","reduced",reduced)
    config.save(PREFS)

func look(enable):
    looking = enable
    look_pitch = -.297
    look_yaw = 0.
    Input.mouse_mode = Input.MOUSE_MODE_CAPTURED if enable else Input.MOUSE_MODE_VISIBLE
    hud.visible = not enable and not hud_hidden
    banner.visible = enable and not hud_hidden
    pose()

func pose():
    var ratio = get_viewport().get_visible_rect().size.aspect()
    var t = 0. if looking else smoothstep(0.,1.,view)
    var theta = lerpf(.297,1.46,t)
    var radius = lerpf(119.,108.,t)*maxf(1.,1.73/ratio)
    if looking: radius = 89.
    cam.position = Vector3(0,lerpf(14.,1.,t)+radius*sin(theta),radius*cos(theta))
    cam.rotation = Vector3(look_pitch,look_yaw,0.) if looking else Vector3(-theta,0.,0.)
    cam.fov = lerpf(57.5,60.,t)

func _notification(what):
    if looking and what in [NOTIFICATION_APPLICATION_FOCUS_OUT,NOTIFICATION_WM_WINDOW_FOCUS_OUT]:
        look(false)

func _exit_tree():
    if looking: Input.mouse_mode = Input.MOUSE_MODE_VISIBLE

func _unhandled_input(e):
    if voice.panel.visible:
        if e is InputEventKey and e.pressed and e.keycode==KEY_ESCAPE: voice.toggle()
        return
    if e is InputEventKey and e.pressed and not e.echo:
        if e.keycode==KEY_H:
            hud_hidden = not hud_hidden
            hud.visible = not looking and not hud_hidden
            banner.visible = looking and not hud_hidden
        if e.keycode==KEY_L or (looking and e.keycode==KEY_ESCAPE):
            look(not looking)
            return
        if looking: return
        match e.keycode:
            KEY_SPACE: lean = not lean
            KEY_T: voice.toggle()
            KEY_C: cycle()
            KEY_W: wave()
            KEY_M: toggle_sfx()
            KEY_R: toggle_motion()
            KEY_ESCAPE: game.select(-1)
    if e is InputEventMouseButton and e.pressed:
        if e.button_index==MOUSE_BUTTON_MIDDLE: look(not looking)
        elif not looking and e.button_index==MOUSE_BUTTON_LEFT: game.click(e.position)
        elif not looking and e.button_index==MOUSE_BUTTON_RIGHT: game.select(-1)
    if e is InputEventMouseMotion and looking:
        look_yaw -= e.relative.x*.003
        look_pitch -= e.relative.y*.003

func _process(dt):
    age += dt
    if looking:
        look_yaw += dt*1.72*(int(Input.is_key_pressed(KEY_LEFT))-int(Input.is_key_pressed(KEY_RIGHT)))
        look_pitch += dt*1.42*(int(Input.is_key_pressed(KEY_UP))-int(Input.is_key_pressed(KEY_DOWN)))
        look_yaw = wrapf(look_yaw,-PI,PI)
        look_pitch = clampf(look_pitch,-1.48,1.48)
    else:
        view = move_toward(view,float(lean),1. if reduced else dt*2.6)
    pose()
    if not looking and not voice.panel.visible: game.hover(get_viewport().get_mouse_position())
    film.set_shader_parameter("frame_time",0. if reduced else age*24.)
    for i in 3:
        crew[i].animate(dt,age,reduced,voice.mix.last_active[i]>Time.get_ticks_msec())
    if local_crew.kind != link.avatar:
        local_crew.dress(link.avatar,3)
        local_crew.head.hide()
        var cuffs = ShaderMaterial.new()
        cuffs.shader = preload("res://tabletop/cuffs.gdshader")
        local_crew.actor.find_child("Body*",true,false).material_override = cuffs
    local_crew.visible = not looking or absf(look_yaw)<1.24
    local_crew.animate(dt,age,reduced,voice.mix.active)
    status.text = note if age<until and note!="" else game.hint()
    var label = "Practice" if link.seat<0 else "Seat "+str(link.seat+1)
    mode.text = label+"     ·     L  Look around     ·     Space  "+("Sit back" if lean else "Lean in")+"     ·     T  Friends     ·     H  Hide"
    cast_button.text = "Me   /   "+Crew.NAMES[link.avatar]+"    C"
    sound_button.text = "SFX   "+("Off" if sfx.muted else "On")
    motion_button.text = "Motion   "+("Low" if reduced else "Full")
