// Blender exports bottom-centred positions and normals in Y-up space.
// Positions are fixed-point centimetres. Transform in the table's coordinate system.
const meshData = Object.fromEntries(Object.entries(PIECES).map(([name,mesh]) => {
  const v = Float32Array.from(mesh.v,n=>n/10000), index = Uint16Array.from(mesh.i)
  let height = 0
  for(let p=1;p<v.length;p+=6) height=Math.max(height,v[p])
  return [name,{v,index,height}]
}))
const housePaint={'#ef5444':'#d23236','#54a1ed':'#2464bb','#47b47d':'#099459','#e1b54e':'#fabc29'}
function piece(name,x,y,z,paint,scale=1,angle=0){
  const {v,index,height}=meshData[name], a=cos(angle), b=sin(angle)
  const [r,g,blue]=color(housePaint[paint]||paint)
  const face=name==='first'||name==='atomics'
  use(face?name:'')
  for(let idx of index){
    const i=6*idx, px=v[i], py=v[i+1], pz=v[i+2]
    const nx=v[i+3],ny=v[i+4],nz=v[i+5]
    geometry.push(x+scale*(px*a+pz*b),y+scale*py,z+scale*(pz*a-px*b),
                 nx*a+nz*b,ny,nz*a-nx*b,r,g,blue)
    if(face && ny>.91){
      const size=name==='first'?2.64115:1.72205
      geometry.push(.5+px/size,.5+pz/size,1)
    } else {
      geometry.push(px+.41*pz,py+.85*pz,9)
    }
  }
  return height*scale
}
function pawn(x,y,z,col,mentat=false){
  const turn=mentat?-.3:.15+.18*sin(x*.32+z*.31)
  shade(x+.88,y,z+.65,5.28,3.63)
  shade(x,y+.015,z,3.67,2.48)
  piece(mentat?'mentat':'agent',x,y+.018,z,mentat?'#342932':col,mentat?2.38:2.85,turn)
}
function troop(x,y,z,col,size=1.7){
  shade(x+.28,y,z+.17,size*1.64)
  piece('cube',x,y+.014,z,col,size/.805,Math.sin(x+z)*.025)
}
function supply(x,z,id,amount){
  // Single pieces and larger five-unit tokens share four stacks in each tray.
  const water=id==='water', big=water?0:Math.floor(amount/5), small=amount-5*big
  const units=big+small, heights=[.698,.698,.698,.698]
  for(let i=0;i<Math.min(units,20);i++){
    const slot=i%4, ox=units===1?0:(slot%2-.5)*3.75, oz=units<3?0:(Math.floor(slot/2)-.5)*3.76
    const key=water?'water':id+(i<big?'-5':'-1')
    const ink=water?'#52c7fa':id==='spice'?'#ff781d':'#e1dfd8'
    heights[slot]+=piece(key,x+ox,heights[slot],z+oz,ink,water?2.02:2.19,.19*sin(3*i+1))
  }
}
