extends Node3D
# Finite local VFX. One instanced draw per layer, never a physics or rules input.
const STYLES = {
    "fire":["ff662e","ffdf71",.96],
    "ice":["9cddff","d8ffff",.76],
    "electricity":["638eff","f2ffff",.56],
    "magic":["bf84ff","fff498",1.05],
    "nature":["78bd4b","fff0bf",1.32],
    "water":["28aed3","77eeff",.97],
    "darkness":["332340","986899",1.1],
    "divine":["ffb848","fff0ac",1.35],
    "physical":["b78058","e6c088",.73],
    "celebration":["ee3e58","80e3ff",1.62]
}
const CONFETTI = ["ffbd42","fa557d","63ddd0","65a4f8","fff3be","b583f3"]
var active = []
var shapes = {}
var tier = 3
var intensity = 1.
var enabled = true

func configure(preset,motion,strength):
    tier = clampi(preset,0,3)
    enabled = motion and strength>0.
    intensity = clampf(strength,0.,1.5)
    if not enabled: clear()

func clear():
    for burst in active: burst.node.free()
    active.clear()

func shape(kind):
    if shapes.has(kind): return shapes[kind]
    var mesh
    if kind=="ring":
        mesh = TorusMesh.new()
        mesh.inner_radius = .96
        mesh.outer_radius = 1.
        mesh.rings = 48
        mesh.ring_segments = 5
    elif kind in ["water","darkness","nature"]:
        mesh = SphereMesh.new()
        mesh.radius = 1.
        mesh.height = 2.
        mesh.radial_segments = 8
        mesh.rings = 4
    elif kind in ["ice","fire","magic"]:
        mesh = CylinderMesh.new()
        mesh.top_radius = 0.
        mesh.bottom_radius = 1.
        mesh.height = 2.
        mesh.radial_segments = 5
    else: mesh = BoxMesh.new()
    var surface = StandardMaterial3D.new()
    surface.vertex_color_use_as_albedo = true
    surface.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
    surface.cull_mode = BaseMaterial3D.CULL_DISABLED
    mesh.material = surface
    shapes[kind] = mesh
    return mesh

func layer(parent,kind,n):
    var batch = MultiMesh.new()
    batch.transform_format = MultiMesh.TRANSFORM_3D
    batch.use_colors = true
    batch.mesh = shape(kind)
    batch.instance_count = n
    var draw = MultiMeshInstance3D.new()
    draw.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
    draw.multimesh = batch
    parent.add_child(draw)
    return batch

func emit(kind,point):
    if not enabled or not STYLES.has(kind): return false
    while active.size()>=[3,5,8,12][tier]:
        active.pop_front().node.free()
    var source = Node3D.new()
    add_child(source)
    source.global_position = point
    var n = [8,14,22,32][tier]
    if kind=="electricity": n = 18 if tier<=1 else 36
    if kind=="celebration": n *= 2
    var parts = layer(source,kind,n)
    var spec = STYLES[kind]
    var halos = null
    if kind in ["magic","water","divine","ice"]: halos = layer(source,"ring",2)
    for i in n:
        var c = Color(spec[0]).lerp(Color(spec[1]),fmod(float(i)*.617,1.))
        if kind=="celebration": c = Color(CONFETTI[i%CONFETTI.size()])
        parts.set_instance_color(i,c)
    var burst = {"node":source,"time":0.,"name":kind,"parts":parts,"hoops":halos,
        "life":spec[2],"phase":randf()*TAU}
    active.append(burst)
    animate(burst,.001)
    return true

