extends Node
const Link=preload("res://voice/room_link.gd")
const Mix=preload("res://voice/mixer.gd")
const POSITION=["LEFT","ACROSS","RIGHT"]
var room
var link=Link.new()
var mix=Mix.new()
var panel
var button
var entry_label="Voice    T"
var box
var nick
var code
var create
var join
var copy
var leave
var result
var talk
var gain
var equipment
var status
var level
var scroll
var people
var positions=[]
var rows=[]
var flags=[]
var toggles=[]
var signal_bar
var signal_text
var watch
var push
var enhanced=false
var levels=[]

func word(en,zh):
 return room.label(en,zh) if enhanced else en

func field(x,y,w,placeholder,length):
 var edit=room.at(LineEdit.new(),box,x,y,w,43,0.,0.,true)
 edit.placeholder_text=placeholder
 edit.max_length=length
 edit.add_theme_font_override("font",room.SANS)
 edit.add_theme_font_size_override("font_size",16)
 edit.add_theme_color_override("font_color",Color(room.MILK))
 edit.add_theme_stylebox_override("normal",room.style("0a1920","42616a",8))
 edit.add_theme_stylebox_override("focus",room.style("122a36","f6c981",8))
 var inner=edit.get_theme_stylebox("normal")
 inner.content_margin_left=10.
 edit.get_theme_stylebox("focus").content_margin_left=10.
 return edit

func configure(main,subtitle="Four seats   /   Invite friends on any network. Only voice is shared."):
 room=main
 enhanced=room.has_method("seat_badge_position")
 add_child(link)
 add_child(mix)
 mix.configure(room,link)
 button=room.button(room.hud,"Voice    T",221,17,112,44,toggle)
 panel=room.plate(room.overlay,0,0,0,0,0.,0.,"060f19c9","00000000",0)
 panel.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
 panel.mouse_filter=Control.MOUSE_FILTER_STOP
 box=room.plate(panel,-330,-318,660,636,.5,.5,"10232d","cba96e9c",20)
 box.mouse_filter=Control.MOUSE_FILTER_STOP
 panel.gui_input.connect(func(e):
  if e is InputEventMouseButton and e.pressed:toggle())
 room.txt(box,("Table and voice" if entry_label!="Voice    T" else "Table voice"),30,18,405,45,29,room.MILK,room.SERIF,0)
 room.button(box,"Done",525,22,105,41,toggle)
 room.txt(box,subtitle,31,65,604,28,15,"c5dbd8",room.SANS,0)
 nick=field(30,105,204,"Your name",20)
 code=field(244,105,386,"Paste an invite to join",32)
 create=room.button(box,"Create room",30,157,190,42,func():connect_room(true),0.,0.,true)
 join=room.button(box,"Join room",230,157,190,42,func():connect_room(false))
 copy=room.button(box,"Copy invite",30,157,190,42,copy_invite,0.,0.,true)
 leave=room.button(box,"Leave",440,157,190,42,func():link.leave())
 if enhanced:
  watch=room.button(box,"Watch",440,157,190,42,func():connect_room(false,true))
  push=room.button(box,"Hold to talk",230,157,190,42,func():pass)
  push.button_down.connect(func():
   mix.finger_down=true
   mix.start_mic())
  push.button_up.connect(mix.stop_mic)
 result=room.txt(box,"",31,204,598,30,15,room.BRASS,room.BOLD,0)
 result.text_overrun_behavior=TextServer.OVERRUN_TRIM_ELLIPSIS
 room.plate(box,30,244,600,1,0.,0.,"ffffff22","00000000",0)
 room.txt(box,"MICROPHONE",30,253,220,35,14,room.BRASS,room.BOLD,0)
 equipment=room.at(OptionButton.new(),box,30,291,393,41,0.,0.,true)
 equipment.clip_text=true
 equipment.fit_to_longest_item=false
 equipment.add_theme_font_override("font",room.SANS)
 equipment.add_theme_stylebox_override("normal",room.style("0b1b23","416069",8))
 if mix.devices.is_empty():equipment.add_item("Default")
 for d in mix.devices:equipment.add_item(d)
 equipment.item_selected.connect(func(i):
  mix.stop_mic()
  mix.armed=false
  AudioServer.input_device=equipment.get_item_text(i)
  mix.mic_message="")
 talk=room.button(box,"Enable mic",435,291,195,41,arm)
 status=room.txt(box,"",31,340,595,24,15,"ccdedb",room.SANS,0)
 room.plate(box,31,370,598,4,0.,0.,"284451","00000000",2)
 level=room.plate(box,31,370,0,4,0.,0.,"7be0ba","00000000",2)
 room.txt(box,"LISTENING",30,384,144,33,14,room.BRASS,room.BOLD,0)
 room.txt(box,"Volume",346,384,71,33,14,"bad1d3",room.SANS,0)
 gain=room.at(HSlider.new(),box,416,390,211,22,0.,0.,true)
 gain.value=85
 gain.value_changed.connect(func(v):mix.gain=v/100.)
 scroll=room.at(ScrollContainer.new(),box,30,421,600,121,0.,0.,true)
 scroll.horizontal_scroll_mode=ScrollContainer.SCROLL_MODE_DISABLED
 people=Control.new()
 scroll.add_child(people)
 arrange()
 room.plate(box,30,548,600,1,0.,0.,"ffffff22","00000000",0)
 room.txt(box,"Use headphones. Keep invites private. Anyone with the code can join.",30,556,602,28,15,"c5dbd8",room.SANS,0)
 room.txt(box,"Audio passes through the server. No recording. Focus loss disarms the mic.",30,583,608,27,14,"b2c9cc",room.SANS,0)
 panel.hide()
 signal_bar=room.plate(room.overlay,-122,114 if room.has_method("seat_badge_position") else 12,244,35,.5,0.,"124339f4","6cdcb4",16)
 signal_text=room.txt(signal_bar,"",3,0,238,35,14,room.MILK,room.BOLD)
 signal_bar.hide()
 link.changed.connect(update)
 update()

