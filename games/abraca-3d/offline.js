import createGame from './public/client.js';
import engine from './engine.js';
const names=['你','星羽','青焰','墨月','晨曦'];
const main=document.querySelector('main');
let game, timer, seats=engine.defaultSeats;
const labels=Object.fromEntries(names.map((name,i)=>['p'+i,name]));
const ctx={
  onlineIds:()=>Object.keys(labels).slice(0,seats),
  isHost:p=>p==='p0',
  broadcast(){
    clearTimeout(timer);
    client.render(main,{you:'p0',hostPid:'p0',game:engine.view(game,'p0')});
    const pid=game.order[game.i];
    if(pid==='p0')return;
    const plan=engine.bot(game,pid);
    if(plan)timer=setTimeout(()=>engine.pick(game,pid,plan.move),plan.delay);
  }
};
const client=createGame({
  player:pid=>({avatar:({p0:'luma',p1:'sprig',p2:'ember',p3:'owl',p4:'miso'})[pid]}), esc:s=>s, nameOf:id=>labels[id], on:()=>{}, isHost:()=>true,local:true,toast:s=>window.alert(s),
  async emit(type,data){
    if(type==='pick')return engine.pick(game,'p0',data);
    if(type==='again'){
      engine.stop(game);
      seats=data.count||seats;
      game=engine.start(ctx);
      ctx.broadcast();
    }
    return {ok:true};
  }
});
game=engine.start(ctx);
ctx.broadcast();
