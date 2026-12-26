extends SceneTree
const Link=preload("res://tabletop/link.gd")
var failed=false
var s
var peer
var watcher
var watch_view={}
var other_view={}
func _initialize():
    call_deferred("run")
func check(ok,text):
    if ok: print("PASS ",text)
    else:
        failed=true
        push_error("FAIL "+text)
func settle(seconds=.16):
    await create_timer(seconds).timeout
func run():
    s=load("res://tabletop/harbor.tscn").instantiate()
    root.add_child(s)
    await process_frame
    s.reduced=true
    var ui=s.prefs
    for language in ["zh_TW","en"]:
        ui.values.language=language
        ui.translate_hud()
        for key in ui.NAV:
            ui.show_page(key)
            await process_frame
            check(ui.line>80 and ui.content.get_child_count()>1,"menu "+key+" "+language)
        ui.close()
    ui.show_page("Rules")
    var query=ui.content.get_child(0)
    query.text_changed.emit("practice")
    check(ui.content.get_child_count()>2,"search rulebook")
    ui.close()
    ui.tutorial()
    var board=s.board
    board.select("deck")
    await settle(.06)
    board.activate({"move":{"id":"deck","option":"Draw"}})
    await settle(.06)
    board.activate({"move":{"id":"die","option":"Roll"}})
    await settle(.06)
    board.select("die")
    board.camera("inspect")
    await settle(.06)
    check(ui.guide==4,"guided practice follows four real actions")
    board.toggle()
    s.settings.layout.shape="oval"
    ui.page_fn.reset_layout()
    ui.show_page("Host")
    var choices=ui.content.find_children("*","OptionButton",true,false)
    choices[0].item_selected.emit(2)
    check(s.link.options.mode=="simultaneous","host option changes admission")
    ui.close()
    s.link.options.merge({"mode":"realtime","teams":2,"spectators":true,"expansions":["cargo"]},true)
    var panel=s.voice
    panel.nick.text="Keeper"
    panel.connect_room(true)
    await settle(.35)
    check(s.link.seat==0 and s.link.private_key.length()==43 and s.board.items.has("deck"),"host, key and shared deck")
    if s.link.seat!=0:
        print(s.link.state)
        quit(1)
        return
    check(s.settings.layout.shape=="round","shared layout enforced online")
    var code=s.link.invite
    var key=s.link.private_key
    peer=Link.new()
    root.add_child(peer)
    peer.snapshot.connect(func(msg):other_view=msg)
    peer.open("Visitor",code)
    await settle()
    watcher=Link.new()
    root.add_child(watcher)
    watcher.watch_requested=true
    watcher.snapshot.connect(func(msg):watch_view=msg)
    watcher.open("Observer",code)
    await settle()
    check(peer.seat==1 and watcher.spectating and not watcher.send_command({"op":"wave"}),"watching without a player seat")
    s.request({"kind":"draw"})
    check(ui.question.visible,"confirm an irreversible move")
    ui.decline()
    check(not ui.busy() and not s.board.items.has("cargo-0"),"cancel a draw")
    s.request({"kind":"draw"})
    ui.accept()
    await settle()
    check(s.board.items.has("cargo-0") and not s.session.canUndo,"private draw locks undo")
    if not s.board.items.has("cargo-0") or watch_view.is_empty():
        print(s.note)
        quit(1)
        return
    var hidden=s.board.data["cargo-0"].title
    check(not hidden in JSON.stringify(other_view) and not hidden in JSON.stringify(watch_view),"card hidden from guest and observer")
    s.link.send_command({"op":"save"})
    await settle()
    check(s.session.checkpoint and s.session.persistent,"durable checkpoint")
    var checkpoint=s.session.history
    var old=s.game.berths.duplicate()
    s.request({"kind":"sail","ship":0,"to":0})
    await settle()
    check(s.game.berths!=old and s.session.canUndo,"safe move")
    s.seek(int(checkpoint))
    await settle()
    check(s.replaying and s.game.berths==old and not hidden in JSON.stringify(s.board.data),"public replay hides even own hand")
    s.to_live()
    check(not s.replaying and s.game.berths!=old and s.board.data["cargo-0"].title==hidden,"return to private live view")
    s.link.send_command({"op":"load"})
    await settle()
    check(s.game.berths==old,"restore from dashboard")
    s.link.send_command({"op":"channel","team":true})
    await settle()
    check(s.link.team_voice,"team voice setting acknowledged")
    for menu in ["Play","Timeline","Host","Sound"]:
        ui.show_page(menu)
        await process_frame
        ui.close()
    s.link.leave()
    await settle()
    s.link.open("Keeper",code)
    await settle()
    check(s.link.seat==0 and s.link.private_key==key and s.board.items.has("cargo-0"),"automatic seat restoration")
    s.link.leave()
    await settle()
    panel.nick.text="Audience"
    panel.code.text=code
    panel.connect_room(false,true)
    await settle()
    check(s.link.spectating and s.board.mode=="spectator" and not s.voice.mix.armed and not hidden in JSON.stringify(s.board.data),"real spectator camera and privacy")
    s.link.leave()
    peer.leave()
    watcher.leave()
    await settle()
    check(s.settings.layout.shape=="oval","custom practice layout restored")
    check(s.practicing and s.local_crew.is_local and s.local_crew.head.visible==false and s.board.items.is_empty(),"practice recovered after watching")
    s.queue_free()
    await process_frame
    await settle(.35)
    quit(1 if failed else 0)
