'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
test('Synthetic audio follows the seat and each recipient can mute a single speaker',async t=>{
 const {connectCrew}=await import('../public/crew-voice.mjs');
 const receive=new Map(),angles=[],sends=[],played=[];
 class Audio{
  state='running';currentTime=1;
  createGain(){return {gain:{},connect(){}}}
  createBuffer(){return {getChannelData:()=>new Float32Array(320)}}
  createBufferSource(){return {connect(){},start(time){played.push(time)}}}
  createStereoPanner(){return {connect(){},disconnect(){},pan:{setTargetAtTime:v=>angles.push(v)}}}
  async close(){}
 }
 const original=Object.getOwnPropertyDescriptor(globalThis,'navigator');
 Object.defineProperty(globalThis,'navigator',{configurable:true,value:{userActivation:{hasBeenActive:true}}});
 globalThis.window=new EventTarget();globalThis.document=new EventTarget();
 globalThis.AudioContext=window.AudioContext=Audio;
 t.after(()=>{
  if(original)Object.defineProperty(globalThis,'navigator',original);else delete globalThis.navigator;
  delete globalThis.AudioContext;delete globalThis.window;delete globalThis.document;
 });
 const api={S:{connected:true},st:{game:{match:'m'},you:'self'},
   subscribe:(name,f)=>{receive.set(name,f);return ()=>receive.delete(name)},send:(...args)=>sends.push(args)};
 const places=new Map([['self',{x:0,z:2}],['left',{x:-1,z:0}],['right',{x:1,z:0}]]);
 const THREE={Vector3:class{set(x,y,z){Object.assign(this,{x,y,z});return this}applyQuaternion(){return this}},Quaternion:class{}};
 const voice=connectCrew({api,THREE,places,camera:{getWorldQuaternion(){}},pid:'self',match:'m'});
 voice.sync();assert.equal(voice.micOn,false);
 const speak=from=>receive.get('dewan:voice')('m',from,new Int16Array(320).fill(5000).buffer);
 speak('left');assert.ok(voice.speaking('left'));voice.mutePlayer('left',true);speak('left');
 assert.equal(voice.speaking('left'),false);speak('right');
 assert.equal(played.length,2);assert.ok(angles[0]<0&&angles[1]>0);
 voice.mute(true);speak('right');assert.equal(played.length,2);
 voice.dispose();assert.equal(receive.size,0);assert.deepEqual(sends.at(-1),['dewan:crew','m',false]);
});
