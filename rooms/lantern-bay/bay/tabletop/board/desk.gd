extends Node3D
const Model = preload("res://tabletop/board/models.gd")
const Workshop = preload("res://tabletop/board/workshop.gd")
const ZONES = ["hand","board","resources","purchases","deck","discard","objectives","score","abilities","dice"]
const MODES = ["seated","overhead","personal","opponent","follow","cinematic"]
var room
var pads = []
var items = {}
var flight = preload("res://tabletop/board/flight.gd").new()
var lens = preload("res://tabletop/board/camera.gd").new()
var mode:
    get: return lens.mode
var workshop = false
var demo = Workshop.new()
var actions = []
var selected = ""
var rolling = {}
var controls
var nav_ring
var tooltip
var background
var last_board = {}
var hovered = ""
var dwell = 0.
var target_boxes = {}
var detail_text = ""
var data = {}

func build(stage):
    room = stage
    add_child(flight)
    flight.room = stage
    lens.build(stage,self)
    nav_ring = MeshInstance3D.new()
    var halo = TorusMesh.new()
    halo.inner_radius = .94
    halo.outer_radius = 1.0
    nav_ring.mesh = halo
    nav_ring.material_override = StandardMaterial3D.new()
    nav_ring.material_override.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
    nav_ring.material_override.albedo_color = Color("ffd68c")
    add_child(nav_ring)
    nav_ring.hide()
    controls = room.at(HBoxContainer.new(),room.hud,0,-139,0,41,.5,1.)
    controls.add_theme_constant_override("separation",7)
    controls.resized.connect(func(): controls.position.x=(room.hud.size.x-controls.size.x)*.5)
    tooltip = room.plate(room.hud,0,0,224,36)
    room.txt(tooltip,"",4,0,216,36,15,room.MILK,room.BOLD).text_overrun_behavior = TextServer.OVERRUN_TRIM_ELLIPSIS
    tooltip.hide()
    arrange()

func clear_pieces():
    select("")
    for id in items:
        flight.cancel(id)
        items[id].free()
    items.clear()
    target_boxes.clear()
    data.clear()
    hovered = ""
    tooltip.hide()

func arrange():
    clear_pieces()
    if background: background.free()
    background = Model.new()
    add_child(background)
    background.visible = workshop
    var floor_disc = background.disc(49.,.68,.34,"173439",0,0,96)
    floor_disc.scale.z = .81
    for r in [47.,46.55,46.1]:
        var line = background.disc(r,.03,.66+(47.-r)*.1,"d4a853" if r==46.55 else "235057",0,0,96)
        line.scale.z = .81
    background.type_on("T H E    W A T C H R O O M",2.92,0,.81,-28.,Model.GOLD).font = Model.Serif
    for i in 80:
        var a = i*TAU/80.
        var tick = background.box(.14,.04,1.32 if i%5 else 2.3,44.*sin(a),.8,35.67*cos(a),Model.GOLD)
        tick.rotation.y = a
    for c in [["Deck",-27.,-1.8],["Chest",-10.,-1.8],["Score",9.,-1.8],["Spin",27.,-1.8],
        ["Tile",-27.,21.],["Coin",-14.,21.],["Pawn",0.,21.],["Die",14.,21.],["Pass",27.,21.]]:
        background.type_on(c[0],2.95,c[1],.84,c[2])
    background.scale = Vector3.ONE*room.decor.game_factor
    for pad in pads: pad.free()
    pads.clear()
    var area = room.decor.area_size
    var radius = 69.*room.decor.factor - area.y*.5 - 2.-maxf(0.,area.x-32.)*.2
    for i in room.link.capacity:
        var pad = Model.new()
        add_child(pad)
        pad.mat(area.x,area.y,"%02d"%(i+1))
        pad.rotation.y = -room.decor.angle(i)
        pad.position = Vector3(0,.34,radius).rotated(Vector3.UP,pad.rotation.y)
        pad.hide()
        pads.append(pad)
    lens.subject = null
    lens.select("seated")
    lens.progress = 1.

