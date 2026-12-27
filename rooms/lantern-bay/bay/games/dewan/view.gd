extends Node3D
# Native renderer for a source checkout, sharing the same packed Blender assets as the browser.
const GAME_ID = "dewan"
const TITLE = "Dewan"
const COLORS = [2,1,0,3]
const PEG = [-5.32,-3.816,-2.32,-.686,.976,2.625,4.277,5.82]
const ANGLE = [0,48,90,48,90,48,90,0]
const HEIGHT = {"H":.302,"W":.209,"M":.322,"B":.302,"G":.29,"D":.256,"V":.299,"L":.365}
const TERRAIN = {"H":"Home","W":"Water","M":"Mountain","B":"Badlands","G":"Forest","D":"Desert","V":"Volcano","L":"Lava"}
var room
var project = ProjectSettings.globalize_path("res://").path_join("../../..").simplify_path()
var art = project.path_join("games/dewan/public/art")
var bridge = project.path_join("rooms/lantern-bay/tabletop/games/dewan/practice.cjs")
var local_file = OS.get_user_data_dir().path_join("dewan-local-"+str(OS.get_process_id())+".json")
var library = Node3D.new()
var display = Node3D.new()
var sheets = {}
var models = {}
var inks = {}
var cells = []
var scale_hex = 4.
var current = {}
var titles = {}
var panel = PanelContainer.new()
var status = Label.new()
var list = OptionButton.new()
var submit = Button.new()
var restart = Button.new()
var scenario = OptionButton.new()
var n = 3
var chips = []
var journey

func gltf(path, zipped):
    var bytes = FileAccess.get_file_as_bytes(art.path_join(path))
    if zipped: bytes = bytes.decompress_dynamic(96*1024*1024,FileAccess.COMPRESSION_GZIP)
    var doc = GLTFDocument.new()
    var data = GLTFState.new()
    if doc.append_from_buffer(bytes,"",data)!=OK: return null
    return doc.generate_scene(data)

func texture_mat(key):
    if not inks.has(key):
        var mat = StandardMaterial3D.new()
        var image = Image.load_from_file(art.path_join(key+".webp"))
        image.generate_mipmaps()
        mat.albedo_texture = ImageTexture.create_from_image(image)
        mat.texture_filter = BaseMaterial3D.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS_ANISOTROPIC
        mat.cull_mode = BaseMaterial3D.CULL_DISABLED
        inks[key] = mat
    return inks[key]

func inventory(pack):
    var source = gltf(pack+".bin",true)
    library.add_child(source)
    for mesh in source.get_children():
        var key = mesh.name.get_slice("_",0)
        if pack=="boards": mesh.position = Vector3(34-17*int(key.right(1)),0,-25)
        if not models.has(key): models[key]=[]
        models[key].append(mesh)
        if not mesh is MeshInstance3D: continue
        for k in mesh.mesh.get_surface_count():
            var mat = mesh.mesh.surface_get_material(k)
            var tag = mat.resource_name
            if tag in ["well","R","C","P","A"] or tag.begins_with("hull"):
                mesh.set_surface_override_material(k,texture_mat(tag))
            else:
                mat.vertex_color_use_as_albedo = true
                mat.cull_mode = BaseMaterial3D.CULL_DISABLED
                if tag in ["card0","story0"]: mat.albedo_color = Color("dac7a7")
                if tag.contains("ilver") or tag.contains("brass"): mat.metallic=.4

func build(stage):
    room=stage
    add_child(display)
    add_child(library)
    library.hide()
    var catalog = JSON.parse_string(FileAccess.get_file_as_string(project.path_join("games/dewan/pieces.json")))
    for tile in catalog.stories: titles[tile.id]=tile
    for pack in ["world","boards","card","story"]: inventory(pack)
    var lodge = gltf("riverwatch.glb",false)
    if lodge:
        room.decor.set_root.hide()
        room.decor.add_child(lodge)
        lodge.name="Riverwatch"
        for lamp in room.decor.lamps: lamp[0].hide()
    var layer=CanvasLayer.new()
    add_child(layer)
    layer.add_child(panel)
    panel.position=Vector2(18,88)
    var style=StyleBoxFlat.new()
    style.bg_color=Color("0e2826ef")
    style.set_content_margin_all(12)
    style.set_corner_radius_all(9)
    panel.add_theme_stylebox_override("panel",style)
    var col=VBoxContainer.new()
    panel.add_child(col)
    col.custom_minimum_size=Vector2(262,0)
    status.add_theme_color_override("font_color",Color("ffd685"))
    status.add_theme_font_size_override("font_size",15)
    col.add_child(status)
    col.add_child(list)
    list.fit_to_longest_item=false
    col.add_child(submit)
    submit.pressed.connect(commit)
    col.add_child(scenario)
    for k in ["Base game","Volcano","Downpour","Lake Villages","Teams · 4 seats"]: scenario.add_item(k)
    col.add_child(restart)
    restart.pressed.connect(func(): room.apply_board(practice(),true))
    var hide_button=Button.new()
    hide_button.text="▤"
    hide_button.position=Vector2(18,48)
    hide_button.pressed.connect(func(): col.visible=not col.visible;panel.reset_size())
    layer.add_child(hide_button)
    set_process(true)

