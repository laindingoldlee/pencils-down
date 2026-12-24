extends SceneTree
const Link=preload("res://voice/room_link.gd")
const Codec=preload("res://voice/adpcm.gd")
var peers=[]
var seen=[]
func _initialize():
 call_deferred("begin")
func check(ok,label):
 if not ok:
  push_error("FAIL "+label)
  quit(1)
  return
 print("PASS ",label)
func begin():
 for k in 4:
  var peer=Link.new()
  peer.endpoint="ws://127.0.0.1:3459/lantern/voice/v1"
  peers.append(peer)
  root.add_child(peer)
  peer.received.connect(func(slot,frame):seen.append([k,slot,frame.size()]))
  peer.open("Player"+str(k),"" if k==0 else peers[0].invite)
  for j in 100:
   await create_timer(.01).timeout
   if peer.seat>=0 or not peer.sock:break
  check(peer.seat==k,"room seat "+str(k)+" "+peer.state)
  if peer.seat!=k:return
 await create_timer(.08).timeout
 var codec=Codec.new()
 var empty=PackedVector2Array()
 empty.resize(960)
 var block=codec.encode(empty)
 check(block.size()==164 and Codec.decode(block).size()==320,"silent 20 ms encode/decode")
 for k in 4:peers[k].publish(block)
 await create_timer(.2).timeout
 check(seen.size()==12,"four senders, three recipients each")
 for k in 4:
  for j in 3:check(seen.has([k,j,164]),"receiver "+str(k)+" spatial slot "+str(j))
 peers[2].leave()
 await create_timer(.12).timeout
 check(peers[0].names[1]=="","disconnected seat released")
 for p in peers:p.leave()
 await create_timer(.08).timeout
 quit()
