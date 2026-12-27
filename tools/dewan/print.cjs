// Print artwork for the Blender meshes. One drawing unit = 0.1 mm.
'use strict';
const {createCanvas,Path2D}=require('@napi-rs/canvas');
const fs=require('node:fs');
const dest=process.argv[2] || 'build';
fs.mkdirSync(dest,{recursive:true});
let s=482311;
const rand=()=>((s=Math.imul(1664525,s)+1013904223>>>0)/4294967296);
const range=(a,b)=>a+(b-a)*rand(), any=a=>a[Math.floor(rand()*a.length)];
const {sin,cos,PI,sqrt,hypot}=Math, tau=2*PI, r=320/sqrt(3);
let canvas,c;
function start(w,h,scale=2){
  canvas=createCanvas(Math.round(w*scale),Math.round(h*scale)); c=canvas.getContext('2d');
  c.scale(scale,scale);c.lineJoin='round';c.lineCap='round';
}
function save(name,grain=3){
  // Vary the paper fibres a little at the texel scale.
  const p=c.getImageData(0,0,canvas.width,canvas.height),d=p.data;
  for(let i=0;i<d.length;i+=4){
    const f=(rand()+rand()+rand()-1.5)*grain*2;
    for(let j=0;j<3;j++) d[i+j]+=f;
  }
  c.resetTransform();c.putImageData(p,0,0);
  fs.writeFileSync(dest+'/'+name+'.png',canvas.toBuffer('image/png'));
}
function draw(path,fill,ink,width=1){
  if(typeof path==='string')path=new Path2D(path);
  if(fill){c.fillStyle=fill;c.fill(path)}
  if(ink){c.lineWidth=width;c.strokeStyle=ink;c.stroke(path)}
}
function poly(points,close=true){
  let p=new Path2D();points.forEach(([x,y],i)=>i?p.lineTo(x,y):p.moveTo(x,y));if(close)p.closePath();return p;
}
function oval(x,y,a,b,fill,ink,width=1,angle=0){
  let p=new Path2D();p.ellipse(x,y,a,b,angle,0,tau);draw(p,fill,ink,width);
}
function at(x,y,rotation,scale,fn){
  c.save();c.translate(x,y);c.rotate(rotation);c.scale(scale,scale);fn();c.restore()
}
function gradient(x,y,a,b,colors){
  let g=c.createLinearGradient(x,y,a,b);
  colors.forEach((q,i)=>g.addColorStop(i/(colors.length-1),q));
  return g
}
function wash(palette,n,w,h,min,max,alpha){
  for(let i=0;i<n;i++){
    const x=range(-w,w),y=range(-h,h),l=range(min,max),u=l*range(.15,.9),t=range(-.8,.8);
    const points=[];
    for(let j=0;j<14;j++){
      let f=tau*j/14,m=cos(f)*l*range(.8,1.1),k=sin(f)*u*range(.6,1.2);
      points.push([x+m*cos(t)-k*sin(t),y+k*cos(t)+m*sin(t)])
    }
    c.globalAlpha=range(alpha*.25,alpha);draw(poly(points),any(palette))
  }
  c.globalAlpha=1
}
function ripple(x,y,size,col,bg){
  oval(x,y,size,size,bg)
  for(let k=range(3,11);k<=size;k+=range(4.1,5.4)){
    let p=new Path2D(),a=rand()*tau;
    p.arc(x,y,k,a,a+range(5,6.28));draw(p,null,col,range(.95,1.8))
  }
}
function paper(){
  draw('M-300 -300h600v600h-600Z','#f8f1d3');
  for(let i=0;i<35;i++){
    let a=i*2.4;let l=range(122,205);
    ripple(cos(a)*l,sin(a)*l,range(25,62),'#bca879','#f5edce');
  }
  for(let i=0;i<5;i++)oval(0,0,104-i*9,104-i*9,null,'#ddcc9b65',1.5);
  c.save();c.scale(.52,.52);
  draw('M-64 41L-67 -24L0 -65L66 -24L62 42L7 57L0 65L-8 57Z','#423834','#b79a55',6)
  draw('M-50 31L-51 -17L0 -49L50 -17L49 30L0 46Z',null,'#efaf30',4);
  draw('M-37 19L-32 1L-23 -12L-5 -12L0 -21L20 -19L35 19L16 19Q0 -6 -16 19Z','#fab732');
  oval(0,-34,5,5,'#eda124')
  c.restore();
}
const paint={
  rock:['#405261','#657784','#34495c','#85919a','#b2bfcc'],
  clay:['#e36d3c','#ed9450','#c84627','#fba95a','#992a24'],
  sand:['#f4ca5d','#ffe395','#dea248','#fff1b3','#d88f22'],
  leaf:['#829114','#aec332','#416324','#d3ce39','#233f20'],
  lake:['#31b6b9','#5bc9c4','#298e99','#9fe4d2','#239da4']
};
const logos={
  rock:'M-66 32L-29 -21L-16 -14L-2 -61L15 -39L26 -13L60 24L20 20L-11 13L-18 22Z',
  clay:'M-59 24L-44 -18L-36 -19L-30 -44L-16 -46L-9 -54L10 -49L15 -31L3 -32L-7 -22L-14 -21L-18 -6L-28 -7L-28 0L-20 0L-27 14L-35 15L-39 27Z M-12 -7L-8 -19L5 -20L9 -26L24 -25L27 -18L36 -18L39 -4L44 0L56 29L34 28L32 20L23 19L17 4L8 4L5 -5Z M-31 44L-22 18L-15 16L-10 -1L3 0L6 10L17 10L19 20L12 20L10 25L28 25L33 40L5 40L0 48L-27 50Z',
  sand:'M-68 39Q-50 21 -17 -3L-3 -18Q11 0 34 12L14 9L1 0L-10 9L-1 17L9 14L4 9L0 12L-4 8L2 5L16 10L13 20L-1 24Q-32 27 -68 39Z M-3 30L19 19L19 14Q46 15 67 36L29 28L-10 39Z M-7 -16L-4 -43Q-20 -43 -36 -35Q-32 -48 -18 -51L-35 -57Q-26 -65 -7 -55L-10 -71Q1 -67 2 -54L14 -66L11 -54Q26 -65 37 -56L16 -49Q31 -46 34 -36Q18 -43 4 -42L3 -15Z',
  leaf:'M-58 -8Q-54 -57 -6 -60Q47 -62 57 -15L25 -13L19 -23L15 -12L4 -11L12 0L29 -9L35 -7L16 9L16 24L35 39L24 42L15 36L19 55L7 47L2 36L-6 50L-12 44L-12 35L-27 44L-25 33L-11 20L-14 7L-36 -2L-31 -7L-16 -4L-18 -12Z M-9 -12L-5 -3L0 -6L-3 -12Z'
};
const inks={rock:['#202f44','#b3c7e5'],clay:['#881e12','#ffd287'],sand:['#ad5c0b','#fff0b3'],leaf:['#142e19','#c8db30']};
function symbol(type){
  const [a,b]=inks[type];draw(logos[type],a,b,3.5);
  draw(logos[type],a)
}
function mount(){
  draw('M-31 31L-20 12L-14 2L1 -27Q8 -37 12 -28L37 24Z',
    gradient(0,-31,-7,33,['#d9deeb','#95a3b1','#535a70','#3b485f','#36455700']));
  draw('M-4 -19L9 -30L20 -8L13 -13L10 -8L7 -11L1 -8Z','#fff9ed77');
  draw('M-24 27L5 -21L4 18Z','#34475933');
  draw('M-63 16L-35 -23L-20 -2L-15 -9 M25 14L47 -10L61 9',null,'#a6ceebc2',1.9)
}
function mesa(){
  const m=new Path2D('M-35 24L-26 -1L-23 -17L-14 -23L12 -24L20 -15L23 1L33 20L19 26Z');
  c.save();c.clip(m);draw(m,gradient(3,-24,-1,26,['#cc642f','#75402a','#9e4d2c','#69322a']));
  for(let i=0;i<20;i++){
    let v=range(-25,26);draw(poly([[-40,v],[40,v+range(-10,4)]],false),null,any(['#ec955299','#621d1888','#cc703f99']),range(.3,2.4))
  }
  draw('M-39 32L-15 -29L-6 4L-8 34Z','#ffbb4a33');c.restore()
  draw('M-55 22L-48 8L-42 8L-38 -14L-30 -13L-27 -35L-10 -37L-4 -19L2 -18L8 2L16 3L19 13M20 -13L26 -25L37 -27L41 -8L49 -9L56 14',null,'#ffbd7b',1.8);
}
function dune(){
  draw('M-39 17Q-6 -13 5 -15Q21 -1 44 13Q9 1 -39 17Z',gradient(0,-13,0,15,['#cf8c18','#edb842','#f7d378']));
  draw('M5 -15Q18 -5 41 11L8 0L-13 2Z','#ffec9d97');
  draw('M-61 7Q-46 -4 -31 -14L-22 -10L-25 -5L-31 -7L-27 -9M16 10L30 -6L38 -6L38 -12L31 -12L36 -18L50 -16L67 -24',null,'#ffecab',1.9)
}
function tree(){
  oval(1,19,32,6,'#3d4a1955');
  draw('M-6 21L-3 0L-14 -4L-4 -4L-3 -16L3 -13L4 3L12 -4L14 -3L5 9L8 22L2 19Z','#213720');
  draw('M-26 0L-21 -18L-6 -26L6 -28L21 -17L25 -2L17 -6L14 -2L-4 2Z',gradient(-7,-25,0,2,['#b8c01f','#657514','#223b1e']));
  draw('M-28 23L-33 16M-28 22L-26 13M-28 23L-21 17M25 11L34 7M26 13L27 6',null,'#dbe355',1.2)
}
function biome(t,angle){
  if(t==='home'){paper();return}
  const colors=paint[t];
  c.fillStyle=gradient(-60,-140,55,145,[colors[0],colors[1],colors[0]]);c.fillRect(-300,-300,600,600);
  wash(colors,65,200,200,13,100,.18);wash(colors,225,170,170,3,35,.155);
  if(t==='lake'){
    for(let i=0;i<125;i++){
      let a=rand()*tau,l=range(101,155);
      oval(cos(a)*l,sin(a)*l,range(.8,2),range(1,9),any(['#ffe79abb','#eafff1cc','#a2e8dcbb','#91daca']),null,0,a+range(-.13,.13))
    }
    return
  }
  const size=t==='leaf'?8:6;
  for(let i=0;i<size;i++){
    let a=i*tau/size+angle-PI/2+PI/size+range(-.15,.15),d=range(71,116);
    at(d*cos(a),d*sin(a),angle+range(-.4,.4),range(.6,1.25),({rock:mount,clay:mesa,sand:dune,leaf:tree})[t])
  }
  at(88*cos(angle-PI/2),88*sin(angle-PI/2),angle,.90,()=>symbol(t))
}
function berry(){
  const a='#ed8513',b='#ffb520';
  for(let i=0;i<5;i++)at(0,0,i*tau/5,1,()=>{
    draw('M-24 -16Q-17 -40 0 -50Q22 -34 24 -13L3 2Z','#ffdd64',a,2);
    draw('M-16 -19L-1 -44L-4 -26L2 -33L4 -24L12 -27L13 -19Z','#fff5ce');
    draw('M-8 -21L0 -37L7 -20M1 -28L8 -30',null,a,1.5)
  });
  oval(0,0,25,24,gradient(-24,9,20,-22,[a,'#ff9f07',b]),a,2);
  draw('M-19 -12Q-8 -26 12 -17Q-7 -22 -16 -7Z','#ffefae');
  draw('M-3 14Q4 41 0 55L4 57Q8 40 2 20Z',a)
}
function resource(type){
  c.shadowOffsetY=3;c.shadowBlur=6;c.shadowColor='#2a160a99';
  const rim='#fff4d6';
  if(type==='artifact'){
    oval(0,0,42,42,gradient(0,-42,-4,42,['#4b3534','#b29371']),rim,4);c.shadowColor='transparent';
    oval(0,10,20,19,null,'#fff2dc',2);
    oval(0,10,16,16,'#fff2dc');draw('M-6 8L1 0L6 9L-1 16Z','#785950');
    draw('M-16 -29Q-15 -14 -2 -13L-1 -8L3 -20Q14 -20 19 -31M-11 7L-10 11M10 10L11 6',null,rim,2.5)
  }else if(type==='pigment'){
    draw('M-36 21Q-32 -4 -11 -33Q-3 -43 6 -36Q25 -19 37 14Q44 31 19 33L-25 33Q-41 32 -36 21Z',gradient(0,-36,0,35,['#254987','#415fac']),rim,4);
    c.shadowColor='transparent';draw('M-28 20Q-9 -20 0 -22Q11 -15 29 19Z',rim);
    draw('M-16 12L-7 -1L-3 0L0 -8L7 4L13 5L18 12L1 7L-7 13Z','#345295');oval(2,23,27,3,rim)
  }else if(type==='crystal'){
    c.rotate(.76);draw('M-36 -28Q-36 -37 -25 -37L27 -37Q37 -37 37 -27L37 26Q37 38 26 38L-25 38Q-36 38 -36 26Z',gradient(0,-37,0,36,['#793578','#b3428c']),rim,4);c.shadowColor='transparent';
    draw('M-6 25L1 -13L19 -30L20 3L7 26Z M-12 21L-23 2L-12 -16L-6 0Z M9 26L20 11L28 10L22 24Z','#fff8e7');
    draw('M-3 24L13 1L12 -12L18 -26M4 -12L12 -12M-19 1L-13 2L-11 15M-13 2L-12 -13M13 1L20 3',null,'#863874',1.5)
  }else{
    draw(poly(Array.from({length:10},(_,i)=>{let a=tau*i/10,d=i%2?25:33;return [sin(a)*d,-cos(a)*d]})),rim,'#deb65f',1.2);
    c.shadowColor='transparent';at(0,0,0,.52,berry);
  }
}
function add(a,b){return [a[0]+b[0],a[1]+b[1]]}
function mix(a,b,t){return a.map((v,i)=>v*(1-t)+b[i]*t)}
function dir(i,d=320){return [d*cos(i*PI/3),d*sin(i*PI/3)]}
function ptKey(p){return p.map(Math.round).join('_')}
function rounded(pts,f){
  const a=[];
  pts.forEach((p,i)=>{
    const x=pts[(i+pts.length-1)%pts.length],y=pts[(i+1)%pts.length];
    const d=Math.min(f,hypot(p[0]-x[0],p[1]-x[1])*.48,hypot(p[0]-y[0],p[1]-y[1])*.48);
    const l=mix(p,x,d/hypot(p[0]-x[0],p[1]-x[1])),h=mix(p,y,d/hypot(p[0]-y[0],p[1]-y[1]));
    for(let j=0;j<=6;j++){const t=j/6;a.push(mix(mix(l,p,t),mix(p,h,t),t))}
  });
  return a
}
function edge(origin,i,n,amp){
  const a=add(origin,dir(i-.5,r)),b=add(origin,dir(i+.5,r)),line=[];
  for(let k=0;k<n;k++){
    let t=k/n;
    line.push(add(mix(a,b,t),dir(i,amp*(sin(t*tau)+.15*sin(t*2*tau)))));
  }
  return line
}
const cells=[[0,0],...Array.from({length:6},(_,i)=>dir(i))];
const outside=(o,i)=>!cells.some(a=>ptKey(a)===ptKey(add(o,dir(i))));
const contour=[];
for(let j=0;j<6;j++){
  for(let i=j-1;i<=j+1;i++){
    const seg=edge(dir(j),i,16,10);
    const prev=dir(j);
    for(let k=0;k<seg.length;k++){
      const off=Math.min(k,16-k),snug=off===0?3:off===1?1.25:off===2?.35:0;
      let p=add(seg[k],dir(i,-.9));
      if(snug>0) p=mix(p,prev,snug/r);
      contour.push(p)
    }
  }
}
function territory(types,res,name){
  start(1120,1120,2);c.translate(560,560);
  c.fillStyle='#f6edd0';c.fillRect(-562,-562,1124,1124);
  let paths=[];
  cells.forEach((o,j)=>{
    const pts=[];
    for(let i=0;i<6;i++)pts.push(...edge(o,i,20,outside(o,i)?10:8));
    const p=poly(pts);paths.push(p);c.save();c.clip(p);
    at(...o,0,1,()=>biome(types[j],(j-1)*PI/3+PI/2+range(-.22,.22)));
    c.restore();
  });
  for(let i=1;i<7;i++){
    if(types[i]==='lake')continue;
    draw(paths[i],null,'#8b632944',2);draw(paths[i],null,'#fff2b969',.95)
  }
  for(const [j,name] of res)at(...dir(j+.5,160*sqrt(3)),j*.38,1,()=>resource(name));
  save(name,3.6)
}
territory(['home','clay','clay','rock','rock','clay','sand'],[[1,'artifact'],[4,'pigment']],'start');
territory(['lake','leaf','leaf','lake','sand','rock','lake'],[[0,'berry'],[3,'artifact'],[5,'pigment']],'river');
const star=rounded(Array.from({length:10},(_,i)=>{let d=i%2?62:84;return [sin(tau*i/10)*d,-cos(tau*i/10)*d]}),7);
start(180,180,4);c.translate(90,90);
c.fillStyle='#f8efcc';c.fillRect(-91,-91,182,182);
for(let i=0;i<9;i++)ripple(...dir(.65*i,89),42,'#dec694','#f8efcc');
at(0,0,.26,1.05,berry);save('berry',3.5);
fs.writeFileSync(dest+'/outline.json',JSON.stringify({contour,star,cells}));

