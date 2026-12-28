import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {available,projectX} from './process.js'

const V=(...args)=>new T.Vector3(...args)
const {sin,cos,PI,pow}=Math
const tau=PI*2
const slots=[
  // Station, centre X/Z, nominal fabric side (metres), hook attachment.
  [2,-3.96,.1385,.8,'machine'],
  [4,1.85,2.04,1,'collector'],[4,2.901,2.22,1,'stand'],
  [5,5.015,2.04,1,'collector'],[5,6.066,2.22,1,'stand']
]

// Alternating flat tapes, with a slight difference in tension across each pick.
// Use the same height field for shading and colour. Mipmaps filter the weave
// away at whole-line distances without losing the larger folds.
function weave(){
  const n=256,bytes=new Uint8Array(n*n*4)
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const warp=((x>>3)+(y>>3))%2
    const a=warp?x:y,b=warp?y:x
    const value=218+14*sin(PI*((a%8)+.5)/8)-14*cos(PI*((b%8)+.5)/4)
      +5*cos(79*(a>>3))+4*sin(a*2.2+b*.17)
    const k=4*(y*n+x)
    bytes[k]=bytes[k+1]=bytes[k+2]=value
    bytes[k+3]=255
  }
  const tex=new T.DataTexture(bytes,n,n)
  tex.wrapS=tex.wrapT=T.RepeatWrapping
  tex.generateMipmaps=true
  tex.minFilter=T.LinearMipmapLinearFilter
  tex.magFilter=T.LinearFilter
  tex.anisotropy=4
  tex.needsUpdate=true
  return tex
}