func apply(view,initial):
    last_board = view
    if workshop and room.link.sock!=null:
        workshop = false
        room.game.show()
        background.hide()
    if workshop:
        if initial: present(demo.reset(room.link.capacity),true)
        return
    present(view,initial)

func toggle():
    if not workshop and (room.link.sock or room.link.spectating or room.replaying):
        room.notify(room.label("Use the workshop in practice.","請於練習模式開啟工作桌。"))
        return
    workshop = not workshop
    room.game.visible = not workshop
    room.game.select(-1)
    background.visible = workshop
    present(demo.reset(room.link.capacity) if workshop else last_board,true)
    camera("overhead" if workshop else "seated")
    room.note = ""

func zone_map(items_by_id):
    var groups = {}
    for seat in pads.size():
        pads[seat].hide()
        groups[seat] = {}
    groups[-1] = {}
    for id in items_by_id:
        var row = items_by_id[id]
        var group = groups[row.seat]
        if row.seat>=0: pads[row.seat].show()
        if not group.has(row.zone): group[row.zone]=[]
        group[row.zone].append(id)
    return groups

func zone_pose(seat,zone,group,index,extent):
    var area = room.decor.area_size
    var order = room.settings.get("layout",{}).get("zones",ZONES).duplicate()
    for k in ZONES:
        if not k in order: order.append(k)
    var used = order.filter(func(k):return group.has(k))
    var count = used.size()
    var columns = mini(count,ceili(sqrt(float(count)*area.x/area.y)))
    var rows = ceili(float(count)/columns)
    var width = (area.x-1.7)/columns
    var depth = (area.y-2.5)/rows
    var spot = used.find(zone)
    var num = group[zone].size()
    var stacked = zone in ["deck","discard","resources","score"]
    var size_cm = minf(1.,minf((width-.6)/extent.x,(depth-.3)/extent.z))
    if not stacked and num>1: size_cm *= .75
    var spacing = 0. if stacked else minf(extent.x*size_cm+.45,(width-extent.x*size_cm)/maxi(1,num-1))
    var x = width*(spot%columns-(columns-1)*.5)+spacing*(index-(num-1)*.5)
    var z = depth*(spot/columns-(rows-1)*.5)-.6
    var y = .32+index*(extent.y*size_cm if stacked else .071)
    return pads[seat].transform*Transform3D(Basis.IDENTITY.scaled(Vector3.ONE*size_cm),Vector3(x,y,z))

func center_pose(row,index,group):
    var n = group[row.zone].size()
    var count = ceili(sqrt(float(n)))
    var sz = 1. if row.has("x") else minf(1.,3.8/count)
    var x = float(row.get("x",(index%count-(count-1)*.5)*8.*sz))
    var z = float(row.get("z",(index/count-(ceili(float(n)/count)-1)*.5)*10.8*sz))
    if workshop:
        x = {-22.:-27.,-10.:-14.,-8.:-10.,7.:9.,10.:14.,22.:27.}.get(x,x)
        z *= 1.4
        sz = 1.54
    var k = Vector2(x,z)
    var y = (.81 if workshop else 1.12)+rolling.get(k,0.)
    rolling[k] = rolling.get(k,0.)+items[row.id].extent.y*sz
    return Transform3D(Basis.IDENTITY.scaled(Vector3.ONE*sz),Vector3(x,y,z)).scaled(Vector3.ONE*room.decor.game_factor)

