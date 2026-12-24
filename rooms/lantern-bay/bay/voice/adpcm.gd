extends RefCounted
# Independent IMA blocks. Seat, predictor, step index, then 320 mono samples.
const STEPS=[7,8,9,10,11,12,13,14,16,17,19,21,23,25,28,31,34,37,41,45,50,55,60,66,73,80,88,97,107,118,130,143,157,173,190,209,230,253,279,307,337,371,408,449,494,544,598,658,724,796,876,963,1060,1166,1282,1411,1552,1707,1878,2066,2272,2499,2749,3024,3327,3660,4026,4428,4871,5358,5894,6484,7132,7845,8630,9493,10442,11487,12635,13899,15289,16818,18500,20350,22385,24623,27086,29794,32767]
const INDEX=[-1,-1,-1,-1,2,4,6,8]
const RATE=16000
const N=320
const BYTES=164
var predictor=0
var step_id=0
var peak=0.
var prev=0.
var hp=0.

func reset():
 predictor=0
 step_id=0
 peak=0.
 prev=0.
 hp=0.

func encode(input:PackedVector2Array)->PackedByteArray:
 var out=PackedByteArray()
 if input.size()<N:return out
 out.resize(BYTES)
 out.encode_s16(1,predictor)
 out[3]=step_id
 peak=0.
 var a=0
 for i in N:
  var b=int((i+1)*input.size()/N)
  var x=0.
  for j in range(a,b):x+=input[j].x+input[j].y
  x*=.5/(b-a)
  a=b
  hp=clampf(x-prev+.976*hp,-1.,1.)
  prev=x
  peak=maxf(peak,absf(hp))
  var delta=roundi(hp*32767)-predictor
  var step:int=STEPS[step_id]
  var bits=8 if delta<0 else 0
  var error=absi(delta)
  var diff=step>>3
  if error>=step:
   bits|=4
   diff+=step
   error-=step
  step>>=1
  if error>=step:
   bits|=2
   diff+=step
   error-=step
  step>>=1
  if error>=step:
   bits|=1
   diff+=step
  predictor=clampi(predictor+(-diff if bits&8 else diff),-32768,32767)
  step_id=clampi(step_id+INDEX[bits&7],0,88)
  out[4+(i>>1)]|=bits<<((i&1)*4)
 return out

static func decode(frame:PackedByteArray)->PackedVector2Array:
 var out=PackedVector2Array()
 if frame.size()!=BYTES or frame[3]>88:return out
 var sample=frame.decode_s16(1)
 var idx=frame[3]
 out.resize(N)
 for i in N:
  var bits=(frame[4+(i>>1)]>>((i&1)*4))&15
  var step:int=STEPS[idx]
  var diff=step>>3
  if bits&4:diff+=step
  if bits&2:diff+=step>>1
  if bits&1:diff+=step>>2
  sample=clampi(sample+(-diff if bits&8 else diff),-32768,32767)
  idx=clampi(idx+INDEX[bits&7],0,88)
  var val=sample/32768.
  out[i]=Vector2(val,val)
 return out
