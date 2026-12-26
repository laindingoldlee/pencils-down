extends SceneTree
const Link = preload("res://tabletop/link.gd")
const Codec = preload("res://voice/adpcm.gd")
var peers = []
var states = [{},{},{},{}]
var heard = []
var stage
var failed = false

func _initialize():
    call_deferred("run")

func check(ok, label):
    if ok: print("PASS ",label)
    else:
        failed = true
        push_error("FAIL "+label)

func clicked(point):
    var mouse = InputEventMouseButton.new()
    mouse.position = stage.cam.unproject_position(stage.game.to_global(point))
    mouse.pressed = true
    mouse.button_index = MOUSE_BUTTON_LEFT
    stage._unhandled_input(mouse)

func run():
    stage = load("res://tabletop/harbor.tscn").instantiate()
    root.add_child(stage)
    stage.reduced = false
    await process_frame
    var g = stage.game
    for t in [0.,1.]:
        stage.view = t
        stage.pose()
        for k in 12:
            var pos = stage.cam.unproject_position(g.port(k))
            check(g.pick(pos)==k and root.get_visible_rect().has_point(pos),"project port %d view %d"%[k,t])
    clicked(g.port(4))
    clicked(g.port(5))
    check(g.berths[1]==5 and stage.crew[0].pulse<.05,"practice move and gesture")
    stage.request({"kind":"sail","ship":1,"to":2})
    await create_timer(.59).timeout
    check(g.motion.paths.is_empty() and g.pieces[1].position==g.port(2),"rapid move cancels earlier flight")
    stage.reduced = true
    stage.request({"kind":"sail","ship":2,"to":3})
    check(g.pieces[2].position==g.port(3),"reduced motion lands immediately")
    stage.sfx.set_muted(true)
    check(AudioServer.is_bus_mute(AudioServer.get_bus_index(stage.sfx.BUS)) and not AudioServer.is_bus_mute(AudioServer.get_bus_index(stage.sfx.VOICE)),"independent sound buses")
    stage.sfx.set_muted(false)
    stage.look(true)
    stage.look_yaw = 1.25
    await process_frame
    await process_frame
    check(is_equal_approx(stage.voice.mix.listener.rotation.y,1.25),"voice listener rotates")
    stage.look(false)
    check(stage.voice.mix.listener.position==Vector3(0,36,79),"fixed seat listener")
    for i in 4:
        var p = stage.link if i==1 else Link.new()
        if i!=1: root.add_child(p)
        peers.append(p)
        p.avatar = i%3
        p.snapshot.connect(func(msg):states[i]=msg)
        p.received.connect(func(slot,_frame):heard.append([i,slot]))
        p.open("Guest"+str(i),"" if i==0 else peers[0].invite)
        for j in 200:
            await create_timer(.01).timeout
            if not states[i].is_empty() or not p.sock: break
        check(p.seat==i,"seat "+str(i)+" "+p.state)
        if p.seat!=i:
            quit(1)
            return
    await create_timer(.14).timeout
    check(stage.revision==4 and stage.crew[0].kind==2 and stage.crew[1].kind==0 and stage.crew[2].kind==0,"relative avatars")
    check(not stage.voice.mix.armed and not stage.voice.mix.active,"listen only")
    check(g.to_global(g.port(9)).z>33.,"seat one sees west at bottom")
    peers[2].send_command({"op":"avatar","avatar":1})
    await create_timer(.1).timeout
    check(stage.crew[0].kind==1 and states[3].avatars[2]==1,"shared character choice")
    peers[2].send_command({"op":"wave"})
    await create_timer(.1).timeout
    check(stage.crew[0].wave and stage.crew[0].pulse<.5,"shared wave")
    stage.reduced = false
    clicked(g.port(4))
    clicked(g.port(0))
    await create_timer(.14).timeout
    check(stage.local_crew.pulse<.45 and g.berths[1]==0 and states[3].board.berths[1]==0,"click through relay and back")
    var pcm = PackedVector2Array()
    pcm.resize(960)
    var packet = Codec.new().encode(pcm)
    for p in peers: p.publish(packet)
    await create_timer(.2).timeout
    check(heard.size()==12,"four silent senders and three listeners each")
    for i in 4:
        for j in 3: check(heard.has([i,j]),"voice %d at %d"%[i,j])
    peers[2].leave()
    await create_timer(.15).timeout
    check(stage.crew[0].kind==-1 and stage.link.names[0]=="","empty chair on leave")
    for p in peers: p.leave()
    await create_timer(.12).timeout
    check(stage.revision==-1 and g.berths==[1,4,7,10],"clean return to practice")
    stage.queue_free()
    await create_timer(.35).timeout
    await process_frame
    check(AudioServer.get_bus_index(&"Table SFX")==-1,"audio cleanup")
    quit(1 if failed else 0)
