import * as T from 'three'
import {processColor,extrusionMaterial} from './processStyle.js'
import {createScissor30} from './scissor30.js'
import {bindIntakeShapes} from './shapes02.js'
import {palletSize,liftClear} from './infeed.js'

// Display geometry in metres, relative to the centre of the Premium measurement
// bay. A 1.63 m reference sheet has its bottom at 1 m on the transfer belts.
const datum=-6.57,front=-1.457,stroke=.7,extended=-1.641
const firstEye=.791,lastEye=1.191
// Orient the junction-box half first. The scan plane is 50 mm upstream
// of the centre. Even a 170 mm box centred on the midpoint of the longest
// sheet clears the scan plane before the leading edge reaches SM-07.
export const scanLineX=-.05
export const firstScanMm=(lastEye-scanLineX)*1000
const phase=[
  [0,'Deliver the pallet to the outside lift'],
  [.33,'Lower the forks and withdraw'],
  [.5,'Raise the table with the 1.5 kW screw-driven scissor lift'],
  [.55,'Extend the pickup over the leading edge'],
  [.59,'Lower the scissor lift to find the top panel'],
  [.65,'Check the pickup height'],
  [.71,'Lower the cups and establish vacuum'],
  [.75,'Lift the leading edge'],
  [.78,'Pull the panel 700 mm over the infeed belts'],
  [.85,'Release vacuum and lower the nip roller'],
  [.87,'Feed the panel on the twin belts'],
  [1,'Raise the nip roller and center the moving panel'],
  [1.17,'Stop the belts at the second photoelectric sensor'],
  [1.19,'Return to transfer height and release both guides'],
  [1.32,'Weigh the entire panel on four load cells'],
  [1.45,'Measure overall thickness and width'],
  [1.58,'Measure backsheet and glass thickness'],
  [1.75,'Retract both probes and wait for transfer'],
  [1.82,'Finish the line scan and check length on transfer'],
  [2,'Ready for the next panel']
]

// The two lifts share a single search. The public stack is only 20 sheets
// high, so the internal table needs a short approach, not full travel.
export function intakePose(t,index=0,size=palletSize,plan='Premium',lengthMm=1630){
  const length=lengthMm/1000,half=length/2
  const start=datum+front-half,stop=datum+lastEye-half
  const premium=plan==='Premium',exit=premium?-3.84:-3.67
  const send=premium?1.82:1.42
  const ease=(a,b)=>T.MathUtils.smoothstep(t,a,b)
  const base=73/74-(palletSize-size+index)*.04
  const pickupHeight=.960
  const previous=index?Math.max(0,pickupHeight-base-.04):0
  const target=Math.max(0,pickupHeight-base)
  const lift=(previous+(target-previous)*ease(.65,.71))*(index===size-1?1-ease(.92,liftClear):1)
  const found=Math.max(0,base-pickupHeight)
  const table=.135*ease(.5,.55)-(.135-found)*ease(.59,.65)-found*ease(1.19,1.26)
  const pull=ease(.78,.85),drop=ease(.85,.86),raise=ease(.75,.78)
  const cupX=extended+stroke*(1-ease(.55,.59)+pull)
  const cupY=.053-.075*(ease(.71,.74)-raise)
  // Rotate about the trailing edge while picking. Keep the cup on the
  // same point of the backsheet until vacuum breaks, then settle on the belt.
  const reach=extended-front+2*half
  const angle=Math.asin(.075/reach)*raise
  const tilt=angle*(1-drop)
  const y=T.MathUtils.lerp(base+lift+half*Math.sin(angle),1+table,drop)
  // The first eye lifts the roller while the belts keep moving. Match the
  // incoming and outgoing slopes here and decelerate only to the second eye.
  const advance=T.MathUtils.clamp((t-.87)/.13,0,1)
  const align=T.MathUtils.clamp((t-1)/.17,0,1)
  const coast=(lastEye-firstEye)*1.5*.13/.17
  const feed=(firstEye-front-stroke-coast)*(1-(1-advance)**2.75)
    +coast*advance+(lastEye-firstEye)*(1-(1-align)**1.5)
  const x=start+stroke*pull+(reach-half)*(1-Math.cos(tilt))+.018*Math.sin(tilt)+feed+(exit-stop)*ease(send,2)
  const nose=x-datum+half,tail=nose-2*half
  const scan=premium&&scanLineX>=tail&&scanLineX<=nose&&(t<1.17||t>1.82)
  const scannedMm=premium?T.MathUtils.clamp((nose-scanLineX)*1000,0,lengthMm):0
  const action=scan&&t<1?'Scan the junction-box end as the leading edge crosses the camera':
    !premium&&t>=send&&t<2?'Transfer to frame removal and check panel length':
    !premium&&t>=.87&&t<1?'Feed the panel to the centering guides':
    t>=.65&&t<.71&&target>previous?'Raise the outside lift to the pickup height':
    phase.findLast(([at])=>at<=t)?.[1]||phase[0][1]
  return {x,y,tilt,lift,action,table,cupX,cupY,premium,length,nose,scannedMm,scan,
    vacuum:t>=.74&&t<.85,nip:ease(.86,.87)-ease(1,1.044),
    guide:ease(1,1.085)-ease(1.26,1.32),
    eyes:[firstEye,lastEye].map(x=>nose>=x-1e-9&&tail<x),
    weigh:t>=1.32&&t<(premium?1.45:1.42),measure:premium&&t>=1.45&&t<1.58,
    probe:premium?ease(1.58,1.65)-ease(1.75,1.81):0,
    travel:feed+(exit-stop)*ease(send,2)}
}

