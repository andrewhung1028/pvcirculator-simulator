import * as T from 'three'
import {bindFrameShapes} from './shapes04.js'

// S04 is shared by the three 3.0 assemblies. X follows the conveyor.
// Dimensions below are metres. The sheet mesh stays at the reference size.
const cx=-.91,cz=-.11,cartX=-.757,cartZ=1.49
const mix=(a,b,t)=>a+(b-a)*t
// Contact planes come from the visible rail profiles in scene.js. Keep
// the finished separation and the 150 mm end-cylinder stroke unchanged.
const endWall=.803-.024/2,sideWall=.488-.019/2
const endGap=.058,endRun=.15-endGap,sideRun=.154
const sideGap=sideWall-.432,projection=.014
const frameBase=1.0965+.008,toeY=frameBase+.013
const phases=[
  [-1,'Set both screw carriages to the panel length'],
  [-.45,'Position the panel with the inlet rollers and twin belts'],
  [0,'Weigh the panel before frame removal (W1)'],
  [.052,'Center the panel and withdraw both sets of guides'],
  [.14,'Lift the panel on four supports'],
  [.21,'Move the blades, sensing cylinders and rotary clamps outward together'],
  [.242,'Compress the half-open sensing cylinders against the aluminum frame'],
  [.255,'Reed switches off · Half-open position confirmed'],
  [.265,'Rotate the four hydraulic clamps 90° over the frame'],
  [.303,'Press the rotary clamps inward to hold the rails against the blades'],
  [.33,'Grip both short rails from the outside'],
  [.365,'Bring the short blades to the lower inside edges'],
  [.393,'Push both short rails out at their lower inside edges'],
  [.43,'Push the long rails out at their lower inside edges with six blades'],
  [.52,'Hold the rails while lowering the panel'],
  [.61,'Weigh the panel again (W2) to calculate frame weight'],
  [.67,'Send the panel to Mill I while holding the rails'],
  [.85,'Lift the hold-downs and release the short rail catches'],
  [.86,'Retract the blades and drop the rails onto the lower belt'],
  [.898,'Turn the short rails and convey all four rails to the cart'],
  [.98,'Check the discharge path and reset the clamps']
]

