extends Node3D
# Preserve the public BUS/VOICE names for the original demo and voice mixer.
const BUS = &"Table SFX"
const VOICE = &"Table Voice"
const CHANNELS = {
    "pieces":BUS,"voice":VOICE,"music":&"Table Music","ambience":&"Table Air",
    "weather":&"Table Weather","avatars":&"Table Cast","ui":&"Table UI",
    "announcements":&"Table Notices"
}
const LEVELS = {"pieces":1.,"voice":1.,"music":.6,"ambience":.35,
    "weather":.5,"avatars":.7,"ui":.8,"announcements":.8}
const Foley = preload("res://tabletop/atmosphere/foley.gd")
const CONTACT = ["pick","land","deny","roll","flip","slide","shuffle","impact","rustle"]
const ACOUSTICS = {"dry":[0.,0.],"wood":[.31,.09],"stone":[.62,.19],"hall":[.79,.23]}
const SPATIAL = ["pieces","avatars","ambience","weather"]
var voices = []
var samples = {}
var beds = {}
var muted = false
var at = 0
var owned = []
var levels = LEVELS.duplicate()
var reverb = {}
var duck = true
var duck_gain = 1.
var lowered = false
var streams = {}
var old_buses = {}
var background = {}
var scratch = RandomNumberGenerator.new()
var notices = []

func _ready():
    for channel in CHANNELS:
        var group = CHANNELS[channel]
        var index = AudioServer.get_bus_index(group)
        if index < 0:
            AudioServer.add_bus()
            index = AudioServer.bus_count-1
            AudioServer.set_bus_name(index, group)
            owned.append(group)
        else:
            old_buses[group] = [AudioServer.get_bus_volume_db(index),AudioServer.is_bus_mute(index)]
        if channel in SPATIAL:
            var echo = AudioEffectReverb.new()
            echo.damping = .68
            echo.dry = 1.
            echo.wet = 0.
            reverb[channel] = echo
            AudioServer.add_bus_effect(index,echo)
        set_level(channel,LEVELS[channel])
    for i in 12:
        var p = AudioStreamPlayer3D.new()
        p.bus = BUS
        p.unit_size = 106
        p.max_db = -4.
        p.attenuation_filter_db = -1.
        add_child(p)
        voices.append(p)
    for channel in ["ambience","weather","music"]:
        var player = AudioStreamPlayer.new()
        player.bus = CHANNELS[channel]
        player.volume_db = -10. if channel=="music" else -4.
        add_child(player)
        beds[channel] = player
    for kind in ["pick","land","deny"]:
        var path = "res://tabletop/sounds/"+kind+".wav"
        samples[kind+":wood"] = load(path) if ResourceLoader.exists(path) else Foley.contact(kind,"wood")

func set_level(channel,value):
    if not CHANNELS.has(channel): return
    levels[channel] = clampf(value,0.,1.)
    update_bus(channel)

func update_bus(channel):
    var index = AudioServer.get_bus_index(CHANNELS[channel])
    if index<0: return
    var gain = levels[channel]*levels[channel]
    if channel=="music": gain *= duck_gain
    AudioServer.set_bus_volume_db(index,linear_to_db(maxf(.0001,gain)))
    var silent = muted and channel not in ["music","voice"]
    AudioServer.set_bus_mute(index,silent or gain<=0.)

func configure(options, environment):
    for channel in CHANNELS:
        set_level(channel,options.get(channel,LEVELS[channel]))
    duck = options.get("duck",true)
    var size = ACOUSTICS.get(options.get("acoustics","wood"),ACOUSTICS.wood)
    for echo in reverb.values():
        echo.room_size = size[0]
        echo.wet = size[1]
    # Only local, game-authored profiles can choose a packaged stream.
    streams = options.get("streams",{})
    var weather = environment.get("weather","clear")
    var ambience = "space" if environment.get("theme")=="space" else "surf"
    if environment.get("light")=="fireplace": ambience = "fireplace"
    bed("ambience",ambience)
    bed("weather",weather if weather in ["rain","storm","snow","fog"] else "")
    bed("music","")

func packaged(path):
    if not path is String or not path.begins_with("res://") or ".." in path: return null
    if not path.get_extension().to_lower() in ["wav","ogg","mp3"]: return null
    if not ResourceLoader.exists(path): return null
    var stream = load(path)
    return stream if stream is AudioStream else null

func bed(channel,kind):
    var p = beds[channel]
    var path = streams.get(channel,"")
    var tag = [kind,path]
    if background.get(channel)==tag: return
    background[channel] = tag
    p.stop()
    p.stream = packaged(path)
    if not p.stream and kind!="":
        if not samples.has(kind): samples[kind] = Foley.air_bed(kind)
        p.stream = samples[kind]
    if p.stream: p.play()

func dialogue(active):
    lowered = active

func _process(delta):
    var spoken = lowered
    for p in notices:
        if p.playing and p.bus==CHANNELS.announcements: spoken = true
    var target = .36 if duck and spoken else 1.
    if not is_equal_approx(duck_gain,target):
        duck_gain = move_toward(duck_gain,target,delta*(7. if spoken else 1.36))
        update_bus("music")

func set_muted(enabled):
    muted = enabled
    for channel in CHANNELS: update_bus(channel)

func cue(kind,pos,material="wood",channel="pieces"):
    if muted or channel not in ["pieces","avatars","weather","ui","announcements"]: return
    if kind=="deny" and channel=="pieces": channel = "ui"
    if kind=="thunder":
        if not samples.has(kind): samples[kind] = Foley.air_bed(kind)
        output(samples[kind],pos,"weather",-6.)
        return
    if not kind in CONTACT: return
    if not Foley.MATERIALS.has(material): material = "wood"
    var key = kind+":"+material
    var sample = packaged(streams.get(key,""))
    if not sample:
        if not samples.has(key): samples[key] = Foley.contact(kind,material)
        sample = samples[key]
    output(sample,pos,channel,-4. if kind=="land" else -8.)

func output(stream,pos,channel,db):
    if channel in ["ui","announcements"]:
        var clip = notices.filter(func(x): return not x.playing)
        var p = clip.front() if not clip.is_empty() else null
        if not p:
            if notices.size()>=4: return
            p = AudioStreamPlayer.new()
            add_child(p)
            notices.append(p)
        p.bus = CHANNELS[channel]
        p.stream = stream
        p.volume_db = db
        p.play()
        return
    at = (at+1)%voices.size()
    var p = voices[at]
    p.bus = CHANNELS[channel]
    p.global_position = pos
    p.stream = stream
    p.pitch_scale = scratch.randf_range(.957,1.047)
    p.volume_db = db
    p.play()

func announce(name):
    if muted: return
    var clip = packaged(streams.get("notice:"+name,""))
    if clip: output(clip,Vector3.ZERO,"announcements",-4.)

func _exit_tree():
    for p in voices+notices+beds.values(): p.stop()
    for channel in reverb:
        var id = AudioServer.get_bus_index(CHANNELS[channel])
        if id<0: continue
        for i in AudioServer.get_bus_effect_count(id):
            if AudioServer.get_bus_effect(id,i)==reverb[channel]:
                AudioServer.remove_bus_effect(id,i)
                break
    for group in old_buses:
        var id = AudioServer.get_bus_index(group)
        if id<0: continue
        AudioServer.set_bus_volume_db(id,old_buses[group][0])
        AudioServer.set_bus_mute(id,old_buses[group][1])
    for bus in owned:
        var index = AudioServer.get_bus_index(bus)
        if index > 0: AudioServer.remove_bus(index)
