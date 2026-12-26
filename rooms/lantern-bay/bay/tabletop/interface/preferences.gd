extends Node
# Per-game local settings and a single, keyboard-accessible modal menu.
const SCENES=preload("res://tabletop/interface/pages.gd")
const ACTIONS=[KEY_L,KEY_T,KEY_E,KEY_C,KEY_W,KEY_R,KEY_M,KEY_H,KEY_F,KEY_B]
const NAV={"Play":"遊戲","Host":"房主設定","Timeline":"時間軸","Room":"環境","Avatars":"角色","Sound":"聲音","Access":"輔助設定","Keys":"快捷鍵","Rules":"規則"}
var stage
var values={}
var base={}
var bindings={}
var pending=0
var page="Play"
var box
var panel
var title
var scroll
var content
var nav={}
var line=0
var footer
var question
var question_text
var callback
var confirm_yes
var confirm_no
var done
var save_at=-1.
var page_fn=SCENES.new()
var recovery_edit
var last_search=""
var guide=-1
var draw_count=0
var last_die=0

func read(room):
    stage=room
    var cfg=room.settings
    # Old game profiles inherit newly introduced sections at their defaults.
    var fallback=JSON.parse_string(FileAccess.get_file_as_string("res://tabletop/table.json"))
    for section in fallback:
        if not cfg.has(section): cfg[section]=fallback[section]
        elif fallback[section] is Dictionary: cfg[section].merge(fallback[section])
    base=cfg.duplicate(true)
    for group in ["environment","audio","avatar","camera","preferences"]:
        var saved=stage.config.get_value("local_"+stage.link.game_id,group,{})
        if saved is Dictionary:
            for key in saved:
                if not cfg[group].has(key): continue
                var prev=cfg[group][key]
                if typeof(saved[key])==typeof(prev) or (typeof(saved[key]) in [TYPE_INT,TYPE_FLOAT] and typeof(prev) in [TYPE_INT,TYPE_FLOAT]):
                    cfg[group][key]=saved[key]
    values=cfg.preferences
    var mapped=stage.config.get_value("controls","keys",{})
    if mapped is Dictionary: bindings=mapped
    stage.link.options=cfg.session
    bound_options()

func bound_options():
    var opt=stage.link.options
    var n=stage.link.requested_seats
    opt.bots=clampi(int(opt.bots),0,n-1)
    opt.teams=clampi(int(opt.teams),0,n)
    if int(opt.first)>=n: opt.first=-1

func persist():
    if not stage: return
    for group in ["environment","audio","avatar","camera","preferences"]:
        var changes={}
        for key in base[group]:
            if stage.settings[group][key]!=base[group][key]: changes[key]=stage.settings[group][key]
        stage.config.set_value("local_"+stage.link.game_id,group,changes)
    stage.config.set_value("controls","keys",bindings)
    stage.config.save(stage.PREFS)
    save_at=-1.

func _process(_dt):
    if save_at>0 and stage.age>=save_at: persist()
    if guide>=0: advance_guide()
    if busy() and stage.note!="" and stage.age<stage.until: footer.text=stage.note

func tutorial():
    close()
    if stage.link.sock: return
    if stage.board.workshop: stage.board.toggle()
    stage.board.toggle()
    guide=0
    draw_count=stage.board.demo.cards.size()
    last_die=0

func advance_guide():
    if not stage.board.workshop or stage.link.sock:
        guide=-1
        return
    var d=stage.board
    if guide==0 and d.selected=="deck": guide=1
    elif guide==1 and d.demo.cards.size()<draw_count:
        guide=2
        last_die=int(d.demo.rows.die.get("serial",0))
    elif guide==2 and int(d.demo.rows.die.get("serial",0))>last_die: guide=3
    elif guide==3 and d.mode=="inspect":
        guide=4
        stage.atmosphere.react(0,"cheer")