func present(view,initial):
    if initial: clear_pieces()
    # A temporary reveal can expire while inspection is open.
    if detail_text!="" and room.note==detail_text: room.note = ""
    detail_text = ""
    tooltip.hide()
    actions = view.get("componentActions",[]) if not room.link.spectating and not room.replaying else []
    var rows = {}
    for raw in view.get("components",[]):
        if not raw is Dictionary or not raw.has("id") or not raw.has("kind"): continue
        var row = raw.duplicate()
        row.id = str(raw.id)
        row.seat = int(raw.get("seat",-1))
        if row.seat< -1 or row.seat>=pads.size(): continue
        row.zone = "center" if row.seat<0 else raw.get("zone","board")
        if row.seat>=0 and not row.zone in ZONES: row.zone="board"
        if row.get("back",false):
            for field in ["title","value","color","rules","material","effect"]: row.erase(field)
        rows[row.id] = row
    var groups = zone_map(rows)
    var starts = {}
    for id in items:
        starts[id] = items[id].transform
        if not rows.has(id) or rows[id]!=data[id]:
            flight.cancel(id)
            items[id].free()
            target_boxes.erase(id)
    var fresh = {}
    var stagger = 0.
    rolling.clear()
    for id in rows:
        var row = rows[id]
        var piece = items.get(id)
        var changed = not is_instance_valid(piece)
        if changed:
            piece = Model.new()
            add_child(piece)
            piece.build(row)
        fresh[id] = piece
        items[id] = piece
        var group = groups[row.seat]
        var index = group[row.zone].find(id)
        var dest = center_pose(row,index,group) if row.seat<0 else zone_pose(row.seat,row.zone,group,index,piece.extent)
        dest.basis = dest.basis*Basis(Vector3.UP,deg_to_rad(float(row.get("angle",0.))))
        if initial: piece.transform = dest
        elif changed or target_boxes.get(id)!=dest:
            var cue = str(row.get("cue","move"))
            piece.transform = starts.get(id,starts.get(row.get("from",""),dest))
            flight.show_change(piece,dest,cue,stagger)
            if cue in ["deal","draw"]: stagger = minf(.55,stagger+clampf(room.settings.motion.dealDelay,0.,.25))
            if changed and row.has("cue") and not row.get("back",false): track(piece)
        target_boxes[id] = dest
    items = fresh
    data = rows
    if not items.has(selected): select("")
    elif selected!="": select(selected)

func title_for(id):
    if data[id].get("back",false): return room.label("Face down","蓋牌")
    return str(data[id].get("title",data[id].kind.capitalize())).left(24)

const VERBS = {
    "Roll":"擲骰","Draw":"抽牌","Reveal":"公開","Deal":"發牌","Shuffle":"洗牌","Reset":"重設",
    "Flip":"翻面","Rearrange":"整理","Discard":"棄牌","Buy":"購買","Return":"歸位","Tray":"骰盤",
    "Spin":"旋轉","Open":"打開","Close":"關上","Pass":"傳遞","Rotate":"旋轉","Transform":"變身",
    "Upgrade":"升級","Place":"放置","Move":"移動","Capture":"捕獲","Advance":"前進","Reset score":"歸零",
    "Stack":"堆疊","Count":"計數","Exchange":"交換","Remove":"移除"}
func button(text,fn,featured=false):
    var b = room.button(controls,text,0,0,1,1,fn,0.,0.,featured)
    b.custom_minimum_size = Vector2(maxf(85.,room.BOLD.get_string_size(text,HORIZONTAL_ALIGNMENT_LEFT,-1,16).x+28.),40.)

func select(id):
    for control in controls.get_children():
        controls.remove_child(control)
        control.queue_free()
    selected = id
    if not items.has(id):
        controls.hide()
        return
    controls.show()
    var actions_for_id = actions.filter(func(a):return str(a.component)==id)
    if not actions_for_id.is_empty():
        for a in actions_for_id.slice(0,6):
            button(room.label(a.label,VERBS.get(a.label,a.label)).left(18),func(): activate(a),a==actions_for_id[0])
    button(room.label("Inspect  I","檢視  I"),func(): camera("inspect"))
    button(room.label("Close","關閉"),dismiss)
    controls.reset_size()
    controls.position.x = (room.hud.size.x-controls.size.x)*.5

func dismiss():
    if mode=="inspect": camera(lens.previous)
    if detail_text!="" and room.note==detail_text: room.note = ""
    select("")

func activate(action):
    if room.link.spectating or room.replaying: return
    if mode=="inspect": camera(lens.previous)
    if workshop:
        var move = action.move
        present(demo.action(move.id,move.option),move.option=="Reset")
        room.gesture(0)
    else:
        room.request(action.move)

