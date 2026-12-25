const symbol=(id,x=0,y=0,size=25,o=1,a=0)=>{
  if(!icons[id])throw Error('Missing '+id)
  return g('<use xlink:href="#sym-'+id+'"/>',x,y,size/100,a,o)
}
const symbolDefs=defs+Object.entries(icons).map(([k,v])=>'<g id="sym-'+k+'">'+v.body+'</g>').join('')
const buf=s=>Buffer.from(s),png=async (src,name)=>sharp(buf(src),{limitInputPixels:false}).png({compressionLevel:6}).toFile(name)

