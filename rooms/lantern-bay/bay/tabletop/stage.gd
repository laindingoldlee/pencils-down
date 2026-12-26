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
var board = preload("res://tabletop/board/desk.gd").new()
var atmosphere = preload("res://tabletop/atmosphere/director.gd").new()
var prefs = preload("res://tabletop/interface/preferences.gd").new()
var session = {}
var live = {}
var replaying = false
var replay_index = -1
var replay_want = -1
var replay_note = ""
var received_at = 0.
var observing = false
var replay_empty = false
var practice_layout = {}
var last_winner = -1
var urged = false
var wave_button
var desk_button
var rules_button
var exit_look
var return_live
var shake_left = 0.
var last_turn = -1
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
    prefs.read(self)
    add_child(local_crew)
    local_crew.setup(settings.effects,true)
    local_crew.rotation.y = PI
    add_child(game)
    game.build(self)
    arrange(link.capacity)
    controls()
    add_child(board)
    board.build(self)
    add_child(voice)
    voice.link.free()
    voice.link = link
    voice.entry_label = "Friends  T"
    voice.configure(self,"One invite shares the table, characters and spatial voice.")
    add_child(options)
    options.build(self)
    add_child(atmosphere)
    atmosphere.setup(self)
    add_child(prefs)
    prefs.build()
    ready_for_layout = true
    position_audio()
    link.layout_changed.connect(arrange)
    link.changed.connect(roster)
    link.snapshot.connect(receive)
    link.wave.connect(gesture.bind(true))
    link.denied.connect(reject)
    link.replay.connect(on_replay)
    link.notice.connect(notify)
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
    prefs.bound_options()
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
    decor.configure(n,settings)
    radius_cm = decor.radius_at(0)
    table_scale = decor.factor
    for person in crew: person.free()
    crew.clear()
    HEADS.clear()
    local_crew.position = Vector3(0,0,radius_cm)
    for slot in n-1:
        var turn = decor.angle(slot+1)
        var point = Vector3(0,0,decor.radius_at(slot+1)).rotated(Vector3.UP,-turn)
        var person = Crew.new()
        add_child(person)
        person.setup(settings.effects)
        person.position = point
        person.rotation.y = PI-turn-.25*sin(turn)
        HEADS.append(point)
        crew.append(person)
    game.scale = Vector3.ONE*table_scale
    if game.has_method("resize_table"): game.resize_table(n)
    if board.is_inside_tree(): board.arrange()
    if ready_for_layout:
        voice.mix.arrange()
        voice.arrange()
        position_audio()
        options.update()
        atmosphere.apply()
    pose()

func seat_badge_position(slot, size):
    # For large groups only active speakers get edge labels. The full roster scrolls.
    var a = decor.relative_angle(slot+1)
    var left = a<=PI
    if link.capacity>4 or settings.layout.seating!="even":
        var row = 0
        for i in slot:
            if (decor.relative_angle(i+1)<=PI)==left: row+=1
        return Vector2(15. if left else size.x-179.,80.+row*33.)
    var side = (slot+1)*2-link.capacity
    var y = 78. if side==0 or view>.35 else size.y*.65
    return Vector2(19. if side<0 else (size.x-183. if side>0 else size.x*.5-82.),y)

func label(en,zh):
    return zh if prefs.values.get("language","en")=="zh_TW" else en

func blocked():
    return voice.panel!=null and (voice.panel.visible or (options.menu!=null and options.menu.visible) or prefs.busy())