func hit(pos):
    var cam = room.cam
    var from = cam.project_ray_origin(pos)
    var ray = cam.project_ray_normal(pos)
    var best = INF
    var key = ""
    for id in items:
        var item = items[id]
        var inv = item.global_transform.affine_inverse()
        var size = item.extent
        var box = AABB(Vector3(-.5*size.x,0,-.5*size.z),size)
        var p = box.intersects_ray(inv*from,inv.basis*ray)
        if p==null: continue
        var dist = from.distance_squared_to(item.global_transform*p)
        if dist<best:
            best = dist
            key = id
    return key

func camera(next,seat=-1):
    if next=="inspect" and not items.has(selected):
        var id = hit(room.get_viewport().get_mouse_position())
        if id=="" and not items.is_empty(): id = items.keys()[0]
        if id=="":
            room.notify(room.label("Select a component to inspect.","請先選擇配件。"))
            return
        select(id)
    if next=="follow" and not is_instance_valid(lens.subject):
        if items.has(selected): lens.subject = items[selected]
        elif room.game.has_method("focus_target"): lens.subject = room.game.focus_target()
        if is_instance_valid(lens.subject): lens.target = lens.subject.global_position
    lens.select(next,seat)
    if next=="inspect":
        detail_text = (title_for(selected)+"   "+str(data[selected].get("rules",""))).left(64)
        room.notify(detail_text)

func track(node):
    lens.track(node)
    if room.atmosphere.has_method("follow"): room.atmosphere.follow(node)

func advance(dt):
    lens.advance(dt)
    tooltip.hide()
    nav_ring.hide()
    if room.looking or items.is_empty() or room.blocked() or room.hud_hidden: return
    var pos = room.get_viewport().get_mouse_position()
    var id = hit(pos)
    if id!=hovered:
        hovered = id
        dwell = 0.
    dwell += dt
    var focus = id if id!="" else selected
    if items.has(focus) and mode!="inspect":
        var item = items[focus]
        nav_ring.position = item.position+Vector3.UP*.12
        nav_ring.scale = Vector3(item.extent.x*.68,.6,item.extent.z*.63)*item.scale.x
        nav_ring.rotation.y = item.rotation.y
        nav_ring.show()
    if id!="" and id!=selected and mode!="inspect" and dwell>.2 and room.prefs.values.get("tooltips",true):
        tooltip.show()
        tooltip.get_child(0).text = title_for(id)
        tooltip.position = (pos+Vector2(36.,-74.)).clamp(Vector2(10.,75.),room.hud.size-Vector2(235.,147.))

func pose():
    lens.pose()

func handle(e):
    if e is InputEventKey and e.pressed and not e.echo:
        if e.keycode>=KEY_1 and e.keycode<=KEY_6:
            camera(MODES[e.keycode-KEY_1])
            return true
        match e.keycode:
            KEY_B: toggle()
            KEY_I: camera("inspect")
            KEY_BRACKETLEFT,KEY_BRACKETRIGHT:
                camera("opponent",posmod(lens.seat+(1 if e.keycode==KEY_BRACKETRIGHT else -1),room.link.capacity))
            KEY_MINUS,KEY_KP_SUBTRACT: lens.magnify(.9)
            KEY_EQUAL,KEY_PLUS,KEY_KP_ADD: lens.magnify(1./.9)
            KEY_SPACE:
                if mode=="seated": return false
                camera("seated")
            KEY_ESCAPE:
                if selected!="": dismiss()
                elif mode!="seated": camera("seated")
                else: return false
            _: return false
        return true
    if e is InputEventMouseButton and e.pressed:
        match e.button_index:
            MOUSE_BUTTON_WHEEL_UP: lens.magnify(1./.9)
            MOUSE_BUTTON_WHEEL_DOWN: lens.magnify(.9)
            MOUSE_BUTTON_RIGHT:
                if selected=="": return false
                dismiss()
            MOUSE_BUTTON_LEFT:
                var id = hit(e.position)
                if id=="":
                    if selected!="": dismiss()
                    return workshop
                select(id)
                room.sfx.cue("pick",items[id].global_position,items[id].material_name)
                if e.double_click or (room.prefs.values.get("autoEnlarge",false) and data[id].kind=="card"):
                    camera("inspect")
                elif mode=="inspect": camera("inspect")
            _: return false
        return true
    return false