export function framePose(u,lengthMm=1630,cartHeight=0){
  const move=(a,b)=>T.MathUtils.smoothstep(u,a,b)
  const stroke=(a,b,c,d)=>move(a,b)-move(c,d)
  // The recipe sets the screw spacing before entry. At 1630 mm the
  // adjustment is zero. Avoid an artificial screw cycle at the home stop.
  const preset=T.MathUtils.clamp((lengthMm-4)/2+92-905,0,311)/1000
  const seat=preset*move(-1,-.45)
  const guide=stroke(.052,.09,.103,.14)
  const lift=stroke(.14,.21,.52,.61)
  const rotate=stroke(.265,.303,.98,1),press=stroke(.303,.33,.85,.86)
  const grip=stroke(.33,.365,.85,.86)
  // The projecting sensing rods touch first. Their tips stop at the
  // inner wall while the common carrier advances to seat the blade.
  // Compression (not a separate timer) releases the reed switches.
  const approach=(sideGap-projection)*move(.21,.242)+projection*move(.242,.255)
  const sideShift=sideRun*move(.43,.52)
  const withdraw=1-move(.86,.905)
  const sideTravel=(approach+sideShift)*withdraw
  const clearance=sideGap+sideShift-sideTravel
  const compression=T.MathUtils.clamp(projection-clearance,0,projection)
  const halfContact=clearance<=projection+1e-9
  const reedOn=compression<projection-1e-9
  const halfOpen=halfContact&&!reedOn
  const clamped=halfOpen&&press>=1-1e-9
  const blade=approach*withdraw/sideGap,long=sideShift*withdraw/sideRun
  // End blades take up their gap without displacing the rails. The
  // outside catches follow the rails only after that gap is closed.
  const endShift=endRun*move(.393,.43)
  const endTravel=(endGap*move(.365,.393)+endShift)*withdraw
  const short=endTravel/(endGap+endRun)
  const shortContact=endTravel>=endGap+endShift-1e-9
  const catchTravel=endShift*withdraw-.175*grip
  const out=move(.67,.85)
  const x=mix(cx,161/74,out),y=1+.0965*lift
  // Ease from the public feed profile to the exposed lip of the frame.
  // The lower blade toe clears the display laminate by 1 mm.
  const before=mix(1.02,frameBase+.02,move(.14,.21))
  const rails=[-1,1,1,-1].map((sign,i)=>{
    const end=i<2
    // Guide the short pieces through the end slots flanking the belts.
    // The release paths and stagger at the chute are presentation estimates.
    // Let the sensing tips fully clear before the rails pass below them.
    const slot=move(.876,.886)
    const fall=.14*move(.868,.878)+.86*move(.886,.898)**2
    const turn=move(.916,.953)
    const dx=end?sign*mix(.803+endShift,1.128,slot):0
    const dz=end?0:sign*(.488+sideShift)
    const first=i===2
    const shift=first?move(.898,.944):end?move(.898,.958):move(.898,.977)
    const land=first?move(.934,.948):end?move(.953,.968):move(.97,.983)
    return {
      x:mix(cx+dx,cartX+(end?sign*.505:0),end?turn:shift),
      y:mix(mix(before,.528,fall),.066+cartHeight+.024*i,land*land),
      z:mix(cz+dz,cartZ+[.105,-.105,.315,-.315][i],shift),
      yaw:end?-sign*Math.PI/2*turn:0
    }
  })
  return {x,y,rails,seat,guide,lift,blade,rotate,press,grip,short,long,out,
    halfContact,compression,reedOn,halfOpen,clamped,shortContact,
    endTravel,sideTravel,catchTravel,
    feed:move(-.45,0)+out,
    discharge:move(.898,.98),
    weigh:(u>=0&&u<.052)||(u>=.61&&u<.67),
    action:phases.findLast(([t])=>u+1e-9>=t)?.[1]??phases[0][1]}
}