func roster():
    options.update()
    if not link.sock and not practice_layout.is_empty():
        settings.layout=practice_layout
        practice_layout={}
        arrange(link.capacity)
    if link.sock and settings.layout!=prefs.base.layout:
        practice_layout=settings.layout.duplicate(true)
        settings.layout=prefs.base.layout.duplicate(true)
        arrange(link.capacity)
    if link.connected():
        prefs.guide=-1
        voice.update()
        if link.spectating and not observing: board.camera("spectator")
        observing=link.spectating
        return
    if practicing: return
    if prefs.question.visible: prefs.decline()
    if observing:
        board.camera("seated")
        local_crew.dress(-1,3)
        local_crew.is_local=true
    observing=false
    practicing = true
    revision = -1
    replaying = false
    replay_want = -1
    live = {}
    session = {}
    last_turn = -1
    last_winner=-1
    urged=false
    for i in crew.size():
        crew[i].dress(i%Crew.ACTORS.size(),i)
        crew[i].pulse = 2.
        crew[i].effects.started = 2.
    decor.orient(self,0)
    apply_board(game.practice(),true)
    note = ""

func apply_board(board,initial):
    game.apply(board,initial)
    self.board.apply(board,initial)
    # Only the recipient's filtered board may specify persistent effects.
    var states = board.get("avatarEffects",{})
    self_marker = str(states.get(str(maxi(0,link.seat)),""))
    local_crew.effects.set_status(self_marker)
    for i in crew.size():
        var seat = (maxi(0,link.seat)+i+1)%link.capacity
        crew[i].effects.set_status(str(states.get(str(seat),"")) if crew[i].kind>=0 else "")

    atmosphere.snapshot(board,initial)

func receive(msg):
    if not link.connected() or int(msg.revision)<revision: return
    session=msg.get("session",{})
    for key in ["bots","teams","active","waiting"]:
        if session.has(key): session[key]=session[key].map(func(idx):return int(idx))
    received_at=age
    if int(msg.revision)==revision: return
    urged=false
    if prefs.question.visible: prefs.decline()
    var initial = revision<0
    practicing = false
    revision = int(msg.revision)
    live = msg
    if link.seat>=0: link.avatar = int(msg.avatars[link.seat])
    if not replaying:
        present(msg,initial or msg.get("cue","") in ["load","restore","undo"])
    if prefs.busy(): prefs.refresh_live()

func present(msg,initial):
    var viewer=maxi(0,link.seat)
    decor.orient(self,viewer)
    for i in crew.size():
        var id = int(msg.avatars[(viewer+i+1)%link.capacity])
        crew[i].dress(id,i)
    replay_empty = replaying and int(msg.avatars[viewer])<0
    if not link.spectating:
        if not replaying: link.avatar = int(msg.avatars[viewer])
    else:
        if local_crew.is_local:
            local_crew.dress(-1,3)
            local_crew.is_local=false
        local_crew.dress(int(msg.avatars[0]),3)
        if local_crew.kind>=0: local_crew.head.show()
    apply_board(msg.board,initial)
    if not initial and msg.cue=="act":
        gesture(int(msg.actor))
        if not reduced and not looking: shake_left=.16
        if prefs.values.haptics and int(msg.actor)==link.seat: Input.vibrate_handheld(32)
    if not initial and msg.cue=="avatar": gesture(int(msg.actor),true)
    if not replaying:
        var turn=int(session.get("turn",-1))
        if turn>=0 and turn!=last_turn and not initial: atmosphere.react(turn,"turn")
        last_turn=turn
        var winner=int(session.get("winner",-1))
        if winner>=0 and winner!=last_winner and not initial:
            var teams=session.get("teams",[])
            for i in link.capacity:
                if i==winner or (teams.size()==link.capacity and teams[winner]>=0 and teams[i]==teams[winner]):
                    atmosphere.react(i,"win")
        last_winner=winner

func seek(index):
    if not link.connected() or live.is_empty(): return
    replay_want=clampi(index,0,int(session.get("history",0)))
    if not link.send_command({"op":"replay","index":replay_want}): reject(label("History unavailable","無法查閱紀錄"))

func on_replay(msg):
    if live.is_empty() or int(msg.index)!=replay_want or replay_want<0: return
    replaying=true
    replay_index=int(msg.index)
    replay_note=str(msg.get("cue",""))
    present(msg,true)
    prefs.refresh_live()

