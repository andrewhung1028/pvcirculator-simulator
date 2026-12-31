import {Group} from 'three'

// Coordinates in metres in the Premium showroom. The two fixed wipers stay
// over the bag while the open-ended receiver slides towards the service side.
const stationX=-3.84,drawerX=-4.49,drawerZ=.04,stroke=.4
const storedY=1.0895+.057/2
const fallSeconds=Math.sqrt(2*1.11/9.81)
const clamp=n=>Math.max(0,Math.min(1,n))
const mix=(a,b,t)=>a+(b-a)*t
function ease(t,a,b){
  const n=clamp((t-a)/(b-a))
  return n*n*(3-2*n)
}
function interpolate(t,knots){
  for(let i=1;i<knots.length;i++){
    const [b,y]=knots[i]
    if(t>b)continue
    const [a,x]=knots[i-1]
    return mix(x,y,clamp((t-a)/(b-a)))
  }
  return knots.at(-1)[1]
}

// Retain the original removal head, lift, knife and centering linkage.
// Their exported keys are 48 frames per station. Use the same fractional
// frame for the box, including the short return to the tray after lifting.
const headFrames=[
  [0,96],[.02,97],[.10,100],[.20,106],[.32,111],[.42,115],
  [.47,118],[.55,122],[.65,125],[.67,126],[.74,132],[.89,141],[1,144]
]
const reach=[[97,0],[98,26],[99,92],[100,111],[122,111],[123,82],[124,17],[125,0]]
const lift=[[118,0],[119,3],[120,8],[121,12],[122,13]]
const cross=[[122,-11],[123,-2],[124,-1],[125,0]]
const actions=[
  [0,'Center and support the panel'],
  [.2,'Lower the removal head over the junction box'],
  [.42,'Separate and lift the junction box'],
  [.55,'Carry the junction box to the holding tray'],
  [.67,'Hold the junction box in the tray'],
  [.74,'Transfer the panel to frame removal'],
  [.89,'Slide the tray 400 mm across the line'],
  [.92,'Strip the junction box into the collection bag'],
  [.955,'Return the empty tray to its home position']
]

export function junctionPose(u){
  const frame=interpolate(u,headFrames)
  const extension=interpolate(frame,reach)/111
  const pickup=stationX+.5
  const headDX=drawerX-(-4.19)+(pickup-drawerX-1.5)*extension
  const x=mix(stationX,-.91,ease(u,.74,.89))
  const travel=stroke*(ease(u,.89,.93)-ease(u,.955,1))
  // One box per sheet in this demonstration. The fixed rear wiper arrests
  // the box before the floor clears it. Once clear, the box falls into the
  // open bag and must not follow the carriage on its return.
  // The final 11% is a two-second display window. The moving floor has
  // completely cleared the 135 mm box at this point in the stroke.
  const fall=clamp((u-.9243)*2/.11/fallSeconds)
  let box=null
  if(u+1e-9<.67){
    box={
      x:mix(drawerX,pickup,u<.55?1:extension),
      y:mix(1.046,1.22,interpolate(frame,lift)/13)-.102*clamp((u-.667)/.003)**2,
      z:mix(drawerZ,-.11,interpolate(frame,cross)/-11)
    }
  }else if(fall<1){
    box={x:drawerX,y:storedY-1.11*fall**2,z:drawerZ-Math.min(travel,.109)}
  }
  return {x,y:1,box,frame,headDX,baseDX:-.52,travel,
    action:actions.findLast(([at])=>u+1e-9>=at)?.[1]??actions[0][1]}
}

export function createJunction30(line,part){
  const assembly=new Group(),tray=new Group()
  assembly.name='S03 junction box receiver'
  tray.name='S03 sliding tray'
  assembly.position.set(drawerX,0,drawerZ)
  assembly.visible=false
  assembly.add(tray)
  line.add(assembly)
  const steel=0x9eacb4,rim=0xdbe2e5,graphite=0x344754,guide=0x647887
  const add=(parent,name,color,...size)=>{
    const mesh=part(parent,color,...size)
    mesh.name=name
    return mesh
  }
  // Folded 300 x 400 mm tray. Keep its ends open for the fixed wipers.
  add(tray,'Receiver floor',steel,0,1.088,0,.300,.003,.400)
  for(const side of [-1,1]){
    add(tray,'Receiver side',steel,side*.1485,1.1305,0,.003,.082,.400)
    add(tray,'Folded lip',rim,side*.1535,1.170,0,.013,.003,.400)
    add(assembly,'Support plate',steel,side<0?-.241:.221,1.141,-.15,.076,.076,1.42)
    add(assembly,'Wiper support',guide,-.01,1.184,side*.205,.538,.01,.030)
    add(assembly,'Fixed discharge wiper',rim,0,1.137,side*.180,.290,.088,.005)
    add(assembly,'Wiper edge',graphite,0,1.096,side*.180,.290,.006,.006)
  }
  // Rodless cylinder and passive guide rail. Only the two bearing blocks
  // and tray translate. The end switches remain attached to the body.
  add(assembly,'Rodless cylinder',guide,-.182,1.123,-.2,.042,.041,.644)
  add(assembly,'Cylinder slot',graphite,-.182,1.144,-.2,.009,.002,.597)
  add(assembly,'Linear guide',rim,.178,1.123,-.2,.018,.023,.600)
  add(assembly,'Guide groove',guide,.169,1.123,-.2,.002,.005,.600)
  for(const side of [-1,1]){
    add(assembly,'End cap',graphite,-.182,1.123,-.2+side*.311,.045,.045,.022)
    add(assembly,'End switch',0x0d7985,-.194,1.148,-.2+side*.2,.013,.008,.027)
  }
  add(tray,'Cylinder carriage',graphite,-.155,1.123,0,.012,.033,.117)
  add(tray,'Guide bearing',guide,.1595,1.123,0,.019,.048,.084)
  return (active,pose)=>{
    assembly.visible=active
    tray.position.z=-(pose?.travel??0)
  }
}
