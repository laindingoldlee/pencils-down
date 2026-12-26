extends RefCounted
var ui
var s
var selected={"seat":0,"event":0,"reaction":"reward","effect":"magic"}
const FX=["fire","ice","electricity","magic","nature","water","darkness","divine","physical","celebration"]

func t(a,b):
    return s.label(a,b)

func choice(title,group,key,items,zh,after=Callable()):
    return ui.option(title,group,key,items,after,zh.split("|") if ui.values.language=="zh_TW" else [])

func render(key):
    match key:
        "Play": play()
        "Host": host()
        "Timeline": timeline()
        "Room": environment()
        "Avatars": avatars()
        "Sound": sound()
        "Access": access()
        "Keys": keys()
        "Rules": rules()

func play():
    var connected=s.link.connected()
    ui.heading(t("TABLE","桌面"))
    ui.pair(t("Seats and reactions","座位與動作"),func():ui.close();s.options.toggle(),t("Friends and voice","好友與語音"),func():ui.close();s.voice.toggle())
    if not connected:
        ui.action(t("Close workshop" if s.board.workshop else "Open component workshop","關閉工作台" if s.board.workshop else "開啟配件工作台"),func():ui.close();s.board.toggle(),true,true)
        ui.action(t("Start a guided practice","開始操作教學"),ui.tutorial)
        ui.info(t("Practice with pieces here. Configure an online game under Host, then invite friends.","在此練習操作配件。連線遊戲請先到房主設定，再邀請好友。"))
    else:
        ui.pair(t("Review history","回顧紀錄"),func():ui.show_page("Timeline"),t("Undo","復原"),func():command("undo",{"revision":s.revision}),true,s.session.get("canUndo",false) and s.link.seat>=0 and not s.replaying)
        if s.replaying: ui.action(t("Return to live game","回到即時遊戲"),func():s.to_live();ui.close(),true,true)
    ui.heading(t("CAMERA","鏡頭"))
    selected.seat=clampi(selected.seat,0,s.link.capacity-1)
    ui.option(t("Focus on seat","指定座位"),selected,"seat",range(s.link.capacity),Callable(),range(1,s.link.capacity+1).map(func(i):return str(i)))
    ui.pair(t("Seated","就座"),camera.bind("seated"),t("Overhead","俯視"),camera.bind("overhead"))
    ui.pair(t("Personal area","個人區域"),camera.bind("personal"),t("View chosen seat","查看指定座位"),camera.bind("opponent"))
    ui.pair(t("Track moves","追蹤動作"),camera.bind("follow"),t("Cinematic","電影鏡頭"),camera.bind("cinematic"))
    ui.pair(t("Inspect component","查看配件"),camera.bind("inspect"),t("Look around","環顧四周"),func():ui.close();s.look(true))
    if s.link.spectating: ui.action(t("Spectator camera","旁觀鏡頭"),camera.bind("spectator"))
    ui.flag(t("Follow actions","自動追蹤動作"),s.settings.camera,"autoFollow")
    ui.slider(t("Transition time","鏡頭切換時間"),s.settings.camera,"transition",.1,1.,.05)
    ui.slider(t("Look sensitivity","視角靈敏度"),ui.values,"sensitivity",.3,2.,.1)
    ui.slider(t("Camera shake","鏡頭震動"),ui.values,"shake",0,1,.05)

func camera(mode):
    ui.close()
    s.board.camera(mode,selected.seat if mode=="opponent" else -1)

func command(op,extra={}):
    var msg={"op":op}
    msg.merge(extra)
    if not s.link.send_command(msg): s.notify(t("Unavailable at this table.","此桌無法使用。"))

