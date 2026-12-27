extends RefCounted
# All outfit anchors are in the original Blender models' centimetres.
const COATS = {"royal":"3e5eab","emerald":"188568","ruby":"ae3750"}

const SPIRIT = preload("res://tabletop/atmosphere/spirit.gdshader")

static func ball(parent, center, radii, color, metallic=0.):
    var part = MeshInstance3D.new()
    var sphere = SphereMesh.new()
    sphere.radial_segments = 16
    sphere.rings = 8
    sphere.radius = 1.
    sphere.height = 2.
    part.mesh = sphere
    var finish = StandardMaterial3D.new()
    finish.albedo_color = Color(color)
    finish.metallic = metallic
    finish.roughness = .25 if metallic>0 else .84
    part.material_override = finish
    parent.add_child(part)
    part.position = center
    part.scale = radii
    return part

static func outfit(person):
    var look = person.look
    var figure = person.actor
    if not figure: return
    var body = figure.find_child("Body*",true,false)
    # Re-dye only the garment. The original vertex light bake, eyes, scarf,
    # shirt, gold buttons and shader (including the local cuffs) survive.
    if not body.has_meta("undyed"): body.set_meta("undyed",body.mesh)
    var base = body.get_meta("undyed")
    body.mesh = base
    var color = look.get("clothing","original")
    if COATS.has(color):
        var tag = "dyed_"+color
        if not base.has_meta(tag):
            var arrays = base.surface_get_arrays(0)
            var palette = arrays[Mesh.ARRAY_COLOR]
            var hue = Color(COATS[color])
            var cloth = [Color("074f4d"),Color("87262b"),Color("203052")][person.kind]
            for i in palette.size():
                var src = palette[i]
                if src.a>.12 or absf(src.h-cloth.h)>.069: continue
                var shade = src.v/cloth.v
                palette[i] = Color(hue.r*shade,hue.g*shade,hue.b*shade,src.a)
            arrays[Mesh.ARRAY_COLOR] = palette
            var copy = ArrayMesh.new()
            copy.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arrays)
            base.set_meta(tag,copy)
        body.mesh = base.get_meta(tag)
    if is_instance_valid(person.accessory): person.accessory.free()
    var hat = Node3D.new()
    person.accessory = hat
    var accent = look.get("accent",person.style.accent)
    if not accent is String or not Color.html_is_valid(accent): accent = "ffcd79"
    if look.get("accessory","none")=="pin":
        figure.add_child(hat)
        hat.position = Vector3(10,8,11.6)
        ball(hat,Vector3.ZERO,Vector3(2.7,2.7,.85),"f5b747",.57)
        ball(hat,Vector3(0,0,.56),Vector3(2.16,2.16,.58),accent)
        return
    person.head.add_child(hat)
    hat.position = Vector3(0,[43.,47.,51.][person.kind]-21.,0.)
    match look.get("accessory","none"):
        "crown":
            ball(hat,Vector3.ZERO,Vector3(8.4,2.2,8.4),"ffce6b",.49)
            for i in 8:
                var a = i*TAU/8.
                var p = Vector3(7.*sin(a),1.6,7.*cos(a))
                ball(hat,p,Vector3(1.54,3.,1.54),"f5b747",.52)
                ball(hat,p+Vector3.UP*2.8,Vector3.ONE*.97,accent,.31)
        "beret":
            hat.rotation.z = -.18
            ball(hat,Vector3(0,1.,0),Vector3(11.5,3.6,10.6),"283859")
            ball(hat,Vector3.UP*4.7,Vector3(1.76,.98,1.76),accent)

static func ghost(person, yes):
    if not person.actor or person.ghost==yes: return
    person.ghost = yes
    for node in person.actor.find_children("*","MeshInstance3D",true,false):
        if yes:
            node.set_meta("opaque",node.material_override)
            var veil = ShaderMaterial.new()
            veil.shader = SPIRIT
            node.material_override = veil
        elif node.has_meta("opaque"):
            node.material_override = node.get_meta("opaque")
            node.remove_meta("opaque")
