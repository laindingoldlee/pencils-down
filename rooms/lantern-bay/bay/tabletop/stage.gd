extends "res://tabletop/kit.gd"
@export var adapter: Script
@export var interior: PackedScene
const Crew = preload("res://tabletop/crew.gd")
var HEADS = []
var radius_cm = 79.
var table_scale = 1.
var settings
var defaults
var options = preload("res://tabletop/options.gd").new()
var profile_key = ""
var ready_for_layout = false
var self_marker = ""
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
    game = adapter.new()
    link.game_id = game.GAME_ID
    if not load_settings():
        push_error("Invalid table.json for "+game.GAME_ID)
        set_process(false)
        set_process_unhandled_input(false)
        return
    add_child(local_crew)
    local_crew.setup(settings.effects,true)
    local_crew.rotation.y = PI
    add_child(game)
    game.build(self)
    arrange(link.capacity)
    controls()
    add_child(voice)
    voice.link.free()
    voice.link = link
    voice.entry_label = "Friends  T"
    voice.configure(self,"One invite shares the table, characters and spatial voice.")
    add_child(options)
    options.build(self)
    ready_for_layout = true
    position_audio()
    link.layout_changed.connect(arrange)
    link.changed.connect(roster)
    link.snapshot.connect(receive)
    link.wave.connect(gesture.bind(true))
    link.denied.connect(reject)
    roster()
    pose()

func load_settings():
    var path = adapter.resource_path.get_base_dir().path_join("table.json")
    settings = JSON.parse_string(FileAccess.get_file_as_string(path))
    if not settings is Dictionary: return false
    for key in ["minSeats","maxSeats","defaultSeats"]:
        var value = settings.get(key)
        if typeof(value) not in [TYPE_INT,TYPE_FLOAT] or value!=int(value): return false
    link.min_seats = int(settings.minSeats)
    link.max_seats = int(settings.maxSeats)
    link.requested_seats = int(settings.defaultSeats)
    if link.min_seats<1 or link.max_seats>20 or not link.set_capacity(link.requested_seats):
        return false
    settings.seatSpacingCm = clampf(settings.get("seatSpacingCm",52.),48.,70.)
    settings.cameraFov = clampf(settings.get("cameraFov",57.5),48.,75.)
    settings.pieceSeconds = clampf(settings.get("pieceSeconds",.46),.1,1.5)
    settings.liftCm = clampf(settings.get("liftCm",11.),0.,30.)
    defaults = {"idle":true,"speaking":true,"gestures":true,"sparks":true,
        "strength":1.,"accent":"ffcd79","speakingColor":"75e4cb"}
    defaults.merge(settings.get("effects",{}),true)
    settings.effects = defaults.duplicate()
    profile_key = "effects_"+game.GAME_ID
    for key in ["idle","speaking","gestures","sparks","strength"]:
        settings.effects[key] = config.get_value(profile_key,key,defaults[key])
    return true

func save_effects():
    for key in ["idle","speaking","gestures","sparks","strength"]:
        if settings.effects[key]!=defaults[key]:
            config.set_value(profile_key,key,settings.effects[key])
        elif config.has_section_key(profile_key,key):
            config.erase_section_key(profile_key,key)
    config.save(PREFS)

func restore_effects():
    settings.effects.merge(defaults,true)
    if config.has_section(profile_key): config.erase_section(profile_key)
    config.save(PREFS)

func preview_reaction():
    # A local preview never emits a room command or alters the rules.
    for i in crew.size():
        var person = crew[(i+crew.size()/2)%crew.size()]
        if person.kind>=0:
            person.gesture(true)
            return
    local_crew.gesture(true)

func choose_seats(n):
    if not n is int or link.sock!=null or n<link.min_seats or n>link.max_seats: return false
    if n==link.capacity: return true
    link.requested_seats = n
    link.set_capacity(n)
    practicing = false
    roster()
    voice.update()
    return true

func position_audio():
    voice.mix.listener.position = Vector3(0,36,radius_cm)
    for player in voice.mix.sources:
        player.bus = sfx.VOICE
        player.unit_size = 103.*radius_cm/79.

func arrange(n):
    practicing = false
    # Seat zero faces -Z. Guests proceed left to right from the local chair.
    var step = TAU/n
    radius_cm = 79.
    if n>1:
        radius_cm = maxf(79.,settings.seatSpacingCm/(2.*sin(PI/n))+10.)
    table_scale = (radius_cm-10.)/69.
    decor.arrange(n,radius_cm,table_scale)
    for person in crew: person.free()
    crew.clear()
    HEADS.clear()
    local_crew.position = Vector3(0,0,radius_cm)
    for slot in n-1:
        var turn = (slot+1)*step
        var point = local_crew.position.rotated(Vector3.UP,-turn)
        var person = Crew.new()
        add_child(person)
        person.setup(settings.effects)
        person.position = point
        person.rotation.y = PI-turn-.25*sin(turn)
        HEADS.append(point)
        crew.append(person)
    game.scale = Vector3.ONE*table_scale
    if game.has_method("resize_table"): game.resize_table(n)
    if ready_for_layout:
        voice.mix.arrange()
        voice.arrange()
        position_audio()
        options.update()
    pose()