function sack(size,mount,seed,paints){
  const machine=mount==='machine',stand=mount==='stand'
  const deck=machine?.065:.084,rim=deck+size
  const radius=machine?.38:stand?.502:.5
  const height=machine?.963:stand?rim+.126:1.182
  const group=new T.Group(),parts=new Map()
  function add(name,geo){
    if(!parts.has(name))parts.set(name,[])
    parts.get(name).push(geo)
  }
  function box(name,x,y,z,width,height,depth){
    const radius=['hooks','stand'].includes(name)?.0016:.0025
    const geo=new RoundedBoxGeometry(width,height,depth,1,radius)
    add(name,geo.translate(x,y,z))
  }
  function cord(name,points,r,closed=false){
    const path=new T.CatmullRomCurve3(points,closed)
    add(name,new T.TubeGeometry(path,Math.max(12,points.length),r,6,closed).toNonIndexed())
  }
  // Black open-deck pallet. Leave a clear fork pocket between the blocks.
  const span=mount==='collector'?.91:size
  for(const x of [-1,0,1]){
    const u=x*(span/2-.058)
    box('pallet',u,.01,0,.105,.02,span)
    for(const z of [-1,0,1])box('pallet',u,.051,z*(span/2-.058),.091,.065,.1)
    box('pallet',u,.085,0,.103,.012,span)
  }
  for(let i=0;i<11;i++)box('pallet',0,.099,(i-5)*span/11,span,.018,span/11-.013)
  if(stand)for(const sign of [-1,1]){
    for(const y of [deck+.025,rim-.107]){
      box('stand',sign*radius,y,0,.014,.017,2*radius)
      box('stand',0,y,sign*radius,2*radius,.017,.014)
    }
  }
  // Shape a continuous open quadrilateral. Pull the corners outward and up,
  // letting slack gather along diagonal creases between loaded corners.
  const nx=192,ny=72,positions=[],colors=[],uv=[],tri=[]
  function draped(u,t){
    const a=tau*u+PI/4,corner=pow(.5+.5*cos(a*4-PI),3)
    const x=cos(a),z=sin(a),scale=pow(pow(x,14)+pow(z,14),-1/14)
    const loose=sin(PI*t),edge=pow(t,4),phase=seed+3*a
    const sag=(1-corner)*(.042+.008*sin(phase)+.005*cos(9*a)+.004*sin(16*a+seed))
    const y=deck+size*t-sag*edge
    const side=Math.floor(u*4),v=u*4-side
    const q=seed+side*1.8
    // Taper the ridges before they reach the adjacent stitched panels.
    const crease=(line,width,length)=>{
      const e=(t-line)/width
      return Math.exp(-e*e)*length
    }
    const diag=sin(q)>0?v:1-v
    const pleat=crease(.17+.41*diag+.045*sin(5*v+q),.034,1-diag)
      -crease(.22+.41*diag+.045*sin(5*v+q),.028,1-diag)
      +crease(.69-.27*diag+.029*sin(8*v+q),.029,diag)
      +crease(.46+.37*diag+.035*cos(6*v+q),.023,diag)
      -crease(.065+.16*diag,.025,.62)
    const wrinkle=(.013*pleat+.003*cos(a*22+5*t+seed)+.0014*sin(a*34-2*sin(7*t)+seed)
      +.0012*cos(a*13+17*t)+.001*sin(47*t+3*cos(5*a+seed)))*(.22+.78*pow(sin(PI*v),.55))
    const drape=.021*loose-.015*(1-corner)*edge+.018*corner*edge-.015*pow(1-t,11)
    const r=wrinkle+drape+.004*sin(a*7+seed+4*t)
    const width=size/2-.03+r
    const point=V(x*scale*width,y,z*scale*width)
    const shade=(.54+.46*Math.min(1,t*7))*(.88+.075*pleat-.085*corner+.03*sin(phase)-.07*edge)
    return {point,shade}
  }
  // Fit the draped fabric to its specified envelope before adding hardware.
  // Apply the same transform to the binding, seams and strap endpoints.
  const bounds=new T.Box3()
  for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
    const u=i/nx,t=j/ny
    const {point,shade}=draped(u,t)
    bounds.expandByPoint(point)
    positions.push(...point.toArray())
    colors.push(shade,shade,.983*shade)
    uv.push(u*Math.round(size*32),t*(rim-deck)*8)
    if(i===nx||j===ny)continue
    const k=j*(nx+1)+i,b=k+nx+1
    tri.push(k,b,k+1,b,b+1,k+1)
  }
  const scale=bounds.getSize(V())
  const centre=bounds.getCenter(V())
  function surface(u,t){
    const sample=draped(u,t),p=sample.point
    p.x=(p.x-centre.x)*size/scale.x
    p.z=(p.z-centre.z)*size/scale.z
    return sample
  }
  const body=new T.BufferGeometry()
  for(const [key,data,size] of [['position',positions,3],['color',colors,3],['uv',uv,2]])
    body.setAttribute(key,new T.Float32BufferAttribute(data,size))
  body.translate(-centre.x,0,-centre.z).scale(size/scale.x,1,size/scale.z)
  body.setIndex(tri)
  body.computeVertexNormals()
  const outer=new T.Mesh(body,paints.fabric),inside=new T.Mesh(body,paints.inside)
  outer.name='fabric'
  outer.castShadow=outer.receiveShadow=true
  group.add(outer,inside)
  const base=new T.Shape()
  for(let i=0;i<nx;i++){
    const p=surface(i/nx,0).point
    base[i?'lineTo':'moveTo'](p.x,-p.z)
  }
  group.add(new T.Mesh(new T.ShapeGeometry(base).rotateX(-PI/2).translate(0,deck+.001,0),paints.bottom))
  for(const t of [1,.96,.024]){
    cord('hem',Array.from({length:nx},(_,i)=>surface(i/nx,t).point),t===1?.0036:.0016,true)
  }
  // Folded binding and two stitched edges around the uneven mouth.
  const binding=[],tiles=[],bindingFaces=[]
  for(let i=0;i<=nx;i++){
    for(let j=0;j<=4;j++){
      const p=surface(i/nx,.958+j*.0105).point
      const out=V(p.x,0,p.z).normalize()
      binding.push(...p.addScaledVector(out,j===0||j===4?.0025:.0035).toArray())
      tiles.push(i/nx*22,j*.052)
      const k=i*5+j
      if(i&&j)bindingFaces.push(k-6,k-5,k,k-6,k,k-1)
    }
  }
  function strip(points,tiles,faces){
    const tape=new T.BufferGeometry()
    tape.setAttribute('position',new T.Float32BufferAttribute(points,3))
    tape.setAttribute('uv',new T.Float32BufferAttribute(tiles,2))
    tape.setIndex(faces);tape.computeVertexNormals()
    add('webbing',tape)
  }
  strip(binding,tiles,bindingFaces)
  for(let c=0;c<4;c++){
    const sx=[1,-1,-1,1][c],sz=c<2?1:-1
    const post=V(radius*sx,height,radius*sz),inward=V(-sx,0,-sz).normalize()
    const hook=(r,y)=>post.clone().addScaledVector(inward,r).add(V(0,y,0))
    if(machine){
      // Bolt directly to the S03 side beams. No floor posts or surrounding rails.
      const beam=sx<0?-.51:.73
      box('hooks',(beam+post.x)/2,height,post.z,Math.abs(beam-post.x)+.04,.022,.044)
      box('hooks',beam,height,post.z,.012,.056,.07)
      for(const dz of [-.023,.023])box('cap',beam-sx*.008,height,post.z+dz,.008,.01,.01)
    }else if(stand){
      box('stand',post.x,height/2,post.z,.019,height,.019)
      box('cap',post.x,height,post.z,.021,.006,.021)
    }else{
      // A collar fits over the existing 40 mm collector upright.
      box('hooks',post.x,height-.032,post.z,.046,.038,.046)
    }
    const reach=mount==='collector'?.032:0
    const start=machine?[hook(0,0),hook(0,-.046)]:[hook(reach,-.046)]
    cord('hooks',[...start,hook(.015+reach,-.057),hook(.051+reach,-.057),
      hook(.065+reach,-.046),hook(.065+reach,-.022)],.006)
    const seam=Array.from({length:ny+1},(_,j)=>surface(c/4,j/ny).point)
    cord('hem',seam,.003)
    // A flat webbing loop spans both faces of a corner and bears on the hook.
    const tangent=V(-sz,0,sx).normalize()
    const points=[],tex=[],faces=[]
    const rows=48
    for(let j=0;j<=rows;j++){
      const step=Math.min(j,rows-j),sign=j<=rows/2?-1:1
      for(const side of [-1,1]){
        const u=(c/4+sign*(.017+side*.005)+1)%1
        const stitch=t=>surface(u,t).point.addScaledVector(inward,-.0065)
        const bend=theta=>hook(reach+.033+side*.019,-.057+.009*sin(theta)).addScaledVector(tangent,sign*.009*cos(theta))
        let p
        if(step<=14)p=stitch(.77+step*.23/14)
        else if(step<20){
          const f=(step-14)/6
          p=stitch(1).lerp(bend(0),f)
          p.y+=.007*sin(f*PI)
        }else p=bend((step-20)*PI/8)
        points.push(...p.toArray())
        tex.push(side*.16,j*.081)
      }
      const k=2*j
      if(j)faces.push(k-2,k-1,k,k,k-1,k+1)
    }
    strip(points,tex,faces)
  }
  for(const [name,batch] of parts){
    const mesh=new T.Mesh(mergeGeometries(batch),paints[name])
    mesh.name=name
    if(name==='pallet')mesh.scale.y=deck/.108
    mesh.castShadow=mesh.receiveShadow=true
    group.add(mesh)
  }
  return group
}

export function receivers(line){
  const map=weave()
  const cloth={map,bumpMap:map,bumpScale:.0012,roughness:.95}
  const paints={
    fabric:{...cloth,color:0xedeceb,vertexColors:true},
    inside:{...cloth,color:0xb9bbba,vertexColors:true,side:T.BackSide},
    bottom:{color:0x9da1a2},webbing:{...cloth,color:0xfbfaf7,side:T.DoubleSide},
    hem:{color:0xe4e2dd,roughness:.89},pallet:{color:0x23292d,roughness:.61},
    steel:{color:0xa5a9ad,metalness:.62,roughness:.34},cap:{color:0x363b40}
  }
  for(const key in paints)paints[key]=new T.MeshStandardMaterial(paints[key])
  paints.hooks=paints.stand=paints.steel
  const groups=slots.map(([,,z,size,mount],i)=>{
    const group=sack(size,mount,i*2.39,paints)
    group.position.set(0,-.12,z)
    line.add(group)
    return group
  })
  function arrange(plan){
    slots.forEach(([station,x],i)=>{
      groups[i].visible=available(station,plan)
      groups[i].position.x=projectX(x,plan)
    })
  }
  arrange('Premium')
  arrange.groups=groups
  return arrange
}
