
const fs=require('fs'),sharp=require('sharp'),crypto=require('crypto')
const ar=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join(''),cream='#fff9dc',wh='#fffdf2',black='#120e0e',sand='#d1b583'
const shape=(typ,attr,f,s='none',w=1,o=1)=>'<'+typ+' '+attr+' fill="'+f+'" stroke="'+s+'" stroke-width="'+w+'" opacity="'+o+'"/>'
const p=(d,...v)=>shape('path','d="'+d+'"',...v)
const c=(x,y,r,...v)=>shape('circle','cx="'+x+'" cy="'+y+'" r="'+r+'"',...v)
const r=(x,y,w,h,f,s='none',sw=1,rx=0,o=1)=>shape('rect','x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+rx+'"',f,s,sw,o)
const e=(x,y,rx,ry,...v)=>shape('ellipse','cx="'+x+'" cy="'+y+'" rx="'+rx+'" ry="'+ry+'"',...v)
const g=(s,x=0,y=0,z=1,a=0,o=1)=>'<g transform="translate('+x+' '+y+') rotate('+a+') scale('+z+')" opacity="'+o+'">'+s+'</g>'
const t=(s,x,y,f=14,color=wh,weight=800,align='middle',ls=0,font='Lato')=>'<text x="'+x+'" y="'+y+'" font-family="'+font+',sans-serif" font-weight="'+weight+'" font-size="'+f+'" text-anchor="'+align+'" fill="'+color+'" letter-spacing="'+ls+'">'+s+'</text>'
const u=id=>'url(#'+id+')'
const grad=(id,a,rad=false)=>{let type=rad?'radialGradient':'linearGradient';return '<'+type+' id="'+id+'" '+(rad?'cx="32%" cy="23%" r="79%"':'x1="14%" y1="0%" x2="35%" y2="100%"')+'>'+a.map((q,i)=>'<stop stop-color="'+q+'" offset="'+(i/(a.length-1))+'"/>').join('')+'</'+type+'>'}
const poly=(x,y,r,n,a=0,r2=r)=>'M'+Array.from({length:n},(_,i)=>[x+(i%2?r2:r)*Math.cos(a+i*2*Math.PI/n),y+(i%2?r2:r)*Math.sin(a+i*2*Math.PI/n)].join(' ')).join('L')+'Z'
const svg=(w,h,s,defs='',width=w,height=h,org='0 0')=>'<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="'+width+'" height="'+height+'" viewBox="'+org+' '+w+' '+h+'" stroke-linecap="round" stroke-linejoin="round"><defs>'+defs+'</defs>'+s+'</svg>'
const uri=file=>'data:image/png;base64,'+fs.readFileSync(file).toString('base64')
const defs='',icons=Object.fromEntries(require('./catalog.json').map(rec=>[rec.id,{...rec}]))
const imgtag=(key,x,y,w,h)=>'<image x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" xlink:href="'+uri('art/'+key+'.png')+'"/>'
const plus=p('M-19 -6H-6V-19H6V-6H19V6H6V19H-6V6H-19Z',wh)
const cross=p('M-15 -15L15 15M-15 15L15 -15','none','#fffdf3',12)
const line=(x,y,a,b,col=cream,w=1,o=1)=>p('M'+x+' '+y+'L'+a+' '+b,'none',col,w,o)
