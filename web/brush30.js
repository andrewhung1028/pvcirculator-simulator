import * as T from 'three'
import {processColor} from './processStyle.js'
import {glassThickness} from './sequence.js'
import {projectX} from './process.js'

const axis=6.97+.0935,half=.79
const limit=x=>T.MathUtils.clamp(x,0,1)
const stops=[0,-2.5,-.5,1.5,-1.5,.5,2.5]
// The trailing edge leaves the first roller between outlet samples 2 and 3.
// Use the sheet clock after that instant: X stops before the comb cycle ends.
const clear=6+(2+((axis+half)*74-577)/12)/48

export function brushCycle(seconds){
  const t=T.MathUtils.clamp(seconds,0,25.8)
  const i=Math.floor((t-10)/1.5),u=t-10-i*1.5
  const pass=i>=0&&i<6?i+1:0
  const engage=pass?Math.min(limit((u-.35)/.15),limit((1.2-u)/.2)):0
  // Index across the roller only with the teeth fully retracted.
  const shift=pass?T.MathUtils.lerp(stops[i],stops[i+1],limit(u/.3)):
    t>=19?2.5*(1-limit((t-19)/.3)):0
  return {t,pass,engage,shift,lift:55*limit(t/.8)}
}

function roundedTooth(){
  const profile=new T.Shape()
  profile.moveTo(14.975,-1)
  profile.lineTo(-14.775,-1)
  // 0.2 mm sagitta across a 2 mm tooth.
  const a=Math.atan2(1,2.4)
  profile.absarc(-12.375,0,2.6,Math.PI+a,Math.PI-a,true)
  profile.lineTo(14.975,1)
  profile.closePath()
  return new T.ExtrudeGeometry(profile,{depth:4,bevelEnabled:false,curveSegments:5})
    .translate(0,0,-2).rotateX(-Math.PI/2)
}

