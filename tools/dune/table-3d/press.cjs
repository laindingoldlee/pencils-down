
// Direct, unretouched windows into the restored cards. Paths are registered in
// native card pixels unless the proof scale in windowOnCard is set explicitly.
const sourceRects=require('./art/card/sources.json')
function replaceMark(id,body,src,how){
 if(!icons[id])throw Error(id)
 Object.assign(icons[id],{body,reference:src,method:how||'Drawn from board photograph'})
}
const ink='#08080a',paper='#fffef8'
const windowOnCard=(id,mask,cx,cy,span,sz=93,scale=1)=>{
 const {rect:[,,w,h]}=sourceRects[id],key='cut-'+id
 return g('<clipPath id="'+key+'">'+mask+'</clipPath><g clip-path="url(#'+key+')">'+imgtag('card/'+id,0,0,w*scale,h*scale)+'</g>',-cx*sz/span,-cy*sz/span,sz/span)
}
function bindCard(id,...args){replaceMark(id,windowOnCard(id,...args),sourceRects[id].card,'Original card artwork in an SVG clipping path')}
const edge=d=>p(d,'white'),frameCut=(x,y,w,h,z)=>r(x,y,w,h,'white','none',0,z)
// Both satellites and the cage around the globe are on the printed face.
bindCard('victory-point',edge('M216 26L293 46L367 19L425 72L506 88L532 164L591 216L576 294L604 372L548 427L541 459Q550 515 502 553Q466 580 419 570L400 593L324 573L252 599L195 545L116 530L92 455L31 403L52 323L25 251L58 216C14 169 51 101 113 107L167 87Z'),314,309,580,95,3)
bindCard('water',edge('M62.5 13.8C51 47 14 67 14 108C14 173 110.6 173 110.6 108C110.6 67 73 47 62.5 13.8Z'),62.3,85.5,144,94)
bindCard('troop',edge('M76.3 14L142.6 44V123L76.5 157.5L11 123V44Z'),76.5,86,144,94)
bindCard('draw-card',frameCut(7.5,15.5,91,141.4,10),53,86,142,94)
bindCard('intrigue',frameCut(9.5,11.7,126,192,13),72.5,107.7,192,95)
bindCard('city',e(64.5,53.5,41.6,42.2,'white'),64.5,53.5,85,90)
bindCard('landsraad',edge('M71 11.5L114.4 42.3L98 92.6H44.9L28.7 42.3Z'),71.6,52,87,93)
bindCard('spice-trade',edge('M74 32L120 110H26.5Z'),73.4,71,94,94)
bindCard('strength',edge('M97 21L109.6 57L90 80.6L106.5 97L62.3 143.5L44.6 126.5L24.7 155L12 148L32 114L19 99L61 54.5L68 60Z'),60.8,88,134,93)
bindCard('persuasion-1',edge('M113 36L185.7 107.7L113.3 180L41 107.7Z'),113,108,145,95)
bindCard('persuasion-2',edge('M103 41L174.4 114L103.3 186L31.4 113.7Z'),103,113.5,145,95)
bindCard('influence',edge('M115 34L203 125H184L202 146L115 231L27 146L46 125H27Z'),115,132,198,95)
bindCard('technology',frameCut(38.5,37.3,240.3,142,14),158.5,108,241,97)
bindCard('trash',frameCut(67.3,39.4,94,143.6,10),114.3,111.2,144,94)
bindCard('discard',frameCut(17,30.8,86.4,131,9),60.2,96,132,94)
bindCard('specimen',edge('M143 18.5L210.8 48V127L144 162L75 126.6V48.8Z'),143,90.5,144,93)
bindCard('genetic-marker',edge('M59 16.5L102.5 72L59 126L15.3 72Z'),59,71.5,110,94)
bindCard('research',edge('M5 119L46 35H52L50 30L70 10L75 11L96 35H135L175 118L173 123H154L153 130H36L35 123H7Z'),90,70,171,97,1)
bindCard('shipping',edge('M38 60L69 35H205L236 61V126L218 172L231 182V208L185 220L137 269L88 220L39 208V183L56 171L38 125Z'),137,152,234,95)
bindCard('dreadnought',edge('M29.5 159L35 147L36 132L52 111L108 83L120 63L138 51L168 51L182 63L185 81L208 107L220 110L235 126V181L223 201L201 213L174 212L112 244L86 243L74 236L51 235L30 212Z'),132.5,147,206,94)
bindCard('tleilaxu',edge('M137 102Q121 93 132 84Q105 45 131 33Q139 31 138 50L153 75L163 77Q128 34 201 29Q266 32 247 68L244 79L256 75Q272 58 274 35Q282 26 288 52L270 101L288 128L377 209L298 280Q308 297 295 330L290 365Q276 369 268 345L277 317Q206 415 127 317Q152 364 118 366L103 301L106 280L28 211L115 129Z'),202,198,349,94)