func to_live():
    replay_want=-1
    if not replaying: return
    replaying=false
    if not live.is_empty(): present(live,true)
    prefs.refresh_live()

func request(move,confirmed=false):
    if link.spectating or replaying or (link.sock and link.seat<0): return
    if link.seat>=0 and session.has("active") and not link.seat in session.active:
        reject(label("This seat cannot act right now.","此座位目前無法行動。"))
        return
    var irreversible=move.get("confirm",false) or move.get("kind","") in settings.get("irreversible",[])
    move=move.duplicate(true)
    move.erase("confirm")
    if not confirmed and prefs.values.confirm and irreversible:
        var action = move.duplicate(true)
        var before = revision
        prefs.confirm(label("This action cannot be undone.","此操作無法復原。"),func():
            if before==revision: request(action,true)
            else: reject(label("Board changed. Choose again.","桌面已變更，請重新選擇。")))
        return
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
    if prefs.values.haptics: Input.vibrate_handheld(32)
    if not reduced and not looking: shake_left=.16

func gesture(actor,social=false):
    if replaying or actor<0 or actor>=link.capacity: return
    atmosphere.action(actor,social)
    var slot = Link.relative_slot(maxi(0,link.seat),actor,link.capacity)
    if slot>=0:
        crew[slot].gesture(social)
    else:
        local_crew.gesture(social)
    if slot<0 and social and not link.spectating:
        notify("You waved at the table")
        if link.seat<0 and not crew.is_empty(): crew[crew.size()/2].gesture(true)

func wave():
    if link.spectating or replaying: return
    if link.seat<0: gesture(0,true)
    else: link.send_command({"op":"wave"})

func notify(message):
    note = message
    until = age+1.8

func reject(message):
    notify(message)
    sfx.cue("deny",Vector3(0,0,38))

func cycle():
    if replaying or (link.sock and link.seat<0): return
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
    wave_button=button(hud,"Wave   W",508,17,101,44,wave)
    desk_button=button(hud,"Controls   F",743,17,137,44,func():prefs.show_page("Play"),0.,0.,true)
    rules_button=button(hud,"Rules   ?",892,17,103,44,func():prefs.show_page("Rules"))
    return_live=button(hud,"Back to live",344,17,153,44,to_live,0.,0.,true)
    return_live.hide()
    exit_look=button(overlay,"Exit view",-76,16,152,42,func():look(false),.5,0.,true)
    exit_look.hide()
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
    if reduced:
        for trail in find_children("MotionTrail","CPUParticles3D",true,false): trail.free()
    atmosphere.apply()
    config.set_value("view","reduced",reduced)
    config.save(PREFS)

func look(enable):
    looking = enable
    look_pitch = -.297
    look_yaw = 0.
    Input.mouse_mode = Input.MOUSE_MODE_CAPTURED if enable else Input.MOUSE_MODE_VISIBLE
    hud.visible = not enable and not hud_hidden
    banner.visible = enable and not hud_hidden
    exit_look.visible = enable and DisplayServer.is_touchscreen_available()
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
    if board.is_inside_tree() and not looking: board.pose()
    if shake_left>0 and not looking and not reduced:
        cam.rotation.x+=float(prefs.values.shake)*.028*shake_left*sin(age*91.)

func _notification(what):
    if looking and what in [NOTIFICATION_APPLICATION_FOCUS_OUT,NOTIFICATION_WM_WINDOW_FOCUS_OUT]:
        look(false)

func _exit_tree():
    if prefs.save_at>0: prefs.persist()
    if looking: Input.mouse_mode = Input.MOUSE_MODE_VISIBLE

