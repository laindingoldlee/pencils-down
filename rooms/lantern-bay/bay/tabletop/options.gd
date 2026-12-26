extends Node
var room
var menu
var count
var explanation
var strength
var buttons = {}
var toggle_button
var demo_button

func build(stage):
    room = stage
    toggle_button = room.button(room.hud,"Table   E",620,17,111,44,toggle)
    menu = room.plate(room.overlay,0,0,0,0,0.,0.,"04111a91","00000000",0)
    menu.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
    menu.mouse_filter = Control.MOUSE_FILTER_STOP
    menu.hide()
    menu.gui_input.connect(func(e):
        if e is InputEventMouseButton and e.pressed: toggle())
    var box = room.plate(menu,-273,-252,546,504,.5,.5,"10232dfc","cca562a0",20)
    box.mouse_filter = Control.MOUSE_FILTER_STOP
    room.txt(box,"Table settings",27,15,340,45,27,room.MILK,room.SERIF,0)
    room.button(box,"Done",408,19,109,39,toggle,0.,0.,true)
    room.txt(box,"Seats",29,75,173,34,19,room.MILK,room.BOLD,0)
    count = room.at(OptionButton.new(),box,336,72,180,40,0.,0.,true)
    count.add_theme_font_override("font",room.BOLD)
    count.add_theme_font_size_override("font_size",17)
    count.add_theme_stylebox_override("normal",room.style("0a1c26","4a6568",8))
    for n in range(room.link.min_seats,room.link.max_seats+1):
        count.add_item("  Solo" if n==1 else "  %d players"%n,n)
    count.item_selected.connect(func(idx):
        room.choose_seats(count.get_item_id(idx))
        update())
    explanation = room.txt(box,"",29,116,489,32,15,"bfd2cf",room.SANS,0)
    room.plate(box,29,159,486,1,0.,0.,"ffffff33","00000000",0)
    room.txt(box,"AVATAR REACTIONS",29,170,330,36,14,room.BRASS,room.BOLD,0)
    var choices = {"idle":"Idle movement","gestures":"Hand gestures","speaking":"Speaking cues","sparks":"Magic sparks"}
    var i = 0
    for key in choices:
        var y = 209+43*i
        room.txt(box,choices[key],29,y,305,38,17,room.MILK,room.SANS,0)
        buttons[key] = room.button(box,"",389,y,127,36,func():
            room.settings.effects[key] = not room.settings.effects[key]
            room.save_effects()
            update())
        i += 1
    room.txt(box,"Intensity",29,387,164,38,17,room.MILK,room.SANS,0)
    strength = room.at(HSlider.new(),box,202,390,314,32,0.,0.,true)
    strength.max_value = 150
    strength.step = 5
    strength.value = room.settings.effects.strength*100.
    strength.value_changed.connect(func(x):
        room.settings.effects.strength = x/100.
        room.save_effects())
    room.button(box,"Reset effects",29,442,151,38,func():
        room.restore_effects()
        strength.set_value_no_signal(room.settings.effects.strength*100.)
        update())
    demo_button = room.button(box,"Preview a celebration",287,442,229,38,func():
        toggle()
        room.preview_reaction())
    update()

func update():
    var n = room.link.capacity
    toggle_button.text = (room.label("%d seats","%d 席")%n if n!=1 else room.label("Solo","單人"))+"  "+room.prefs.key_text(KEY_E)
    for i in count.item_count:
        var num=count.get_item_id(i)
        count.set_item_text(i,room.label("  Solo","  單人") if num==1 else room.label("  %d players","  %d 位玩家")%num)
    count.select(count.get_item_index(n))
    var fixed = room.link.min_seats==room.link.max_seats
    count.disabled = fixed or room.link.sock!=null
    if room.link.sock: explanation.text = room.label("Seat count is locked while connected. Effects are local.","連線時座位數固定。特效僅在本機生效。")
    elif fixed: explanation.text = room.label("This game uses a fixed seat count. Effects are local.","遊戲座位數固定。特效僅在本機生效。")
    else: explanation.text = room.label("Changing seats resets practice and sets the next room size.","變更座位數會重設練習，並設定下一個房間的大小。")
    for key in buttons:
        buttons[key].text = room.label("On","開") if room.settings.effects[key] else room.label("Off","關")
    demo_button.disabled = room.reduced

func toggle():
    menu.visible = not menu.visible
    room.hud.visible = not menu.visible and not room.hud_hidden
    if menu.visible: update()
