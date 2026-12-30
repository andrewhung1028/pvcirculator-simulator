// One minute is the showroom clock. These holds retime the public motion
// samples, never the PLC counters or the real line.
const clamp=x=>Math.min(1,Math.max(0,x))
const ease=(t,a,b)=>{const f=clamp((t-a)/(b-a));return f*f*(3-2*f)}
const milling=[[0,0],[.09,4],[.16,4],[.23,9],[.30,9],[.72,36],[.78,36],[.84,40],[.89,40],[1,48]]
export function sampleTime(t){
  const station=Math.floor(t)
  if(station!==4&&station!==5)return t
  const u=t-station
  const i=milling.findIndex(([f])=>f>u)
  const [a,start]=milling[i-1],[b,end]=milling[i]
  return station+(start+(end-start)*(u-a)/(b-a))/48
}
export function separationTimes(times){
  const active={}
  for(const t of times){
    const station=Math.floor(t),u=t-station
    if((station===4||station===5)&&u>=.3&&u<.84)active[station]=(u-.3)*10
  }
  return active
}

// Keep the four rails clamped above the descending glass. Release onto
// the transverse conveyor, then turn the short lengths into the cart.
export function railPose(i,t,height){
  const short=i<2,side=i%2?1:-1
  const separate=ease(t,159+i*3,162+i*3)
  const align=ease(t,173,179)
  const fall=ease(t,176,180)**2
  const transfer=ease(t,180,190)
  const turn=ease(t,180,186)
  const land=ease(t,187,192)**2
  const x0=short?side*(.803+.145*separate):0
  const z0=short?0:-side*(.488+.155*separate)
  return {
    x:x0+(-.31-x0)*align*(short?.41:1),
    y:1.074-.548*fall-(.46-height-.024*i)*land,
    z:z0+(1.6+(i-1.5)*.21-z0)*transfer,
    yaw:short?side*Math.PI*.5*turn:0
  }
}

// Hold the receiving surface at the conveyor between sheets. Interpolate
// back along the original scissor lift track for each level adjustment.
// Display estimate for the reference panel. The fixed outlet is the datum,
// including on the last frame (the incoming sheet has already been counted).
export const glassPitch=(3.2+.175)/1000
export const glassCapacity=239
export function outfeedPose(t,stack,lower,ready=false){
  const incoming=t>=336?0:ease(t,300,309)
  const rise=ready||stack?1:ease(t,192,228)
  const drop=(stack+incoming)*glassPitch
  const height=rise*(1-lower)*Math.max(0,.809-drop)
  return {incoming,height}
}

// Each station follows its own panel, including overlapping automatic feeds.
const actions=[
  [[0,'AGV places the pallet on the lift'],[.33,'AGV lowers its forks and withdraws'],[.5,'Raise the top panel to feed height'],[.65,'Lower the pusher and feed one panel'],[.92,'Lower the lift and check the stack']],
  [[0,'Stop and center the panel'],[.16,'Lift the panel and check its weight'],[.25,'Measure thickness from both sides'],[.43,'Scan dimensions and locate the junction box'],[.74,'Verify measurements and release the stops'],[.83,'Transfer the panel to junction box removal']],
  [[0,'Center and support the panel'],[.2,'Align the gantry and lower the head'],[.42,'Separate the junction box'],[.55,'Return the head to the collection chute'],[.74,'Release the panel for frame removal'],[.87,'Drop the box into the bag and record weight']],
  [[0,'Center the panel and position the clamps'],[.21,'Lift the panel and grip all four edges'],[.3125,'Release the inlet short rail'],[.375,'Release the outlet short rail'],[.4375,'Separate the first long rail'],[.5,'Separate the second long rail'],[.5625,'Lower the glass to the conveyor'],[.67,'Release the four rails onto the cross belt'],[.75,'Turn the short rails and collect all four']],
  ...['backsheet','EVA and cell layer'].map((layer,i)=>[
    [0,'Receive the panel and position the heads'],[.09,'Center the panel and check for cracks'],[.16,'Position the panel and apply vacuum'],[.23,i?'Reference the glass and set cutting depth':'Lower the hood and start the spindles'],
    [.3,'Mill the '+layer+' and separate particles'],[.72,'Stop feed and retract the cutters'],[.78,'Stop the spindles and raise the hood'],[.84,'Inspect the surface and release the panel'],[.89,i?'Transfer the glass to the outfeed lift':'Transfer the panel to the second mill']
  ]),
  [[0,'Receive the sheet on the raised pallet'],[.19,'Align the sheet with the stack'],[.25,'Lower the lift by one sheet'],[.45,'Weigh the stack and inspect the surface'],[.78,'Record the sheet and check pallet capacity']]
]
export function actionAt(station,t,plan,version){
  if(station===0&&(version==='3.0'||plan!=='Premium')&&t>=.65&&t<.92)return 'Feed one panel to measurement with the vacuum carriage and rollers'
  if(station===1&&plan!=='Premium')return t<1.65?'Center the panel and measure length and width':'Transfer the panel to frame removal'
  if(station===4&&plan==='Economic'){
    if(t>=4.89)return 'Transfer the panel to outfeed'
    if(t>=4.3&&t<4.72)return 'Mill backsheet and EVA together on intact panels, backsheet only on broken panels'
  }
  const u=t-station
  return actions[station].findLast(([at])=>u+1e-8>=at)?.[1]||''
}
