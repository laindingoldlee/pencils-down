// The controls live only as long as the current match view.
export function controls(root,signal,{tap,escape,sound,canPlay,mode,pan}){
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
    if(e.code==='Tab'){
      const dialog=root.querySelector('.ab-card');
      if(!dialog)return;
      const items=[...dialog.querySelectorAll('button:enabled')];
      if(e.target===(e.shiftKey?items[0]:items.at(-1))||!dialog.contains(e.target)){
        e.preventDefault();(e.shiftKey?items.at(-1):items[0])?.focus();
      }
      return;
    }
    const arrows={ArrowLeft:[54,0],ArrowRight:[-54,0],ArrowUp:[0,54],ArrowDown:[0,-54]};
    if(canPlay()&&arrows[e.code]){e.preventDefault();pan(...arrows[e.code]);return;}
    if(e.repeat){if(e.code==='Enter'||e.code==='Space')e.preventDefault();return;}
    sound.wake();
    if(e.key==='Escape')return escape();
    if(e.code==='KeyV'&&sound.armed){e.preventDefault();sound.press();return;}
    if(!canPlay())return;
    const cmd={KeyB:mode()==='top'?'reset':'top',KeyG:'wave',KeyT:'sound',KeyF:'menu',Home:'fit',
      Equal:'closer',Minus:'farther',NumpadAdd:'closer',NumpadSubtract:'farther'}[e.code]||
      (/^[1-8]$/.test(e.key)?'cast:'+e.key:null);
    if(cmd){
      e.preventDefault();tap(cmd);
      if(cmd.startsWith('cast:'))root.querySelector('[data-ab="go:'+e.key+'"]')?.focus({preventScroll:true});
    }
  });
}