// Printed currency rims with a uniform set of registered denominations.
// For blank/numbered variants the centre is replaced within the original rim.
const tableFace=(key,colors,b,radial=false)=>'<defs>'+grad('paper-'+key,colors,radial)+'</defs>'+b(u('paper-'+key))
const label=(str,f,col)=>!str?'':g(t(str,0,f*.36,f,'#28151a',800,'middle',-1.1),.3,.76,1,0,.19)+t(str,0,f*.36,f,col,800,'middle',-1.1)
const silver=windowOnCard('solari',e(105,105.5,95.4,95.5,'white'),105,105.5,192,93)
const rust=windowOnCard('spice',edge('M65 14H173L225.5 108L174 205H64L11.3 109Z'),118.5,109.5,215,96)
for(let id of Object.keys(icons)){
 let m=id.match(/^(solari|spice|persuasion)(?:-(\d+|variable|discount-[12]))?$/)
 if(!m)continue
 let [,resource,val='']=m
 val=val.replace('variable','?').replace('discount-','−')
 if(resource==='persuasion'){
   if(val)continue
   replaceMark(id,tableFace('persuasion',['#4588bc','#22588f'],f=>p(poly(0,0,47.4,4),f,ink,3)+p(poly(0,0,44,4),f,'#a9ebff',3)),sourceRects['persuasion-2'].card,'Traced blank')
   continue
 }
 let coin=resource==='solari',master=coin?silver:rust,authentic=coin?val==='3':val==='2'
 // give each clipping path its own key inside a shared board
 master=master.replaceAll('cut-'+resource,'imprint-'+id)
 let center=coin?tableFace(id,['#eeeeec','#e5e4e2','#d8d7d5','#c8c6c5'],f=>c(0,-.45,38.2,f),true):tableFace(id,['#ff811a','#ff7004','#f36000','#df4400'],f=>p(poly(0,-.64,39.8,6),f))
 replaceMark(id,master+(authentic?'':center+label(val,val.length>1?39:coin?63:59,coin?'#0b0a09':'#fffefa')),sourceRects[resource].card,authentic?'Original printed denomination':'Printed rim with a typeset denomination')
}
// Registered to the emblems at the left of Diplomacy. Outlines remain clean
// when the faction marks are enlarged to the size of a panel watermark.
const accessInk=(id,s,cx,cy,span,z=94)=>replaceMark(id,g(s,-cx*z/span,-cy*z/span,z/span),'base-starter-diplomacy','Vector tracing from the starter card')
const emp='M107 172C83 155 76 127 78 119L66 116V109L79 108C95 17 211 16 227 108L240 109V116L227 119C226 143 214 162 199 172C210 156 216 143 218 121L176 129L168 225H159V109H218C200 36 105 36 88 109H148V225H139L130 129L88 121Q88 148 107 172Z'
accessInk('emperor',p(emp,ink,ink,13)+p(emp,'#fffefa'),153,133,199)
const loop='M136 356C190 286 260 333 260 371C260 428 194 450 133 388C90 438 30 401 50 355C63 325 108 317 136 356ZM122 373C91 333 55 358 70 385C81 404 106 394 122 373ZM149 373C194 424 234 400 235 374C235 337 187 325 149 373Z'
accessInk('spacing-guild',p(loop,ink,ink,13)+'<g fill-rule="evenodd">'+p(loop,'#ff2423')+'</g>',154,372,225,97)
const curves='M115 541C66 537 44 599 87 626C107 638 130 634 151 613C175 586 209 582 233 610C267 654 225 693 195 688M115 688C66 692 44 630 87 603C107 591 130 595 151 616C175 643 209 647 233 619C267 575 225 536 195 541'
const axis='M150 578H163L175 615L163 652H150L138 615Z'
accessInk('bene-gesserit',p(curves,'none',ink,29)+p(axis,ink,ink,12)+p(curves,'none','#f5bce9',15.8)+p(axis,'#f5bce9'),156,614,216)
const petals='M153 780V821Q143 823 135 829H83Q103 786 153 780ZM161 780V821Q171 823 179 829H230Q210 786 161 780ZM153 939V898Q143 896 135 890H83Q103 933 153 939ZM161 939V898Q171 896 179 890H230Q210 933 161 939ZM153 830V890A30.3 30.3 0 0 1 153 830ZM161 830V890A30.3 30.3 0 0 0 161 830Z'
accessInk('fremen',p(petals,ink,ink,13)+tableFace('petals',['#e4fbff','#a3e7fe','#7bd8ff','#3cacfb'],f=>p(petals,f)),157,860,171)
const exact=id=>icons[id].body
const using=(id,a,key)=>replaceMark(id,a,icons[key].reference,'Composition using printed artwork')
using('steal-intrigue',[[-15,0,.68,-34],[-2,-6,.69,-10],[16,4,.72,14]].map((args,i)=>g(exact('intrigue').replaceAll('cut-intrigue','fan-'+i),...args)).join(''),'intrigue')
const faceOn=(id,y,z,key)=>g(exact(id).replaceAll('cut-'+id,'cut-'+key),0,y,z)
using('trash-intrigue',faceOn('intrigue',0,1,'intrigue-cost')+r(-21,-38,42,37,ink)+g(cross,0,-21,.67),'intrigue')
const back=(id,f,inner,outline='#fff')=>r(-31,-45,62,90,ink,ink,4,5)+r(-29,-43,58,86,f,outline,3.6,4)+ar(10,i=>line(-26,-40+i*8.3,26,-32+i*8.3,'#fff',.6,.08))+inner
const printed=(id,body)=>replaceMark(id,body,'supplied-board-photograph','Vector tracing or redraw from board')
const vortex=ar(7,i=>g(p('M-1 -1C-3 -15 15 -14 12 -31C25 -8 4 -17 -1 -1Z','#d85750'),0,0,1,i*360/7))
printed('foldspace',back('fb','#161316',g(vortex,0,0,.82)))
printed('space-foldspace',g(vortex,0,0,1.4))
printed('genetic-draw',g(back('dna','#766090',''),-7,7,.78,-24)+p('M16 -43H33V-20H45L24 3L3 -20H16Z',paper,ink,2))
const infCog=c(0,0,24,'none','#ffeb56',4)+ar(8,i=>g(c(0,-24,6.5,'#ffeb56'),0,0,1,i*45))+ar(8,i=>g(r(-2,-15,4,7,'#ffeb56'),0,0,1,i*45))+c(0,0,11.5,'#ffeb56')+c(0,0,6,'#354420')
printed('negotiator',p('M-37 -23L0 -45L37 -23V20L0 45L-37 20Z','#343028',ink,6)+p('M-37 -23L0 -45L37 -23V20L0 45L-37 20Z','none',paper,3)+g(infCog,0,-7,.86)+p('M-25 17L0 31L25 17V23L0 38L-25 23Z',paper))
printed('space-tech-negotiation',g(infCog,0,0,1.34))
using('space-dreadnought',p(poly(0,0,45,18,Math.PI/2,25),cream)+faceOn('dreadnought',8,.58,'burst'),'dreadnought')


