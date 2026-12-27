// The controls live only as long as the current match view.
export function controls(root,signal,{tap,escape,sound,canPlay,mode}){
  const on=(target,key,handler)=>target.addEventListener(key,handler,{signal});
  const talk=root.querySelector('.ab-talk');
  on(root,'pointerdown',()=>sound.wake());
  on(talk,'pointerdown',e=>{
    if(!e.isPrimary||e.button!==0)return;
    e.preventDefault();talk.setPointerCapture(e.pointerId);sound.press();
  });
  for(const event of ['pointerup','pointercancel','lostpointercapture'])on(talk,event,()=>sound.release());
  on(window,'blur',()=>sound.release());
  on(document,'visibilitychange',()=>{if(document.hidden)sound.release();});
  on(window,'keyup',e=>{if(e.code==='KeyV')sound.release();});
  on(window,'keydown',e=>{
    if(e.defaultPrevented||e.altKey||e.metaKey||e.ctrlKey||e.target.closest?.('input,textarea,select,[contenteditable]'))return;
    if(e.repeat){if(e.code==='Enter'||e.code==='Space')e.preventDefault();return;}
    sound.wake();
    if(e.key==='Escape')return escape();
    if(e.code==='KeyV'&&sound.armed){e.preventDefault();sound.press();return;}
    if(!canPlay())return;
    const cmd={KeyB:mode()==='top'?'reset':'top',KeyG:'wave',KeyT:'sound',KeyF:'menu',Home:'reset'}[e.code]||
      (/^[1-8]$/.test(e.key)?'cast:'+e.key:null);
    if(cmd){e.preventDefault();tap(cmd);}
  });
}