func build():
    var s=stage
    panel=cover()
    box=s.plate(panel,-438,-297,876,594,.5,.5,"10232dfc","ad926c",18)
    box.mouse_filter=Control.MOUSE_FILTER_STOP
    s.plate(box,215,0,1,594,0.,0.,"eac48f38","00000000",0)
    s.plate(box,232,78,616,1,0.,0.,"eac48f38","00000000",0)
    s.txt(box,"Lantern Table",23,14,182,53,23,s.BRASS,s.SERIF,0)
    var i=0
    for key in NAV:
        var b=s.button(box,key,17,79+i*52,181,44,func():show_page(key))
        b.focus_mode=Control.FOCUS_ALL
        nav[key]=b
        i+=1
    title=s.txt(box,"",244,15,470,47,29,s.MILK,s.SERIF,0)
    done=s.button(box,"Done",733,20,116,39,close,0.,0.,true)
    done.focus_mode=Control.FOCUS_ALL
    scroll=s.at(ScrollContainer.new(),box,240,91,615,436,0.,0.,true)
    scroll.horizontal_scroll_mode=ScrollContainer.SCROLL_MODE_DISABLED
    scroll.follow_focus=true
    content=Control.new()
    scroll.add_child(content)
    s.plate(box,232,540,616,1,0.,0.,"eac48f38","00000000",0)
    footer=s.txt(box,"",245,545,601,40,15,"c4d8d5",s.SANS,0)
    footer.text_overrun_behavior=TextServer.OVERRUN_TRIM_ELLIPSIS
    question=cover()
    var prompt=s.plate(question,-273,-102,546,204,.5,.5,"132d38","cca562",18)
    prompt.mouse_filter=Control.MOUSE_FILTER_STOP
    question_text=s.txt(prompt,"",25,10,496,105,20,s.MILK,s.BOLD)
    question_text.autowrap_mode=TextServer.AUTOWRAP_WORD_SMART
    confirm_no=s.button(prompt,"Cancel",28,134,234,44,decline)
    confirm_yes=s.button(prompt,"Confirm",283,134,234,44,accept,0.,0.,true)
    confirm_no.focus_mode=Control.FOCUS_ALL
    confirm_yes.focus_mode=Control.FOCUS_ALL
    translate_hud()
    page_fn.ui=self
    page_fn.s=s
    s.link.changed.connect(refresh_live)

func cover():
    var m=stage.plate(stage.overlay,0,0,0,0,0.,0.,"06131bbd","00000000",0)
    m.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
    m.mouse_filter=Control.MOUSE_FILTER_STOP
    m.gui_input.connect(func(e):
        if e is InputEventMouseButton and e.pressed:
            if m==question: decline()
            else: close())
    m.hide()
    return m

func translate_hud():
    var s=stage
    s.wave_button.text=t("Wave  ","揮手 ")+key_text(KEY_W)
    s.desk_button.text=t("Controls   ","控制 ")+key_text(KEY_F)
    s.rules_button.text=t("Rules   ?","規則  ?")
    s.exit_look.text=t("Exit view","離開環顧")
    const UI_ZH={"Table settings":"桌面設定","Seats":"座位","Done":"完成","AVATAR REACTIONS":"角色動作","Idle movement":"待機動作","Hand gestures":"手勢","Speaking cues":"說話提示","Magic sparks":"魔法火花","Intensity":"強度","Reset effects":"重設特效","Preview a celebration":"預覽慶祝動作","Table and voice":"桌面與語音","One invite shares the table, characters and spatial voice.":"使用一組邀請碼即可共享桌面、角色及空間語音。","MICROPHONE":"麥克風","LISTENING":"聆聽","Volume":"音量","Use headphones. Keep invites private. Anyone with the code can join.":"建議使用耳機。請勿公開邀請碼。","Audio passes through the server. No recording. Focus loss disarms the mic.":"音訊經伺服器傳送，不會錄音。離開視窗時會自動關閉麥克風。","Move mouse or arrows    /    Esc to return":"移動滑鼠或使用方向鍵    /    Esc 返回"}
    for panel_node in [s.options.menu,s.voice.box,s.banner]:
        for node in panel_node.find_children("*","Control",true,false):
            if not (node is Label or node is Button): continue
            if node in s.voice.rows: continue
            if not node.has_meta("original_text") and UI_ZH.has(node.text): node.set_meta("original_text",node.text)
            if node.has_meta("original_text"):
                var en=node.get_meta("original_text")
                node.text=t(en,UI_ZH[en])
    s.options.update()
    s.voice.update()
    done.text=t("Done","完成")
    confirm_no.text=t("Cancel","取消")
    confirm_yes.text=t("Confirm","確定")
    s.status.add_theme_font_size_override("font_size",roundi(18*values.text))
    s.status.text_overrun_behavior=TextServer.OVERRUN_TRIM_ELLIPSIS
    s.mode.add_theme_font_size_override("font_size",roundi(14*values.text))
    s.mode.text_overrun_behavior=TextServer.OVERRUN_TRIM_ELLIPSIS

