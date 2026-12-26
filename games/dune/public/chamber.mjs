// Stone court. Geometry is authored in metres in tools/dune/chamber/chamber.py.
// Bake striations, light falloff and chisel marks once per load, not per pixel per frame.
async function surfaceMaps(T, light) {
  let seed = 987591
  const random = () => ((seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296)
  const table = Float32Array.from({ length: 65536 }, random)
  function noise(x, y) {
    let i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j
    i &= 255
    const k = (i + 1) & 255, p = (j & 255) << 8, q = ((j + 1) & 255) << 8
    a *= a * (3 - 2*a)
    b *= b * (3 - 2*b)
    return (table[p+i]*(1-a) + table[p+k]*a)*(1-b) + (table[q+i]*(1-a) + table[q+k]*a)*b
  }
  const {abs, cos, sin, sqrt, min, max, PI} = Math
  const clamp = x => max(0,min(1,x))
  const t = 2*PI
  async function make(w,h,pixel,repeat=false){
    const data = new Uint8ClampedArray(w*h*4)
    // glTF flips the V axis on export, so paint from the top down.
    let then = performance.now()
    for (let j=0;j<h;j++) {
      // Keep navigation and the room connection responsive on slower phones.
      if (j%16===0 && performance.now()-then>24) {
        if (globalThis.scheduler?.yield) await globalThis.scheduler.yield()
        else await new Promise(done=>setTimeout(done,0))
        then=performance.now()
      }
      for (let i=0;i<w;i++) {
        const c = pixel((i+.5)/w, 1-(j+.5)/h)
        const p = (j*w+i)*4
        data[p]=c[0]; data[p+1]=c[1]; data[p+2]=c[2]; data[p+3]=255
      }
    }
    const map = new T.DataTexture(new Uint8Array(data.buffer), w, h)
    map.colorSpace = T.SRGBColorSpace
    map.minFilter = T.LinearMipMapLinearFilter
    map.magFilter = T.LinearFilter
    map.generateMipmaps = true
    map.anisotropy = light ? 2 : 8
    map.wrapS = T.RepeatWrapping
    if (repeat) map.wrapT = T.RepeatWrapping
    map.needsUpdate = true
    return map
  }

  // A single 60-degree vault, in wall coordinates. Each flute follows the
  // actual undercut of the mesh and the light starts behind the overhang.
  const Strata = await make(light ? 512 : 1024,1024,(u,v)=>{
    const y=v*425-76, s=abs(u-.5)
    const k=clamp((y-8)/341)
    const width=119*sqrt(1-(1-k)**2)*(1.045-.21*k**6)
    const dist=abs(635*sin((u-.5)*PI/3))
    const cut=clamp((width-dist+5)/12)*clamp((y-8)/8)
    const depth=sqrt(max(0,width*width-dist*dist))
    u = .5 + s
    const h=y-.09*depth + (noise(u*5,y*.072)-.5)*4+(noise(u*23,y*.032)-.5)*1.55
    const veins=noise(u*14,h*.14)
    const layers=noise(u*3,h*.72)
    const rough=noise(u*52,h*1.51)
    const grain=random()-.5
    const fleck=(noise(u*173,h*.84)-.5)*.33+grain*.73
    const streak=.55+layers*.57+rough*.29+(veins-.5)*.35+fleck
    const groove=clamp(1-abs(((h+520)%37)-1.5)*.9)
    const base=(.44+.51*(1-v)+.23*cos(u*t+PI)+.25*noise(u*4,v*6))*(1-.62*groove)
    const lightwell=clamp(1-max(0,dist-width)/150)*clamp((y+120)/110)
    const low=clamp(1-(y+46)/29)*clamp((y+69)/16)
    const leak=lightwell*(.78+.35*veins)*(1.22-.7*k)+low*1.9
    const glow=(.48+.12*depth/124+.21*k+.09*cos(u*32))*(.55+.44*layers+.32*rough)
    const glint=clamp((layers-.5)*4)*(.5+grain)*.9
    const direct=cut*(glow+glint)*streak*.73
    return [3+streak*(8*base+12*leak)+direct*119,
           14+streak*(39*base+28*leak)+direct*126,
           31+streak*(58*base+31*leak)+direct*129]
  })
  const Dais = await make(light ? 1024 : 2048,light ? 512:1024,(u,v)=>{
    const r = v*648, a = u*t
    const x=r*cos(a), z=r*sin(a)
    const d = noise(x*.03,z*.03)
    const coarse = noise(x*.14,z*.14)
    const vein = noise(x*.013,z*.013)
    const wear = noise(u*14,r*.94)
    const cut = noise(u*5,r*.26)
    const polish=.76+.28*d+.19*coarse+.18*(vein-.5)+.46*(random()-.5)
    const ring = .82+.33*cut+.48*(wear-.5)
    const line = (r+coarse*.66)%47
    const ringmark = line<2.4 ? .44 : line<3.7 ? 1.26 : line<10 ? .72 : line<11 ? 1.38 : 1
    const edge=1-.53*clamp(1-min(abs(r-300),abs(r-424))/9)
    const joint=abs(((u*24+(r>301?.5:0))%1)-.5)*r/4
    const stone = joint<.45 && r>90 ? .51 : joint<1 && r>90 ? 1.19 : 1
    const glyph= (line>4&&line<9&&abs(sin(a*256+line*.2))>.61) ? .62 : 1
    const wash = (.72+.36*v+.12*cos(6*a)**4+.49*sin(a-.1))*(1-.63*clamp((r-527)/80))
    const leg = (abs(x)-85)**2+(abs(z)-69)**2
    const ao = (1-.81*clamp(1-leg/204)**2)*(1-.45*clamp((160-r)/86))
    const c=polish*ring*ringmark*stone*edge*glyph*wash*ao
    const cast=clamp(1-z/270)
    return [85*c,108*c+cast*6,129*c+cast*14]
  })
  const Oculus=await make(128,128,(u,v)=>{
    const p=.87-v**3*.57+noise(v*sin(u*t)*4,v*cos(u*t)*4)*.14-.09*random()
    return [212*p,245*p,285*p]
  })
  const Vault=await make(512,256,(u,v)=>{
    const p=(.49+noise(abs(u-.5)*12,v*35)*.17+noise(abs(u-.5)*5,v*144)*.22)*(.66+.53*v)
    return [16*p,36*p,63*p]
  })
  const Intaglio=await make(768,128,(u,v)=>{
    const p=u*60, q=v*5
    const y=abs((q%1)-.5),x=abs((p%1)-.5)
    const channel = y>.405 ? .6 : y>.36 ? 1.45 : 1
    const glyph = abs(x+y*.42-.25)<.06 && y<.29 ? 1.75 :
      abs(x-y*.48)<.06 && y<.24 ? .51 : 1
    const wash=.72+.45*(1-v)+.35*abs(cos(t*u))**5
    const c=channel*glyph*wash*(.60+.46*noise(p,q*7)+random()*.38)
    return [13*c,39*c,57*c]
  })
  const Obsidian=await make(light ? 512:1024,light ? 512:1024,(u,v)=>{
    const x=(u-.5)*216, z=(v-.5)*184
    const edge=min(108-abs(x),92-abs(z),(178-abs(x)-abs(z))*.7071)
    const vein=noise(u*4,v*4), grit=random()
    const scratch=noise(u*16,v*790 + vein*12)
    const grain=.47+grit*.52+scratch*.29+vein*.23+(noise(u*76,v*69)-.5)*.22
    const rim = (edge<5.92 ? .28 : edge<6.38 ? 1.95 : edge<6.68 ? .66 : edge<7.48 ? .8 : edge<7.84 ? 1.44 : 1)
    const r=sqrt(x*x+z*z)
    const orbit=abs((r+3.8)%15-7.5)
    const bezel=abs(edge-8.28)
    const compass = abs(sin(Math.atan2(x,z)*72))
    const chasing = bezel<.85 && compass<.19 ? 1.75 :
      bezel>.89 && bezel<1.13 ? 1.61 : 1
    const c=grain*rim*chasing*(orbit<.21 ? 1.35 : 1)
    return [29*c,43*c,52*c]
  })
  const tooling=await make(256,256,(u,v)=>{
    const c=165+random()*40+noise(u*17,v*74)*47+noise(u*7,v*3)*15
    return [c,c,c]
  },true)
  return {Strata,Dais,Oculus,Vault,Intaglio,Obsidian,tooling}
}

export async function createChamber(THREE, GLTFLoader, scene, renderer, quality) {
  const T = THREE
  const low = quality === 'low' || quality === false || quality === 0
  const gltf = await new GLTFLoader().loadAsync(new URL('room.glb',import.meta.url).href)
  const hall = gltf.scene
  hall.scale.setScalar(100)
  const maps = await surfaceMaps(T,low)
  const materials = new Map(), meshes = new Set()
  const daylight = new Set(['Strata','Oculus','Vault','Dais','Intaglio'])
  const table = new Set(['Obsidian','Inlay','Ebony','Engraving'])
  hall.traverse(obj=>{
    if (!obj.isMesh) return
    const source = obj.material, name = source.name
    if (!materials.has(source)) {
      let m
      if (daylight.has(name) || name==='Opal') {
        m = new T.MeshBasicMaterial({map:maps[name]||null, color: name==='Opal'?0xb7d5ed:0xffffff})
      } else {
        m = new T.MeshStandardMaterial({
          color: name==='Obsidian'?0xffffff:source.color,
          metalness: source.metalness,
          roughness: source.roughness,
          map: maps[name] || maps.tooling
        })
        if (name==='Obsidian') {
          m.bumpMap = maps.tooling
          m.bumpScale = .09
          m.roughness = .58
        }
      }
      m.side = T.DoubleSide
      if (name==='Basalt') m.emissive.setHex(0x102439)
      if (name==='Intaglio' || name==='Strata' || name==='Opal') m.fog=false
      if (name==='Pewter' || name==='Engraving') m.emissive.setHex(0x142331)
      m.name=name
      materials.set(source,m)
    }
    meshes.add(obj.geometry)
    obj.material=materials.get(source)
    obj.castShadow=table.has(name)
    obj.receiveShadow=table.has(name)
  })

  const rig = new T.Group()
  rig.name='Stone court · cold skylights'
  const sky = new T.HemisphereLight(0xe1efff,0x8497ad,1.28)
  const key = new T.DirectionalLight(0xfffaf1,2.04)
  key.position.set(-115,320,96)
  key.castShadow = !low
  key.shadow.mapSize.set(2048,2048)
  Object.assign(key.shadow.camera,{near:30,far:570,left:-168,right:168,bottom:-166,top:166})
  key.shadow.camera.updateProjectionMatrix()
  key.shadow.bias=-.00022
  key.shadow.normalBias=.045
  const rim = new T.DirectionalLight(0xbbeaff,.71)
  rim.position.set(67,94,-190)
  const shadow = renderer.shadowMap
  const prev = {enabled:shadow.enabled,type:shadow.type,background:scene.background,fog:scene.fog}
  shadow.enabled=!low
  shadow.type=T.PCFShadowMap
  scene.background=new T.Color(0x071b31)
  scene.fog = new T.Fog(0x326d94, 300, 3300)
  rig.add(sky,key,rim,hall)
  scene.add(rig)
  return {
    update(){},
    dispose(){
      rig.removeFromParent()
      key.shadow.dispose()
      for(const g of meshes) g.dispose()
      for(const [original,m] of materials) {original.dispose();m.dispose()}
      for(const map of Object.values(maps)) map.dispose()
      scene.background=prev.background
      scene.fog=prev.fog
      shadow.enabled=prev.enabled
      shadow.type=prev.type
    }
  }
}
