import * as T from 'three'
import {processColor} from './processStyle.js'
import {junctionPose} from './junction30.js'

const home=junctionPose(0)
const {sin,cos,PI}=Math
const vector=(...v)=>new T.Vector3(...v)

// Each run is a pair of straight lengths joined by a rolling bend.
// The first imported link provides the local axes and geometry for that run.
function carrier(root,link,name,count,reference,start,u,v,r,gap){
  if(!link)return ()=>{}
  const chain=new T.InstancedMesh(link.geometry,link.material,count)
  chain.name=name+' cable carrier'
  chain.castShadow=chain.receiveShadow=true
  chain.instanceMatrix.setUsage(T.DynamicDrawUsage)
  chain.frustumCulled=false
  link.removeFromParent()
  root.add(chain)
  const axis=u.clone().cross(v),m=new T.Matrix4(),pos=vector(),offset=vector()
  let last
  return (travel,x=0,z=0)=>{
    chain.position.set(x,0,z)
    if(last===travel)return
    last=travel
    const bend=((count-1)*.03-PI*r+gap+travel)/2
    for(let i=0;i<count;i++){
      const s=i*.03,a=T.MathUtils.clamp((s-bend)/r,0,PI)
      const t=Math.min(s,bend)+r*sin(a)-Math.max(0,s-bend-PI*r)
      m.makeRotationAxis(axis,a)
      pos.copy(start).addScaledVector(u,t).addScaledVector(v,r*(1-cos(a)))
      m.setPosition(pos.sub(offset.copy(reference).applyMatrix4(m)))
      chain.setMatrixAt(i,m)
    }
    chain.instanceMatrix.needsUpdate=true
    chain.boundingBox=chain.boundingSphere=null
  }
}

function pivot(o,x,z,yaw,z2=z){
  if(!o)return
  o.rotation.y=yaw
  o.position.x=x-x*cos(yaw)-z*sin(yaw)
  o.position.z=z2+x*sin(yaw)-z*cos(yaw)
}

// The actuator shaft is 0.5 mm upstream of the guide carriage centre.
// Use the two 265 mm links to determine the travel on each side.
function guides(g,yaw){
  for(const [id,x] of [['A',-.2705],['B',.7295]]){
    pivot(g['turn'+id],x,0,yaw)
    for(const sign of [1,-1]){
      const side=sign===1?'P':'N'
      const a=-sign*.05361,b=sign*.03676,d=sign===1?.29618:-.29639
      const dx=.0005-a*cos(yaw)-b*sin(yaw)
      const length2=(.0005-a)**2+(d-b)**2
      const dz=sign*Math.sqrt(length2-dx*dx)
      const end=b*cos(yaw)-a*sin(yaw)+dz
      const angle=Math.atan2(dx,dz)-Math.atan2(.0005-a,d-b)
      pivot(g['link'+side+id],x+.0005,d,angle,end)
      if(g['jaw'+side])g['jaw'+side].position.z=end-d
    }
  }
}

