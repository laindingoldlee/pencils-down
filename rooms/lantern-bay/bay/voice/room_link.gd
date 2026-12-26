extends Node
# A small transport interface independent of the table, camera and mic.
signal received(slot:int,frame:PackedByteArray)
signal changed
signal layout_changed(count:int)
const URL="wss://pencils-down.onrender.com/lantern/voice/v1"
const Codec=preload("res://voice/adpcm.gd")
var endpoint=URL
var sock:WebSocketPeer
var seat=-1
var spectating=false
var watch_requested=false
var roster_names=[]
var names=["","",""]
var capacity=4
var requested_seats=4
var min_seats=4
var max_seats=4
var invite=""
var state="Offline"
var hello=""
var started=0
var samples_sent=0
var samples_received=0

static func relative_slot(my_seat:int,other:int,count:int=4)->int:
 return posmod(other-my_seat,count)-1

func set_capacity(count:int):
 if count<min_seats or count>max_seats:return false
 if count!=capacity:
  capacity=count
  names.resize(count-1)
  names.fill("")
  layout_changed.emit(count)
 return true

func allowed_endpoint():
 return endpoint==URL or endpoint.begins_with("ws://127.0.0.1:")

func admission(who,key):
 return {"op":"create" if key=="" else "join","name":who,"code":key}

func handle_extension(_msg):
 pass

func open(nick:String,code:String=""):
 if sock:return
 var who=nick.strip_edges()
 if who.is_empty() or who.length()>20:
  state="Choose a display name first."
  changed.emit()
  return
 var key=code.strip_edges().to_upper().replace("-","").replace(" ","")
 if code!="" and key.length()!=16:
  state="Paste all 16 characters of the invite."
  changed.emit()
  return
 if not allowed_endpoint():
  leave("Unsupported voice server.")
  return
 sock=WebSocketPeer.new()
 sock.inbound_buffer_size=524288
 sock.outbound_buffer_size=8192
 sock.heartbeat_interval=10.
 started=Time.get_ticks_msec()
 state="Waking the voice service…"
 hello=JSON.stringify(admission(who,key))
 if sock.connect_to_url(endpoint)!=OK:
  leave("Could not reach voice. Try again.")
  return
 changed.emit()

func admitted(_msg):
 pass

func connected():
 return seat>=0 or spectating

func leave(message="Offline"):
 if sock:
  sock.close()
  sock=null
 seat=-1
 spectating=false
 watch_requested=false
 roster_names=[]
 set_capacity(requested_seats)
 names.fill("")
 state=message
 invite=""
 hello=""
 changed.emit()

func _process(_dt):
 if sock==null:return
 sock.poll()
 if not connected() and Time.get_ticks_msec()-started>85000:
  leave("Connection timed out. Try again.")
  return
 if sock.get_ready_state()==WebSocketPeer.STATE_OPEN and hello!="":
  sock.set_no_delay(true)
  sock.send_text(hello)
  hello=""
  state="Taking a seat…"
  changed.emit()
 for k in mini(128,sock.get_available_packet_count()):
  var packet=sock.get_packet()
  if sock.was_string_packet():
   var msg=JSON.parse_string(packet.get_string_from_utf8())
   if not msg is Dictionary:continue
   if msg.get("op")=="error":
    leave(str(msg.get("message","Join failed.")).left(70))
    return
   if msg.get("op")!="room":
    handle_extension(msg)
    if sock==null:return
    continue
   if not msg.get("names") is Array:continue
   var count=msg.names.size()
   var mine=int(msg.get("seat",-1))
   var watching=msg.get("spectate",false)==true
   var invalid=(mine!=-1 if watching else mine<0 or mine>=count)
   if invalid or watching!=watch_requested or (connected() and (seat!=mine or capacity!=count)) or not set_capacity(count):
    leave("Room size does not match this game.")
    return
   seat=mine
   spectating=watching
   roster_names=msg.names.duplicate()
   invite=msg.get("code","")
   for remote in capacity:
    if remote!=maxi(0,mine):names[relative_slot(maxi(0,mine),remote,capacity)]=str(msg.names[remote]).left(20)
   admitted(msg)
   state="Connected"
   changed.emit()
  elif seat>=0 and packet.size()==Codec.BYTES and packet[0]<capacity and packet[0]!=seat and packet[3]<=88:
   var slot=relative_slot(seat,packet[0],capacity)
   if names[slot]!="":
    samples_received+=1
    received.emit(slot,packet)
 if sock and sock.get_ready_state()==WebSocketPeer.STATE_CLOSED:
  leave("Disconnected. Check the service and rejoin.")

func publish(frame:PackedByteArray):
 if seat<0 or not sock or frame.size()!=Codec.BYTES:return
 if sock.get_ready_state()==WebSocketPeer.STATE_OPEN and sock.get_current_outbound_buffered_amount()<Codec.BYTES*5:
  if sock.put_packet(frame)==OK:samples_sent+=1

func _exit_tree():
 if sock:sock.close()
