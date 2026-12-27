extends SceneTree
func _initialize():
    call_deferred("run")
func capture(label):
    for i in 3: await RenderingServer.frame_post_draw
    root.get_texture().get_image().save_png(OS.get_environment("LANTERN_SHOTS")+"/"+label+".png")
func run():
    var stage = load("res://tabletop/harbor.tscn").instantiate()
    root.add_child(stage)
    await capture("seated")
    stage.hud.hide()
    await capture("room")
    stage.game.select(0)
    await capture("selected")
    stage.game.select(-1)
    stage.view = 1.
    stage.lean = true
    await capture("board")
    stage.looking = true
    stage.look_pitch = -.02
    stage.look_yaw = PI
    await capture("reverse")
    stage.look_yaw = 1.35
    await capture("side")
    stage.set_process(false)
    stage.cam.position=Vector3(-53,13,54)
    stage.cam.look_at(stage.game.port(7)+Vector3.UP*4.)
    stage.cam.fov=36.
    stage.film.set_shader_parameter("far_focus",62.)
    await capture("detail")
    quit()
