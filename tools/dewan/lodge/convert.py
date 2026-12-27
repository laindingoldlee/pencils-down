"""Prepare WebGL meshes from the three supplied Blender component editions."""
import gzip,struct,json,sys,os
from pathlib import Path
p=Path(__file__).resolve().parents[3]
src=Path(sys.argv[1]).resolve()
art=p/'games/dewan/public/art'
art.mkdir(exist_ok=True)
def bake(path,out,kind):
    b=path.read_bytes()
    n=struct.unpack_from('<I',b,12)[0]
    d=json.loads(b[20:20+n]);buf=b[28+n:]
    o=dict(asset=d['asset'],scenes=[dict(nodes=[])],scene=0,nodes=[],meshes=[],materials=[],accessors=[],bufferViews=[])
    block=bytearray();acc={};mat={}
    def attribute(i):
        if i in acc:return acc[i]
        a=d['accessors'][i].copy()
        v=d['bufferViews'][a['bufferView']].copy()
        i0=v.get('byteOffset',0)
        v['byteOffset']=len(block)
        block.extend(buf[i0:i0+v['byteLength']])
        block.extend(bytes(-len(block)%4))
        a['bufferView']=len(o['bufferViews']);o['bufferViews'].append(v)
        acc[i]=len(o['accessors']);o['accessors'].append(a)
        return acc[i]
    for i,node in enumerate(d['nodes']):
        key=node['name'];ex=node.get('extras',{})
        if kind=='tray':
            if i<34 or i>=138:continue
            k=(i-34)//26
            key='tray%d_%02d'%(k,(i-34)%26)
            ex={'asset':'tray'+str(k)}
        elif kind=='map':pass
        else:key=kind;ex={'asset':kind}
        N=len(o['nodes'])
        o['nodes'].append(dict(mesh=N,name=key,extras=ex))
        o['scenes'][0]['nodes'].append(N)
        prim=[]
        for w in d['meshes'][node['mesh']]['primitives']:
            mid=w['material']
            if mid not in mat:
                mat[mid]=len(o['materials'])
                name=d['materials'][mid]['name'].split(' |')[0]
                if kind in ['card','story']:name=kind+str(mid)
                o['materials'].append({'name':name,'pbrMetallicRoughness':{'roughnessFactor':0.76,'metallicFactor':0.0}})
            prim.append(dict(indices=attribute(w['indices']),attributes={a:attribute(val) for a,val in w['attributes'].items()},material=mat[mid]))
        o['meshes'].append(dict(primitives=prim))
    o['buffers']=[{'byteLength':len(block)}]
    s=json.dumps(o,separators=(',',':')).encode();s+=b' '*(-len(s)%4)
    glb=struct.pack('<4sIII4s',b'glTF',2,len(s)+len(block)+28,len(s),b'JSON')+s+struct.pack('<I4s',len(block),b'BIN\0')+block
    (art/(out+'.bin')).write_bytes(gzip.compress(glb,6,mtime=0))
    print(kind,N+1,len(glb))
bake(src/'v4/Estuary.glb','boards','tray')
bake(src/'v8/proof/Map.glb','world','map')
bake(src/'v6/assets/glb/S01.glb','story','story')
bake(src/'v8/export/TC-GD.glb','card','card')