export function bindJunctionShapes(root,g,geometry,part){
  const X=vector(1,0,0),Y=vector(0,1,0),Z=vector(0,0,1)
  const long=carrier(root,g.chainX,'Longitudinal',51,
    vector(-.07259,1.7055,-.7),vector(-.07259,1.7055,-.7),X,Y,.09,-.81625)
  const side=carrier(root,g.chainY,'Transverse',31,
    vector(-1.08,1.4275,.20191),vector(-1.08,1.4275,-.03809),Z,Y,.07533,-.14041)
  const lift=carrier(root,g.chainZ,'Vertical',28,
    vector(-.6175,1.808,-.2887),vector(-.6175,1.658,-.2887),Y,X,.07808,-.23037)
  // SB-01 watches the two ends of the 400 mm rodless cylinder.
  if(g.trayHome)g.trayHome.position.set(-.096624,0,-.056)
  if(g.trayEnd)g.trayEnd.position.set(-.000978,0,.056)
  const leds=[.15,-.25].map(z=>part(root,0x2adcb3,-.838,1.102,z,.006,.007,.012))
  // The transverse slide body and hollow hydraulic barrel have no solid
  // geometry in the assembly. Retain the original trucks and guide rods.
  const bridge=new T.Group(),head=new T.Group(),barrel=new T.Group()
  root.add(bridge,head)
  head.add(barrel)
  barrel.name='Moving hydraulic cylinder'
  part(bridge,processColor.motor,-.835,1.417,0,.174,.076,1.36)
  for(const x of [-.89,-.78])part(bridge,0xc1d1db,x,1.459,0,.022,.012,1.12)
  part(barrel,processColor.hydraulic,-.874,1.2785,-.4095,.238,.083,.099)
  for(const x of [-.982,-.766])part(barrel,0x516778,x,1.2785,-.4095,.021,.088,.103)
  // The motor envelopes were empty in the export. Position each body at
  // its shaft centre, with the original gearbox and connectors in place.
  part(root,processColor.motor,-1.22,.789,-.474,.06,.06,.147)
  part(head,processColor.motor,-.575,1.719,-.4095,.06,.171,.06)
  for(const s of [-1,1]){
    part(root,0x3c5261,-1.22,.789,-.474+s*.067,.064,.064,.012)
    part(head,0x3c5261,-.575,1.719+s*.077,-.4095,.064,.017,.064)
  }
  if(g.belts)g.belts.position.y=-.001
  // Belt marks follow the outlet transfer. An integer number of pitches
  // returns the marks to the same positions between sheets.
  const pitch=2.93/14
  const marks=new T.InstancedMesh(new T.BoxGeometry(.009,.0006,.147),
    new T.MeshStandardMaterial({color:0x566879,roughness:.6}),22)
  const marker=new T.Matrix4()
  for(let i=0;i<22;i++)marks.setMatrixAt(i,
    marker.makeTranslation(-5.5*pitch+Math.floor(i/2)*pitch,1.0001,i%2?.48975:-.48975))
  root.add(marks)
  function delta(id,axis){
    const o=geometry?.[id]
    return o?o.obj.position[axis]-o.pivot[axis]:0
  }
  return pose=>{
    const p=pose??home
    const x=pose&&geometry?.[22]?delta(22,'x')+.30:0
    const y=.012+(pose?delta(22,'y'):0)
    const z=.5595+(pose?delta(22,'z'):0)
    const stroke=pose?T.MathUtils.clamp(delta(35,'x')-delta(22,'x'),0,.16):0
    bridge.position.x=x
    head.position.set(x,y,z)
    barrel.position.x=stroke
    g.bridge?.position.copy(bridge.position)
    g.cross?.position.set(x,0,z)
    g.head?.position.copy(head.position)
    g.knife?.position.set(x+stroke,y,z)
    pivot(g.screw,-.680,-.4095,-(y-.012)*2*PI/.005)
    if(g.screw){
      g.screw.position.y=0
      g.screw.position.add(head.position)
    }
    long(x)
    side(z,x)
    lift(y,x,z)
    // Limit rotary travel for the 995 mm wide demonstration panel.
    // The opposing guide faces then stop at Z +/-497.5 mm.
    const q=geometry?.[25]?.obj.quaternion
    const turn=q&&q.y<0?-2*Math.atan2(q.y,q.w)/1.32:-delta(28,'z')*74/6
    guides(g,pose?-1.25*T.MathUtils.clamp(turn,0,1):0)
    if(g.support)g.support.position.y=pose?Math.min(.0215,delta(23,'y')):0
    if(g.raising)g.raising.position.y=(pose?delta(24,'y')*74*.015:0)-.0215
    if(g.stop)g.stop.position.y=pose?delta(27,'y')-.03:-.03
    if(g.tray)g.tray.position.z=-p.travel
    marks.position.x=(p.x-home.x)%pitch
    leds[0].visible=p.travel<.001
    leds[1].visible=p.travel>.399
  }
}