// Reverse of a story tile. The line-work is reconstructed, including the
// portion hidden by the photographer's shadow in the reference.
function storyBack(){
  start(600,700,3);c.fillStyle='#f6ebc9';c.fillRect(0,0,600,700);
  at(300,350,0,1,()=>wash(['#dcd1a6','#fffce2','#ecdfa8'],140,300,380,28,145,.16));
  const ink='#baa97f',line=(p,w=2)=>draw(p,null,ink,w);
  draw('M0 405Q71 410 77 442L118 441Q129 440 133 454L147 484L214 484Q229 482 232 500L259 500Q278 499 282 516L389 516Q396 489 411 488L479 489Q498 480 509 458L531 457L546 439L600 445V700H0Z','#c8b48b');
  for(let i=0;i<2;i++){
    c.save();if(i){c.translate(600,12);c.scale(-1,1)}
    line('M-15 36L21 35L31 53L52 47L49 36L40 35L43 41M63 0L103 43L98 58L111 66L116 56L108 54L106 57 M119 -6L171 41L157 52L140 44L148 38L157 43 M-9 90L70 89L85 106L77 115L63 111L69 103L75 107 M-8 123Q24 130 44 116M194 5L221 32L210 46L191 37L200 30L209 34');
    draw('M-12 539L66 541L90 518L109 538L89 556L82 547L93 537M-6 526L47 526L60 509L53 503L42 513M-10 640L51 644L79 618L66 608L57 617L66 621M-16 585L70 586L102 563L121 577L106 590L100 584L107 577',null,'#f0ddb5',3);
    c.restore()
  }
  line('M204 148Q218 108 240 130Q262 81 284 67Q300 35 320 82L345 124 M307 69L347 65L381 124M375 114L400 95L430 128 M272 139Q295 109 314 139M210 92L240 62L257 71M420 200Q445 168 466 196 M508 195L525 153L543 151L550 128L566 124L577 157L585 155L598 171M514 168L532 166M553 140L560 140M526 224L548 190L584 197');
  draw('M309 116L312 91Q319 81 325 96L330 116Z',ink);
  const glyphs={
    tree:'M0 6L0 -21M0 -7L10 -16M-2 -7Q-28 -4 -24 -19Q-16 -41 -3 -32Q13 -54 27 -27Q30 -8 14 -10L4 -5',
    fir:'M0 3L0 -45M0 -52L-9 -23L9 -25Z M-4 -21L-14 -5L11 -6L5 -24',
    walker:'M-19 0L-10 -33L-3 -59L7 -57L15 -30L22 -1Z M-12 -31L13 -31M-8 0L-8 10M10 0L9 10 M15 -28L26 -23M26 -48L26 11',
    cactus:'M1 0L0 -39M-1 -17Q-15 -13 -10 -33M0 -10Q12 -8 11 -30',
    grass:'M-5 -1L-9 -9M0 -3L0 -15M6 -3L9 -11',
    bush:'M-16 -1Q-9 -17 0 -6Q11 -17 17 -3',
    hill:'M-18 -1Q-1 -23 14 -2',
    steps:'M-4 -7L7 -7 M-7 0L4 0M-10 7L0 7'
  };
  for(const [x,y,t,k] of [[123,200,'tree',1.6],[192,148,'fir',1],[180,200,'fir',.7],[477,196,'tree',1],[393,187,'fir',1.1],[452,144,'fir',.6],[467,316,'cactus',1],[512,261,'cactus',.7],[108,350,'walker',1],[164,395,'walker',1.4],[461,417,'walker',1.2],[539,381,'walker',1.05],[322,130,'steps',1],[302,160,'steps',1],[395,224,'steps',1],[420,249,'steps',1],[434,282,'steps',1],[159,422,'steps',1],[102,382,'steps',1],[530,405,'steps',1],[471,449,'steps',1]]){
    at(x,y,range(-.07,.07),k,()=>line(glyphs[t],1.8/k))
  }
  for(let j=0;j<8;j++)for(let i=0;i<14;i++){
    let x=i*43+range(1,21),y=185+j*41+range(1,19);
    if((x>190&&x<410&&y>221&&y<465)||(x>65&&x<199&&y>284&&y<422)||(x>422&&x<566&&y>313&&y<422)||rand()>.64)continue;
    at(x,y,range(-.18,.18),range(.65,1.15),()=>line(glyphs[any(['hill','grass','bush','hill'])],2))
  }
  for(let i=0;i<110;i++){
    let x=range(-10,610),y=range(520,701);
    if((x<120||x>480)&&y<650)continue;
    at(x,y,range(-.18,.18),range(.4,1.3),()=>draw(any(['M-19 3Q3 -6 23 3','M-6 -1L6 -2','M-8 0L-4 -7L7 -7L9 0']),null,'#f4ddab',1.6))
  }
  [[105,445],[200,474],[373,474],[442,470],[488,439],[302,482]].forEach(([x,y])=>oval(x,y,9,6,ink));
  const dark='#433e38',gold=gradient(240,277,316,445,['#fec33a','#efae25','#cd8117']);
  draw('M202 442L216 250Q221 212 264 221L356 245Q387 256 390 289L393 439L336 439L301 466L265 440Z','#d3c297');
  draw('M230 426L244 266Q248 237 271 244L348 267Q361 270 364 290L373 425L339 425L303 457L267 425Z',dark,dark,5);
  draw('M247 372L257 267Q257 253 269 257L346 281L353 372M245 400L244 410L273 412L302 438L334 412L359 411L359 400',null,gold,11);
  draw('M246 381L264 381L277 282L304 290L312 300L331 299L340 380L358 380L358 391L246 392Z M284 401L319 401L302 420Z',gold);
  for(let j=0;j<7;j++){
    let y=314+j*8+(j>0?5:0)+(j>3?6:0);
    for(let x=[276,284,278,283,276,274,273][j];x<329;x+=8)draw(poly([[x,y],[x+range(3,6),y-.5]],false),null,'#9f5b0b',2.3)
  }
  save('reverse',3.3)
}
storyBack();
