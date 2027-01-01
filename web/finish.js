import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

// Preserve the existing hose paths. Subdivide each axial strip so the spiral
// reinforcement has a rounded silhouette and a recessed, darker trough.
function corrugate(surface){
  const {position,normal}=surface.attributes
  const idx=surface.index.array
  const pos=[],tint=[],tri=[]
  const ring=16,strip=6*ring,steps=96
  if(idx.length%(strip*steps)!==0)return false
  const a=new T.Vector3(),b=new T.Vector3(),n=new T.Vector3(),m=new T.Vector3()
  for(let start=0;start<idx.length;start+=strip*steps){
    for(let row=0;row<=steps*2;row++){
      const k=Math.min(steps-1,Math.floor(row/2)),t=row/2-k
      const base=pos.length/3
      for(let j=0;j<ring;j++){
        const offset=start+k*strip+j*6
        const i=idx[offset],next=idx[offset+1]
        a.fromBufferAttribute(position,i).lerp(b.fromBufferAttribute(position,next),t)
        n.fromBufferAttribute(normal,i).lerp(m.fromBufferAttribute(normal,next),t).normalize()
        const ridge=.5+.5*Math.cos(Math.PI*(row*.5+2*j/ring))
        a.addScaledVector(n,ridge*.004)
        pos.push(a.x,a.y,a.z)
        const v=.37+.63*ridge
        tint.push(v,v,v)
        const u=base+j,w=base+(j+1)%ring
        if(row)tri.push(u-ring,u,w-ring,u,w,w-ring)
      }
    }
  }
  surface.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  surface.setAttribute('color',new T.Float32BufferAttribute(tint,3))
  surface.deleteAttribute('normal')
  surface.setIndex(tri)
  surface.computeVertexNormals()
  return true
}

// Only the straight stainless collectors receive polished retaining bands.
function clamps(trim){
  const parts=[]
  const profile=[[.2,-.014],[.206,-.014],[.212,-.009],[.212,.009],[.206,.014],[.2,.014]]
  for(const x of [1.85,5.015]){
    for(const y of [1.012,1.804,2.23,2.554]){
      const lathe=new T.LatheGeometry(profile.map(([u,v])=>new T.Vector2(u,v)),64)
      parts.push(lathe.translate(x,y,2.04))
    }
  }
  return new T.Mesh(mergeGeometries(parts),trim)
}

// Fine circumferential brushing fades into satin at a distance through
// mip filtering. The lower part of the jacket sees less overhead light.
export function brushed(){
  const w=128,h=2048,bytes=new Uint8Array(w*h*4)
  let seed=1923
  const noise=()=>((seed=seed*16807%2147483647)/2147483647-.5)
  for(let y=0;y<h;y++){
    const band=noise()*24,light=.65+.35*T.MathUtils.smoothstep(y/h,.24,.88)
    for(let x=0;x<w;x++){
      const offset=(y*w+x)*4
      const value=(226+band+noise()*16)*light
      bytes.fill(value,offset,offset+3)
      bytes[offset+3]=255
    }
  }
  const map=new T.DataTexture(bytes,w,h)
  map.wrapS=T.RepeatWrapping
  map.generateMipmaps=true
  map.minFilter=T.LinearMipmapLinearFilter
  map.magFilter=T.LinearFilter
  map.anisotropy=4
  map.needsUpdate=true
  return map
}

// Surface relief in red, local roughness in green. Filtering the two together
// keeps the solid paint colour and prevents sparkling at whole-line scale.
export function powderCoat(){
  const n=512,bytes=new Uint8Array(n*n*4),noise=new Float32Array(n*n)
  let seed=311
  for(let i=0;i<noise.length;i++)noise[i]=(seed=seed*16807%2147483647)/2147483647-.5
  const at=(x,y)=>noise[(y&(n-1))*n+(x&(n-1))]
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const grains=at(x,y),soft=(at(x+1,y)+at(x-1,y)+at(x,y+1)+at(x,y-1))*.25
    const relief=.67*grains+.33*soft
    const k=(y*n+x)*4
    bytes[k]=128+244*relief
    bytes[k+1]=229+48*relief
    bytes[k+3]=255
  }
  const map=new T.DataTexture(bytes,n,n)
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.generateMipmaps=true
  map.minFilter=T.LinearMipmapLinearFilter
  map.magFilter=T.LinearFilter
  map.anisotropy=4
  map.needsUpdate=true
  return map
}

export function coat(surface,material,grain){
  const {position}=surface.attributes
  const uv=new T.BufferAttribute(new Float32Array(position.count*2),2)
  for(let j=0;j<position.count;j++){
    const x=position.getX(j),y=position.getY(j),z=position.getZ(j)
    uv.setXY(j,(x+.75*z)*2.15,(y-.62*z)*2.15)
  }
  surface.setAttribute('uv',uv)
  material.bumpMap=material.roughnessMap=grain
  material.bumpScale=.205
}

