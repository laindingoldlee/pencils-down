extends Node3D
# Example adapter. All berth indices and ship IDs stay in server coordinates.
const GAME_ID = "harbor"
const TITLE = "Lantern Bay"
const COLORS = ["Coral","Gold","Blue","Jade"]
const Crew = preload("res://tabletop/crew.gd")
var room
var pieces = []
var symbols = []
var legal_mask = -1
var berths = []
var chosen = -1
var felt = ShaderMaterial.new()
var motion = preload("res://tabletop/motion.gd").new()
var ring
var pulse
var port_count = 12
var unit = 1.

func build(stage):
    room = stage
    motion.room = room
    add_child(motion)
    var disk = MeshInstance3D.new()
    disk.mesh = CylinderMesh.new()
    disk.mesh.top_radius = 49.
    disk.mesh.bottom_radius = 49.65
    disk.mesh.radial_segments = 144
    disk.mesh.height = 1.
    disk.position.y = .5
    felt.shader = preload("res://tabletop/velvet.gdshader")
    disk.material_override = felt
    add_child(disk)
    ring = MeshInstance3D.new()
    ring.mesh = TorusMesh.new()
    ring.mesh.inner_radius = 6.02
    ring.mesh.outer_radius = 6.32
    ring.mesh.rings = 64
    ring.material_override = StandardMaterial3D.new()
    ring.material_override.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
    ring.material_override.albedo_color = Color("ffdc8a")
    ring.hide()
    add_child(ring)

func resize_table(n):
    if pulse: pulse.kill()
    ring.hide()
    for piece in pieces:
        motion.cancel(piece)
        piece.free()
    pieces.clear()
    symbols.clear()
    berths.clear()
    chosen = -1
    port_count = maxi(12,n+4)
    unit = 12./port_count
    felt.set_shader_parameter("port_count",port_count)
    felt.set_shader_parameter("hover",-1)
    felt.set_shader_parameter("ships",n)
    motion.duration = room.settings.pieceSeconds
    if room.board.is_inside_tree(): motion.duration /= room.prefs.values.get("speed",1.)
    motion.lift = room.settings.liftCm
    for i in n:
        var piece = Crew.model("boat"+str(i%4))
        piece.rotation.y = [.44,-.56,-.46,.51][i%4]
        piece.scale = Vector3.ONE*1.42*unit
        pieces.append(piece)
        add_child(piece)
        var number = Label3D.new()
        number.text = str(i+1)
        number.font = room.BOLD
        number.font_size = 46
        number.outline_size = 14
        number.outline_modulate = Color("071b24")
        number.modulate = Color("fff0cf")
        number.billboard = BaseMaterial3D.BILLBOARD_ENABLED
        number.render_priority = 126
        number.outline_render_priority = 125
        number.position = Vector3.UP*10.
        number.pixel_size = .074*clampf(port_count/19.,.66,1.)
        piece.add_child(number)
        symbols.append(number)
        number.visible = n>4 or room.prefs.values.get("colorblind",false)


func focus_target():
    return pieces[chosen if chosen>=0 else maxi(0,room.link.seat)] if not pieces.is_empty() else null

func _process(_dt):
    var labeled = pieces.size()>4 or room.prefs.values.get("colorblind",false)
    for symbol in symbols: symbol.visible = labeled
    felt.set_shader_parameter("destinations",legal_mask if room.prefs.values.get("legal",true) else 0)
    var positions = PackedVector3Array()
    for piece in pieces: positions.append(piece.position)
    positions.resize(20)
    felt.set_shader_parameter("hull",positions)

func practice():
    var start = []
    for i in pieces.size():
        start.append(floori((i+.5)*port_count/pieces.size()))
    return {"berths":start}

func port(k):
    return Vector3(34*sin(k*TAU/port_count),1.04,-34*cos(k*TAU/port_count))

func ship_name(index):
    if pieces.size()>4 or room.prefs.values.get("colorblind",false):
        return room.label("Ship ","船隻 ")+str(index+1)
    return room.label(COLORS[index],["珊瑚色","金色","藍色","翡翠色"][index])