func seat_badge_position(slot, size):
    # For large groups only active speakers get edge labels. The full roster scrolls.
    if link.capacity>4:
        var left = (slot+1)*2<=link.capacity
        var row = slot if left else link.capacity-2-slot
        return Vector2(15. if left else size.x-179.,80.+row*34.)
    var side = (slot+1)*2-link.capacity
    var y = 78. if side==0 or view>.35 else size.y*.65
    return Vector2(19. if side<0 else (size.x-183. if side>0 else size.x*.5-82.),y)

func roster():
    options.update()
    if link.seat >= 0 or practicing: return
    practicing = true
    revision = -1
    for i in crew.size():
        crew[i].dress(i%Crew.ACTORS.size(),i)
        crew[i].pulse = 2.
        crew[i].effects.started = 2.
    game.rotation.y = 0.
    decor.rotation.y = 0.
    apply_board(game.practice(),true)
    note = ""

func apply_board(board,initial):
    game.apply(board,initial)
    # Only the recipient's filtered board may specify persistent effects.
    var states = board.get("avatarEffects",{})
    self_marker = str(states.get(str(maxi(0,link.seat)),""))
    local_crew.effects.set_status(self_marker)
    for i in crew.size():
        var seat = (maxi(0,link.seat)+i+1)%link.capacity
        crew[i].effects.set_status(str(states.get(str(seat),"")) if crew[i].kind>=0 else "")

func receive(msg):
    if link.seat<0 or int(msg.revision)<=revision: return
    var initial = revision<0
    practicing = false
    revision = int(msg.revision)
    game.rotation.y = link.seat*TAU/link.capacity
    decor.rotation.y = game.rotation.y
    for i in crew.size():
        var id = int(msg.avatars[(link.seat+i+1)%link.capacity])
        crew[i].dress(id,i)
    link.avatar = int(msg.avatars[link.seat])
    apply_board(msg.board,initial)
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
    apply_board(result.board,false)
    gesture(result.actor)

func gesture(actor,social=false):
    if actor<0 or actor>=link.capacity: return
    var slot = Link.relative_slot(maxi(0,link.seat),actor,link.capacity)
    if slot>=0:
        crew[slot].gesture(social)
    else:
        local_crew.gesture(social)
    if slot<0 and social:
        notify("You waved at the table")
        if link.seat<0 and not crew.is_empty(): crew[crew.size()/2].gesture(true)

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
    sound_button = button(hud,"",-217,17,90,44,toggle_sfx,1.)
    motion_button = button(hud,"",-116,17,102,44,toggle_motion,1.)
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
    cam.fov = lerpf(settings.cameraFov,60.,t)
    var fit = maxf(1.,tan(deg_to_rad(57.5*.5))/tan(deg_to_rad(cam.fov*.5)))
    var radius = lerpf(119.,108.,t)*maxf(1.,1.73/ratio)*fit
    if looking: radius = (radius_cm+6.)/cos(.297)/table_scale
    cam.position = Vector3(0,lerpf(14.,1.,t)+radius*sin(theta),radius*cos(theta))
    cam.position *= table_scale
    if looking: cam.position.y = 40.
    cam.rotation = Vector3(look_pitch,look_yaw,0.) if looking else Vector3(-theta,0.,0.)
    film.set_shader_parameter("far_focus",200.*table_scale)

func _notification(what):
    if looking and what in [NOTIFICATION_APPLICATION_FOCUS_OUT,NOTIFICATION_WM_WINDOW_FOCUS_OUT]:
        look(false)

func _exit_tree():
    if looking: Input.mouse_mode = Input.MOUSE_MODE_VISIBLE

func _unhandled_input(e):
    if options.menu.visible:
        if e is InputEventKey and e.pressed and not e.echo and e.keycode in [KEY_E,KEY_ESCAPE]: options.toggle()
        return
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
            KEY_E: options.toggle()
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
    if not looking and not voice.panel.visible and not options.menu.visible: game.hover(get_viewport().get_mouse_position())
    film.set_shader_parameter("frame_time",0. if reduced else age*24.)
    for i in crew.size():
        crew[i].animate(dt,age,reduced,voice.mix.last_active[i]>Time.get_ticks_msec())
    if local_crew.kind != link.avatar:
        local_crew.dress(link.avatar,3)
        local_crew.head.hide()
        local_crew.effects.set_status(self_marker)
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
    motion_button.text = "Low FX" if reduced else "Full FX"
