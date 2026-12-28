import {mount} from './ui.mjs';
import {manual} from './manual.mjs';
export default function create(api){
 let ui,root,rev=-1;
 const fetchModel=async id=>{
  const r=await fetch(id==='observatory'?new URL('./observatory.glb',import.meta.url):'/bay/'+id+'.glb',{signal:api.signal});
  if(!r.ok)throw Error('Unable to load model');return r.arrayBuffer()
 };
 return {
  settings(state){
   const n=state.players.filter(p=>p.connected||p.bot).length;
   return '<p>暮光油畫 Ⅴ　·　4–8 人　·　三局計分</p><p>'+(n<4?'還差 '+(4-n)+' 位玩家。可邀請朋友或加入電腦玩家。':n>8?'請減至八位玩家再開局。':'已就座 '+n+' 人。開局後點桌上角色面板查看身分與戒律。')+'</p>'
  },
  render(main,state){
  const v=state.game;
  if(!ui||!main.contains(root)){
   ui?.stop();root=document.createElement('section');main.replaceChildren(root);
   ui=mount(root,manual,fetchModel,{play:m=>api.emit('pick',m),leave:()=>api.emit('toRoom')});rev=-1
  }
  const people=v.ids.map(id=>state.players.find(p=>p.pid===id));
  ui.setView({...v,host:state.you===state.hostPid,names:people.map(p=>p?.name||'訪客'),avatars:people.map(p=>p?.avatar||'fox')},rev<0);rev=v.rev
 },stop(){ui?.stop();ui=null},myMove:state=>state.game?.moves?.length?'輪到你行動了':''}
}