func _process(_dt):
    panel.visible=not room.blocked() and not room.looking and not room.board.workshop
    if room.decor.has_node("Riverwatch"):
        room.decor.get_node("Riverwatch").scale=Vector3.ONE*100.*room.decor.factor*69./85.
    display.scale=Vector3.ONE*.91
    submit.disabled=list.selected<0 or room.replaying or room.link.spectating

func resize_table(count):
    n=count
    scenario.set_item_disabled(4,n!=4)
    if n!=4 and scenario.selected==4: scenario.select(0)

func local(command,arg):
    var out=[]
    var mode=["base","volcano","downpour","lake","teams"][scenario.selected]
    var code=OS.execute("node",[bridge,local_file,command,str(arg),mode],out,true)
    if code!=0 or out.is_empty():
        push_error("Install Node and open Dewan from a Pencils Down source checkout.")
        return {}
    return JSON.parse_string(out[0])

func practice():
    return local("begin",n)

func local_action(move):
    var i=current.moves.find(move)
    if i<0: return {}
    var next=local("act",i)
    return {"actor":0,"board":next} if next.has("players") else {}

func commit():
    if list.selected>=0 and list.selected<current.moves.size():
        room.request(current.moves[list.selected])

func instance(key,point,angle,size_value,face="",tile=-1):
    var group=Node3D.new()
    display.add_child(group)
    group.position=point
    group.rotation.y=angle
    group.scale=Vector3.ONE*size_value
    for src in models[key]:
        if tile>=0:
            var tag=src.name.get_slice("_",1)
            var skip=false
            for j in tag:
                if j.is_valid_int():
                    var c=current.cells[7*tile+int(j)]
                    if c.base!=c.t: skip=true
            if skip: continue
        var obj=src.duplicate()
        group.add_child(obj)
        if face!="":
            for k in obj.mesh.get_surface_count():
                var name_tag=obj.mesh.surface_get_material(k).resource_name
                if name_tag==key+"2": obj.set_surface_override_material(k,texture_mat(face))
                if name_tag==key+"1": obj.set_surface_override_material(k,texture_mat("compass" if key=="card" else "reverse"))
    return group

func seat(i,x,y,z):
    return Vector3(x*2.69,y*2.69,62.8+z*2.69).rotated(Vector3.UP,-room.decor.angle(i))

func action_label(m):
    match m.kind:
        "story":
            if m.k<0: return room.label("Blind story","盲抽故事")
            var t=titles[m.id]
            return "%s   %s pt   %s F" % [t.name,int(t.points),int(t.fire)]
        "take": return room.label("Take pair ","拿牌 ")+str(1+int(m.k))+" – "+str(2+int(m.k))
        "place":
            var dest=current.cells[m.path.back()]
            return "%s → %s   %s   ×%s" % [current.cells[m.path.front()].id,dest.id,TERRAIN[dest.t],m.path.size()]
        "event": return room.label("Cover ","覆蓋 ")+current.cells[m.k].id
        "store","fish":
            var card=current.players[current.me].hand[m.k]
            return m.kind.capitalize()+"  "+card+(" → "+card[m.end] if m.kind=="store" else "")
        _: return m.kind.capitalize()