// White-ink symbols from the printed phase reminder and the board spaces.
const equipment='#5b5344'
const route='M-34 10Q-15 -3 7 -2Q25 -2 25 -13C25 -27 6 -30 -5 -20Q-14 -12 -10 0Q-6 8 3 9Q12 11 13 9Q11 22 -5 25Q-22 27 -21 16Q-19 9 -8 10'
printed('round-start',c(0,0,41,'none',paper,9)+p(route,'none',paper,10))
const turnCards=ar(3,i=>g(r(-20,-25,40,48,paper,'#27221c',2.2,4),18,-10+13*i,.98,-46+12*i))
printed('player-turns',turnCards+p('M-22 -44L-3 -8L-8 6L-5 40H-43L-39 16L-45 3L-41 -11Z',paper))
const knife='M-30 -44L-32 -30L-6 0L26 42L32 44L29 35L-19 -32Z'
printed('combat',p(knife,paper)+'<g transform="scale(-1,1)">'+p(knife,paper)+'</g>')
printed('space-conspire',g(p('M0 -45L7 -30L5 15H13V20H5V38L8 41V45H-8V41L-5 38V20H-13V15H-5L-7 -30Z',paper),0,0,1,45))
const worm='M-30 2Q-41 0 -36 -18Q-33 -42 -14 -43Q-1 -45 14 -41L20 -29L4 -28Q23 -28 35 -14Q48 5 30 27Q21 37 9 35L-9 38Q-24 48 -32 39Q-42 32 -41 16Q-44 9 -34 5Z'
const sandworm=p(worm,paper)+p('M-30 8Q-21 9 -13 19Q-8 30 -13 37Q-27 29 -30 8Z','#332e26')+
 p('M-32 4Q-5 -8 1 33M-17 -5Q13 -16 23 31M-29 -6Q-28 -34 9 -27M-10 -29L-15 -41M1 -29L-3 -41M14 -26L10 -40M7 -19Q30 -18 35 4','none','#736d5b',2.5)