func host():
    ui.bound_options()
    if s.link.sock:
        ui.heading(t("ROOM SETTINGS","房間設定"))
        var opts=s.session.get("options",{})
        ui.info(t("Room size and rules are locked for this session.","本局的座位數量與規則已鎖定。"))
        for k in opts: ui.info(str(k).capitalize()+"   ·   "+str(opts[k]))
        return
    var group=s.link.options
    var n=s.link.requested_seats
    ui.footer.text=t("Settings apply to the next room you create.","設定適用於下一間由你建立的房間。")
    ui.heading(t("SETUP","開局"))
    ui.action(t("Seats   ·   ","座位數   ·   ")+str(n),func():ui.close();s.options.toggle())
    choice(t("Turn structure","回合制"),group,"mode",["realtime","sequential","simultaneous"],"即時|依序|同時")
    choice(t("Turn order","行動順序"),group,"order",["clockwise","counterclockwise","random"],"順時針|逆時針|隨機")
    var people=range(1,n+1).map(func(i):return t("Seat ","座位 ")+str(i))
    ui.option(t("Starting seat","起始玩家"),group,"first",range(-1,n),Callable(),[t("Random","隨機")]+people)
    var teams=[t("Individual","個人"),t("Cooperative","合作")]
    for i in range(2,n+1): teams.append(str(i)+t(" teams"," 隊"))
    ui.option(t("Teams","分隊"),group,"teams",range(n+1),Callable(),teams)
    choice(t("Clock","計時方式"),group,"clock",["none","turn","round","chess"],"無|每手|每輪|棋鐘")
    ui.integer(t("Seconds","秒數"),group,"seconds",1,86400)
    choice(t("End condition","結束條件"),group,"victory",["sandbox","points"],"自由模式|積分")
    ui.integer(t("Target score","目標分數"),group,"target",1,9999)
    ui.heading(t("PLAYERS","玩家"))
    ui.integer(t("Bots","電腦玩家"),group,"bots",0,n-1)
    choice(t("Difficulty","難度"),group,"difficulty",["easy","normal","hard"],"簡單|一般|困難")
    choice(t("Bot personality","電腦風格"),group,"personality",["balanced","calm","bold"],"均衡|沉著|大膽")
    choice(t("Disconnect","斷線處理"),group,"disconnect",["skip","pause","bot"],"跳過|暫停|電腦接手")
    choice(t("Late arrivals","中途加入"),group,"late",["open","closed","replace"],"開放|關閉|遞補")
    choice(t("Undo","復原"),group,"undo",["safe","off","free"],"資訊安全|關閉|不限制")
    ui.flag(t("Allow spectators","開放旁觀"),group,"spectators")
    ui.heading(t("EXPANSIONS AND HOUSE RULES","擴充及自訂規則"))
    for kind in ["expansions","houseRules"]:
        for id in s.settings.options[kind]:
            var pair=s.settings.options[kind][id]
            var state={"enabled":id in group[kind]}
            ui.flag(t(pair[0],pair[1]),state,"enabled",func():
                group[kind].erase(id)
                if state.enabled: group[kind].append(id))
    ui.action(t("Continue to Friends","繼續前往好友"),func():ui.close();s.voice.toggle(),true,true)

