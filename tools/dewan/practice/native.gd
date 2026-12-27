extends SceneTree
var failed=false
func _initialize():
    call_deferred("run")
func expect(ok,what):
    if ok: print("PASS ",what)
    else:
        push_error(what)
        failed=true
func run():
    var stage=load("res://games/dewan/table.tscn").instantiate()
    root.add_child(stage)
    await process_frame
    var g=stage.game
    expect(g.models.size()>=23 and g.inks.has("well") and g.inks.has("hull2"),"Blender inventory and fitted boards")
    for count in [2,3,4]:
        stage.choose_seats(count)
        stage.decor.orient(stage,0)
        stage.apply_board(g.practice(),true)
        await process_frame
        expect(g.current.n==count and g.chips.size()==count and g.cells.size()==count*14,"Seats and map size "+str(count))
        for a in [0.,1.]:
            stage.view=a
            stage.pose()
            var pt=g.display.to_global(g.cells[0])
            expect(root.get_visible_rect().has_point(stage.cam.unproject_position(pt)),"Home visible at camera "+str(a))
        stage.reduced=count==2
        expect(g.current.phase=="draft","Private practice draft")
        stage.request(g.current.moves.front())
        expect(g.current.players[0].stories.size()==1 and g.current.turn==0,"Story and bot draft")
        stage.request(g.current.moves.front())
        for i in 5:
            var moves=g.current.moves.filter(func(m):return m.kind=="place")
            if not moves.is_empty():
                stage.request(moves.front())
                break
            stage.request(g.current.moves.front())
        expect(g.current.players[0].camps.size()==2,"Practice camp placement")
        await process_frame
    for mode in [1,2,3,4]:
        g.scenario.select(mode)
        stage.apply_board(g.practice(),true)
        expect(g.current.opts.variant==["base","volcano","downpour","lake","teams"][mode],"Scenario "+str(mode))
    stage.free()
    await create_timer(.35).timeout
    await process_frame
    quit(1 if failed else 0)