func _unhandled_input(e):
    if prefs.handle(e): return
    if options.menu.visible:
        if e is InputEventKey and e.pressed and not e.echo and e.keycode in [int(prefs.bindings.get(KEY_E,KEY_E)),KEY_ESCAPE]: options.toggle()
        return
    if voice.panel.visible:
        if e is InputEventKey and e.pressed and e.keycode==KEY_ESCAPE: voice.toggle()
        return
    if e is InputEventKey and e.pressed and not e.echo and not looking:
        e=prefs.map_event(e)
        if e.keycode==KEY_F:
            prefs.show_page("Play")
            return
        if e.keycode in [KEY_SLASH,KEY_F1]:
            prefs.show_page("Rules")
            return
        if e.keycode==KEY_ESCAPE and replaying:
            to_live()
            return
    if e is InputEventScreenDrag and looking:
        look_yaw -= e.relative.x*.004*prefs.values.sensitivity
        look_pitch -= e.relative.y*.004*prefs.values.sensitivity
        return
    if (replaying or link.spectating) and e is InputEventKey and e.keycode==KEY_B: return
    if not looking and board.handle(e): return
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
        elif not looking and not replaying and not link.spectating and e.button_index==MOUSE_BUTTON_LEFT: game.click(e.position)
        elif not looking and e.button_index==MOUSE_BUTTON_RIGHT: game.select(-1)
    if e is InputEventMouseMotion and looking:
        look_yaw -= e.relative.x*.003*prefs.values.sensitivity
        look_pitch -= e.relative.y*.003*prefs.values.sensitivity

func _process(dt):
    age += dt
    shake_left=maxf(0.,shake_left-dt)
    board.advance(dt)
    if looking:
        look_yaw += dt*1.72*(int(Input.is_key_pressed(KEY_LEFT))-int(Input.is_key_pressed(KEY_RIGHT)))
        look_pitch += dt*1.42*(int(Input.is_key_pressed(KEY_UP))-int(Input.is_key_pressed(KEY_DOWN)))
        look_yaw = wrapf(look_yaw,-PI,PI)
        look_pitch = clampf(look_pitch,-1.48,1.48)
    else:
        view = move_toward(view,float(lean),1. if reduced else dt*2.6)
    pose()
    if not looking and not blocked() and not link.spectating and not replaying and not board.workshop: game.hover(get_viewport().get_mouse_position())
    film.set_shader_parameter("frame_time",0. if reduced else age*24.)
    for i in crew.size():
        crew[i].animate(dt,age,reduced,voice.mix.last_active[i]>Time.get_ticks_msec())
    if not link.spectating and local_crew.kind != link.avatar:
        local_crew.dress(link.avatar,3)
        local_crew.head.hide()
        local_crew.effects.set_status(self_marker)
        var cuffs = ShaderMaterial.new()
        cuffs.shader = preload("res://tabletop/cuffs.gdshader")
        local_crew.actor.find_child("Body*",true,false).material_override = cuffs
    local_crew.visible = not (replaying and replay_empty) and (link.spectating or not looking or absf(look_yaw)<1.24)
    local_crew.animate(dt,age,reduced,voice.mix.sending)
    if not urged and not replaying and not session.get("paused",true) and last_turn>=0 and session.get("remaining",-1)>0 and session.remaining-(age-received_at)<=5.:
        urged=true
        atmosphere.react(last_turn,"urgent")
    cast_button.visible=not replaying and not link.spectating
    wave_button.visible=cast_button.visible
    return_live.visible=replaying
    return_live.text=label("Back to live","回到即時")
    status.text = note if age<until and note!="" else prefs.hint()
    mode.text = prefs.caption()
    cast_button.text = label("Me","我")+"   /   "+Crew.NAMES[link.avatar]+"    "+prefs.key_text(KEY_C)
    sound_button.text = label("SFX   ","音效 ")+(label("Off","關") if sfx.muted else label("On","開"))
    motion_button.text = label("Low FX","低動態") if reduced else label("Full FX","完整動態")
