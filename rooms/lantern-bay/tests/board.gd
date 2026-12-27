extends SceneTree
var failed = false
var s
var desk

func _initialize(): call_deferred("run")

func check(ok,tag):
    if not ok:
        failed = true
        push_error("FAIL "+tag)

func action(id,verb):
    for choice in desk.actions:
        if choice.component==id and choice.label==verb:
            desk.activate(choice)
            return
    check(false,"missing action "+id+" "+verb)

func key(code):
    var input = InputEventKey.new()
    input.pressed = true
    input.keycode = code
    s._unhandled_input(input)

func run():
    s = load("res://tabletop/harbor.tscn").instantiate()
    root.add_child(s)
    await process_frame
    s.reduced = true
    desk = s.board
    for shape in ["rectangle","oval","hexagon","round"]:
        for arrangement in ["even","adjacent","opposite","teams"]:
            s.settings.layout.shape = shape
            s.settings.layout.seating = arrangement
            for n in [1,2,5,20]:
                var layout = s.decor
                layout.configure(n,s.settings)
                var points = []
                for i in n:
                    var at = Vector3.BACK.rotated(Vector3.UP,-layout.angle(i))*layout.radius_at(i)
                    for other in points:
                        check(at.distance_to(other)>=s.settings.seatSpacingCm-.01,shape+" seat overlap")
                    points.append(at)
                check(layout.chairs.size()==n,"number of chairs")
    if not failed: print("PASS four shapes, four arrangements, minimum, odd and maximum occupancy")
    s.settings.layout.shape = "oval"
    s.settings.layout.seating = "opposite"
    s.choose_seats(5)
    s.decor.orient(s,3)
    check(is_equal_approx(s.radius_cm,s.decor.radius_at(3)),"guest radius")
    for i in s.crew.size():
        check(s.crew[i].position.is_equal_approx(s.voice.mix.sources[i].position-Vector3.UP*29.),"guest sound placement")
    s.settings.layout.shape = "round"
    s.settings.layout.seating = "even"
    s.choose_seats(4)
    key(KEY_B)
    s.pose()
    check(desk.workshop and not s.game.visible and desk.pads.size()==4,"workshop open")
    for id in desk.items:
        var point = s.cam.unproject_position(desk.items[id].global_position)
        check(desk.hit(point)==id,"inspect "+id)
    var mouse = InputEventMouseButton.new()
    mouse.button_index = MOUSE_BUTTON_LEFT
    mouse.pressed = true
    mouse.position = s.cam.unproject_position(desk.items.deck.global_position)
    s._unhandled_input(mouse)
    check(desk.selected=="deck" and desk.controls.get_child_count()==6,"contextual action bar")
    var before = desk.demo.cards.size()
    desk.controls.get_child(0).pressed.emit()
    check(desk.demo.cards.size()==before-1,"draw")
    action("deck","Deal")
    check(desk.demo.cards.size()==before-5,"deal one to each")
    var personal = ""
    for id in desk.data:
        var row = desk.data[id]
        if row.kind!="card": continue
        if row.seat==0: personal = id
        else: check(not row.has("value") and row.back,"card back")
    action(personal,"Flip")
    check(desk.data[personal].back and not desk.data[personal].has("title"),"flip to hidden")
    action(personal,"Reveal")
    action(personal,"Rearrange")
    action(personal,"Buy")
    check(desk.data[personal].zone=="purchases","buy")
    action(personal,"Discard")
    check(desk.data[personal].zone=="discard","discard")
    action("chest","Open")
    check(desk.items.chest.lid.rotation.x< -1.,"opened chest")
    action("coin","Stack")
    action("coin","Count")
    check(desk.data.tracker.value==10,"stack and count")
    for pair in [["wheel","Spin"],["pawn","Upgrade"],["pawn","Capture"],["tile","Rotate"],["die","Roll"],["die","Tray"],["marker","Pass"]]:
        action(pair[0],pair[1])
    check(desk.data.tile.angle==60. and desk.data.die.zone=="dice" and desk.data.marker.seat==0,"component commands")
    check(desk.flight.paths.is_empty(),"motion disabled")
    if not failed: print("PASS real clicks, card operations, tile, die, chest, marker, score and private faces")
    desk.select(personal)
    for mode in desk.MODES+["spectator","inspect"]:
        desk.camera(mode)
        s.pose()
        check(desk.mode==mode and s.cam.global_transform.is_finite(),"camera "+mode)
    key(KEY_SPACE)
    check(desk.mode=="seated","return to seat")
    s.reduced = false
    action("deck","Shuffle")
    action("die","Roll")
    action("die","Roll")
    action("wheel","Spin")
    check(not desk.flight.paths.is_empty(),"queued animations")
    await create_timer(1.75).timeout
    check(desk.flight.paths.is_empty(),"animations settled")
    action("deck","Deal")
    key(KEY_B)
    check(not desk.workshop and s.game.visible and desk.flight.paths.is_empty(),"practice restored")
    var items = []
    for i in desk.ZONES.size():
        items.append({"id":str(i),"seat":0,"zone":desk.ZONES[i],"kind":"token","value":i})
    desk.apply({"components":items},true)
    for item in desk.items.values(): check(item.position.is_finite(),"zone position")
    var actions = [{"component":"0","label":"Pass","move":{"kind":"pass"}}]
    s.replaying = true
    desk.apply({"components":items,"componentActions":actions},true)
    check(desk.actions.is_empty(),"replay read only")
    s.replaying = false
    s.link.spectating = true
    desk.apply({"components":items,"componentActions":actions},true)
    check(desk.actions.is_empty(),"spectator read only")
    s.link.spectating = false
    await create_timer(.22).timeout
    s.queue_free()
    # Give the dummy audio thread a full mixing cycle after stream shutdown.
    await create_timer(.35).timeout
    await process_frame
    if not failed: print("PASS cameras, interrupted flight, ten zones, replay and spectator isolation")
    quit(1 if failed else 0)
