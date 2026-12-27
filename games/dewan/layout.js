/* Local Blender units. North = negative Z after glTF export. */
function terrainLayout(index, players=3, variant='base', seed=0, covered=true) {
 const {tiles,directions,sites}=index
 if(!sites[players]||!['base','volcano','downpour'].includes(variant)) throw Error('Unknown setup')
 const reference=seed===0&&players===3&&variant==='base'
 let state=seed>>>0
 const random=()=>{state=(Math.imul(1664525,state)+1013904223)>>>0;return state/4294967296}
 const pick=(group,n)=>{
   let ids=tiles.filter(t=>t.group===group).map(t=>t.id)
   if(!reference)for(let i=ids.length-1;i>0;i--){let j=Math.floor(random()*(i+1));[ids[i],ids[j]]=[ids[j],ids[i]]}
   return ids.slice(0,n)
 }
 const ids=[...pick('starting',players),...pick('neutral',players)]
 if(variant!=='base')ids[players]=variant==='volcano'?'X1':'X2'
 const result={seed,players,variant,territories:[],spaces:[],resources:[],overlays:[]}
 ids.forEach((id,i)=>{
   const t=tiles.find(o=>o.id===id),[x,y]=sites[players][i]
   const rotation=reference?0:Math.floor(random()*6)
   result.territories.push({id,x,y,rotation})
   t.cells.forEach(cell=>{
     const a=cell.index,[u,v]=directions[a===0?0:1+(a-1+rotation)%6]
     result.spaces.push({id:id+'-'+a,tile:id,index:a,x:x+u,y:y+v,base:cell.type,effective:cell.type})
   })
   for(const e of t.edges)result.resources.push({kind:e.kind,tile:id,spaces:e.cells.map(j=>id+'-'+j),berries:e.kind==='Berry'?2:0})
 })
 const adjacent=(a,b)=>3*(a.x-b.x)**2+(a.y-b.y)**2===4
 // Example of an event sequence on an empty map. Its seed also chooses the targets.
 if(variant!=='base'&&covered){
   const lava=variant==='volcano',effect=lava?'Lava':'Water'
   for(let i=0;i<5;i++){
     let choices=result.spaces.filter(p=>!['Home','Water','Volcano','Lava'].includes(p.effective)&&
       result.spaces.some(o=>(o.effective===effect||lava&&o.base==='Volcano')&&adjacent(o,p)))
     if(!choices.length) break
     let preferred=choices.filter(p=>p.tile===ids[players])
     if((lava&&i<2||!lava&&i===0)&&preferred.length)choices=preferred
     let p=choices[Math.floor(random()*choices.length)]
     result.overlays.push({space:p.id,marker:lava?'Lava':'Flood'})
     p.effective=effect
   }
 }
 return result
}
if(typeof module!=='undefined')module.exports=terrainLayout