func busy():
    return panel!=null and (panel.visible or question.visible)

func t(en,zh):
    return stage.label(en,zh)

func confirm(message,fn):
    if question.visible: return
    question_text.text=message
    callback=fn
    question.show()
    confirm_no.grab_focus()

func decline():
    callback=null
    question.hide()

func accept():
    var fn=callback
    decline()
    if fn is Callable and fn.is_valid(): fn.call()

func show_page(key,keep=false):
    if not is_inside_tree(): return
    var offset=scroll.scroll_vertical if keep else 0
    pending=0
    stage.hud.hide()
    panel.show()
    page=key
    for k in nav:
        nav[k].text=t(k,NAV[k])
        nav[k].add_theme_stylebox_override("normal",stage.style("264552","edc283",10) if k==key else stage.style("10232d","35505b",10))
    title.text=t(key,NAV[key])
    for child in content.get_children():
        content.remove_child(child)
        child.queue_free()
    recovery_edit=null
    footer.text=t("Changes are saved on this device.","偏好設定儲存在此裝置。")
    line=2
    page_fn.render(page)
    content.custom_minimum_size=Vector2(587,line+6)
    scroll.set_deferred("scroll_vertical",offset)

func refresh_live():
    if panel!=null and panel.visible and page in ["Play","Timeline","Host"]:
        call_deferred("refresh_if_open")

func refresh_if_open():
    if panel.visible and recovery_edit==null and not question.visible: show_page(page,true)

func close():
    if save_at>0: persist()
    panel.hide()
    pending=0
    if recovery_edit!=null: recovery_edit.clear()
    stage.hud.visible=not stage.looking and not stage.hud_hidden

func handle(e):
    if not busy(): return false
    if e is InputEventKey and e.pressed and not e.echo:
        if question.visible:
            if e.keycode==KEY_ESCAPE: decline()
        elif pending:
            if e.keycode==KEY_ESCAPE:
                pending=0
                show_page(page,true)
            elif e.keycode>=KEY_A and e.keycode<=KEY_Z and e.keycode not in [KEY_V,KEY_I]:
                for act in ACTIONS:
                    if act!=pending and int(bindings.get(act,act))==e.keycode:
                        footer.text=t("Already assigned. Choose another key.","此按鍵已使用，請選其他按鍵。")
                        return true
                bindings[pending]=e.keycode
                persist()
                translate_hud()
                show_page(page,true)
        elif e.keycode==KEY_ESCAPE or (e.keycode==int(bindings.get(KEY_F,KEY_F)) and not stage.get_viewport().gui_get_focus_owner() is LineEdit): close()
    return true

