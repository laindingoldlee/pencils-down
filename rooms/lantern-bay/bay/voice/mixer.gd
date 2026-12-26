extends Node3D
const Codec=preload("res://voice/adpcm.gd")
var encoder=Codec.new()
var sources=[]
var queues=[]
var cached=[]
var mute=[]
var last_packet=[]
var last_active=[]
var first_packet=[]
var devices=[]
var listener=AudioListener3D.new()
var link
var active=false
var armed=false
var level=0.
var mic_message=""
var activated_at=0
var last_mic_frame=0
var gain=.85
var gains=[]
var automatic=false
var threshold=.025
var gate_until=0
var sending=false
var finger_down=false
var room

func configure(table,transport):
 room=table
 link=transport
 link.changed.connect(on_roster)
 link.received.connect(receive)
 add_child(listener)
 listener.position=Vector3(0,32.,53.)
 listener.make_current()
 devices=AudioServer.get_input_device_list()
 arrange()

func arrange():
 for source in sources:
  source.stop()
  source.free()
 for a in [sources,gains,queues,cached,mute,last_packet,last_active,first_packet]:a.clear()
 for i in link.names.size():
  cached.append("")
  gains.append(1.)
  mute.append(false)
  queues.append([])
  last_packet.append(0)
  last_active.append(0)
  first_packet.append(0)
  var player=AudioStreamPlayer3D.new()
  player.name="Seat"+str(i+1)
  var gen=AudioStreamGenerator.new()
  gen.mix_rate=Codec.RATE
  gen.buffer_length=.16
  player.stream=gen
  player.unit_size=103.
  player.max_db=0
  player.panning_strength=1.44
  player.attenuation_filter_db=-2.
  player.volume_linear=gain
  add_child(player)
  player.position=room.HEADS[i]+Vector3.UP*29.
  sources.append(player)

func on_roster():
 if link.seat<0:
  armed=false
  stop_mic()
 for i in sources.size():
  if cached[i]!=link.names[i]:
   gains[i]=1.
   cached[i]=link.names[i]
   set_mute(i,false)

func set_mute(slot,yes):
 mute[slot]=yes
 queues[slot].clear()
 last_active[slot]=0
 first_packet[slot]=0
 sources[slot].stop()

func receive(slot,packet):
 if mute[slot]:return
 var samples=Codec.decode(packet)
 if samples.size()!=Codec.N:return
 var now=Time.get_ticks_msec()
 last_packet[slot]=now
 if queues[slot].is_empty():first_packet[slot]=now
 if queues[slot].size()>=6:queues[slot].pop_front()
 queues[slot].append(samples)
 for x in samples:
  if absf(x.x)>.008:
   last_active[slot]=now+270
   break

func start_mic():
 if not armed or active or link.seat<0:return
 if AudioServer.set_input_device_active(true)!=OK:
  mic_message="Mic unavailable. Check Windows microphone permissions."
  armed=false
  return
 active=true
 mic_message=""
 activated_at=Time.get_ticks_msec()
 last_mic_frame=activated_at
 encoder.reset()
 discard()

func discard():
 var n=AudioServer.get_input_frames_available()
 if n>0:AudioServer.get_input_frames(n)

func stop_mic():
 if active:
  discard()
  AudioServer.set_input_device_active(false)
 active=false
 sending=false
 gate_until=0
 finger_down=false
 level=0.
 encoder.reset()

func _notification(what):
 if what==NOTIFICATION_APPLICATION_FOCUS_OUT or what==NOTIFICATION_WM_WINDOW_FOCUS_OUT:
  armed=false
  stop_mic()

func _exit_tree():
 stop_mic()

func _process(dt):
 # The listener stays at the user's seat, including during tabletop zooms.
 listener.rotation=Vector3(room.look_pitch if room.looking else 0.,room.look_yaw if room.looking else 0.,0.)
 var now=Time.get_ticks_msec()
 for i in sources.size():
  var player=sources[i]
  if player.playing and queues[i].is_empty() and now-last_packet[i]>250:player.stop()
  player.volume_linear=gain*gains[i]
  if mute[i] or queues[i].is_empty():continue
  if not player.playing:
   if queues[i].size()<3 and now-first_packet[i]<48:continue
   player.play()
  var playback=player.get_stream_playback()
  if playback==null:continue
  while not queues[i].is_empty() and playback.can_push_buffer(Codec.N):
   playback.push_buffer(queues[i].pop_front())
 if not active:return
 if not armed or link.seat<0 or (not automatic and not finger_down and not Input.is_key_pressed(KEY_V)) or not get_window().has_focus():
  stop_mic()
  return
 var frames=roundi(AudioServer.get_input_mix_rate()*.02)
 if frames<Codec.N:
  if now-activated_at>1200:
   mic_message="Select a microphone with a sample rate of 16 kHz or higher."
   armed=false
   stop_mic()
  return
 level*=exp(-7.*dt)
 var available=AudioServer.get_input_frames_available()
 if available>frames*5:AudioServer.get_input_frames(available-frames*3)
 for i in 4:
  if AudioServer.get_input_frames_available()<frames:break
  var data=AudioServer.get_input_frames(frames)
  if data.size()!=frames:break
  last_mic_frame=now
  var packet=encoder.encode(data)
  level=maxf(level,encoder.peak)
  if encoder.peak>=threshold:gate_until=now+280
  sending=not automatic or now<gate_until
  if sending:link.publish(packet)
 if now-last_mic_frame>2000:
  mic_message="No input frames. Check the selected device."
  armed=false
  stop_mic()
