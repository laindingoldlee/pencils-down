// Reframe the microphone into 20 ms mono blocks at 16 kHz.
// The output of this node stays silent. No sidetone or recordings.
class SeatInput extends AudioWorkletProcessor {
 constructor(){
  super();this.samples=new Int16Array(320);
  this.position=this.phase=this.sum=this.count=0;
 }
 process(inputs){
  const channel=inputs[0][0];
  if(!channel)return true;
  for(const value of channel){
   this.sum+=value;this.count++;
   this.phase+=16000;
   if(this.phase>=sampleRate){
    this.phase-=sampleRate;
    this.samples[this.position++]=Math.round(32767*Math.max(-1,Math.min(1,this.sum/this.count)));
    this.sum=this.count=0;
    if(this.position===320){
     this.port.postMessage(this.samples.buffer,[this.samples.buffer]);
     this.samples=new Int16Array(320);this.position=0;
    }
   }
  }
  return true;
 }
}
registerProcessor('abraca-input',SeatInput);