func map_event(e):
    for act in ACTIONS:
        if int(bindings.get(act,act))==e.keycode:
            if act==e.keycode: return e
            var result=e.duplicate()
            result.keycode=act
            return result
    if bindings.has(e.keycode):
        var unmapped=e.duplicate()
        unmapped.keycode=KEY_NONE
        return unmapped
    return e

func key_text(key):
    return OS.get_keycode_string(int(bindings.get(key,key)))

func heading(text):
    stage.txt(content,text,4,line,581,36,15,stage.BRASS,stage.BOLD,0)
    line+=39

func info(text):
    var item=stage.txt(content,text,4,line,578,25,roundi(16*values.text),"cee2df",stage.SANS,0)
    item.autowrap_mode=TextServer.AUTOWRAP_WORD_SMART
    var height=maxf(28.,item.get_minimum_size().y)
    item.size.y=height
    line+=height+10
    return item

func action(text,fn,active=true,strong=false):
    var b=stage.button(content,text,3,line,577,41,fn,0.,0.,strong)
    b.focus_mode=Control.FOCUS_ALL
    b.disabled=not active
    line+=49
    return b

func pair(a,fn,b,other,enabled=true,on=true):
    var first=stage.button(content,a,3,line,280,41,fn)
    var second=stage.button(content,b,295,line,285,41,other)
    first.disabled=not enabled
    second.disabled=not on
    for item in [first,second]: item.focus_mode=Control.FOCUS_ALL
    line+=49

func field(title_text):
    var l=stage.txt(content,title_text,4,line,300,40,roundi(16*values.text),stage.MILK,stage.SANS,0)
    l.text_overrun_behavior=TextServer.OVERRUN_TRIM_ELLIPSIS
    if values.tooltips:
        l.mouse_filter=Control.MOUSE_FILTER_PASS
        l.tooltip_text=title_text
    line+=48

func change(obj,key,value,after):
    obj[key]=value
    if after.is_valid(): after.call()
    if obj==stage.settings.camera:
        stage.board.lens.motion=obj.transition
        stage.board.lens.auto_follow=obj.autoFollow
    if page not in ["Host","Timeline"]:
        save_at=stage.age+.32
        if page in ["Room","Avatars","Sound"]: stage.atmosphere.apply()
    if values.haptics: Input.vibrate_handheld(20)

func option(text,obj,key,choices,fn=Callable(),labels=[]):
    field(text)
    var list=stage.at(OptionButton.new(),content,303,line-48,275,38,0.,0.,true)
    list.fit_to_longest_item=false
    list.clip_text=true
    list.add_theme_font_override("font",stage.BOLD)
    list.add_theme_font_size_override("font_size",16)
    list.add_theme_stylebox_override("normal",stage.style("0a1c26","557580",9))
    for i in choices.size():
        var name_text=labels[i] if i<labels.size() else str(choices[i]).capitalize()
        list.add_item("  "+name_text)
        if choices[i]==obj.get(key): list.select(i)
    list.item_selected.connect(func(idx):change(obj,key,choices[idx],fn))
    return list

func flag(text,obj,key,fn=Callable()):
    return option(text,obj,key,[false,true],fn,[t("Off","關閉"),t("On","開啟")])

func slider(text,obj,key,lo,hi,step,fn=Callable()):
    field(text)
    var bar=stage.at(HSlider.new(),content,304,line-40,204,27,0.,0.,true)
    bar.min_value=lo
    bar.max_value=hi
    bar.step=step
    bar.value=obj[key]
    var value_text=stage.txt(content,str(snappedf(bar.value,.01)),511,line-48,69,38,15,stage.BRASS,stage.BOLD)
    bar.value_changed.connect(func(v):
        value_text.text=str(snappedf(v,.01))
        change(obj,key,v,fn))
    return bar

func integer(text,obj,key,lo,hi):
    field(text)
    var input=stage.at(SpinBox.new(),content,304,line-48,274,38,0.,0.,true)
    input.min_value=lo
    input.max_value=hi
    input.value=clampi(int(obj[key]),lo,hi)
    input.value_changed.connect(func(v):obj[key]=int(v))
    return input

