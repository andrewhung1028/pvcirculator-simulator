import * as T from 'three'
import {glassPitch,glassCapacity} from './sequence.js'
import {createAGV} from './agv.js'
import {operator} from './operator.js'
import {detach} from './separation.js'
import {outlets,byAGV,present,stackHeight} from './recovery.js'
import {projectX} from './process.js'

const ease=(a,b,t)=>T.MathUtils.smoothstep(t,a,b)
// Outbound and return motions meet outside the close-up's field of view.
// The AGV carriage moves independently from the chassis and the floor.
export function motion(t){
  const u=Math.min(t,1-t)
  return {
    approach:3.6*(1-ease(0,.18,u)),
    reach:ease(.16,.21,u)*(1-ease(.24,.3,u)),
    lift:ease(.23,.30,u),
    travel:5*ease(.30,.5,u),
    lower:ease(.01,.17,u)
  }
}
export function changeover(line,frameSurface,bags,part,shadow){
  const cart=new T.Group(),glass=new T.Group()
  cart.userData.outlet=1
  glass.userData.outlet=6
  line.add(cart,glass)
  const cartBody=detach(frameSurface,(x,y,z)=>x>=-2.1&&x<=.59&&z>=.74&&y<=.87&&!(y>.47&&z<.97))
  cart.add(cartBody)
  // Deck rails and enclosed fork channels fitted beneath the frame cart.
  const cartX=-.757,cartZ=1.49
  shadow(cartX,cartZ,3.6,1.85,cart)
  const adapter=new T.Group(),rails=new T.Group()
  cart.add(adapter,rails)

  for(const side of [-1,1]){
    for(const dx of [-.084,.084])part(adapter,0x37434c,side*.175+dx,-.072,0,.014,.059,1.39)
    part(adapter,0xf1b321,side*.175,-.099,0,.18,.008,1.39)
    part(glass,0x424f58,side*.655,.045,0,.095,.09,1.05)
    part(glass,0x424f58,side*.34,.045,0,.075,.09,1.05)
  }
  part(glass,0x596870,0,.097,0,1.73,.024,1.05)
  const stack=new T.InstancedMesh(new T.BoxGeometry(1.62,glassPitch*.95,.98),
    new T.MeshStandardMaterial({color:0x86b6bd,roughness:.32}),glassCapacity)
  stack.frustumCulled=false
  stack.castShadow=stack.receiveShadow=true
  for(let j=0;j<glassCapacity;j++){
    stack.setMatrixAt(j,new T.Matrix4().makeTranslation(0,.109+(j+.5)*glassPitch,0))
  }
  glass.add(stack)
  // Representative rails form flat rows after leveling. Subsequent drops
  // accumulate at crossing angles above those rows.
  for(let j=0;j<48;j++)part(rails,j%2?0xb9c6cd:0x93a5b0,0,0,0,j%3?1.63:1.06,.04,.057)
  function arrangeRails(sets,leveled,fill){
    const rows=Math.ceil(leveled/10)
    const peak=sets?stackHeight(sets,leveled):fill*300
    const loose=Math.ceil((peak-rows*40)/40)
    rails.children.forEach((rail,j)=>{
      const flat=j<rows*6,k=flat?j:j-rows*6
      rail.visible=fill>0&&(flat||k<loose*3)
      if(!rail.visible)return
      const y=flat?.04*(1+Math.floor(j/6)):peak/1000-.04*Math.floor(k/3)
      rail.position.set(.12*Math.sin(4*j),.015+y,flat?.18*(j%6-2.5):.37*(k%3-1))
      rail.rotation.y=flat?0:.18*Math.sin(j*1.63+.5)
    })
  }
  // Associate the two filter bags with their existing uprights. Cyclone
  // stands travel as a unit, leaving the fixed collector supports in place.
  const slots=[bags[0],null,bags[2],bags[1],bags[4],bags[3]]
  for(const [i,group] of slots.entries()){
    if(!group)continue
    const load=new T.Group()
    load.userData.outlet=i
    for(const mesh of [...group.children]){
      if(['hooks','cap','stand'].includes(mesh.name)&&![2,4].includes(i))continue
      load.add(mesh)
    }
    const size=i?1:.8
    const fill=part(load,i===0?0x333e45:i<4?0xc2c9ce:0x566573,0,0,0,size*.82,.01,size*.82)
    group.add(load)
    group.userData={load,fill}
  }
  let vehicle,worker
  return function update(state,deck,sheets){
    const {plan,exchange:i,progress:t,bins}=state,active=i>=0
    const {approach,reach,lift,travel}=motion(t)
    const fill=k=>k===i&&t>=.5?0:Math.min(1,bins[k]/outlets[k].limit)
    if(vehicle)vehicle.chassis.visible=false
    if(worker)worker.root.visible=false
    cart.position.set(0,i===1?lift*.105:0,i===1?travel:0)
    const x=projectX(cartX,plan)
    adapter.position.set(x,0,cartZ)
    rails.position.copy(adapter.position)
    glass.visible=deck>.05||bins[6]>0||state.recovered[6]>0||i===6
    glass.position.set(projectX(8.96,plan),deck+.035+(i===6?lift*.105:0),-.11+(i===6?travel:0))
    arrangeRails(state.frameSets,state.frameLeveled,fill(1))
    stack.count=sheets
    if(state.version==='3.0')stack.scale.set(1.58/1.62,1,.955/.98)
    else stack.scale.setScalar(1)
    for(const [k,group] of slots.entries()){
      if(!group)continue
      const {load,fill:content}=group.userData
      const released=i===k?lift:0
      load.position.set(0,released*.014,i===k?travel:0)
      load.scale.x=load.scale.z=1-released*.065
      for(const mesh of load.children){
        if(mesh===content||['pallet','stand','cap','hooks'].includes(mesh.name))continue
        mesh.scale.y=1-released*.118
      }
      content.visible=!!fill(k)
      content.position.y=(k?.084:.065)+fill(k)*(k?.86:.67)
    }
    if(!active||!present(i,plan))return
    const agv=byAGV(i)
    const origin=i===1?adapter.position:i===6?new T.Vector3(glass.position.x,0,-.11):slots[i].position
    const distance=approach+travel
    if(agv){
      if(!vehicle){vehicle=createAGV();line.add(vehicle.chassis)}
      vehicle.chassis.visible=true
      vehicle.chassis.position.set(origin.x,-.12,origin.z+(i===1?.83:.63)+distance)
      vehicle.carriage.position.y=(i===1?-.07:deck+.076)+lift*.105-.238
    }else{
      if(!worker){worker=operator();line.add(worker.root)}
      worker.root.visible=true
      const size=i?1:.8
      worker.root.position.set(origin.x,-.12,origin.z+size/2+.828+distance)
      worker.pose(size,distance,reach,lift*.014)
    }
    return {x:origin.x,z:origin.z,agv}
  }
}