// Batch repeated hardware on each rigid subassembly, leaving moving joints
// independent. The public viewer gets only these simplified display shapes.
function batchParts(parent){
  const groups=new Map()
  for(const mesh of parent.children){
    if(!mesh.isMesh||mesh.userData.independent)continue
    const key=mesh.material.uuid+'/'+mesh.geometry.uuid
    if(!groups.has(key))groups.set(key,[])
    groups.get(key).push(mesh)
  }
  for(const items of groups.values()){
    if(items.length<2)continue
    const inst=new T.InstancedMesh(items[0].geometry,items[0].material,items.length)
    inst.castShadow=items[0].castShadow
    inst.receiveShadow=items[0].receiveShadow
    items.forEach((o,i)=>{o.updateMatrix();inst.setMatrixAt(i,o.matrix);parent.remove(o)})
    parent.add(inst)
  }
}

export function createIntake30(line,part,groups){
  const detailed=groups&&Object.keys(groups).length>0
  const alloy=0xb1c0c8,edge=0x738997,ink=0x283e4b,steel=0xdbe4e8
  const {motor,air,analog,digital,vision}=processColor
  let framePaint
  // Only the structural extrusions share this translucent finish. Other
  // hardware can use the same underlying palette entry without changing it.
  function extrusion(parent,...size){
    const mesh=part(parent,processColor.frame,...size)
    framePaint??=extrusionMaterial(mesh.material)
    mesh.material=framePaint
    mesh.castShadow=false
  }
  const rigid=[],round=new T.CylinderGeometry(1,1,1,80),paints=new Map()
  function group(parent,name,x=0,y=0,z=0){
    const obj=new T.Group()
    obj.name=name
    obj.position.set(x,y,z)
    parent.add(obj)
    rigid.push(obj)
    return obj
  }
  function pin(mesh){
    mesh.userData.independent=true
    return mesh
  }
  function rod(parent,color,x,y,z,r,length,axis='y'){
    if(!paints.has(color))paints.set(color,new T.MeshStandardMaterial({color,metalness:.43,roughness:.36}))
    const obj=new T.Mesh(round,paints.get(color))
    obj.position.set(x,y,z)
    obj.scale.set(r,length,r)
    if(axis==='z')obj.rotation.x=Math.PI/2
    if(axis==='x')obj.rotation.z=Math.PI/2
    obj.castShadow=obj.receiveShadow=true
    parent.add(obj)
    return obj
  }
  const root=group(line,'3.0 measurement and vacuum transfer',datum,0,-.11)
  root.visible=false
  // In the assembly the lower lift rails sit on the 531.1 mm crossmembers.
  // Fit the scissors between these and the underside of the moving deck.
  const raiseTable=createScissor30(root,part,detailed?{floor:.5311,seat:.836}:null)
  const table=group(root,'Moving conveyor and gantry',0,1)
  const guides=[],marks=[]
  function lamp(parent,x,y,z){
    return pin(part(parent,0x30f2ae,x,y,z,.027,.013,.022))
  }
  const enclosure=group(root,'Measurement bay enclosure')
  // Only the outer enclosure and the optical gantries stand on the fixed base.
  for(const s of [-1,1]){
    const z=s*.786
    for(const x of [-1.30,1.30]){
      extrusion(enclosure,x,.94,z,.08,2,.08)
      part(enclosure,edge,x,.94,z+s*.041,.011,2,.003)
      part(enclosure,ink,x,-.066,z,.14,.024,.112)
      rod(enclosure,steel,x,-.094,z,.013,.04)
      rod(enclosure,ink,x,-.114,z,.048,.018)
      for(const y of [.11,.54,1.9])part(enclosure,edge,x,y,z+s*.044,.076,.052,.008)
    }
    for(const y of [.01,.48,1.9]){
      extrusion(enclosure,0,y,z,2.54,.08,.078)
      part(enclosure,edge,0,y,z+s*.04,2.54,.008,.003)
    }
    extrusion(table,0,-.16,s*.67,2.46,.078,.081)
    part(table,edge,0,-.16,s*.712,2.46,.011,.004)
    part(table,ink,0,-.062,s*.461,2.45,.085,.021)
    for(const x of [-1.12,-.87,0,.87,1.12]){
      part(table,edge,x,-.091,s*.479,.055,.07,.02)
      rod(table,steel,x,-.088,s*.495,.009,.019,'z')
    }
  }
  for(const x of [-1.3,1.3])for(const y of [.01,.48,1.9])extrusion(enclosure,x,y,0,.077,.08,1.494)
  for(const x of [-1.12,-.87,0,.87,1.12])extrusion(table,x,-.158,0,.075,.08,1.29)
  // Twin belt loops, their kinematic markers and four weighing supports.
  const load=[]
  for(const s of [-1,1]){
    const z=s*.391
    part(table,motor,.016,-.007,z,2.424,.014,.12)
    part(table,motor,.016,-.056,z,2.424,.014,.12)
    for(const x of [-1.196,1.228]){
      rod(table,motor,x,-.032,z,.032,.12,'z')
      rod(table,steel,x,-.032,z+s*.065,.024,.014,'z')
      rod(table,edge,x,-.032,z+s*.076,.012,.014,'z')
    }
    for(const x of [-.87,.87]){
      part(table,analog,x,-.076,s*.532,.174,.064,.06)
      part(table,edge,x,-.104,s*.532,.081,.027,.11)
      load.push(lamp(table,x,-.074,s*.565))
    }
    for(let i=0;i<12;i++)marks.push([pin(part(table,edge,0,.0001,z,.012,.001,.115)),i])
  }
  rod(table,alloy,1.228,-.032,0,.012,.931,'z')
  part(table,motor,1.095,-.075,-.536,.128,.107,.17)
  for(let i=0;i<6;i++)part(table,edge,1.047+i*.018,-.075,-.532,.007,.117,.156)
  // Dual centering guides, each with a pair of vertical idlers on either side.
  for(const x of [-.19,.7]){
    rod(table,air,x,-.215,0,.074,.046)
    part(table,edge,x,-.111,0,.075,.024,1.31)
    for(const s of [-1,1]){
      const g=group(table,'Centering guide',x)
      guides.push([g,s])
      part(g,edge,0,-.07,0,.162,.026,.064)
      for(const dx of [-.053,.053]){
        rod(g,steel,dx,-.034,0,.012,.079)
        rod(g,ink,dx,.012,0,.025,.036)
        rod(g,alloy,dx,.032,0,.013,.005)
      }
    }
  }
  // Vacuum traverse and pickup cylinder travel with the table.
  const carriage=group(table,'Vacuum carriage')
  const cups=group(carriage,'Vacuum cups')
  for(const s of [-1,1]){
    const z=s*.683
    for(const x of [-1.2,-.54]){
      extrusion(table,x,.117,z,.06,.48,.06)
      part(table,edge,x,.112,z+s*.031,.011,.42,.003)
    }
    extrusion(table,-.99,.355,z,1.56,.07,.065)
    rod(table,steel,-1.267,.316,z,.015,1.06,'x')
    part(carriage,edge,.072,.313,z,.225,.061,.08)
    for(const x of [-.005,.147])part(carriage,ink,x,.313,z,.052,.065,.084)
    part(carriage,steel,0,.28,s*.326,.084,.063,.09)
    rod(cups,steel,0,.115,s*.328,.011,.196)
    rod(cups,ink,0,.046,s*.328,.021,.043)
    for(let i=0;i<3;i++)rod(cups,air,0,.009+i*.009,s*.328,.056-i*.007,.009)
    rod(cups,ink,0,.002,s*.328,.060,.004)
  }
  extrusion(carriage,0,.315,0,.085,.058,1.366)
  part(carriage,air,0,.234,0,.078,.103,.105)
  rod(cups,steel,0,.151,0,.016,.125)
  part(cups,edge,0,.083,0,.069,.035,.716)
  part(carriage,analog,.038,.22,-.248,.031,.09,.045)
  const vacuum=lamp(carriage,0,.245,.056)
  rod(table,air,-.318,.293,-.582,.034,.835,'x')
  const piston=pin(rod(table,steel,-.91,.293,-.582,.013,1,'x'))
  // Swing arms are outside the sheet. The rollers bear on the frame and
  // leave the centre clear for the junction box.
  const arm=group(table,'Nip rocker',-.72,.118)
  const wheel=new T.Group()
  wheel.position.x=-.106
  arm.add(wheel)
  for(const s of [-1,1]){
    const z=s*.619
    part(table,edge,-.72,.044,z,.067,.188,.044)
    rod(table,ink,-.72,.118,z,.031,.076,'z')
    part(arm,steel,-.053,0,z,.116,.03,.022)
    rod(wheel,ink,0,0,s*.485,.045,.074,'z')
    rod(wheel,alloy,0,0,s*.54,.024,.04,'z')
  }
  rod(wheel,steel,0,0,0,.008,1.28,'z')
  // Optics stay at their respective longitudinal stations. Only the two
  // thickness probes approach the workpiece. The camera never traverses.
  const optics=group(root,'Premium line camera and thickness gauges')
  const widthSensors=group(table,'Premium width sensors')
  for(const s of [-1,1]){
    extrusion(optics,.53,1.113,s*.73,.046,1.267,.04)
    part(widthSensors,edge,.289,-.028,s*.675,.066,.216,.041)
    rod(widthSensors,analog,.287,detailed?.025:.033,s*(detailed?.664:.654),.018,.065,'z')
    if(detailed){
      part(optics,edge,.53,1.678,s*.762,.074,.061,.092)
      part(optics,edge,.53,.502,s*.762,.074,.061,.092)
      part(optics,edge,scanLineX,1.678,s*.762,.074,.061,.092)
    }
  }
  // A fixed bridge near the station centre, independent of the lifting
  // conveyor and the downstream thickness instruments. Keep the optical
  // cone clear of the vacuum traverse projecting in from the service side.
  const scanner=group(optics,'Fixed line scanner',scanLineX)
  for(const side of [-1,1]){
    extrusion(scanner,0,1.145,side*.738,.048,1.272,.036)
    part(scanner,edge,0,1.757,side*.738,.091,.085,.044)
    part(scanner,edge,0,.519,side*.757,.084,.046,.068)
  }
  extrusion(scanner,0,1.765,0,.062,.06,1.494)
  part(scanner,edge,0,1.738,0,.125,.016,.154)
  part(scanner,vision,0,1.686,0,.076,.092,.098)
  part(scanner,0x008982,0,1.698,.05,.06,.023,.005)
  rod(scanner,ink,0,1.607,0,.027,.07)
  rod(scanner,vision,0,1.577,0,.024,.015)
  const fan=new T.BufferGeometry()
  fan.setAttribute('position',new T.Float32BufferAttribute([0,0,0, 0,-1,-.57, 0,-1,.57],3))
  const beam=pin(new T.Mesh(fan,new T.MeshBasicMaterial({
    color:0x00cdb7,side:T.DoubleSide,transparent:true,opacity:.29,depthWrite:false
  })))
  beam.name='Line scan fan'
  beam.position.y=1.57
  scanner.add(beam)
  const stripe=pin(part(scanner,vision,0,1,0,.012,.003,1.14))
  stripe.material=new T.MeshBasicMaterial({color:0x00d5b5})
  stripe.castShadow=false
  const boxStripe=pin(part(scanner,vision,0,1,0,.012,.002,.135))
  boxStripe.material=stripe.material
  boxStripe.castShadow=false
  // Show the area already captured during the first pass, including the
  // standstill. Only the line moves relative to the passing sheet.
  const field=pin(part(optics,vision,0,1,0,1,.001,.954))
  field.name='Captured panel area'
  field.material=new T.MeshBasicMaterial({color:0x00b59c,transparent:true,opacity:.26,depthWrite:false})
  field.castShadow=field.receiveShadow=false
  const sensors=[]
  for(const [x,z] of [[firstEye,.165],[lastEye,.489]]){
    part(table,edge,x,.095,.68,.035,.468,.035)
    part(table,edge,x,.312,(.68+z)/2,.036,.028,.72-z)
    rod(table,steel,x,.229,z,.008,.153)
    part(table,digital,x,.122,z,.034,.061,.054)
    sensors.push(lamp(table,x,.139,z+.028))
  }
  extrusion(optics,.53,1.328,0,.06,.049,1.476)
  part(optics,edge,.609,1.324,.25,.166,.024,.05)
  part(optics,edge,.484,1.316,.18,.074,.024,.055)
  part(optics,air,.625,1.257,.25,.051,.123,.06)
  part(optics,analog,.468,1.19,.18,.046,.23,.057)
  part(optics,analog,.458,.934,.18,.136,.026,.022)
  if(detailed){
    rod(optics,ink,.468,1.072,.18,.012,.006)
    rod(optics,analog,.458,.948,.18,.009,.002)
  }
  const laser=pin(rod(optics,0xff3939,.468,1.046,.18,.0025,.054))
  const width=pin(rod(optics,0xff3939,.287,detailed?1.025:1.042,0,.002,1.31,'z'))
  const top=group(optics,'Backsheet contact probe',.625,0,.25)
  const bottom=group(optics,'Glass contact probe',.423,0,.25)
  rod(top,steel,0,.097,0,.012,.194)
  rod(top,analog,0,.009,0,.019,.018)
  rod(bottom,steel,0,-.054,0,.01,.108)
  rod(bottom,analog,0,-.009,0,.019,.018)
  part(widthSensors,edge,.423,-.13,.25,.061,.119,.054)
  part(widthSensors,edge,.454,-.15,0,.086,.038,1.31)
  part(widthSensors,edge,.46,-.109,.18,.058,.079,.025)
  for(const g of rigid)batchParts(g)
  let updateShapes,liftEyes,stockEye
  if(detailed){
    root.add(...Object.values(groups))
    updateShapes=bindIntakeShapes(root,groups)
    // r2 locates the outside lift eyes in the infeed assembly. The belt
    // datum is 120 mm lower in the viewer. Only SI-03 rides with the pallet.
    liftEyes=group(root,'Outside lift sensors')
    part(liftEyes,edge,-1.335,.380,.300,.031,1,.032)
    for(const [id,x,y] of [['SI-01',-1.370,.060],['SI-02',-1.372,.855]]){
      part(liftEyes,edge,-1.354,y,.300,.007,.037,.021)
      part(liftEyes,digital,x,y,.300,.025,.031,.011).name=id
    }
    stockEye=group(liftEyes,'Pallet sensor bracket')
    part(stockEye,edge,-1.560,.120,.300,.012,.080,.025)
    part(stockEye,digital,-1.560,.175,.300,.011,.030,.025).name='SI-03'
    // Retain only the measuring instruments and live indicators on the
    // simplified deck. The STEP bodies provide the complete structure.
    enclosure.removeFromParent()
    for(const child of [...table.children]){
      if(child!==widthSensors&&(!child.userData.independent||child===piston))table.remove(child)
    }
    table.add(vacuum)
    sensors[0].position.set(firstEye,.121,.231)
    sensors[1].position.set(1.223,.121,.501)
    for(const led of load)led.position.set(led.position.x+.020,-.063,led.position.z)
    laser.position.y=1.044
    laser.scale.y=.052
  }
  return (active,p,inspectLift=false)=>{
    root.visible=active
    if(!active)return
    // Cut away the outer structure only for the dedicated lift inspection.
    enclosure.visible=!inspectLift
    optics.visible=widthSensors.visible=p.premium&&!inspectLift
    raiseTable(p.table)
    table.position.y=1+p.table
    if(updateShapes){
      updateShapes(p,inspectLift)
      liftEyes.visible=!inspectLift
      stockEye.position.y=p.lift
      vacuum.position.set(p.cupX+.031,.315,.113)
    }
    carriage.position.x=p.cupX
    cups.position.y=p.cupY
    piston.position.x=(p.cupX-.735)/2
    piston.scale.y=-.735-p.cupX
    arm.rotation.z=(p.nip-.5)*Math.PI/5
    for(const [g,s] of guides)g.position.z=s*(.626-.105*p.guide)
    for(const [m,i] of marks)m.position.x=-1.196+((p.travel+i*.202)%2.424)
    vacuum.visible=p.vacuum
    for(const led of load)led.visible=p.weigh
    sensors.forEach((led,i)=>led.visible=p.eyes[i])
    beam.visible=stripe.visible=p.scan
    stripe.position.y=1.021+p.table
    beam.scale.y=beam.position.y-stripe.position.y
    const center=p.nose-p.length/2
    boxStripe.visible=p.scan&&Math.abs(center+.5-scanLineX)<.085
    boxStripe.position.y=1.076+p.table
    const end=p.nose-.025,begin=Math.max(scanLineX,p.nose-p.length+.025)
    field.visible=end>begin&&p.scannedMm<p.length*1000-1e-6
    field.position.set((begin+end)/2,1.0195+p.table,0)
    field.scale.x=Math.max(.0001,end-begin)
    laser.visible=width.visible=p.measure
    top.position.y=1.118-.100*p.probe
    bottom.position.y=.97+.03*p.probe
  }
}