func arrange():
 for pair in flags:pair[0].free()
 for node in people.get_children():node.free()
 for a in [flags,positions,rows,toggles,levels]:a.clear()
 var count=link.names.size()
 scroll.scroll_vertical=0
 people.custom_minimum_size=Vector2(565,maxi(120,40*count))
 if count==0:room.txt(people,"Solo table",0,0,560,38,16,room.MILK,room.SANS,0)
 for i in count:
  var badge=room.plate(room.overlay,0,0,164,30,0.,0.,"0e242ceb","bda56a6a",14)
  var title=room.txt(badge,"",7,0,150,30,14,room.MILK,room.BOLD)
  title.text_overrun_behavior=TextServer.OVERRUN_TRIM_ELLIPSIS
  flags.append([badge,title])
  badge.hide()
  var y=i*40
  positions.append(room.txt(people,"",1,y,161,34,13,"9dbcbf",room.BOLD,0))
  var line=room.txt(people,"",151,y,153 if enhanced else 265,34,16,room.MILK,room.BOLD,0)
  line.text_overrun_behavior=TextServer.OVERRUN_TRIM_ELLIPSIS
  rows.append(line)
  if enhanced:
   var level_control=room.at(HSlider.new(),people,310,y+6,108,25,0.,0.,true)
   level_control.value=100
   level_control.tooltip_text=word("Player volume","個別音量")
   level_control.value_changed.connect(func(v):mix.gains[i]=v/100.)
   levels.append(level_control)
  toggles.append(room.button(people,"Mute",434,y,128,34,func():
   mix.set_mute(i,not mix.mute[i])
   update()))


func toggle():
 panel.visible=not panel.visible
 if panel.visible:
  room.hud.hide()
  update()
 else:
  if enhanced:link.supplied_key=""
  nick.release_focus()
  code.release_focus()
  room.hud.visible=not room.hud_hidden
func connect_room(host,observe=false):
 if link.sock:return
 nick.release_focus()
 code.release_focus()
 if not host and code.text.strip_edges()=="":
  result.text="Paste an invite first."
  return
 link.watch_requested=observe
 link.open(nick.text,"" if host else code.text)
func copy_invite():
 if not link.connected():return
 DisplayServer.clipboard_set(code.text)
 result.text="Invite copied. Send it privately to your friends."
func arm():
 mix.stop_mic()
 mix.armed=link.seat>=0 and not mix.armed
 mix.mic_message=""
 if mix.automatic and mix.armed:mix.start_mic()
 nick.release_focus()
 code.release_focus()
 update()