func hint():
    if chosen>=0: return ship_name(chosen)+room.label("     /     Choose an open brass ring","     /     選擇空泊位")
    if room.link.seat>=0 and (pieces.size()>4 or room.prefs.values.get("colorblind",false)):
        return room.label("Select ship %d, then an open ring","先選第 %d 艘船，再選擇空泊位")%[1+room.link.seat]
    if room.link.seat>=0: return room.label("Select your %s ship, then an open ring","先選你的%s船，再選擇空泊位")%ship_name(room.link.seat).to_lower()
    return room.label("Select a ship, then choose an open brass ring","先選一艘船，再選擇空泊位")

func apply(board,initial):
    legal_mask = 0 if room.link.connected() or board.has("legalBerths") else -1
    for spot in board.get("legalBerths",[]):
        if int(spot)>=0 and int(spot)<port_count: legal_mask |= 1<<int(spot)
    var mask = 0
    for i in pieces.size():
        var dest = int(board.berths[i])
        mask |= 1<<dest
        if initial or int(berths[i])!=dest:
            var target = port(dest)
            var land = func(): land_at(target)
            if not initial:
                motion.duration = room.settings.pieceSeconds/room.prefs.values.get("speed",1.)
                room.board.track(pieces[i])
            motion.travel(pieces[i],target,not initial and not room.reduced,land)
            if not initial and room.reduced: room.sfx.cue("land",to_global(target))
    berths.assign(board.berths.map(func(n):return int(n)))
    felt.set_shader_parameter("occupied",mask)
    var own = berths[room.link.seat] if room.link.seat>=0 else -1
    felt.set_shader_parameter("own",own)
    if initial:
        if pulse: pulse.kill()
        ring.hide()
    select(-1)

func land_at(target):
    room.sfx.cue("land",to_global(target))
    if pulse: pulse.kill()
    ring.position = target+Vector3.UP*.16
    ring.show()
    ring.scale = Vector3.ONE*.58*unit
    pulse = create_tween()
    pulse.tween_property(ring,"scale",Vector3.ONE*1.24*unit,.23).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_OUT)
    pulse.tween_callback(ring.hide)

func select(ship):
    chosen = ship
    felt.set_shader_parameter("selected",-1 if ship<0 else berths[ship])

func pick(pos):
    var origin = room.cam.project_ray_origin(pos)
    var ray = room.cam.project_ray_normal(pos)
    var world = Plane(Vector3.UP,to_global(port(0)).y).intersects_ray(origin,ray)
    if world != null:
        var hit = to_local(world)
        # Snap to the nearest anchor even in the small gap outside a ring.
        var nearest = -1
        var best = 9.15*unit
        for k in port_count:
            var dist = port(k).distance_to(hit)
            if dist<best:
                nearest = k
                best = dist
        if nearest>=0: return nearest
    for i in pieces.size():
        var center = pieces[i].global_position+Vector3.UP*4.3*unit*room.decor.game_factor
        if room.cam.is_position_behind(center): continue
        var delta = center-origin
        if (delta-ray*delta.dot(ray)).length()<5.6*unit*room.decor.game_factor: return berths[i]
    return -1

func hover(pos):
    felt.set_shader_parameter("hover",pick(pos))

func click(pos):
    var k = pick(pos)
    if k < 0:
        select(-1)
        return
    var id = berths.find(k)
    if id>=0:
        if room.link.seat>=0 and id!=room.link.seat:
            room.reject(room.label("Choose %s.","請選擇%s。")%ship_name(room.link.seat))
            return
        select(id if chosen!=id else -1)
        room.sfx.cue("pick",to_global(port(k)))
    elif chosen>=0:
        room.request({"kind":"sail","ship":chosen,"to":k})
    else: room.reject(room.label("Select a ship first.","請先選船。"))

func local_action(move):
    if move.kind!="sail" or not move.ship in range(pieces.size()) or not move.to in range(port_count) or move.to in berths:
        return {}
    var next = berths.duplicate()
    next[move.ship] = move.to
    return {"actor":move.ship,"board":{"berths":next}}