printed('makers',sandworm)
printed('bonus-spice',p(poly(0,0,46,6),'#504736',paper,3.1)+g(sandworm,0,0,.72))
printed('recall',p('M-22 -11L0 -40L23 -11H14V14L42 33V39H-42V33L-14 14V-11Z',paper)+line(-39,32,39,32,equipment,2))
printed('mentat',p('M-15 -34Q-23 -40 -13 -42Q1 -47 13 -45L15 -39L21 -34L15 -32L14 -16L7 -15Q20 9 22 45H-23Q-17 31 -21 16Q-30 -5 -12 -22Z','#0d0a0a',paper,2.5))
printed('swordmaster',p('M-20 44Q-14 31 -16 17L-27 4L-15 -25H-11Q0 -61 11 -25H15L27 4L16 17Q14 31 20 44Z',equipment,paper,3)+g(plus,0,0,.53)+line(-14,40,14,40,ink,1.3))
const chair=p('M-16 4L-13 -20Q0 -29 13 -20L16 4M-25 -2L-18 20H18L25 -2L16 -5L12 5H-12L-16 -5Z','none',paper,3.8)
printed('council-seat',c(0,0,44,'#151510',paper,3.3)+chair)
printed('space-high-council',g(chair,0,0,1.48))
printed('plus',g(plus,0,0,2.05))
printed('choice',line(-24,40,24,-40,paper,8))
printed('exchange',p('M-43 -14H-6V-31L43 0L-6 31V14H-43Z',paper))
printed('home',p('M-37 -43H37V43L0 27L-37 43Z','#504c42',paper,2.4))


