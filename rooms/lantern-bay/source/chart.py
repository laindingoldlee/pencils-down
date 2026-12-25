"""Draw the precisely registered port positions and the four matching pilot cards."""
import math,random,subprocess
from math import pi,sin,cos
random.seed(88)
r=random.uniform
ink='#102f3a';gold='#dfbc79';cream='#fff2ce'
colors=['#ef572b','#efad1e','#438ad4','#0d967d']
ports=[(-32,-16),(-13,-14),(8,-17),(29,-14),(-27,0),(-6,1),(16,-2),(35,1),(-34,14),(-15,16),(4,14),(25,15)]
places=['Cinder','Marigold','Drift','Juniper']
def push(s):els.append(s)
def line(x,y,X,Y,c,w=1,a=1):push(f'<path d="M{x} {y} L{X} {Y}" fill="none" stroke="{c}" opacity="{a}" stroke-width="{w}" stroke-linecap="round"/>')
def rect(x,y,w,h,c,s='none',sw=1,r=0):push(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" fill="{c}" stroke="{s}" stroke-width="{sw}" rx="{r}"/>')
def disk(x,y,r,c,s='none',sw=1):push(f'<circle cx="{x}" cy="{y}" r="{r}" fill="{c}" stroke="{s}" stroke-width="{sw}"/>')
def poly(ps,c,s='none',sw=1):
 pts=' '.join(f'{x:.1f},{y:.1f}' for x,y in ps)
 push(f'<polygon points="{pts}" fill="{c}" stroke="{s}" stroke-width="{sw}" stroke-linejoin="round"/>')
def text(x,y,t,size,c,font='DM Sans',k=1):push(f'<text x="{x}" y="{y}" text-anchor="middle" font-size="{size}" fill="{c}" font-family="{font}" font-weight="bold" letter-spacing="{k}">{t}</text>')
def trans(x,y,s=1):push(f'<g transform="translate({x},{y}) scale({s})">')
def end():push('</g>')
def out(name,w,h):
 path='source/'+name+'.svg'
 open(path,'w').write(f'<svg width="{w}" height="{h}" xmlns="http://www.w3.org/2000/svg">'+''.join(els)+'</svg>')
 subprocess.run(['inkscape',path,'--export-filename=bay/art/'+name+'.png'],check=True,stderr=subprocess.DEVNULL)
def pines(x,y,s):
 trans(x,y,s)
 rect(-1,-9,2,11,ink)
 for i in range(3):
  t=-7*i;poly([(-10+i*2,t),(0,t-17),(10-i*2,t)],'#123d36');poly([(-10+i*2,t),(0,t-17),(-1,t-2)],'#44734a')
 end()
def beacon(x,y,s,c):
 trans(x,y,s)
 poly([(-13,0),(-6,-56),(6,-56),(13,0)],cream)
 poly([(-11,-15),(-10,-27),(10,-27),(11,-15)],c)
 poly([(-9,-38),(-8,-45),(8,-45),(9,-38)],c)
 poly([(0,-56),(6,-56),(13,0),(4,0)],'#472e2966')
 rect(-10,-71,20,15,ink);rect(-6,-69,12,11,'#ffbc3d')
 rect(-12,-56,24,3,ink)
 poly([(-14,-71),(0,-81),(14,-71)],c)
 line(0,-80,0,-88,ink,2)
 rect(-2,-9,5,9,ink)
 end()
def boat(x,y,s,c):
 trans(x,y,s)
 poly([(-26,-5),(-19,1),(20,1),(27,-5)],ink)
 poly([(-1,-8),(-1,-49),(-24,-8)],cream);poly([(3,-8),(3,-41),(21,-8)],c)
 line(1,-5,1,-53,ink,1.7);poly([(1,-53),(15,-51),(1,-47)],cream)
 end()
def rose(x,y,s):
 trans(x,y,s)
 for k in [23,32,35]:disk(0,0,k,'none',gold,1)
 for i in range(8):
  push(f'<g transform="rotate({i*45})">')
  l=48 if i%2==0 else 27
  poly([(-6,0),(0,-l),(6,0)],cream)
  poly([(0,0),(0,-l),(6,0)],'#d18d45')
  end()
 disk(0,0,6,ink,gold,2);end()
def sea(n,x0,y0,x1,y1):
 for i in range(n):
  x=r(x0,x1);y=r(y0,y1);w=r(4,28)
  line(x,y,x+w,y,random.choice(['#67c5b0','#fff7be','#0f3944']),r(.8,2.5),r(.16,.58))
els=[]
push('<defs><radialGradient id="ocean"><stop offset="0%" stop-color="#287079"/><stop offset="85%" stop-color="#155461"/><stop offset="100%" stop-color="#134555"/></radialGradient></defs>')
rect(0,0,1840,1040,ink);rect(12,12,1816,1016,'url(#ocean)',gold,3)
for i in range(45):line(40+40*i,15,40+40*i,1025,cream,.8,.13)
for i in range(25):line(15,40+40*i,1825,40+40*i,cream,.8,.13)
sea(2250,18,18,1812,1022)
for i in range(1,6):
 for x in range(32,1810,20):
  for s in [-1,1]:line(x,520+505*s,x,520+(494 if x%100==32 else 500)*s,gold,1)
for x in [90,1750]:
 for y in [90,950]:rose(x,y,1.27)
points=[(920+20*x,520+20*y) for x,y in ports]
for i,(x,y) in enumerate(points):
 for j in [i+1 if i%4!=3 else 30,i+4,i+(-3 if i%4!=3 else -40)]:
  if not 0<=j<12 or (j==i-3 and i<4):continue
  X,Y=points[j]
  push(f'<path d="M{x},{y} Q{(x+X)/2+25},{(y+Y)/2+32} {X} {Y}" fill="none" stroke="{cream}" stroke-opacity=".94" stroke-width="4" stroke-dasharray="8 11" stroke-linecap="round"/>')
for i,(x,y) in enumerate(points):
 trans(x,y)
 ph=r(0,6)
 pts=[]
 for j in range(56):
  t=j*2*pi/56;d=1+.14*cos(t*3+ph)+.08*sin(t*6+ph)+r(-.08,.08)
  pts.append((d*119*cos(t),d*80*sin(t)))
 for scale,c,st in [(1.22,'#368483','#5da899'),(1.12,'#55a799','#80ccaf'),(1,'#c69253','#ffedb2'),(.93,'#eec579','#ffe2a0'),(.81,'#87a159','#ffd19b')]:
  poly([(a*scale,b*scale-7) for a,b in pts],c,st,2)
 for j in range(60):
  a=r(0,2*pi);u=r(.6,.89)
  disk(cos(a)*111*u,sin(a)*81*u-6,r(1,3.5),random.choice(['#557d46','#fae297','#b4b562']))
 for j in range(6):
  xx=(-1 if j<3 else 1)*r(54,88);yy=r(-42,16)
  pines(xx,yy,r(.72,1.49))
 if i%3==0:beacon(13,-46,.85,'#d84e2f')
 elif i%3==1:
  for xx in [-22,15,40]:
   yy=r(-49,-40);rect(xx-13,yy-21,26,21,cream);poly([(xx-17,yy-20),(xx,yy-36),(xx+17,yy-20)],'#b64222')
   rect(xx-4,yy-13,8,13,ink)
 else:
  for j in range(-1,2):
   xx=j*23;yy=-95+abs(j)*18
   poly([(xx-36,-38),(xx,yy),(xx+34,-38)],'#215245')
   poly([(xx-36,-38),(xx,yy),(xx+2,-38)],'#457f65')
   poly([(xx-12,yy+19),(xx,yy),(xx+11,yy+18),(xx+4,yy+15),(xx-2,yy+21)],cream)
 disk(0,0,53,ink,cream,4);disk(0,0,45,'#204458',gold,2)
 text(0,12,str(i+1),35,cream,'Lora')
 end()
out('chart',1840,1040)
for i,col in enumerate(colors):
 els=[]
 rect(0,0,600,840,cream);rect(17,17,566,806,ink,gold,5,18)
 rect(33,33,534,774,'none',gold,2,13)
 rect(54,55,492,544,['#f79e6f','#eac457','#80c4d3','#8dcdc0'][i])
 disk(300,259,123,cream)
 for k in range(30):
  a=2*pi*k/30
  line(300+132*cos(a),259+132*sin(a),300+172*cos(a),259+172*sin(a),cream,3,.62)
 for k,c in enumerate(['#677d8c','#436272','#234555']):
  xs=[(x,r(338,383)+k*29-abs(x-300)*.37) for x in range(54,545,35)]
  poly([(54,490)]+xs+[(546,xs[-1][1]),(546,490)],c)
 rect(54,433,492,166,'#1c6471')
 sea(320,55,435,510,598)
 for j in range(4):
  x=r(109,340);y=r(100,230)
  push(f'<path d="M{x} {y} q 14 -1 20 10 q 12 -10 27 -5" stroke="{ink}" stroke-width="4" stroke-linecap="round" fill="none"/>')
 if i==0:
  poly([(54,515),(54,450),(230,378),(357,424),(386,473)],ink)
  beacon(224,403,3.3,col);boat(450,517,2,col)
 elif i==1:boat(295,510,6.1,col)
 elif i==2:
  for x,y,s in [(198,488,2.7),(422,510,3.6),(290,540,1.4)]:boat(x,y,s,col)
 else:
  poly([(54,570),(54,418),(237,413),(352,493),(405,520)],ink)
  for x in range(110,300,41):pines(x,449+(x-130)*.25,r(4,8))
  boat(438,505,2.6,cream)
 rect(54,55,492,544,'none',gold,4)
 disk(300,595,48,ink,cream,4);disk(300,595,37,col)
 text(300,607,['I','II','III','IV'][i],35,cream,'Lora')
 text(300,709,places[i],66,cream,'Lora')
 text(300,765,['FOX','OWL','RACCOON','YOUR SHIP'][i],26,gold,'DM Sans',6)
 out('pilot'+str(i),600,840)