func timeline():
    if not s.link.connected():
        ui.heading(t("RECOVER A SEAT","復原座位"))
        ui.info(t("Rejoin using the original name and invite. Saved seat keys are matched automatically on this device. When moving devices, paste your private key below, then join in Friends.","使用原本名稱及邀請碼重新加入。此裝置會自動比對座位金鑰。更換裝置時，先在下方貼上私人金鑰，再到好友頁加入。"))
        ui.recovery_edit=s.at(LineEdit.new(),ui.content,4,ui.line,575,42,0.,0.,true)
        ui.recovery_edit.secret=true
        ui.recovery_edit.max_length=43
        ui.recovery_edit.placeholder_text=t("Private recovery key (optional)","私人復原金鑰（選填）")
        ui.line+=53
        ui.action(t("Join with key","使用金鑰加入"),func():
            var secret=ui.recovery_edit.text.strip_edges()
            if secret.length()!=43:
                ui.footer.text=t("Enter all 43 characters.","請輸入完整 43 字元。")
                return
            s.link.supplied_key=secret
            ui.close()
            s.voice.toggle())
        return
    var a=s.session
    var owner=int(a.get("host",0))==s.link.seat
    var pos=int(a.get("history",0))
    if s.replaying: pos=s.replay_index
    ui.heading(t("PUBLIC HISTORY","公開紀錄")+"   ·   %d / %d"%[pos,a.get("history",0)])
    ui.pair(t("Previous","上一步"),func():s.seek(pos-1),t("Next","下一步"),func():s.seek(pos+1),pos>0,pos<int(a.get("history",0)))
    selected.event=pos
    ui.integer(t("Event number","事件編號"),selected,"event",0,int(a.get("history",0)))
    ui.pair(t("View event","查看事件"),func():s.seek(selected.event);ui.close(),t("Back to live","回到即時"),func():s.to_live();ui.close(),true,s.replaying)
    ui.info(t("Reviewing history does not pause a live game. Only public information appears.","查看紀錄不會暫停遊戲。只會顯示公開資訊。"))
    if s.link.spectating:
        scores_list(a,false)
        return
    ui.heading(t("SESSION","本局"))
    ui.pair(t("Undo","復原"),func():command("undo",{"revision":s.revision}),t("Resume" if a.get("paused") else "Pause","繼續" if a.get("paused") else "暫停"),command.bind("pause"),a.get("canUndo",false) and not s.replaying,owner and not s.replaying)
    if owner:
        ui.pair(t("Save checkpoint","建立存檔"),command.bind("save"),t("Load checkpoint","載入存檔"),func():ui.confirm(t("Restore the saved game for everyone?","讓所有人回到存檔狀態？"),command.bind("load")),not s.replaying,a.get("checkpoint",false) and not s.replaying)
        ui.info(t("Autosave is active on the server.","伺服器自動存檔已啟用。") if a.get("persistent",false) else t("Memory only. This server loses saves on restart.","僅存於記憶體。伺服器重啟後會遺失存檔。"))
    ui.action(t("Copy my private recovery key","複製我的私人復原金鑰"),func():
        ui.confirm(t("Anyone with this key and the invite can reclaim your seat. Copy privately?","擁有此金鑰及邀請碼者可使用你的座位。確定要複製？"),func():
            DisplayServer.clipboard_set(s.link.private_key)
            s.notify(t("Key copied. Keep it private.","已複製金鑰，請妥善保管。"))),s.link.private_key!="")
    scores_list(a,owner)

func scores_list(a,owner):
    ui.heading(t("SEATS AND SCORES","座位與分數"))
    var scores=s.live.get("board",{}).get("scores",[])
    for i in s.link.capacity:
        var bot=i in a.get("bots",[])
        var name_text=s.link.roster_names[i]
        var who=t("Open","空位") if name_text=="" else name_text
        var text="%02d   ·   %s"%[i+1,who]
        if scores.size()>i: text+="   ·   "+str(int(scores[i]))+t(" pts"," 分")
        if a.get("teams",[]).size()>i and a.teams[i]>=0: text+=t("   ·   Team ","   ·   隊伍 ")+str(1+int(a.teams[i]))
        if owner and not s.replaying and (bot or name_text==""):
            ui.action(text+("     − "+t("Remove bot","移除電腦") if bot else "     + "+t("Add bot","加入電腦")),command.bind("bot",{"seat":i,"enabled":not bot}))
        else: ui.info(text)

func environment():
    var a=s.settings.environment
    ui.heading(t("ART DIRECTION","美術風格"))
    choice(t("Interior","室內風格"),a,"theme",["lighthouse","tavern","tea","space"],"燈塔|酒館|茶室|太空")
    choice(t("Time of day","時間"),a,"time",["morning","noon","sunset","midnight"],"早晨|中午|黃昏|午夜")
    choice(t("Weather","天氣"),a,"weather",["clear","rain","storm","snow","fog"],"晴朗|雨天|雷雨|下雪|霧")
    choice(t("Lighting","照明"),a,"light",["lanterns","candles","fireplace","sunlight"],"提燈|燭光|壁爐|日光")
    ui.flag(t("Ambient movement","環境動畫"),a,"motion")
    choice(t("Quality","畫質"),a,"quality",["low","medium","high","ultra"],"低|中|高|極致")
    if not s.link.sock:
        ui.heading(t("PRACTICE LAYOUT","練習桌面"))
        var layout=s.settings.layout
        choice(t("Shape","桌形"),layout,"shape",["round","oval","rectangle","hexagon"],"圓形|橢圓形|長方形|六角形",reset_layout)
        choice(t("Seating","座位排列"),layout,"seating",["even","opposite","adjacent","teams"],"平均|對坐|相鄰|分隊",reset_layout)
        ui.info(t("Changing layout resets practice. Online tables use the game profile.","變更排列會重設練習。線上遊戲使用遊戲預設桌面。"))