// Dimensions below are mm about the brush centre. Consolidate by motion,
// material and primitive so all two hundred tips share a single draw call.
export function createBrush30(line,part){
  const shell=0xa6bac5,steel=0xd4dfe4,iron=0x576f80,dark=0x273747
  const {motor,air}=processColor,gold=0xe7ad39
  const box=new T.BoxGeometry(),tube=new T.CylinderGeometry(1,1,1,48).rotateX(Math.PI/2)
  const tooth=roundedTooth(),batches=new Map()
  function group(parent,name,x=0,y=0,z=0){
    const g=new T.Group()
    g.name=name
    g.position.set(x,y,z)
    parent.add(g)
    return g
  }
  const base=group(line,'Rear platform cleaner')
  base.scale.setScalar(.001)
  base.visible=false
  const head=group(base,'Brush lift'),brush=group(head,'Rotary brush')
  const drive=group(head,'Drive pulley',155,102)
  const comb=group(head,'Four comb sections'),rods=group(head,'Comb actuators',113)
  const shutter=group(head,'Dry air inlet',-76,26)
  function add(parent,c,x,y,z,w,h,d,angle=0,geo=box){
    const id=parent.id+'/'+geo.id+'/'+(c===shell)
    if(!batches.has(id))batches.set(id,{parent,geo,items:[],cover:c===shell})
    const m=new T.Matrix4().makeRotationZ(angle)
    if(geo===tube&&angle)m.makeRotationX(-Math.PI/2)
    m.scale(new T.Vector3(w,h,d)).setPosition(x,y,z)
    batches.get(id).items.push([m,c])
  }
  function round(parent,c,x,y,z,r,len,up=false){
    add(parent,c,x,y,z,r,r,len,up?Math.PI/2:0,tube)
  }
  // Fixed crossbeam, brackets and slide guides. Everything below the
  // guides follows the 55 mm lift, including the transmission and ducts.
  add(base,steel,21.5,319.325,0,70,60,1500)
  for(const s of [-1,1]){
    add(base,iron,0,203.325,s*647,68,96,54)
    add(base,steel,21.5,270.325,s*647,55,38,54)
    add(head,iron,0,0,s*647,60,50,38)
    add(head,steel,0,94,s*647,34,144,27)
    round(brush,steel,0,0,s*605,36,10)
    round(brush,gold,0,0,s*670,19,12)
    add(head,iron,0,64,s*627,32,18,14)
    add(head,shell,s*68,76,0,4,30,1240)
    add(head,shell,0,76,s*617,132,30,6)
    round(head,iron,0,120,s*305,40,54,true)
    round(head,steel,0,146,s*305,45,8,true)
    round(head,dark,0,151,s*305,35,3,true)
    add(head,air,51,117,s*305,22,24,28)
    add(head,iron,-77,26,s*608,24,22,16)
    add(head,shell,-76,26+s*13,0,24,4,1232)
    add(head,shell,115,0,s*616,86,40,4)
    add(head,shell,115,s*22,0,86,4,1236)
  }
  round(brush,dark,0,0,0,50,1200)
  round(brush,steel,0,0,0,13,1420)
  round(head,motor,155,102,574,53,227)
  for(let i=0;i<11;i++)round(head,motor,155,102,480+i*12,55,4)
  add(head,iron,77.5,51,700,190,48,38,Math.atan2(102,155))
  add(head,steel,65,80,647,96,28,27)
  for(const rotor of [brush,drive]){
    round(rotor,motor,0,0,700,24,38)
    round(rotor,gold,0,0,722,21,6)
  }
  add(head,shell,-41,58,0,58,6,1240)
  add(head,shell,0,93,0,140,4,1240)
  add(head,iron,-68,-12,0,8,54,1240)
  add(head,shell,-68,46,0,8,18,1240)
  add(shutter,air,0,0,0,3,21,1198)
  round(head,steel,-76,26,0,2,1220)
  add(head,air,-74,28,-627,22,25,22)
  add(head,iron,68,31.5,0,8,47,1240)
  add(head,iron,68,-23.5,0,8,31,1240)
  add(head,shell,156,0,0,4,40,1228)
  add(head,shell,33,58,0,42,6,1240)
  add(head,shell,67,58,0,6,6,1240)
  add(head,shell,53,33.5,0,2,43,1200)
  for(const z of [-599,599,-300,0,300])add(head,iron,59,33.5,z,10,43,2)
  for(const z of [-450,-150,150,450]){
    add(head,air,-87,26,z,2,22,298)
    add(comb,air,92.7,0,z,10,12,298)
    add(head,air,132,0,z,38,26,264)
    for(const s of [-1,1])add(rods,steel,-7.65,0,z+s*90,15.3,8,8)
    for(let j=0;j<50;j++)add(comb,air,72.725,0,z-147+6*j,1,1,1,0,tooth)
  }
  const metal=new T.MeshStandardMaterial({metalness:.47,roughness:.38})
  // Keep the return chamber readable while looking through the cover.
  const cover=new T.MeshStandardMaterial({metalness:.25,roughness:.35,opacity:.36,
    transparent:true,depthWrite:false})
  for(const {parent,geo,items,cover:skin} of batches.values()){
    const set=new T.InstancedMesh(geo,skin?cover:metal,items.length)
    set.castShadow=!skin
    set.receiveShadow=true
    items.forEach(([m,c],i)=>{set.setMatrixAt(i,m);set.setColorAt(i,new T.Color(c))})
    parent.add(set)
  }
  // Fine longitudinal highlights make the sense of rotation visible.
  const wire=[]
  for(let i=0;i<48;i++){
    const a=i*Math.PI/24,r=50.08
    for(const z of [-599,599])wire.push(r*Math.cos(a),r*Math.sin(a),z)
  }
  const detail=new T.BufferGeometry()
  detail.setAttribute('position',new T.Float32BufferAttribute(wire,3))
  brush.add(new T.LineSegments(detail,new T.LineBasicMaterial({color:0x8299a6})))
  for(const rotor of [brush,drive])part(rotor,dark,11,0,725.5,15,4,1)
  return (active,plan,x,time)=>{
    base.visible=active
    if(!active)return
    base.position.set(projectX(axis,plan),1+glassThickness+.05,-.11)
    const dx=x-base.position.x
    const after=dx>half
    const seconds=after?25.8*(Number.isFinite(time)?(time-clear)/(7-clear):
      (dx-half)/(663/74-axis-half)):0
    const p=brushCycle(seconds)
    head.position.y=dx< -half?55*(1-T.MathUtils.smoothstep(dx,-half-.18,-half)):p.lift
    comb.position.set(-8*p.engage,0,p.shift)
    rods.scale.x=1+8*p.engage/15.3
    rods.position.z=p.shift
    shutter.rotation.z=Math.PI*.42*(limit(p.t/.8)-limit((p.t-19)/.6))
    // Scrub against travel. During comb contact rotate once in 0.5 s.
    brush.rotation.z=drive.rotation.z=-100*T.MathUtils.clamp(dx+half,0,2*half)-4*Math.PI*p.t
  }
}
