extends SceneTree
func _initialize():
    call_deferred("run")
func shot(key):
    for i in 3: await RenderingServer.frame_post_draw
    root.get_texture().get_image().save_png(OS.get_environment("LANTERN_SHOTS")+"/"+key+".png")
func run():
    var s=load("res://tabletop/harbor.tscn").instantiate()
    root.add_child(s)
    s.reduced=false
    await shot("table")
    for page in ["Play","Host","Sound","Rules"]:
        s.prefs.show_page(page)
        await shot(page.to_lower())
    s.prefs.values.language="zh_TW"
    s.prefs.translate_hud()
    s.prefs.show_page("Access")
    await shot("access")
    s.prefs.values.language="en"
    s.prefs.translate_hud()
    s.prefs.close()
    s.reduced=true
    s.board.toggle()
    s.board.select("deck")
    await shot("workshop")
    s.board.toggle()
    s.reduced=false
    s.settings.environment.merge({"time":"midnight","weather":"snow","theme":"tavern","light":"fireplace"},true)
    s.settings.avatar.merge({"accessory":"beret","clothing":"royal"},true)
    s.atmosphere.apply()
    await shot("snow")
    s.settings.environment.merge({"time":"morning","weather":"clear","theme":"tea","light":"sunlight"},true)
    s.settings.avatar.merge({"accessory":"pin","clothing":"emerald"},true)
    s.settings.layout.shape="rectangle"
    s.choose_seats(6)
    s.atmosphere.apply()
    await shot("morning")
    s.queue_free()
    await create_timer(.35).timeout
    quit()
