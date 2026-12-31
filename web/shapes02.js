import * as T from 'three'
import {processColor} from './processStyle.js'

// Coordinates are metres in the STEP assembly. The top skin of the belt
// is at 999.1 mm. Translate it to the simulator's 1 m transfer plane.
const level=.0009,seat=.018
const {sin,cos,PI}=Math

function swing(mesh,a,x,y,toX=x,toY=y){
  if(!mesh)return
  mesh.rotation.z=a
  mesh.position.set(toX-cos(a)*x+sin(a)*y,toY-sin(a)*x-cos(a)*y,0)
}

function swivel(mesh,a,x,z,toZ=z){
  if(!mesh)return
  mesh.rotation.y=a
  mesh.position.set(x-cos(a)*x-sin(a)*z,0,toZ+sin(a)*x-cos(a)*z)
}

// One imported link per chain. The slack rolls around a semicircle of
// constant radius as one mounting point moves. Keep each link rigid.
function dragChain(parent,link,vertical){
  if(!link)return ()=>{}
  const [n,r,x,y]=vertical?[26,.075,1.2875,1.2497]:[34,.050,-.3216,1.1746]
  const pitch=.03,arc=PI*r,straight=(n-1)*pitch-arc
  const chain=new T.InstancedMesh(link.geometry,link.material,n)
  chain.name=vertical?'Lift cable carrier':'Pickup cable carrier'
  chain.castShadow=chain.receiveShadow=true
  chain.instanceMatrix.setUsage(T.DynamicDrawUsage)
  chain.frustumCulled=false
  link.removeFromParent()
  parent.add(chain)
  const m=new T.Matrix4()
  let last
  return (delta,hide=false)=>{
    chain.visible=!hide
    if(hide||delta===last)return
    last=delta
    const bend=(straight+(vertical?-.40109+delta:.74607-delta))/2
    for(let i=0;i<n;i++){
      const s=i*pitch,a=T.MathUtils.clamp((s-bend)/r,0,PI)
      const u=Math.min(s,bend)+r*sin(a)-Math.max(0,s-bend-arc),v=r*(1-cos(a))
      const angle=vertical?a:-a
      m.makeRotationZ(angle)
      m.setPosition(x-(vertical?v:u)-x*cos(angle)+y*sin(angle),
        y+(vertical?u:v)-x*sin(angle)-y*cos(angle),0)
      chain.setMatrixAt(i,m)
    }
    chain.instanceMatrix.needsUpdate=true
    chain.boundingBox=chain.boundingSphere=null
  }
}

// Two opposing 500 mm links, each on a 100 mm crank. Closing the jaws
// stops at the 995 mm frame, before the rotary actuator's full stroke.
function center(g,amount){
  const d0=Math.SQRT2*.4,d=d0-.10419*amount
  const z=(d*d+.1**2-.5**2)/(2*d),dx=Math.sqrt(.1**2-z*z)
  const cam=Math.asin(z/.1)-PI/4
  const link=Math.atan2(dx,d-z)-Math.asin(Math.SQRT2*.1)
  for(const [key,x] of [['A',-.19],['B',.7]]){
    swivel(g['cam'+key],cam,x,0)
    swivel(g['link'+key+'P'],link,x,d0,d)
    swivel(g['link'+key+'N'],link,x,-d0,-d)
  }
  if(g.jawP)g.jawP.position.z=d-d0
  if(g.jawN)g.jawN.position.z=d0-d
}

