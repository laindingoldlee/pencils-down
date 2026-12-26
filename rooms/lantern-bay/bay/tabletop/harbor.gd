extends Node3D
# Example adapter. All berth indices and ship IDs stay in server coordinates.
const GAME_ID = "harbor"
const TITLE = "Lantern Bay"
const COLORS = ["Coral","Gold","Blue","Jade"]
const Crew = preload("res://tabletop/crew.gd")
var room
var pieces = []
var berths = []
var chosen = -1
var felt = ShaderMaterial.new()
var motion = preload("res://tabletop/motion.gd").new()
var ring
var pulse

func build(stage):
    room = stage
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
    for i in 4:
        var piece = Crew.model("boat"+str(i))
        piece.rotation.y = [.44,-.56,-.46,.51][i]
        piece.scale = Vector3.ONE*1.42
        pieces.append(piece)
        add_child(piece)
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

func _process(_dt):
    var positions = PackedVector3Array()
    for piece in pieces: positions.append(piece.position)
    felt.set_shader_parameter("hull",positions)

func practice():
    return {"berths":[1,4,7,10]}

func port(k):
    return Vector3(34*sin(k*TAU/12),1.04,-34*cos(k*TAU/12))

func hint():
    if chosen>=0: return COLORS[chosen]+"     /     Choose an open brass ring"
    if room.link.seat>=0: return "Select your "+COLORS[room.link.seat].to_lower()+" ship, then an open ring"
    return "Select a ship, then choose an open brass ring"

func apply(board,initial):
    var mask = 0
    for i in 4:
        var dest = int(board.berths[i])
        mask |= 1<<dest
        if initial or int(berths[i])!=dest:
            var target = port(dest)
            var land = func(): land_at(target)
            motion.travel(pieces[i],target,not initial and not room.reduced,land)
            if not initial and room.reduced: room.sfx.cue("land",to_global(target))
    berths.assign(board.berths.map(func(n):return int(n)))
    felt.set_shader_parameter("occupied",mask)
    if initial:
        if pulse: pulse.kill()
        ring.hide()
    select(-1)

func land_at(target):
    room.sfx.cue("land",to_global(target))
    if pulse: pulse.kill()
    ring.position = target+Vector3.UP*.16
    ring.show()
    ring.scale = Vector3.ONE*.58
    pulse = create_tween()
    pulse.tween_property(ring,"scale",Vector3.ONE*1.24,.23).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_OUT)
    pulse.tween_callback(ring.hide)

func select(ship):
    chosen = ship
    felt.set_shader_parameter("selected",-1 if ship<0 else berths[ship])

func pick(pos):
    var origin = room.cam.project_ray_origin(pos)
    var ray = room.cam.project_ray_normal(pos)
    var world = Plane(Vector3.UP,1.04).intersects_ray(origin,ray)
    if world != null:
        var hit = to_local(world)
        for k in 12:
            if port(k).distance_to(hit)<7.9: return k
    for i in 4:
        var center = pieces[i].global_position+Vector3.UP*4.3
        if room.cam.is_position_behind(center): continue
        var delta = center-origin
        if (delta-ray*delta.dot(ray)).length()<5.6: return berths[i]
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
            room.reject("Choose the "+COLORS[room.link.seat].to_lower()+" ship.")
            return
        select(id if chosen!=id else -1)
        room.sfx.cue("pick",to_global(port(k)))
    elif chosen>=0:
        room.request({"kind":"sail","ship":chosen,"to":k})
    else: room.reject("Select a ship first.")

func local_action(move):
    if move.kind!="sail" or not move.ship in range(4) or not move.to in range(12) or move.to in berths:
        return {}
    var next = berths.duplicate()
    next[move.ship] = move.to
    return {"actor":move.ship,"board":{"berths":next}}
