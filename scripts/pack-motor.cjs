// Run with meshoptimizer 0.18.1 available on NODE_PATH. Preserve part names for callouts.
const { MeshoptDecoder: D, MeshoptEncoder: E, MeshoptSimplifier: S } = require('meshoptimizer')
const fs = require('node:fs')
// The original CAD normals separate machined faces from the small fillets.
// Averaging across those edges produces triangular highlights on flat metal.
const turned = new Set(['shaft','faceplate','backiron','mount','bearing_a','bearing_b'])
async function pack() {
  await Promise.all([D.ready,E.ready,S.ready])
  const f=fs.readFileSync('public/motor/motor-hq.glb'), end=20+f.readUInt32LE(12)
  const src=JSON.parse(f.toString('utf8',20,end))
  const decoded=src.bufferViews.map(view=>{
    const e=view.extensions.EXT_meshopt_compression, dest=new Uint8Array(view.byteLength)
    D.decodeGltfBuffer(dest,e.count,e.byteStride,f.subarray(end+8+e.byteOffset,end+8+e.byteOffset+e.byteLength),e.mode,e.filter)
    return dest
  })
  function read(id) {
    const a=src.accessors[id], raw=decoded[a.bufferView]
    if (a.type==='SCALAR') return Uint32Array.from(new Uint16Array(raw.buffer,a.byteOffset,a.count))
    if (a.componentType!==5122 || raw.length!==a.count*8) throw Error('Unexpected attribute layout')
    return new Int16Array(raw.buffer)
  }
  const j={asset:{version:'2.0'},scene:0,scenes:[{nodes:[]}],nodes:[],meshes:[],accessors:[],bufferViews:[],
    extensionsUsed:src.extensionsRequired,extensionsRequired:src.extensionsRequired,buffers:structuredClone(src.buffers)}
  let compressed=0,expanded=0,total=0
  const chunks=[],cache=new Map()
  function emit(array,stride,mode,accessor) {
    const count=array.byteLength/stride
    const bytes=E.encodeGltfBuffer(new Uint8Array(array.buffer),count,stride,mode)
    const ext={buffer:0,byteOffset:compressed,byteLength:bytes.length,mode,byteStride:stride,count}
    const view={buffer:1,byteOffset:expanded,byteLength:array.byteLength,extensions:{EXT_meshopt_compression:ext}}
    if(mode==='ATTRIBUTES') view.byteStride=stride
    const bufferView=j.bufferViews.push(view)-1
    const pad=(4-bytes.length%4)%4
    chunks.push(bytes,Buffer.alloc(pad))
    expanded+=Math.ceil(array.byteLength/4)*4
    compressed+=bytes.length+pad
    return j.accessors.push({...accessor,count,bufferView})-1
  }
  for (const node of src.nodes) {
    const name=node.name
    if (/^lam_3/.test(name)) continue
    // The first plate includes extra end detail. All remaining plates have the same contour.
    const key=name.startsWith('lam_')&&name!=='lam_00'?'lam':name.replace(/^(screw\w+)_\d+$/,'$1')
    if (!cache.has(key)) {
      const p=src.meshes[node.mesh].primitives[0]
      const pos=read(p.attributes.POSITION),nor=read(p.attributes.NORMAL)
      const coords=Float32Array.from(pos,x=>x/32767)
      let idx=read(p.indices)
      if (!turned.has(name)) {
        const bolt = name.startsWith('screw')
        const tolerance = bolt ? 0.012 : name.startsWith('lam_') ? 0.0012 : 0.00055
        const target = 3 * Math.floor(idx.length * (bolt ? 0.035 : 0.25) / 3)
        ;[idx] = S.simplify(idx, coords, 4, target, tolerance)
      }
      const [map,n]=E.reorderMesh(idx,true,true)
      if(n>65535) throw Error(name)
      const xyz=new Int16Array(n*4),norm=turned.has(name) ? new Int16Array(n*4) : new Int8Array(n*4),min=[32767,32767,32767],max=[-32767,-32767,-32767]
      for(let i=0;i<map.length;i++) if(map[i]<n) for(let k=0;k<3;k++) {
        const v=pos[4*i+k]
        min[k]=Math.min(min[k],v);max[k]=Math.max(max[k],v)
        xyz[4*map[i]+k]=v
        norm[4*map[i]+k]=norm instanceof Int16Array ? nor[4*i+k] : Math.round(nor[4*i+k]*127/32767)
      }
      const POSITION=emit(xyz,8,'ATTRIBUTES',{type:'VEC3',componentType:5122,normalized:true,min,max})
      const NORMAL=emit(norm,4*norm.BYTES_PER_ELEMENT,'ATTRIBUTES',{type:'VEC3',componentType:norm instanceof Int16Array ? 5122 : 5120,normalized:true})
      const indices=emit(Uint16Array.from(idx),2,'TRIANGLES',{type:'SCALAR',componentType:5123})
      cache.set(key,j.meshes.push({primitives:[{attributes:{POSITION,NORMAL},indices}]})-1)
    }
    const mesh=cache.get(key)
    total+=j.accessors[j.meshes[mesh].primitives[0].indices].count/3
    j.scenes[0].nodes.push(j.nodes.push({...node,mesh})-1)
  }
  j.buffers[0].byteLength=compressed;j.buffers[1].byteLength=expanded
  let json=JSON.stringify(j);json+=' '.repeat((4-json.length%4)%4)
  const header=Buffer.alloc(20),bin=Buffer.alloc(8)
  ;[0x46546c67,2,28+json.length+compressed,json.length,0x4e4f534a].forEach((v,i)=>header.writeUInt32LE(v,4*i))
  bin.writeUInt32LE(compressed);bin.writeUInt32LE(0x004e4942,4)
  fs.writeFileSync('public/motor/assembly-v2.glb',Buffer.concat([header,Buffer.from(json),bin,...chunks]))
  console.log(j.nodes.length,'parts',j.meshes.length,'meshes',total,'triangles',compressed+json.length+28,'bytes')
}
pack()
