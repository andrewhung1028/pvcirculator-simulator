import * as T from 'three'
import {projectX} from './process.js'
import {bindJunctionShapes} from './shapes03.js'

const unit=n=>Math.min(1,Math.max(0,n))
const origin=new T.Vector3()
// The packed positions share each bay's local coordinate system. Rotate
// around the shaft line, never around the centre of a combined mesh.
function shaft(mesh,axis,x,y,z){
  const pivot=new T.Vector3(x,y,z)
  return (angle,dy=0,dz=0)=>{
    mesh.rotation[axis]=angle
    mesh.position.copy(pivot).sub(origin.copy(pivot).applyQuaternion(mesh.quaternion))
    mesh.position.y+=dy
    mesh.position.z+=dz
  }
}

// Rotary actuator, two opposed links and the two sliding guides. Each
// pin follows the 65 mm crank and the opposite end stays on its guide.
function guide(g,key){
  const rotor=g['turn'+key]
  const x=rotor.geometry.boundingBox.getCenter(new T.Vector3()).x
  const rotate=shaft(rotor,'y',x,0,0)
  const arms=[-1,1].map(s=>{
    const side=s>0?'P':'N'
    const rod=g['link'+side+key],shoe=g['jaw'+side]
    const r=.065/Math.SQRT2,x0=x-s*r,z0=s*r
    const home=s>0?.5465:-.5485,a=x+.0095-x0,b=home-z0
    const len2=a*a+b*b,yaw=Math.atan2(a,b)
    return (co,si)=>{
      const px=x+s*r*(si-co),pz=s*r*(co+si)
      const dx=x+.0095-px,dz=s*Math.sqrt(len2-dx*dx)
      shoe.position.z=pz+dz-home
      const t=Math.atan2(dx,dz)-yaw
      rod.rotation.y=t
      rod.position.set(px-x0*Math.cos(t)-z0*Math.sin(t),0,pz+x0*Math.sin(t)-z0*Math.cos(t))
    }
  })
  return angle=>{
    rotate(angle)
    for(const apply of arms)apply(Math.cos(angle),Math.sin(angle))
  }
}

function conveyor(g,geometry,actuator,drive){
  const guides=['A','B','C'].filter(k=>g['turn'+k]).map(k=>guide(g,k))
  const shafts=[]
  for(const [name,mesh] of Object.entries(g)){
    if(!name.startsWith('roller'))continue
    const {x,y}=mesh.geometry.boundingBox.getCenter(new T.Vector3())
    shafts.push(shaft(mesh,'z',x,y,0))
  }
  if(g.beam)g.beam.position.y=.0032
  return ()=>{
    const angle=-Math.PI/2*unit(-geometry[actuator].obj.rotation.y/1.466)
    for(const turn of guides)turn(angle)
    for(const roll of shafts)roll(geometry[drive].obj.rotation.z*.0375/.025,.0027)
  }
}

function mill(g,geometry,second){
  const offset=(id,axis='y')=>geometry[id].obj.position[axis]-geometry[id].pivot[axis]
  const crank=shaft(g.crank,'x',0,1.364,0)
  const drive=shaft(g.drive,'z',.0675,.710,0)
  const cutters=Array.from({length:4},(_,i)=>shaft(g['bit'+i],'y',.0675,0,.28*i-.42))
  const rollers=[]
  for(const [side,x] of [['In',-.0345],['Out',.1695]]){
    for(const upper of [true,false]){
      const mesh=g[(upper?'upper':'lower')+side]
      if(!mesh)continue
      const roll=shaft(mesh,'z',x,upper?1.03473:.96148,0)
      rollers.push((angle,height)=>roll(upper?-angle:angle,upper?height:.00352))
    }
  }
  // Low limit, home and high limit stay on the vertical bracket. Only
  // the flag on the spindle carrier moves through the three slots.
  g.proxLow.position.y=.033
  g.proxHome.position.y=g.proxHigh.position.y=-.030
  return (pose,single)=>{
    const {shift=0,rise=0,angle=0}=pose??{}
    const down=unit(-offset(second?119:91)/.095)
    const depth=-down*(second||single ? .0518 : .041)
    const feed=geometry[second?115:89].obj.rotation.z
    const pressure=unit(-offset(second?126:99)/.068)
    const lift=.090-pressure*(second ? .07573 : .07173)
    for(const mesh of [g.slide,g.proxLow,g.proxHome,g.proxHigh])mesh.position.z=shift
    g.pin.position.set(0,rise,shift)
    g.spindles.position.set(0,depth,shift)
    g.hood.position.set(0,.004+.055*(1-down),shift)
    g.nip.position.y=lift
    crank(angle)
    drive(feed)
    for(const roll of rollers)roll(feed,lift)
    for(const [i,rotate] of cutters.entries()){
      const q=geometry[(second?120:95)+i].obj.quaternion
      rotate(2*Math.atan2(q.y,q.w),depth,shift)
    }
    const shield=unit(offset(second?124:93,'z')/.041)
    const jaw=second?pressure:unit(offset(87,'z')/.068)
    g.jawP.position.z=-(g.jawN.position.z=.068*jaw)
    g.skirtP.position.z=-(g.skirtN.position.z=.041*shield)
  }
}

export function createMachines30(line,part,groups,geometry){
  const bays=[]
  function add(group,x,enabled=()=>true){
    const root=new T.Group()
    root.add(...Object.values(group))
    line.add(root)
    bays.push({root,x,enabled})
    return root
  }
  const premium=plan=>plan==='Premium',two=plan=>plan!=='Economic'
  const box=groups.box&&add(groups.box,-3.84,premium)
  const junction=box&&bindJunctionShapes(box,groups.box,geometry,part)
  add(groups.bed1,1.94)
  add(groups.mill,3.5225)
  add(groups.bed2,5.105,two)
  add(groups.mill2,6.6875,two)
  add(groups.exit,7.445)
  const first=mill(groups.mill,geometry,false),second=mill(groups.mill2,geometry,true)
  const one=conveyor(groups.bed1,geometry,75,89),next=conveyor(groups.bed2,geometry,106,115)
  const outlet=conveyor(groups.exit,geometry,129,115),singleOutlet=conveyor(groups.exit,geometry,129,89)
  return (active,plan,route,mills)=>{
    for(const {root,x,enabled} of bays){
      root.visible=active&&enabled(plan)
      if(root.visible)root.position.set(projectX(x,plan),0,-.11)
    }
    if(!active)return
    if(premium(plan))junction?.(route.junction)
    one()
    first(mills[4],!two(plan))
    if(two(plan)){
      next()
      second(mills[5],false)
      outlet()
    }else singleOutlet()
  }
}
