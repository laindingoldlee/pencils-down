extends RefCounted
# Offline, deterministic nonmusical contact and environmental noise models.
# Values are dominant resonance in Hz, decay per second, air/noise fraction.
const MATERIALS = {
    "wood":[237.,39.,.22], "paper":[425.,68.,.94], "card":[471.,66.,.87],
    "metal":[1073.,17.,.09], "stone":[174.,49.,.26], "glass":[1697.,14.,.07],
    "felt":[138.,62.,.84], "dice":[537.,69.,.21], "cloth":[116.,55.,.9],
    "ceramic":[825.,29.,.14]
}
const RATE = 24000

static func clip(buf,rate,looped=false):
    var sample = AudioStreamWAV.new()
    sample.format = AudioStreamWAV.FORMAT_16_BITS
    sample.mix_rate = rate
    sample.data = buf
    if looped:
        sample.loop_mode = AudioStreamWAV.LOOP_FORWARD
        sample.loop_end = buf.size()/2
    return sample

static func contact(kind, material):
    var m = MATERIALS.get(material,MATERIALS.wood)
    var rng = RandomNumberGenerator.new()
    rng.seed = hash(material+kind)
    var base = m[0]*{"pick":1.76,"deny":.45,"flip":1.32,"impact":.76}.get(kind,1.)
    var scrape = kind in ["slide","shuffle","flip","rustle"]
    var repeats = {"roll":4,"shuffle":6,"flip":2}.get(kind,1)
    var span = .063 if repeats==4 else .048
    var n = int(RATE*(.32+(repeats-1)*span))
    var buf = PackedByteArray()
    buf.resize(2*n)
    var air = 0.
    var noise = .96 if scrape else m[2]
    for i in n:
        var t = float(i)/RATE
        var index = mini(repeats-1,floori(t/span))
        var age = t-span*index
        var snap = rng.randf_range(-1.,1.)
        air = lerpf(air,snap,.34 if scrape else .23)
        var a = TAU*base*age*(1.+index*.078)
        var tap = sin(a)+.34*sin(2.64*a)+.17*sin(4.22*a)
        var rub = (air+.2*snap)*(.67+.33*sin(87.*t))
        var s = lerpf(tap,rub*2.,noise)*exp(-age*(15. if scrape else m[1]))
        s += .31*snap*exp(-age*377.)
        s *= minf(1.,age*2900.)*pow(.84,index)*minf(1.,(n-i)/190.)
        if index<repeats-1: s *= minf(1.,(span-age)*1240.)
        buf.encode_s16(2*i,int(clampf(s,-1.,1.)*15000.))
    return clip(buf,RATE)

static func air_bed(kind):
    var rate = 12000
    var n = rate*(3 if kind=="thunder" else 6)
    var rng = RandomNumberGenerator.new()
    rng.seed = hash(kind)
    var buf = PackedByteArray()
    buf.resize(n*2)
    var low = 0.
    var mid = 0.
    var drop = 0.
    for i in n:
        var t = float(i)/rate
        var noise = rng.randf_range(-1.,1.)
        low += (noise-low)*.014
        mid += (noise-mid)*.15
        drop *= .957
        if rng.randf()<.006: drop = rng.randf_range(.1,.9)
        var s = low*(.41+.22*sin(t*TAU/3.))+.07*mid
        match kind:
            "rain": s = .12*mid+.07*low+noise*(.033+.23*drop)
            "storm": s = .16*mid+.38*low+noise*(.044+.29*drop)
            "snow","fog": s = low*.23
            "thunder": s = low*4.5*exp(-1.44*t)*(.8+.22*sin(31.*t))
            "fireplace": s = mid*.16+low*.29+noise*drop*drop*.51
            "space": s = low*.24+.013*mid
        s *= smoothstep(0.,.04,t)*smoothstep(0.,.04,float(n-i)/rate)
        buf.encode_s16(2*i,int(clampf(s,-1.,1.)*25000.))
    return clip(buf,rate,kind!="thunder")
