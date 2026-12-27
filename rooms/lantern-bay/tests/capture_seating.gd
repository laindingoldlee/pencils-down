extends SceneTree
func _initialize():
    call_deferred("run")

func capture(label):
    for i in 3: await RenderingServer.frame_post_draw
    root.get_texture().get_image().save_png(OS.get_environment("LANTERN_SHOTS")+"/"+label+".png")

func run():
    var stage = load("res://tabletop/harbor.tscn").instantiate()
    root.add_child(stage)
    stage.choose_seats(8)
    await capture("eight")
    stage.options.toggle()
    await capture("options")
    stage.options.toggle()
    stage.hud.hide()
    stage.crew[3].effects.set_status("winner")
    stage.preview_reaction()
    stage.set_process(false)
    stage.crew[3].animate(.39,1.,false,false)
    await capture("reaction")
    stage.set_process(true)
    stage.choose_seats(20)
    stage.hud.show()
    await capture("twenty")
    stage.voice.toggle()
    await capture("voice")
    stage.voice.toggle()
    stage.lean = true
    stage.view = 1.
    await capture("large-board")
    stage.choose_seats(2)
    stage.lean = false
    stage.view = 0.
    await capture("two")
    quit()