func animate(burst,u):
    var out = burst.parts
    var kind = burst.name
    var eased = 1.-pow(1.-u,3.)
    var fall = smoothstep(0.,1.,u)
    var fade = maxf(.001,smoothstep(0.,.09,u)*(1.-smoothstep(.55,1.,u)))
    if burst.hoops:
        for j in 2:
            var r = 2.+12.*(eased*.77+.2*j)
            var ring = Basis.IDENTITY.scaled(Vector3(r,.63*fade,r))
            var y = .22+j*.2
            if kind in ["divine","magic"]:
                ring = ring.rotated(Vector3.RIGHT,sin(u*TAU+j*PI)*.26)
                y += (3.+j*5.)*eased
            burst.hoops.set_instance_color(j,Color(STYLES[kind][j])*(.72+.28*fade))
            burst.hoops.set_instance_transform(j,Transform3D(ring.scaled(Vector3.ONE*maxf(.001,1.-pow(u,8.))),Vector3.UP*y))
    var last = Vector3.ZERO
    for i in out.instance_count:
        var f = fmod(float(i)*.41421356+.1,1.)
        var a = burst.phase+float(i)*2.399963
        var radial = Vector3(sin(a),0.,cos(a))
        var half = lerpf(.28,1.,f)
        var p = radial*(4.+7.*half)*eased
        var size = Vector3.ONE*.7
        var rotation = Basis(Vector3.UP,a)*Basis(Vector3.RIGHT,u*3.8+f)
        match kind:
            "fire":
                var j = fmod(u+f,1.)
                p = radial*(1.-j)*4.9+Vector3.UP*j*19.
                p.x += 2.*sin(u*7.+f*3.)
                size = Vector3(.84,3.2,.84)*(1.-.76*j)
                rotation = Basis(Vector3.FORWARD,.29*sin(a+u*11.))
            "ice":
                p += Vector3.UP*(1.+9.*half)*sin(PI*u)
                size = Vector3(.82,2.46,.82)*half
            "electricity":
                var k = i%9
                if k==0: last = Vector3.ZERO
                var angle = floori(i/9.)*PI*.59+burst.phase
                var target = Vector3(sin(angle),.42,cos(angle))*(k+1)*1.85
                target += radial*sin(23.*u+f*12.)*1.24
                target.y += sin(a+u*32.)*1.53
                p = (last+target)*.5
                rotation = Basis(Quaternion(Vector3.UP,(target-last).normalized()))
                size = Vector3(.27*fade,last.distance_to(target)+.06,.27*fade)
                last = target
            "magic":
                p = radial.rotated(Vector3.UP,u*4.)*half*12.+Vector3.UP*13.*f*eased
                size = Vector3(.52,1.04,.52)
            "nature":
                p += Vector3.UP*(1.+15.*half)*sin(PI*pow(u,.64))
                p.x += sin(u*TAU+f)*u*3.1
                size = Vector3(.69,.18,1.4)*half
            "water":
                p += Vector3.UP*13.*half*4.*u*(1.-u)
                size = Vector3(.49,.79,.49)*half
                rotation = Basis(Vector3.UP,a)*Basis(Vector3.RIGHT,u*PI)
            "darkness":
                p = radial.rotated(Vector3.UP,-u*3.)*(1.-fall)*9.+Vector3.UP*13.*half*fall
                size = Vector3.ONE*half*1.9
            "divine":
                p = radial*f*9.+Vector3.UP*(8.+eased*9.)*half
                size = Vector3(.18,24.*half,.2)
                rotation = Basis.IDENTITY
            "physical":
                var flight = u*(1.+f*.51)
                var t = minf(flight,1.)
                p += Vector3.UP*half*(5.*4.*t*(1.-t)+absf(sin(PI*3.*flight))*.8)
                size = Vector3(.77,.63,1.2)*half
            "celebration":
                p = radial*(4.+15.*half)*eased+Vector3.UP*(12.+17.*half)*4.*u*(1.-u)
                p.x += sin(u*8.+f*7.)*2.4
                size = Vector3(.91,.18,1.84)
                rotation = rotation.rotated(Vector3.FORWARD,a+u*10.)
        var factor = intensity*(1. if kind=="electricity" else fade)
        out.set_instance_transform(i,Transform3D(rotation*Basis.from_scale(size*factor),p))

func _process(dt):
    for i in range(active.size()-1,-1,-1):
        var burst = active[i]
        burst.time += dt
        if burst.time>=burst.life:
            burst.node.free()
            active.remove_at(i)
        else: animate(burst,burst.time/burst.life)