func reset_layout():
    if s.link.sock: return
    s.arrange(s.link.capacity)
    s.roster()
    s.voice.update()

func avatars():
    var a=s.settings.avatar
    ui.heading(t("APPEARANCE","外觀"))
    choice(t("Accessory","配件"),a,"accessory",["none","crown","beret","pin"],"無|皇冠|貝雷帽|胸針")
    choice(t("Clothing","服裝"),a,"clothing",["original","emerald","royal","ruby"],"原色|翡翠|皇家藍|紅寶石")
    choice(t("Personality","個性"),a,"personality",["calm","curious","bold"],"沉著|好奇|大膽")
    choice(t("Aura","光環"),a,"aura",["none"]+FX,"無|火焰|冰霜|雷電|魔法|自然|水花|暗影|聖光|撞擊|慶祝")
    ui.slider(t("Height","身高"),a,"height",.8,1.1,.05)
    ui.slider(t("Size","大小"),a,"size",.8,1.1,.05)
    ui.slider(t("Idle frequency","待機頻率"),a,"idleRate",.25,2,.05)
    ui.flag(t("Follow speakers","看向說話者"),a,"gaze")
    ui.flag(t("Seat color accents","座位識別色"),a,"colors")
    ui.heading(t("LOCAL PREVIEW","本機預覽"))
    choice(t("Expression","表情"),selected,"reaction",s.Crew.EMOTES,"回合|思考|購買|攻擊|受傷|損失|獎賞|說話|急迫|淘汰|獲勝|離線|揮手|歡呼|點頭")
    choice(t("Effect","特效"),selected,"effect",FX,"火焰|冰霜|雷電|魔法|自然|水花|暗影|聖光|撞擊|慶祝")
    ui.action(t("Preview on a companion","預覽同伴特效"),func():
        ui.close()
        var slot=maxi(0,s.link.seat)
        for k in s.crew.size():
            var index=(k+s.crew.size()/2)%s.crew.size()
            if s.crew[index].kind>=0:
                slot=(slot+index+1)%s.link.capacity
                break
        s.atmosphere.react(slot,selected.reaction)
        s.atmosphere.play(selected.effect,Vector3.UP*4.))
    ui.info(t("Appearance and previews are local. Shared character choice is under Me.","造型與預覽只在本機顯示。請從「我」變更共享角色。"))

func sound():
    var a=s.settings.audio
    var mix=s.voice.mix
    ui.heading(t("VOICE","語音"))
    var mode={"auto":mix.automatic}
    ui.option(t("Activation","啟動方式"),mode,"auto",[false,true],func():
        mix.armed=false
        mix.stop_mic()
        mix.automatic=mode.auto
        s.voice.update(),[t("Push to talk","按住說話"),t("Voice detection","語音偵測")])
    ui.info(t("Changing modes turns off the microphone. Re-enable it under Friends.","變更模式將關閉麥克風。請從好友頁重新啟用。"))
    var trigger={"level":mix.threshold}
    ui.slider(t("Detection threshold","偵測門檻"),trigger,"level",.005,.2,.005,func():mix.threshold=trigger.level)
    if s.link.seat>=0 and s.session.get("options",{}).get("teams",0)>0:
        ui.action(t("Switch to table voice" if s.link.team_voice else "Switch to team voice","切換到全桌語音" if s.link.team_voice else "切換到隊伍語音"),func():
            mix.armed=false
            mix.stop_mic()
            command("channel",{"team":not s.link.team_voice})
            ui.close())
    ui.heading(t("MIX","混音"))
    choice(t("Acoustics","音場"),a,"acoustics",["dry","wood","stone","hall"],"無混響|木屋|石室|大廳")
    ui.flag(t("Lower music for voices","說話時降低音樂"),a,"duck")
    var names={"voice":"語音","music":"音樂","ambience":"環境","weather":"天氣","pieces":"配件","avatars":"角色","ui":"介面","announcements":"公告"}
    for key in names: ui.slider(t(key.capitalize(),names[key]),a,key,0,1,.05)