func apply(board,initial):
    if not board.has("players"): return
    var previous=current
    current=board
    if journey: journey.kill()
    for item in display.get_children(): item.free()
    cells.clear()
    chips.clear()
    var bounds=Rect2(Vector2.ZERO,Vector2.ZERO)
    for c in board.cells:
        var v=Vector2(sqrt(3.)*c.x,c.y)
        bounds=bounds.expand(v)
        cells.append(v)
    scale_hex=minf(4.18,minf(62./(bounds.size.x+2.5),67./(bounds.size.y+2.5)))
    for i in cells.size():
        var v=(cells[i]-bounds.get_center())*scale_hex
        var c=board.cells[i]
        cells[i]=Vector3(v.x,HEIGHT[c.t]*scale_hex+.06,v.y)
        if c.t!=c.base: instance("Flood" if c.t=="W" else "Lava",Vector3(v.x,.04,v.y),-board.tiles[i/7].rotation*PI/3.,scale_hex*.966)
        for j in int(c.berries): instance("Fruit",cells[i]+Vector3(-1+j*1.3,.6,1.4),0,.65*scale_hex)
    for k in board.tiles.size():
        var t=board.tiles[k]
        var pt=cells[7*k]
        instance(t.id,Vector3(pt.x,.03,pt.z),-t.rotation*PI/3.,scale_hex,"",k)
    for i in board.players.size():
        var p=board.players[i]
        var a=-room.decor.angle(i)
        var code=str(COLORS[i])
        instance("tray"+code,seat(i,0,0,0),a,2.69)
        for k in range(p.camps.size()-1,8):
            instance("Camp"+code,seat(i,PEG[k],.256,2.239-(.111 if k==7 else 0.)),a+deg_to_rad(ANGLE[k]),2.596)
        for k in p.camps.size():
            var at=p.camps[k]
            var camp=instance("Camp"+code,cells[at],a+.12,scale_hex*.698)
            chips.append(camp)
            if not initial and not room.reduced and previous.has("players") and previous.players[i].camps.size()==k and k>0:
                var path=[p.camps[0],at]
                if board.last and board.last.kind=="place" and board.last.i==i: path=board.last.path
                camp.position=seat(i,PEG[k-1],.256,2.239)
                journey=camp.create_tween()
                journey.tween_property(camp,"position",camp.position+Vector3.UP*6.,.14).set_trans(Tween.TRANS_SINE)
                for node in path: journey.tween_property(camp,"position",cells[node]+Vector3.UP*4.,.68/path.size())
                journey.tween_property(camp,"position",cells[at],.16).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_IN)
                journey.tween_callback(room.sfx.cue.bind("land",display.to_global(cells[at])))
        for k in p.stories.size():
            var t=p.stories[k]
            var paper=instance("story",seat(i,-4.965+3.31*k,.259,-1.079 if t.done else -.517),a,2.69,t.id)
            if not initial and not room.reduced and t.done and k<previous.players[i].stories.size() and not previous.players[i].stories[k].done:
                var target=paper.position
                paper.position=seat(i,-4.965+3.31*k,.259,-.517)
                paper.create_tween().tween_property(paper,"position",target,.36).set_trans(Tween.TRANS_SINE)
        for s in p.stored: instance("card",seat(i,PEG[2+int(s.slot)*2],.059,3.232),a+(0. if s.end else PI),2.69,"TC-"+s.card)
        var count=mini(10,int(p.count))
        for j in count:
            var known=p.has("hand")
            var card=instance("card",seat(i,(j-(count-1)*.5)*minf(1.76,13./count),.08+.022*j,5.45),a,2.15,"TC-"+p.hand[j] if known else "compass")
            if not known: card.rotation.z=PI
    for j in board.row.size(): instance("card",Vector3(38,.1,(j-3)*5.92),-PI/2.,3.32,"TC-"+board.row[j])
    for j in board.market.size(): instance("story",Vector3(-38,.1,(j-2.5)*7.61),PI/2.,2.4,board.market[j])
    list.clear()
    for m in board.moves: list.add_item(action_label(m))
    status.text=room.label("Round ","回合 ")+str(int(board.round))+"  ·  "+board.phase.capitalize()
    if board.turn>=0: status.text+="  ·  "+room.label("Seat ","座位 ")+str(int(board.turn)+1)
    if board.get("waiting",false): status.text=room.label("Waiting for seats","等待玩家入座")
    for score in board.scores:
        var text=PackedStringArray()
        for i in score.seats: text.append(str(int(i)+1))
        status.text+="\n"+" + ".join(text)+"    "+str(int(score.total))+" pt     "+str(int(score.fire))+" ♨"
    if board.me>=0: status.text+="\n"+"  ".join(board.players[board.me].hand).substr(0,35)
    restart.visible=not room.link.sock
    scenario.visible=restart.visible
    restart.text=room.label("New practice","重新練習")
    submit.text=room.label("Play selected move","確認行動")
    list.visible=not board.moves.is_empty()
    submit.visible=list.visible
    panel.reset_size()

func select(k):
    if k<0 and list.item_count: list.select(0)

func focus_target():
    return chips.front() if not chips.is_empty() else null

func hint():
    return room.label("Choose a move, then confirm.","選取行動後確認。")

func hover(_pos):
    pass

func click(pos):
    if not current.has("moves"): return
    var hit=Plane(Vector3.UP,display.to_global(Vector3.UP).y).intersects_ray(room.cam.project_ray_origin(pos),room.cam.project_ray_normal(pos))
    if hit==null: return
    var point=display.to_local(hit)
    var distance=scale_hex*1.22
    for j in current.moves.size():
        var m=current.moves[j]
        var target=null
        if m.kind=="place": target=cells[m.path.back()]
        elif m.kind=="event": target=cells[m.k]
        elif m.kind=="take": target=Vector3(38,.1,(m.k-2.5)*5.92)
        elif m.kind=="story": target=Vector3(-38,.1,(m.k-2.5)*7.61)
        if target and target.distance_to(point)<distance:
            distance=target.distance_to(point)
            list.select(j)
