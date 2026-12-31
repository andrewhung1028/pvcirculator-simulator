import * as T from 'three'
import {processColor} from './processStyle.js'

// S02 internal lift. The paired scissors and 1.5 kW drive are the specified
// arrangement. Pivot spacing, lead and hardware sizes are display estimates
// in metres, not a rated machine design or actual motor setpoints.
const fixed=-.97,home=.97,span=home-fixed
const lead=.018,tau=2*Math.PI

// A right-hand thread. The screw stays axially fixed while the nut moves.
function threadGeometry(){
  const turns=33,r=.018
  const helix=new T.Curve()
  helix.getPoint=(u,v=new T.Vector3())=>{
    const theta=turns*tau*u
    return v.set(.456+lead*turns*u,r*Math.cos(theta),r*Math.sin(theta))
  }
  return new T.TubeGeometry(helix,turns*48,.0031,12,false)
}

export function createScissor30(root,part,mount){
  // The STEP bay has a cabinet below the lift. Use shallower shoes and
  // rails on its crossmembers, without distorting the motor or the linkage.
  const floor=mount?.floor??-.03,seat=mount?.seat??.801
  const foot=mount?.55:1,head=mount?.42:1
  const base=floor+.233*foot,upper=seat-.15*head
  const armLength=Math.hypot(span,upper-base)
  const steel=0xc5d0d6,iron=0x526b7a,dark=0x263a48
  const armPaint=0x7894a3,brass=0xc88c40,blue=processColor.motor,mark=0xffc11d
  const cylinder=new T.CylinderGeometry(1,1,1,80)
  const assemblies=[]
  function group(parent,name,x=0,y=0,z=0){
    const g=new T.Group()
    g.position.set(x,y,z)
    g.name=name
    parent.add(g)
    assemblies.push(g)
    return g
  }
  function shaft(parent,color,x,y,z,r,l,axis='z'){
    const obj=part(parent,color,x,y,z,r,l,r)
    obj.geometry=cylinder
    if(axis==='x')obj.rotation.z=Math.PI/2
    if(axis==='z')obj.rotation.x=Math.PI/2
  }
  const lift=group(root,'S02 screw-driven scissor lift')
  const deck=group(lift,'Table saddles',0,upper)
  const shoe=group(lift,'Driven crosshead',home,base)
  const follower=group(deck,'Upper slides',home)
  const pivot=group(lift,'Center tie shaft')
  const spindle=group(lift,'Lead screw',0,base)
  const arms=[]
  // Tie the bottom of the mechanism to the existing outer floor rails.
  // The upper shoes bear directly beneath the two conveyor stringers.
  for(const x of [-1.055,.135,1.055])part(lift,iron,x,.01,0,.09,.08,1.494)
  for(const s of [-1,1]){
    const side=s===1?'Operator':'Service',z=s*.61
    part(lift,iron,0,.079,z,2.32,.058,.16)
    part(deck,iron,0,.12,z,2.32,.06,.16)
    for(const [parent,y] of [[lift,.108],[deck,.09]]){
      const sign=parent===lift?1:-1
      part(parent,steel,.856,y+sign*.013,z,.52,.026,.09)
      part(parent,dark,.856,y+sign*.027,z,.52,.002,.056)
    }
    // Separate planes for the crossed arms and their end brackets.
    // The left pivot of each arm is fixed to its respective rail.
    for(const dir of [1,-1]){
      const plane=z+s*dir*.032
      const bar=group(lift,side+(dir===1?' rising arm':' falling arm'),fixed,base,plane)
      arms.push({bar,dir})
      part(bar,armPaint,armLength/2,0,0,armLength,.092,.042)
      part(bar,iron,armLength/2,0,s*.0215,armLength-.11,.045,.002)
      for(const x of [0,armLength]){
        shaft(bar,armPaint,x,0,0,.046,.042)
        shaft(bar,steel,x,0,0,.033,.049)
      }
      const anchor=dir===1?lift:deck
      const y=dir===1?.203:0
      const slider=dir===1?follower:shoe
      for(const [parent,x,h,up] of [[anchor,fixed,y,dir],[slider,0,0,-dir]]){
        const pad=parent===shoe?.053:parent===follower?.048:parent===lift?.081:.076
        part(parent,iron,x,h-up*pad,z,.147,.028,.145)
        for(const face of [-1,1]){
          const zz=plane+face*.035
          part(parent,steel,x,h-up*.036,zz,.085,.079,.018)
          shaft(parent,steel,x,h,zz,.042,.018)
        }
        shaft(parent,dark,x,h,plane,.024,.103)
        shaft(parent,brass,x,h,plane+s*.052,.029,.006)
        shaft(parent,steel,x,h,plane+s*.057,.017,.007)
      }
    }
    shaft(pivot,steel,0,0,z,.037,.126)
    shaft(pivot,dark,0,0,s*.677,.043,.011)
    shaft(pivot,brass,0,0,s*.686,.027,.009)
    shaft(pivot,steel,0,0,s*.695,.017,.01)
    // The transverse nut carrier links both lower sliding pivots.
    part(shoe,iron,0,0,s*.294,.076,.074,.47)
    part(shoe,steel,0,0,s*.535,.088,.077,.022)
    shaft(shoe,steel,0,0,s*.555,.024,.044)
  }
  shaft(pivot,iron,0,0,0,.029,1.10)
  part(shoe,steel,0,0,0,.107,.118,.12)
  shaft(shoe,brass,0,0,0,.049,.142,'x')
  for(const x of [-.06,.06])shaft(shoe,dark,x,0,0,.056,.009,'x')

  // Axial drive on the fixed base. The painted coupling makes rotation
  // readable even when the helical ridge is too small to see.
  part(lift,iron,mount?.735:.58,.073,0,mount?.874:1.184,.046,.207)
  for(const x of [.418,1.086]){
    part(lift,iron,x,.142,0,.052,.094,.142)
    shaft(lift,steel,x,.203,0,.055,.052,'x')
    shaft(lift,dark,x,.203,0,.037,.058,'x')
  }
  const motor=group(lift,'1.5 kW servo motor',mount?.167:.154,base)
  part(motor,dark,0,mount?-.081:-.092,0,.235,mount?.006:.03,.173)
  part(motor,blue,0,0,0,.235,.156,.156)
  for(const s of [-1,1]){
    for(let j=-3;j<=3;j++){
      shaft(motor,blue,0,s*.078,j*.019,.0055,.217,'x')
      shaft(motor,blue,0,j*.019,s*.078,.0055,.217,'x')
    }
    part(motor,iron,s*.126,0,0,.018,.168,.168)
    for(const k of [-1,1])shaft(motor,steel,s*.137,.064,k*.064,.008,.009,'x')
  }
  shaft(motor,dark,-.148,0,0,.072,.027,'x')
  part(motor,dark,-.055,.099,0,.091,.038,.096)
  shaft(motor,steel,-.111,.10,0,.016,.036,'x')
  shaft(spindle,blue,.694,0,0,.016,.808,'x')
  shaft(spindle,blue,.342,0,0,.042,.079,'x')
  for(const x of [.315,.369])shaft(spindle,steel,x,0,0,.045,.016,'x')
  part(spindle,mark,.342,.042,0,.035,.006,.014)

  // Consolidate static hardware in each moving coordinate system. Only
  // the joints need transforms on subsequent animation ticks or seeks.
  const paint=new T.MeshStandardMaterial({metalness:.4,roughness:.4})
  for(const assembly of assemblies){
    const meshes=assembly.children.filter(o=>o.isMesh)
    if(mount&&assembly!==motor&&assembly!==spindle){
      const k=assembly===lift||assembly===shoe?foot:head
      for(const mesh of meshes){
        mesh.position.y=mesh.position.y*k+(assembly===lift?floor+.03*k:0)
        if(mesh.geometry!==cylinder)mesh.scale.y*=k
        // Match the pin radius to the reduced arm depth. Retain a
        // circular section on the screw journals and on all pivots.
        else if(mesh.rotation.x)mesh.scale.x=mesh.scale.z=mesh.scale.x*k
        else if(assembly===shoe)mesh.scale.x=mesh.scale.z=mesh.scale.x*.72
      }
    }
    for(const geometry of new Set(meshes.map(o=>o.geometry))){
      const items=meshes.filter(o=>o.geometry===geometry)
      if(items.length<2)continue
      const inst=new T.InstancedMesh(geometry,paint,items.length)
      inst.castShadow=inst.receiveShadow=true
      items.forEach((o,i)=>{
        o.updateMatrix()
        inst.setMatrixAt(i,o.matrix)
        inst.setColorAt(i,o.material.color)
        assembly.remove(o)
      })
      assembly.add(inst)
    }
  }
  const thread=new T.Mesh(threadGeometry(),new T.MeshStandardMaterial({color:steel,metalness:.52,roughness:.33}))
  thread.name='Helical ridge'
  spindle.add(thread)

  // Constant pin-to-pin length. Both slides move in unison; the platform
  // has no horizontal drift and the tie shaft stays on the intersection.
  function update(tableRise){
    const h=upper+tableRise-base
    const run=Math.sqrt(armLength**2-h**2)
    const angle=Math.atan2(h,run)
    deck.position.y=upper+tableRise
    shoe.position.x=follower.position.x=fixed+run
    spindle.rotation.x=(span-run)*tau/lead
    pivot.position.set(fixed+run/2,base+h/2,0)
    for(const {bar,dir} of arms){
      bar.position.y=dir===1?base:deck.position.y
      bar.rotation.z=dir*angle
    }
  }
  update(0)
  return update
}