func hint():
    if stage.replaying: return t("Replay • Event ","重播 • 事件 ")+str(stage.replay_index)+" / "+str(int(stage.session.get("history",0)))+"   "+stage.replay_note
    if stage.link.spectating: return t("Watching • Read-only view","旁觀中 • 僅供觀看")
    if stage.board.workshop and guide>=0:
        return [
            t("1 / 4    Select the blue deck on the left.","1 / 4    點選左側的藍色牌堆。"),
            t("2 / 4    Choose Draw to add a card to your hand.","2 / 4    選擇抽牌，把一張牌加入手中。"),
            t("3 / 4    Select the ivory die, then Roll.","3 / 4    點選象牙色骰子，然後擲骰。"),
            t("4 / 4    Select a piece and choose Inspect.","4 / 4    選取任一個配件，然後檢視。"),
            t("Tutorial complete   ·   Keep playing or close the workshop.","教學完成   ·   繼續體驗或關閉工作台。")
        ][guide]
    if stage.board.workshop: return t("Click a piece for actions   ·   I  Inspect   ·   ","點選配件查看操作   ·   I 檢視   ·   ")+key_text(KEY_B)+t(" Close"," 關閉")
    if stage.session.get("paused",false): return t("Game paused","遊戲暫停")
    var winner=int(stage.session.get("winner",-1))
    if winner>=0:
        var teams=stage.session.get("teams",[])
        if teams.size()>winner and teams[winner]>=0: return t("Winner   ·   Team ","獲勝隊伍   ·   ")+str(1+int(teams[winner]))
        return t("Winner   ·   Seat ","獲勝者   ·   座位 ")+str(winner+1)
    if stage.session.get("finished",false): return t("Game over   ·   Draw","遊戲結束   ·   平手")
    if stage.link.seat>=0 and stage.session.has("active") and not stage.link.seat in stage.session.active:
        return t("Waiting for the other players","等待其他玩家")
    return stage.game.hint()

func caption():
    if not stage.link.connected():
        if stage.board.workshop: return t("Practice   ·   I  Inspect   ·   Esc  Return   ·   ","練習   ·   I 檢視   ·   Esc 返回   ·   ")+key_text(KEY_B)+t("  Exit workshop","  離開工作台")
        return t("Practice    ·    L  Look around    ·    Space  Lean    ·    T  Friends    ·    H  Hide","練習    ·    L 環顧    ·    空白鍵 俯視    ·    T 好友    ·    H 隱藏").replace("L ",key_text(KEY_L)+" ").replace("T ",key_text(KEY_T)+" ").replace("H ",key_text(KEY_H)+" ")
    var state=stage.session
    var parts=[]
    if stage.link.seat>=0: parts.append(t("Seat ","座位 ")+str(stage.link.seat+1))
    elif stage.link.spectating: parts.append(t("Observer","旁觀者"))
    if stage.link.team_voice: parts.append(t("Team voice","隊伍語音"))
    var turn=int(state.get("turn",-1))
    if turn>=0: parts.append(t("Turn ","輪到 ")+str(turn+1))
    var scores=stage.live.get("board",{}).get("scores",[])
    if scores.size()>stage.link.seat and stage.link.seat>=0: parts.append(t("Points ","分數 ")+str(int(scores[stage.link.seat])))
    if state.has("round"): parts.append(t("Round ","回合 ")+str(int(state.round)))
    var remaining=float(state.get("remaining",-1))
    if remaining>=0:
        var elapsed=0. if state.get("paused",false) else stage.age-stage.received_at
        parts.append(str(maxi(0,ceili(remaining-elapsed)))+"s")
    if stage.replaying: return t("Public history   ·   Esc to return","公開紀錄   ·   Esc 返回")
    return "    ·    ".join(parts)