func update():
 var joined=link.connected()
 create.visible=link.sock==null
 join.visible=link.sock==null
 leave.visible=link.sock!=null
 leave.text="Leave" if joined else "Cancel"
 copy.visible=joined
 code.editable=link.sock==null
 nick.editable=code.editable
 if joined:
  var k=link.invite
  code.text="%s-%s-%s-%s"%[k.left(4),k.substr(4,4),k.substr(8,4),k.right(4)]
 result.text=link.state if not joined else "Connected     /     "+str(link.capacity-link.names.count(""))+" of "+str(link.capacity)+" seats"
 button.text=entry_label if not joined else ("Mic    V" if mix.armed else "Listen    T")
 if enhanced:
  watch.visible=link.sock==null
  watch.text=word("Watch","旁觀")
  create.text=word("Create room","建立房間")
  join.text=word("Join room","加入房間")
  copy.text=word("Copy invite","複製邀請碼")
  leave.text=word("Leave","離開") if joined else word("Cancel","取消")
  nick.placeholder_text=word("Your name","玩家名稱")
  code.placeholder_text=word("Paste an invite to join","貼上邀請碼")
  push.visible=link.seat>=0 and mix.armed and not mix.automatic
  push.text=word("Hold to talk","按住說話")
  if joined:
   result.text=(word("Watching","旁觀中") if link.spectating else word("Connected","已連線"))+"   ·   %d / %d"%[link.capacity-link.roster_names.count(""),link.capacity]
 talk.disabled=link.seat<0
 for i in link.names.size():
  var half=(i+1)*2
  var position="LEFT" if half<link.capacity else ("ACROSS" if half==link.capacity else "RIGHT")
  var number=(maxi(0,link.seat)+i+1)%link.capacity+1
  if enhanced:
   var a=room.decor.relative_angle(i+1)
   position=word("ACROSS","對面") if is_equal_approx(a,PI) else (word("LEFT","左邊") if a<PI else word("RIGHT","右邊"))
   levels[i].set_value_no_signal(mix.gains[i]*100)
   levels[i].editable=link.names[i]!="" and not link.spectating
  positions[i].text=position if link.capacity==4 else "%02d   /   %s"%[number,position]
  rows[i].text=link.names[i] if link.names[i]!="" else word("Open seat","空位")
  toggles[i].disabled=link.names[i]=="" or link.spectating
  toggles[i].text=word("Unmute","取消靜音") if mix.mute[i] else word("Mute","靜音")
func _input(e):
 if not (e is InputEventKey and e.keycode==KEY_V):return
 if mix.automatic or (enhanced and room.prefs.busy()):return
 if not e.pressed:mix.stop_mic()
 elif not e.echo and mix.armed and not nick.has_focus() and not code.has_focus():
  mix.start_mic()
  update()
func _process(_dt):
 var now=Time.get_ticks_msec()
 var joined=link.seat>=0
 var enabled=joined and mix.armed
 signal_bar.visible=mix.active
 if mix.active:
  signal_text.text=word("LIVE   /   Release to stop","傳送中   /   放開停止")
  if mix.automatic:signal_text.text=word("Voice activated   /   Live","語音啟動   /   傳送中") if mix.sending else word("Voice activated   /   Ready","語音啟動   /   待命")
 if joined:button.text=word("Mic auto","自動麥克風") if enabled and mix.automatic else (word("Mic    V","麥克風 V") if enabled else word("Listen    T","聆聽 T"))
 elif enhanced:button.text=word("Watch   T","旁觀 T") if link.spectating else word("Friends  T","好友 T")
 if panel.visible:
  talk.text=word("Disable mic","關閉麥克風") if enabled else word("Enable mic","開啟麥克風")
  status.text="Join to listen. Your mic starts off." if not joined else ("Hold V to talk. Release to stop." if enabled else "Listening only. Enable the mic to use push-to-talk.")
  if enhanced:
   if link.spectating:status.text=word("Spectators have no voice access.","旁觀者無法使用語音。")
   elif not joined:status.text=word("Join to listen. Your mic starts off.","加入後即可聆聽，麥克風預設關閉。")
   elif mix.automatic:status.text=word("Voice detection is on. Disable mic to stop." if enabled else "Enabling your mic starts automatic voice detection.","語音偵測中。請關閉麥克風以停止。" if enabled else "開啟麥克風即啟用自動語音偵測。")
   else:status.text=word("Hold V or the talk button. Release to stop.","按住 V 或說話按鈕，放開停止。") if enabled else word("Listen only. Enable the mic for push-to-talk.","僅聆聽。開啟麥克風後可按住說話。")
  if mix.mic_message!="":status.text=mix.mic_message
  level.size.x=598.*clampf(sqrt(mix.level)*1.8,0.,1.)
 for i in link.names.size():
  var active=now<mix.last_active[i] and not mix.mute[i]
  var flag=flags[i][0]
  flag.visible=joined and link.names[i]!="" and room.hud.visible and not room.hud_hidden and (link.capacity<=4 or active)
  if flag.visible:
   var world=room.HEADS[i]+Vector3(0,4,9)
   if room.view>.35 and link.capacity==4:world=Vector3([-50,0,50][i],5.,[-22,-35,-22][i])
   var point=room.cam.unproject_position(world)
   var size=room.get_viewport().get_visible_rect().size
   flag.position=Vector2(clampf(point.x-82.,8.,size.x-172.),clampf(point.y-17.,72.,size.y-102.))
   flags[i][1].text=("Muted   " if mix.mute[i] else ("●   " if active else ""))+link.names[i]
   flags[i][1].modulate=Color("73ffc9" if active else "ffffff")
   if room.has_method("seat_badge_position"):
    flag.position=room.seat_badge_position(i,size)
  if panel.visible:rows[i].modulate=Color("73ffc9" if active else "ffffff")
