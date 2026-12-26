extends Node3D
# Short nonmusical effects. Use rendered mono 24 kHz WAVs when supplied.
const BUS = &"Table SFX"
const VOICE = &"Table Voice"
const RATE = 24000
var voices = []
var samples = {}
var muted = false
var at = 0
var owned = []

func _ready():
    for group in [BUS, VOICE]:
        if AudioServer.get_bus_index(group) < 0:
            AudioServer.add_bus()
            AudioServer.set_bus_name(AudioServer.bus_count-1, group)
            owned.append(group)
    for i in 6:
        var p = AudioStreamPlayer3D.new()
        p.bus = BUS
        p.unit_size = 106
        p.max_db = -4.
        p.attenuation_filter_db = -1.
        add_child(p)
        voices.append(p)
    for kind in ["pick","land","deny"]:
        var path = "res://tabletop/sounds/"+kind+".wav"
        samples[kind] = load(path) if ResourceLoader.exists(path) else foley(kind)

func foley(kind):
    var sample = AudioStreamWAV.new()
    sample.format = AudioStreamWAV.FORMAT_16_BITS
    sample.mix_rate = RATE
    var rng = RandomNumberGenerator.new()
    rng.seed = 385
    var buf = PackedByteArray()
    var n = int(RATE*.18)
    buf.resize(2*n)
    var air = 0.
    var base = {"land":235., "pick":645., "deny":118.}[kind]
    for i in n:
        var t = float(i)/RATE
        var snap = rng.randf_range(-1.,1.)
        air = lerpf(air,snap,.21)
        var tap = sin(TAU*base*t)*exp(-t*39.)+.34*sin(2.64*TAU*base*t)*exp(-t*61.)
        var s = (air*exp(-t*32.)+snap*.47*exp(-t*245.)+tap*.42)*minf(1.,t*2900.)
        buf.encode_s16(2*i,int(clampf(s,-1.,1.)*15800.))
    sample.data = buf
    return sample

func cue(kind,pos):
    if muted: return
    at = (at+1)%voices.size()
    var p = voices[at]
    p.position = pos
    p.stream = samples[kind]
    p.pitch_scale = randf_range(.961,1.043)
    p.volume_db = -4. if kind=="land" else -9.
    p.play()

func set_muted(enabled):
    muted = enabled
    AudioServer.set_bus_mute(AudioServer.get_bus_index(BUS),muted)

func _exit_tree():
    for bus in owned:
        var index = AudioServer.get_bus_index(bus)
        if index > 0: AudioServer.remove_bus(index)