func access():
    var v=ui.values
    ui.heading(t("READABILITY","可讀性"))
    ui.option(t("Language","語言"),v,"language",["en","zh_TW"],func():
        ui.translate_hud()
        ui.show_page("Access"),["English","繁體中文"])
    ui.option(t("Text size","字體大小"),v,"text",[1.,1.15,1.25],func():
        ui.translate_hud()
        ui.show_page("Access"),["100%","115%","125%"])
    ui.flag(t("Colorblind symbols","色覺輔助符號"),v,"colorblind")
    ui.flag(t("Tooltips","提示"),v,"tooltips")
    ui.flag(t("Legal move highlights","可行動作提示"),v,"legal")
    ui.flag(t("Enlarge cards","放大卡牌"),v,"autoEnlarge")
    ui.heading(t("MOTION AND INPUT","動畫與輸入"))
    var m={"reduced":s.reduced}
    ui.flag(t("Reduced motion","減少動態"),m,"reduced",func():
        if s.reduced!=m.reduced: s.toggle_motion())
    ui.slider(t("Movement speed","動畫速度"),v,"speed",.5,2.,.1)
    ui.flag(t("Motion trails","移動光跡"),v,"trails")
    ui.flag(t("Impact particles","撞擊粒子"),v,"impact")
    ui.flag(t("Vibration if available","震動回饋"),v,"haptics")
    ui.flag(t("Confirm irreversible moves","確認不可逆行動"),v,"confirm")

func keys():
    ui.info(t("Choose an action, then press an unused letter. Esc cancels. V and I are reserved.","選擇操作後按下未使用的英文字母。Esc 取消。V 及 I 為保留鍵。"))
    var actions=t("Look|Friends|Seats|Character|Wave|Motion|Sound|Hide HUD|Controls|Workshop","環顧|好友|座位|角色|揮手|動態|聲音|隱藏介面|控制|工作台").split("|")
    for i in actions.size():
        var act=ui.ACTIONS[i]
        ui.action(actions[i]+"    /    "+ui.key_text(act),func():
            ui.pending=act
            ui.footer.text=t("Waiting for a letter…","請按下英文字母…"))
    ui.action(t("Reset shortcuts","重設快捷鍵"),func():ui.bindings.clear();ui.persist();ui.translate_hud();ui.show_page("Keys"))

func rules():
    var query=s.at(LineEdit.new(),ui.content,4,ui.line,575,42,0.,0.,true)
    query.placeholder_text=t("Search rules and controls","搜尋規則及操作")
    query.clear_button_enabled=true
    query.text=ui.last_search
    ui.line+=52
    var begin=ui.line
    var filter=func(needle):
        ui.last_search=needle
        for node in ui.content.get_children():
            if node!=query:
                ui.content.remove_child(node)
                node.queue_free()
        ui.line=begin
        var pages=s.settings.rules.duplicate()
        pages.append(["Workshop","配件工作台","Press B in practice. Select a piece for actions. Use I to inspect, Esc to close, + and − to zoom, and [ or ] to change seats.","練習時按 B。點選配件查看操作。按 I 檢視，Esc 關閉，+ 或 − 縮放，[ 或 ] 切換座位。"])
        for entry in pages:
            if needle!="" and str(entry).findn(needle)<0: continue
            ui.heading(t(entry[0],entry[1]))
            ui.info(t(entry[2],entry[3]))
        if ui.line==begin: ui.info(t("No matches. Try another word.","找不到結果，請嘗試其他關鍵字。"))
        ui.content.custom_minimum_size.y=ui.line+4
    query.text_changed.connect(filter)
    filter.call(query.text)
    ui.footer.text=t("Use B in practice to explore the pieces.","在練習中按 B 探索配件。")