// Space pictograms, measured against the base and Ix panels.
const markAt=(id,body,x,y,span)=>printed('space-'+id,g(body,-x*87/span,-y*87/span,87/span))
const stencil=d=>p(d,paper,'#161419',3.7)
markAt('wealth',stencil('M31 58L58 49L120 64L147 90L145 111L61 152L44 95L35 90Z')+p('M43 94L55 76L113 98L147 90M55 76L51 50M113 98V118M46 94L110 119L144 107M60 151L110 119M96 94L95 114','none',black,4),89,100,117)
let helix=p('M-24 -39C-24 -9 24 9 24 39M24 -39C24 -9 -24 9 -24 39','none',paper,5.3)
for(let y=-39;y<=39;y+=6.5){const w=24*Math.sin(Math.PI*y/78);helix+=line(-w,y,w,y,paper,2.4)}
printed('space-selective-breeding',g(helix,0,0,1,45))
markAt('secrets',p('M10 126L33 103L51 59Q56 43 72 42Q87 42 92 60L107 101L126 125L71 153Z',paper)+p('M43 135L49 84Q71 51 93 84L98 135L93 133L91 112L71 126L50 112L48 133Z',black)+t('?',71,118,59,paper,600),68,98,117)
markAt('mentat',p('M100 13L110 25L90 43L111 65Q122 78 108 92L57 140L47 128L69 108L47 88Q38 76 49 65ZM78 55L57 76L80 97L101 76Z',paper),80,76,132)
markAt('swordmaster',e(94,29,7,10,paper)+p('M88 35L79 43L75 60L80 82L83 85L78 126L86 131L90 92L96 83L101 120L115 127L114 122L109 117L106 88L115 78L107 70L106 43L101 36L97 48Z',paper)+p('M95 87L150 43L151 51L94 91ZM104 73L108 84','none',paper,3.5),111,76,115)
markAt('hall-of-oratory',p('M47 94H127V104L114 109L108 142H67L61 109L47 104ZM61 92L72 69L85 63L94 64L108 55L105 42L101 41L97 33L106 30L116 55L104 69L100 92L84 84L75 80L71 92Z',paper)+e(89,54,6.5,11,paper),88,86,113)
markAt('rally-troops',line(43,34,97,140,paper,4.8)+p('M53 36L78 25L94 32L122 15L114 37L145 44L107 68L89 61L68 74Z',paper),94,77,126)
markAt('sell-melange',ar(4,i=>ar(2,j=>g(p('M-18 0L-16 36Q1 48 17 36L18 0Z',paper,black,2.6)+e(0,0,18,6,paper,black,2.6),95-17*i+37*j,46+13*i))),87,87,125)
markAt('secure-contract',p('M19 69L54 65L80 56L111 67L130 64L146 90L129 100L134 107L127 111L119 115L109 120L93 132L81 126L69 124L57 121L47 117L40 105L12 90Z',paper)+p('M55 67L50 75L62 78L80 72L96 76L126 100L113 86L111 67L80 60ZM44 111L50 101Q56 95 56 104L51 116ZM54 117L63 103Q70 101 67 111L62 120ZM66 120L76 106Q82 106 77 117L74 124ZM77 124L84 112Q89 111 87 120L83 128ZM113 72L127 69L141 89L126 95Z',black),79,95,133)
markAt('interstellar-shipping',stencil('M26 46L51 32L116 35L148 50L130 86L111 88L57 73Z')+p('M38 39L112 82L120 36M113 82L58 73L50 63','none',black,3),85,60,130)
markAt('smuggling',stencil('M39 66L109 38L151 52L155 82L78 123L44 101Z')+p('M39 66L75 88L150 53M75 88L78 123M42 74L76 97L151 61','none',black,3.4),95,82,120)

