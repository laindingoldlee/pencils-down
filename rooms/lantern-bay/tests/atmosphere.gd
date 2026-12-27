extends SceneTree
# Uses a local demo only. No device permissions, files or network connections.
var failed = false

func _initialize():
    call_deferred("run")

func check(ok, description):
    if not ok:
        failed = true
        push_error("FAIL "+description)

func run():
    var stage = load("res://tabletop/harbor.tscn").instantiate()
    var buses = AudioServer.bus_count
    root.add_child(stage)
    stage.choose_seats(4)
    stage.settings.effects.strength = 1.
    stage.settings.effects.sparks = true
    stage.settings.effects.speaking = true
    stage.settings.effects.gestures = true
    stage.reduced = false
    stage.settings.audio = {"duck":true,"acoustics":"stone"}
    stage.settings.environment = {"quality":"ultra","theme":"lighthouse","weather":"clear"}
    stage.settings.avatar = {"seats":{"1":{"accessory":"crown","clothing":"royal","height":1.08,
        "personality":"bold","aura":"magic"}}}
    var director = stage.atmosphere
    var audio = stage.sfx
    audio.set_muted(false)
    director.apply()
    var p = stage.crew[0]
    await process_frame
    check(is_equal_approx(p.actor.scale.y,1.08) and p.accessory.get_child_count()>1,"seat decorations")
    check(p.effects.aura and not stage.crew[1].effects.aura,"individual auras")
    for name in p.EMOTES:
        check(director.react(1,name),"emote "+name)
        p.animate(.6 if name=="disconnected" else .3,2.,false,false)
        if name=="eliminated": check(p.ghost,"spirit shader")
        if name=="disconnected": check(p.eyes.scale.y<.2,"sleep pose")
    check(not director.react(1,"unknown") and not director.react(72,"win"),"reject unknowns")
    director.snapshot({"avatarEvents":{"1":"attack"}},false)
    check(p.expression=="attack","filtered board emote")
    director.snapshot({"avatarEvents":{"1":"attack"}},true)
    check(p.expression=="" and director.bursts.active.is_empty(),"no reconnect effects")
    stage.voice.mix.last_active[1] = Time.get_ticks_msec()+300
    director._process(.14)
    p.animate(.12,1.,false,true)
    check(p.tracking and p.mouth.visible and not stage.crew[1].tracking,"speak and look")
    check(audio.lowered,"voice duck enabled")
    audio._process(.2)
    check(audio.duck_gain<.5,"music duck response")
    stage.voice.mix.last_active[1] = 0
    director.follow(stage.game.pieces[3])
    director.action(1,false)
    check(director.target==stage.game.pieces[3],"explicit component focus survives gesture")
    director._process(.1)
    check(stage.crew[1].tracking,"track move")
    for kind in director.bursts.STYLES:
        check(director.play(kind,Vector3.UP*3.),"burst "+kind)
        director.bursts._process(.05)
    for i in 16: director.play("magic",Vector3.UP*3.)
    check(director.bursts.active.size()==12,"effect budget")
    stage.reduced = true
    director._process(.1)
    check(director.bursts.active.is_empty() and not director.play("divine",Vector3.ZERO),"motion off")
    stage.reduced = false
    stage.replaying = true
    director._process(.1)
    check(not director.react(1,"win") and not director.play("magic",Vector3.ZERO),"replay silent")
    stage.replaying = false
    if not failed: print("PASS avatar outfits, all reactions, gaze, bursts, reconnect, replay and motion policy")
    for kind in audio.Foley.MATERIALS:
        audio.cue("roll",Vector3.ZERO,kind)
        check(audio.samples["roll:"+kind].data.size()>4800,"generated "+kind+" contact")
    check(audio.samples["roll:wood"].data!=audio.samples["roll:metal"].data,"material signatures")
    audio.set_level("weather",0.)
    check(AudioServer.is_bus_mute(AudioServer.get_bus_index(audio.CHANNELS.weather)),"channel mute")
    audio.set_muted(true)
    check(not AudioServer.is_bus_mute(AudioServer.get_bus_index(audio.VOICE)),"voice remains independent")
    audio.set_muted(false)
    audio.cue("deny",Vector3.ZERO)
    check(audio.notices.size()>0 and audio.notices.back().bus==audio.CHANNELS.ui,"ui routes")
    var climate = director.climate
    for i in 4:
        stage.settings.environment = {"quality":climate.TIERS[i],"theme":climate.THEMES[i],
            "light":["lanterns","fireplace","candles","sunlight"][i],
            "time":climate.TIMES[i],"weather":["fog","rain","snow","storm"][i]}
        director.apply()
        climate.update(.1)
        check(climate.tier==i and climate.theme==climate.THEMES[i],"quality and dressing "+str(i))
        check((climate.rain!=null)==(i>0),"weather "+str(i))
        check(audio.beds.weather.stream!=null and audio.beds.music.stream==null,"ambient loops, no default music")
    climate.next_strike = 0.
    climate.update(.1)
    check(climate.flash>0.,"storm")
    stage.reduced = true
    climate.update(.2)
    check(climate.flash==0. and not climate.rain.visible,"reduced weather")
    await create_timer(.75).timeout
    stage.queue_free()
    await process_frame
    await create_timer(.35).timeout
    check(buses==AudioServer.bus_count,"bus cleanup")
    if not failed: print("PASS material sound, bus controls, four room themes, quality presets, weather and cleanup")
    quit(1 if failed else 0)
