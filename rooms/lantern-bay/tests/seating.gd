extends SceneTree
const Link = preload("res://tabletop/link.gd")
var stage
var failed = false
var paths = {}
var moves = {}
var peers = []

func _initialize():
    call_deferred("run")

func check(ok, label):
    if not ok:
        failed = true
        push_error("FAIL "+label)

func layout(n):
    var g = stage.game
    var voice = stage.voice
    check(stage.crew.size()==n-1 and stage.decor.chairs.size()==n,"chair count %d"%n)
    check(voice.mix.sources.size()==n-1 and voice.toggles.size()==n-1,"audio and controls %d"%n)
    check(g.berths.size()==n and g.pieces.size()==n and g.port_count>=n+4,"pieces %d"%n)
    var taken = {}
    for i in n:
        check(stage.decor.chairs[i].get_child_count()>0,"chair geometry")
        check(not taken.has(g.berths[i]),"distinct starts")
        taken[g.berths[i]]=true
        if i>0:
            var person = stage.crew[i-1]
            check(person.position.is_equal_approx(voice.mix.sources[i-1].position-Vector3.UP*29.),"voice at head")
            var prev = stage.local_crew if i==1 else stage.crew[i-2]
            check(prev.position.distance_to(person.position)>=stage.settings.seatSpacingCm,"arm room")
    for v in [0.,1.]:
        stage.view = v
        stage.pose()
        for k in g.port_count:
            var pos = stage.cam.unproject_position(g.to_global(g.port(k)))
            check(g.pick(pos)==k and root.get_visible_rect().has_point(pos),"target %d, count %d, lean %d"%[k,n,v])
    stage.view = 0.
    stage.pose()

func routing(listener,slot,packet):
    var sender = packet[4]
    check(sender==packet[0] and slot==posmod(sender-listener,20)-1 and sender!=listener,"route")
    paths[Vector2i(sender,listener)] = true

func run():
    stage = load("res://tabletop/harbor.tscn").instantiate()
    root.add_child(stage)
    await process_frame
    stage.reduced = true
    var g = stage.game
    for invalid in [0,21,3.5]:
        check(not stage.choose_seats(invalid),"invalid count")
    for n in range(1,21):
        check(stage.choose_seats(n),"select %d"%n)
        layout(n)
        for dest in g.port_count:
            if not dest in g.berths:
                stage.request({"kind":"sail","ship":n-1,"to":dest})
                check(g.berths[n-1]==dest and g.motion.paths.is_empty(),"reduced motion")
                break
    if not failed: print("PASS all 20 layouts, both views, selection, spacing, moves and voice positions")
    stage.choose_seats(6)
    var link = stage.link
    var mix = stage.voice.mix
    for i in 20:
        var p = link if i==19 else Link.new()
        if p!=link: root.add_child(p)
        if i==0: p.requested_seats = 20
        p.avatar = i%3
        p.received.connect(func(slot,packet):routing(i,slot,packet))
        p.snapshot.connect(func(msg):
            if msg.cue=="act": moves[i]=int(msg.board.berths[19]))
        p.open("Seat"+str(i),"" if i==0 else peers[0].invite)
        peers.append(p)
        for j in 100:
            await create_timer(.02).timeout
            if p.seat>=0 or not p.sock: break
        check(p.seat==i and p.capacity==20,"join %d "%i+p.state)
        if failed:
            quit(1)
            return
    await create_timer(.2).timeout
    layout(20)
    check(not stage.choose_seats(4) and stage.options.count.disabled,"capacity locked")
    check(stage.revision==20 and link.names.size()==19,"joined full roster")
    for i in 19:
        check(link.names[i]=="Seat"+str(i) and stage.crew[i].kind==i%3,"canonical avatar "+str(i))
    for i in 20:
        var packet = PackedByteArray()
        packet.resize(164)
        packet[0]=101
        packet[4]=i
        peers[i].publish(packet)
    await create_timer(.4).timeout
    check(paths.size()==380,"each voice to 19 others, got %d"%paths.size())
    stage.voice.toggles[18].pressed.emit()
    check(mix.mute[18] and mix.mute.count(true)==1,"individual mute")
    if not failed: print("PASS 20 clients, 380 distinct voice paths and final seat mute")
    for dest in g.port_count:
        if dest in g.berths: continue
        g.click(stage.cam.unproject_position(g.to_global(g.port(g.berths[19]))))
        g.click(stage.cam.unproject_position(g.to_global(g.port(dest))))
        await create_timer(.25).timeout
        check(moves.size()==20 and moves.values().count(dest)==20,"seat 20 shared action")
        break
    stage.apply_board({"berths":g.berths.duplicate(),"avatarEffects":{"0":"shield","18":"winner","19":"turn","3":"unknown"}},false)
    var last = stage.crew.back()
    check(stage.self_marker=="turn" and stage.crew[0].effects.status=="shield" and last.effects.status=="winner" and stage.crew[3].effects.status=="","seat-relative effects")
    stage.settings.effects.sparks = true
    stage.settings.effects.strength = 1.
    stage.settings.effects.speaking = true
    last.gesture(true)
    last.animate(.25,1.,false,true)
    check(last.effects.marker.visible and last.effects.sparks[0].visible and last.effects.hand_light.visible,"reaction visible")
    last.animate(.05,1.,true,true)
    check(not last.effects.sparks[0].visible and last.effects.marker.visible and last.hand.position==last.rest,"reduced motion")
    stage.settings.effects.speaking = false
    stage.settings.effects.sparks = false
    last.animate(.05,1.,false,true)
    check(not last.effects.hand_light.visible and not last.effects.sparks[0].visible,"custom effects")
    peers[18].leave()
    await create_timer(.15).timeout
    check(last.kind==-1 and link.names[18]=="" and not mix.mute[18],"last guest leaves cleanly")
    peers[18].open("New player",peers[0].invite)
    await create_timer(.25).timeout
    check(peers[18].seat==18 and link.names[18]=="New player" and last.effects.status=="","rejoin without old effects")
    for p in peers: p.leave()
    await create_timer(.1).timeout
    check(stage.practicing and link.capacity==6 and not stage.options.count.disabled,"previous size restored")
    layout(6)
    stage.queue_free()
    await create_timer(.35).timeout
    await process_frame
    if not failed: print("PASS final seat move, per-seat reactions, reduced motion, guest replacement and practice reset")
    quit(1 if failed else 0)