// Some catalogue parts only have placement records in the exported
// assembly. Build these display substitutes at the recorded interfaces.
function fittings(deck,g){
  const cyl=new T.CylinderGeometry(1,1,1,96),box=new T.BoxGeometry()
  const metal=0xb6c7d1,dark=0x223542,brass=0xca9943
  const {air,motor,digital}=processColor
  const paint=new Map()
  function add(parent,geometry,color,x,y,z,w,h,d){
    if(!paint.has(color))paint.set(color,new T.MeshStandardMaterial({color,metalness:.4,roughness:.39}))
    const o=new T.Mesh(geometry,paint.get(color))
    o.position.set(x,y,z)
    o.scale.set(w,h,d)
    o.castShadow=o.receiveShadow=true
    parent.add(o)
    return o
  }
  function pin(parent,color,x,y,z,r,h,axis){
    const o=add(parent,cyl,color,x,y,z,r,h,r)
    if(axis==='z')o.rotation.x=PI/2
    if(axis==='x')o.rotation.z=PI/2
  }
  const pickup=new T.Group(),wheel=new T.Group()
  pickup.name='PATS 120 pickup pads'
  wheel.name='Frame pressure roller'
  deck.add(pickup,wheel)
  if(!g.cups)for(const z of [-.328,.328]){
    pin(pickup,metal,0,.108,z,.010,.090)
    pin(pickup,brass,0,.075,z,.016,.036)
    pin(pickup,dark,0,.043,z,.023,.046)
    for(let i=0;i<3;i++)pin(pickup,air,0,.009+i*.009,z,.056-i*.008,.009)
    pin(pickup,dark,0,.002,z,.060,.004)
  }
  if(!g.roller){
    pin(wheel,metal,0,0,0,.006,1.270,'z')
    for(const s of [-1,1]){
      pin(wheel,dark,0,0,s*.486,.042,.075,'z')
      for(const z of [.444,.528])pin(wheel,metal,0,0,s*z,.031,.009,'z')
      add(wheel,box,brass,0,.022,s*.533,.007,.012,.002)
    }
  }
  if(!g.barrel){
    pin(deck,air,.066,1.2011,-.5825,.036,.784,'x')
    for(const x of [-.322,.454])add(deck,box,metal,x,1.2011,-.5825,.026,.083,.083)
    for(const dy of [-.031,.031])for(const dz of [-.031,.031])
      pin(deck,metal,.066,1.2011+dy,-.5825+dz,.003,.757,'x')
  }
  // The 400 W motor's reducer and connector are separate STEP solids.
  add(deck,box,motor,1.1253,.8981,-.312,.06,.060,.146)
  for(const z of [-.38,-.242])add(deck,box,dark,1.1253,.8981,z,.063,.063,.011)
  for(let j=-2;j<=2;j++)add(deck,box,motor,1.1253+.011*j,.8981,-.31,.005,.067,.12)
  // Keep the stop eye above the outer aluminium rail instead of the
  // moving belt. Bridge its 40 mm lateral offset at the top bracket.
  add(deck,box,metal,1.207,1.135,.46,.04,.015,.04)
  add(deck,box,metal,-.934,.8751+seat/2,.6995,.034,seat,.03)
  // Pickup cylinder end switches and the vacuum pressure module.
  const head=new T.Group()
  head.name='Pickup monitoring'
  deck.add(head)
  for(const y of [1.292,1.367]){
    add(head,box,digital,-1.668,y,.035,.009,.028,.012)
    add(head,box,brass,-1.674,y,.035,.003,.006,.006)
  }
  add(head,box,digital,-1.61,1.315,.09,.045,.044,.036)
  add(head,box,dark,-1.61,1.315,.109,.033,.026,.004)
  return {pickup,wheel,head}
}

export function bindIntakeShapes(root,g){
  const deck=new T.Group()
  deck.name='S02 STEP conveyor and gantry'
  root.add(deck)
  const fixed=[g.frame,g.cabinet,g.utility].filter(Boolean)
  for(const mesh of Object.values(g))if(!fixed.includes(mesh))deck.add(mesh)
  const xChain=dragChain(deck,g.xLink,false),yChain=dragChain(root,g.yLink,true)
  const {pickup,wheel,head}=fittings(deck,g)
  if(g.eyeExit)g.eyeExit.position.z=.04
  if(g.eyeStart)g.eyeStart.position.z=.00345
  if(g.nipSeat)g.nipSeat.position.y=seat
  return (p,inspectLift=false)=>{
    for(const mesh of fixed)mesh.visible=!inspectLift
    deck.position.y=level+p.table
    const travel=p.cupX+1.64094,lower=p.cupY-.05964-level
    head.position.x=travel
    if(g.travel)g.travel.position.x=travel
    if(g.pick)g.pick.position.set(travel,lower,0)
    if(g.cups)g.cups.position.set(travel,lower,0)
    // Height eye stays with the carriage, independent of the 75 mm
    // pickup stroke. Its face is 220 mm above the target backsheet.
    if(g.range)g.range.position.set(travel,1.198-1.20814-level,0)
    pickup.position.set(p.cupX,1+p.cupY-level,0)
    xChain(travel)
    yChain(deck.position.y,inspectLift)
    swing(g.drive,-p.travel/.030,1.228,.9671)
    swing(g.idler,-p.travel/.030,-1.229,.9671)
    center(g,p.guide)
    // Raise the nip shaft clear of the junction box. Rotate the pressure
    // bar about its bearings and let the clevis follow the crank pin.
    const a=p.nip*PI/5,x=-.72,y=1.0766
    swing(g.arm,a,x,y,x,y+seat)
    const rx=x-.08777*cos(a)-.04791*sin(a),ry=y+seat-.08777*sin(a)+.04791*cos(a)
    const spin=p.travel/.042
    swing(g.roller,spin,-.80777,1.12451,rx,ry)
    wheel.position.set(rx,ry,0)
    wheel.rotation.z=spin
    const tx=-.928,ty=.9051,ex=-.71808,ey=.99662
    const hx=x+(ex-x)*cos(a)-(ey-y)*sin(a)
    const hy=y+(ex-x)*sin(a)+(ey-y)*cos(a)
    const turn=Math.atan2(hy-ty,hx-tx)-Math.atan2(ey-ty,ex-tx)
    swing(g.nipBody,turn,tx,ty,tx,ty+seat)
    swing(g.nipRod,turn,ex,ey,hx,hy+seat)
  }
}