// Fused, material-batched presentation surfaces. Keep the original normals on
// folded sheet edges and glazing instead of smoothing across adjacent panels.
export function finish(parent,batches,geometry,process){
  const grain=powderCoat()
  const covers=[],collectors=new Map()
  function collectorSurface(mesh){
    const g=mesh.geometry
    if(collectors.has(g))return
    // The two original 2.2 dust trains are disjoint at x=4.43 m. Keep whole
    // triangles of the first train for Economic, including the hose ends.
    const indices=g.index,first=[]
    for(let j=0;j<indices.count;j+=3){
      if(g.attributes.position.getX(indices.getX(j))<4.43)
        first.push(indices.getX(j),indices.getX(j+1),indices.getX(j+2))
    }
    collectors.set(g,[indices,new T.Uint32BufferAttribute(first,1)])
  }
  const steel=new T.MeshStandardMaterial({color:0xb4bcc2,metalness:.93,roughness:.216,map:brushed()})
  const trim=new T.MeshStandardMaterial({color:0x919ba3,metalness:.93,roughness:.165})
  // One shared powder coat for the cabinet, cyclone, cone and lower receiver.
  const enamel=new T.MeshStandardMaterial({color:0xeff1f0,metalness:.22,roughness:.36})
  function mount(obj,layer=1,color){
    if(layer===1){
      collectorSurface(obj)
      if(process)collectorSurface(processPart(process,obj,color))
    }else{
      obj.geometry.computeBoundingBox()
      const {min,max}=obj.geometry.boundingBox
      covers.push({mesh:obj,screen:min.x>-7.55&&max.x<-7.1&&min.z>.76,wordmark:obj.material.color.getHex()===0x150704})
    }
    if(obj.material===steel){
      const pos=obj.geometry.attributes.position,uv=[]
      for(let j=0;j<pos.count;j++)uv.push(2*(pos.getX(j)+pos.getZ(j)),pos.getY(j)/3)
      obj.geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    }
    obj.castShadow=obj.receiveShadow=!obj.material.transparent
    parent.add(obj)
    geometry.push({obj,pos:obj.geometry.attributes.position.array.slice(),pivot:new T.Vector3(),fixed:true,collector:layer===1})
  }
  mount(clamps(trim))
  for(const [style,data,indices] of batches){
    const [layer,basic,color,metalness,roughness,opacity,side,depthWrite,toneMapped,emissive,emissiveIntensity]=style
    const pos=new Float32Array(data.length/2),normal=new Float32Array(pos.length)
    for(let i=0;i<data.length;i+=6){
      for(let j=0;j<3;j++){
        pos[i/2+j]=data[i+j]/100000
        normal[i/2+j]=data[i+3+j]/10000
      }
    }
    const surface=new T.BufferGeometry()
    surface.setAttribute('position',new T.BufferAttribute(pos,3))
    surface.setAttribute('normal',new T.BufferAttribute(normal,3))
    surface.setIndex(indices instanceof Int32Array?new T.Uint16BufferAttribute(indices,1):indices)
    const props={color,side,depthWrite,toneMapped,opacity,transparent:opacity<1}
    if(layer===1&&[0x8eb6c4,0xd9e2e6,0xf2f5f6].includes(color)){
      if(color!==0x8eb6c4)coat(surface,enamel,grain)
      mount(new T.Mesh(surface,color===0x8eb6c4?steel:enamel),layer,color)
      continue
    }
    const material=basic?new T.MeshBasicMaterial(props):
      new T.MeshStandardMaterial({...props,metalness,roughness,emissive,emissiveIntensity})
    if(layer===1){
      if(color===0x789eb1){
        material.vertexColors=corrugate(surface)
        material.color.setHex(0x475f6f)
        material.roughness=.41
        material.metalness=.34
      }else if(color===0xa2b3bd||color===0x526979||color===0x748a96){
        material.metalness=.7
        material.roughness=.29
      }
    }else if(color===0xfcfcfb||color===0xbbc1c3){
      coat(surface,material,grain)
    }else if(color===0x263541){
      // The new key light already casts a floor shadow.
      material.opacity=.024
    }
    mount(new T.Mesh(surface,material),layer,color)
  }
  return {paint:covers[0].mesh.material,select(modern,plan){
    for(const [g,indices] of collectors)g.setIndex(indices[plan==='Economic'?1:0])
    for(const {mesh,screen,wordmark} of covers){
      mesh.visible=!modern||screen||wordmark
      if(!modern)mesh.position.set(0,0,0)
      else if(screen)mesh.position.set(-.26,0,-.042)
      else if(wordmark)mesh.position.set(-.26,.034,-.042)
    }
  }}
}

// Reuse the precise public geometry and smooth normals for Process, including
// the tilted deflectors and corrugated ductwork. Never change exterior indices.
function insideCollector(p,i){
  const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
  return y>.95&&y<1&&Math.hypot(x-(x<3?1.85:5.015),z-2.04)<.215
}
function processPart(parent,mesh,color){
  const copy=mesh.clone()
  if(color===0x8eb6c4){
    copy.material=new T.MeshStandardMaterial({color:0x75bbc9,transparent:true,opacity:.145,roughness:.23,depthWrite:false,side:T.DoubleSide})
    copy.castShadow=copy.receiveShadow=false
  }else if(color===0x008b8a){
    // Open the bottom gate on the two filter barrels only.
    const source=mesh.geometry,g=new T.BufferGeometry(),idx=source.index.array,keep=[]
    for(const [key,attr] of Object.entries(source.attributes))g.setAttribute(key,attr)
    for(let j=0;j<idx.length;j+=3){
      if(!insideCollector(source.attributes.position,idx[j]))keep.push(idx[j],idx[j+1],idx[j+2])
    }
    g.setIndex(keep)
    copy.geometry=g
  }
  parent.add(copy)
  return copy
}