// Keep rigid parts in local coordinates and upload all transformed boxes
// and cylinders in two instanced draws, including for the shadow pass.
export function createFrame30(line,part,groups){
  const body=new T.Group(),draw=new T.Group()
  draw.name='3.0 frame removal'
  draw.position.set(cx,0,cz)
  draw.visible=false
  line.add(draw)
  if(groups&&Object.keys(groups).length){
    draw.add(...Object.values(groups))
    const apply=bindFrameShapes(draw,groups)
    return (active,p=framePose(-1))=>{
      draw.visible=active
      if(active)apply(p)
    }
  }
  const steel=0xb3c2cb,alloy=0xe0e6e9,iron=0x526878,dark=0x263540
  const rubber=0x243239,blue=0x257899,orange=0xf19a1d,brass=0xc49249
  const cylinder=new T.CylinderGeometry(1,1,1,20)
  const objects=[],motion=[]
  const standby=new T.Color(blue),signal=new T.Color(0x29c999)
  const on=new T.Color(0x70dd65),off=new T.Color(0x14212d),confirmed=new T.Color(0x00d9d3)
  function group(parent,x=0,y=0,z=0){
    const g=new T.Group()
    g.position.set(x,y,z)
    parent.add(g)
    return g
  }
  function box(parent,color,x,y,z,w,h,d){
    const mesh=part(parent,color,x,y,z,w,h,d)
    objects.push(mesh)
    return mesh
  }
  function rod(parent,color,x,y,z,r,l,axis){
    const mesh=box(parent,color,x,y,z,r,l,r)
    mesh.geometry=cylinder
    if(axis==='x')mesh.rotation.z=Math.PI/2
    if(axis==='z')mesh.rotation.x=Math.PI/2
    return mesh
  }
  const pair=[-1,1]
  const lift=group(body)
  lift.name='Lift platform'
  motion.push(p=>lift.position.y=.0965*p.lift)
  box(body,iron,0,.606,0,.9,.04,.6)
  box(lift,steel,0,.966,0,.88,.044,.59)
  for(const a of pair){
    box(lift,rubber,0,.994,a*.2,.86,.012,.085)
    for(const b of pair){
      const x=.31*a,z=.2*b
      // MF-05 twin-rod lifts and the four belt load cells.
      box(body,blue,x,.721,z,.095,.19,.144)
      for(const h of [.636,.82])box(body,iron,x,h,z,.11,.022,.158)
      for(const offset of [-.035,.035])rod(lift,alloy,x,.817,z+offset,.016,.25)
      rod(lift,iron,x,.934,z,.042,.024)
      box(body,iron,.776*a,.878,.509*b,.2,.022,.104)
      box(body,steel,.776*a,.922,.509*b,.174,.065,.06)
      const indicator=box(body,blue,.776*a,.921,.54*b,.086,.017,.005)
      motion.push(p=>indicator.userData.tint=p.weigh?signal:standby)
    }
    // MF-01 / 02 entry rollers and paired belts, complete with drive pulleys.
    const z=a*.391
    box(body,iron,0,.914,z,2.2,.047,.123)
    box(body,rubber,0,.966,z,2.138,.064,.12)
    for(const b of pair){
      const x=1.068*b
      rod(body,rubber,x,.968,z,.032,.12,'z')
      rod(body,steel,x,.968,z,.021,.138,'z')
      box(body,iron,x,.903,z,.079,.063,.116)
    }
    for(let i=0;i<12;i++){
      const mark=box(body,iron,0,1,z,.007,.001,.112)
      motion.push(p=>mark.position.x=-1.063+2.126*((i/12+p.feed*1.45)%1))
    }
    const rollerX=a<0?[-1.3,-1.215]:[1.315,1.465]
    for(const x of rollerX){
      rod(body,steel,x,.97,0,.03,1.238,'z')
      rod(body,iron,x,.97,0,.014,1.323,'z')
      for(const b of pair)box(body,iron,x,.94,.643*b,.075,.09,.04)
      const stripe=box(body,iron,x,.97,0,.009,.061,1.231)
      motion.push(p=>stripe.rotation.z=-p.feed*3.086/.03)
    }
    // MF-03 two centering units, each driving both edge rollers.
    const at=.55*a
    box(body,iron,at,.78,0,.072,.046,1.28)
    rod(body,blue,at,.824,0,.065,.065)
    const lever=group(body,at,.863,0)
    box(lever,steel,0,0,0,.14,.015,.034)
    motion.push(p=>lever.rotation.y=p.guide*Math.PI/2)
    for(const b of pair){
      const arm=group(body,at,0)
      box(arm,steel,0,.83,0,.042,.042,.147)
      rod(arm,iron,0,.913,0,.014,.15)
      rod(arm,rubber,0,1.007,0,.022,.045)
      rod(arm,alloy,0,1.033,0,.012,.008)
      motion.push(p=>arm.position.z=b*(.5905-.071*p.guide))
    }
    // Independent end carriages and horizontal lead screws (MF-04).
    const seat=group(body)
    motion.push(p=>seat.position.x=a*p.seat)
    rod(body,steel,a*.9,1.275,0,.02,.736,'x')
    for(let j=0;j<21;j++)rod(body,iron,a*(.557+j*.033),1.275,0,.0208,.008,'x')
    box(body,iron,a*1.279,1.275,0,.056,.115,.12)
    rod(body,blue,a*1.385,1.275,0,.062,.16,'x')
    box(seat,brass,a*.688,1.275,0,.077,.083,.092)
    box(seat,steel,a*.688,1.324,0,.101,.034,.834)
    if(a===1){
      box(seat,blue,.768,1.202,.145,.048,.084,.046)
      box(seat,dark,.768,1.159,.145,.035,.006,.031)
    }
    for(const b of pair){
      const z=.387*b
      // Support both overhead slides outside the panel and rail paths.
      box(body,iron,a*1.26,.934,b*.706,.067,.965,.065)
      box(body,steel,a*1.26,1.393,b*.545,.086,.047,.38)
      box(body,iron,a*1.26,.872,b*.61,.095,.06,.168)
      box(body,steel,a*1.26,.558,b*.701,.114,.028,.096)
      box(body,blue,a*1.26,1.342,b*.673,.044,.054,.01)
      box(body,iron,a*.91,1.367,z,.976,.05,.054)
      box(body,steel,a*1.32,1.367,z,.072,.054,.776)
      box(seat,blue,a*.688,1.338,z,.12,.036,.082)
      box(seat,steel,a*.688,1.255,z,.081,.134,.045)
      // The screws show the selected length. The showroom sheet stays
      // 1.63 m long, so register its contact faces in sheet coordinates.
      const tooling=group(seat,0,0,z)
      const mount=box(seat,iron,a*.893,1.302,z,.452,.035,.045)
      const moving=group(tooling)
      rod(tooling,steel,a*.877,1.246,0,.016,.36,'x')
      box(moving,blue,a*.81,1.246,0,.144,.057,.069)
      box(moving,steel,a*.729,1.228,0,.063,.044,.069)
      const endFace=endWall-endGap
      box(moving,iron,a*(endFace-.037),1.169,0,.045,.107,.092)
      box(moving,steel,a*(endFace-.018),1.145,0,.017,.055,.11)
      box(moving,0x36c3bc,a*(endFace-.017),toeY,0,.034,.004,.11).name='Short blade toe'
      box(tooling,iron,a*1.06,1.248,0,.042,.126,.064)
      box(tooling,steel,a*1.083,1.185,0,.244,.052,.055)
      const catchArm=group(tooling)
      rod(catchArm,alloy,a*1.115,1.158,0,.011,.256,'x')
      box(catchArm,blue,a*.998,1.132,0,.016,.065,.05).name='Short rail catch'
      box(catchArm,orange,a*.982,frameBase-.005,0,.027,.01,.05)
      motion.push(p=>{
        tooling.position.x=-a*p.seat
        mount.position.x=a*(.893-p.seat/2)
        mount.scale.x=.452-p.seat
        moving.position.x=a*p.endTravel
        catchArm.position.x=a*p.catchTravel
      })
    }
  }
  // Bridge the two slide rails above the central pair of blades.
  for(const a of pair)box(body,iron,0,1.365,a*.387,1.02,.052,.054)
  // MF-07 / 08. Each blade and sensing cylinder share a moving carrier.
  // Four of the six carriers also carry a rotary hydraulic hold-down.
  for(const a of [-1,0,1]){
    const x=a*.587
    box(body,iron,x,1.412,0,.105,.053,.946)
    for(const b of pair){
      box(body,steel,x,1.333,b*.143,.089,.164,.048)
      rod(body,blue,x,1.236,b*.226,.036,.277,'z')
      const carrier=group(body,x,0,b*(sideWall-sideGap))
      carrier.name='Blade assembly'
      rod(carrier,alloy,0,1.236,-b*.176,.018,.318,'z')
      box(carrier,steel,0,1.212,-b*.032,.115,.106,.049)
      box(carrier,iron,0,1.149,-b*.023,.086,.061,.033)
      box(carrier,0x36c3bc,0,toeY,-b*.023,.124,.004,.046).name='Long blade toe'
      // Contact plungers stay against the rail while their barrels move.
      // The LEDs illustrate the reed state and the half-open indication.
      const sx=(a||1)*.074
      box(carrier,iron,sx,1.174,-b*.037,.048,.024,.045)
      box(carrier,blue,sx,1.143,-b*.061,.039,.040,.087).name='Sensing cylinder'
      rod(carrier,steel,sx,1.132,-b*.019,.014,.009,'z')
      const plunger=group(carrier,sx,1.132)
      rod(plunger,alloy,0,0,-b*.013,.008,.046,'z')
      box(plunger,brass,0,0,b*(projection-.002),.024,.017,.004).name='Sensing tip'
      box(carrier,dark,sx,1.199,-b*.022,.049,.055,.024)
      const reed=box(carrier,blue,sx,1.211,-b*.009,.038,.019,.006)
      const stop=box(carrier,blue,sx,1.188,-b*.009,.038,.014,.006)
      reed.name='Reed switch'
      stop.name='Half-open indicator'
      motion.push(p=>{
        carrier.position.z=b*(sideWall-sideGap+p.sideTravel)
        plunger.position.z=-b*p.compression
        reed.userData.tint=p.reedOn?on:off
        stop.userData.tint=p.halfOpen?confirmed:off
      })
      if(!a)continue
      const carriage=group(carrier,-a*.105,0,-b*.1115)
      box(carriage,iron,a*.054,1.282,b*.044,.178,.044,.133)
      rod(carriage,blue,0,1.283,0,.042,.125).name='Rotary cylinder'
      rod(carriage,steel,0,1.224,0,.046,.017)
      const spindle=group(carriage)
      rod(spindle,alloy,0,1.219,0,.018,.097)
      box(spindle,steel,0,1.171,b*.061,.04,.028,.153)
      box(spindle,orange,0,1.18,b*.121,.044,.017,.034)
      box(spindle,rubber,0,frameBase+.0465,b*.121,.04,.013,.018).name='Hold-down pad'
      motion.push(p=>{
        spindle.rotation.y=-a*b*(1-p.rotate)*Math.PI/2
        spindle.position.y=.03*(1-p.press)
      })
    }
  }
  // MF-11 cross belt, MF-12 opposed turning belts on the cart side.
  box(body,rubber,0,.467,.055,2.26,.08,1.55)
  for(const a of pair){
    rod(body,iron,0,.467,a*.775+.055,.041,2.35,'x')
    box(body,steel,a*1.174,.436,.055,.049,.111,1.638)
    for(const b of pair){
      box(body,iron,a*1.174,.128,b*.658,.066,.51,.077)
      box(body,steel,a*1.174,-.102,b*.658,.108,.045,.107)
    }
    box(body,iron,a*.64,.486,.971,1.278,.043,.108)
    box(body,blue,a*.617,.543,.971,1.15,.046,.082)
    for(const x of [.048,1.19])rod(body,dark,a*x,.543,.971,.047,.055)
    for(let i=0;i<8;i++){
      const cleat=box(body,steel,0,.567,.971,.014,.006,.079)
      motion.push(p=>cleat.position.x=a*(1.17-1.1*((i/8+p.discharge)%1)))
    }
  }
  for(let i=0;i<14;i++){
    const rib=box(body,iron,0,.508,0,2.24,.002,.009)
    motion.push(p=>rib.position.z=-.71+1.52*((i/14+p.discharge*1.27)%1))
  }
  const material=new T.MeshStandardMaterial({roughness:.43,metalness:.34})
  const batches=[objects[0].geometry,cylinder].map(shape=>{
    const items=objects.filter(mesh=>(mesh.geometry===cylinder)===(shape===cylinder))
    const mesh=new T.InstancedMesh(shape,material,items.length)
    mesh.castShadow=mesh.receiveShadow=true
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    // All poses fit the stationary enclosure and its discharge lip.
    mesh.boundingSphere=new T.Sphere(new T.Vector3(0,.7,0),2.15)
    draw.add(mesh)
    return {mesh,items}
  })
  return (active,p=framePose(-1))=>{
    draw.visible=active
    if(!active)return
    for(const move of motion)move(p)
    body.updateMatrixWorld(true)
    for(const {mesh,items} of batches){
      items.forEach((item,i)=>{
        mesh.setMatrixAt(i,item.matrixWorld)
        mesh.setColorAt(i,item.userData.tint??item.material.color)
      })
      mesh.instanceMatrix.needsUpdate=mesh.instanceColor.needsUpdate=true
    }
  }
}
