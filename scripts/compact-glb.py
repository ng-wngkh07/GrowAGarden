"""Lossless packing trial on a verified copy of the original character archive."""
from pathlib import Path
import json, struct, zipfile, sys, copy

def parse(data):
    magic, version, length, size, kind = struct.unpack_from('<4sIII4s',data)
    assert (magic,version,length,kind)==(b'glTF',2,len(data),b'JSON')
    n,typ=struct.unpack_from('<I4s',data,20+size)
    assert typ==b'BIN\0' and len(data)==28+size+n
    return json.loads(data[20:20+size]),data[28+size:]

def chunk(block,kind,pad):
    block+=pad*(-len(block)%4)
    return struct.pack('<I4s',len(block),kind)+block

def contents(doc,block):
    for view in doc['bufferViews']:
        pos=view.get('byteOffset',0)
        n=view['byteLength']
        assert view['buffer']==0 and 0<=pos<pos+n<=len(block)
        yield block[pos:pos+n]

def compact(data):
    doc,block=parse(data)
    if len(doc['buffers'])!=1 or set(doc.get('extensionsUsed',[]))-{'KHR_materials_specular'}:
        return data
    out=copy.deepcopy(doc)
    packed=bytearray()
    offsets={}
    for view,part in zip(out['bufferViews'],contents(doc,block)):
        if part not in offsets:
            packed.extend(bytes(-len(packed)%4))
            offsets[part]=len(packed)
            packed.extend(part)
        view['byteOffset']=offsets[part]
    out['buffers'][0]['byteLength']=len(packed)
    payload=chunk(json.dumps(out,separators=(',',':'),ensure_ascii=False).encode(),b'JSON',b' ')+chunk(bytes(packed),b'BIN\0',b'\0')
    candidate=struct.pack('<4sII',b'glTF',2,12+len(payload))+payload
    if len(candidate)>=len(data):return data
    check,buf=parse(candidate)
    assert list(contents(check,buf))==list(contents(doc,block))
    for d in (doc,check):
        del d['buffers'][0]['byteLength']
        for view in d['bufferViews']: view.pop('byteOffset',None)
    assert doc==check
    return candidate

if __name__=='__main__':
    root=Path('public/models/characters')
    dest=Path(sys.argv[1])
    dest.mkdir(exist_ok=False)
    with zipfile.ZipFile('dist-desktop/Cloud-Garden-55-GLB.zip') as z:
        assert len(z.namelist())==55 and sorted(z.namelist())==sorted(f.name for f in root.glob('*.glb'))
        for f in z.namelist():
            data=z.read(f)
            assert data==(root/f).read_bytes()
            result=compact(data)
            (dest/f).write_bytes(result)
            if result!=data:print(f,len(data)-len(result))
