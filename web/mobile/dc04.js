import {collectorParts,materialFlow} from './collection.js'
import {bagLayout} from './layout.js'
import {beamOrigin} from './infeed-position.js'
import {renderedPanels} from './g4-panels.js'
import * as T from 'three'
import {processColor,extrusionMaterial} from '../processStyle.js'
import {brushed,coat,powderCoat} from '../finish.js'
import {textileKit} from './textiles.js'

// One mesh per motion group and finish. Vertices stay in assembly coordinates,
// including the offsets between the two containers. The second mill is instanced.
export function unpack(buffer){
  const bytes=new Uint8Array(buffer)
  const end=4+new DataView(buffer).getUint32(0,true)
  const batches=JSON.parse(new TextDecoder().decode(bytes.subarray(4,end)))
  let offset=end
  const layers={}
  for(const {layer,material,center,step,n,m,v,i,parts,fixed,role,unit,hex,ids} of batches){
    const p=new Float32Array(3*n),normals=new Int8Array(3*n),idx=n<65536?new Uint16Array(m):new Uint32Array(m)
    for(let a=0;a<3;a++){
      let x=0
      for(let j=0;j<n;j++){
        const b=offset+a*n+j
        x=(x+bytes[b]+(bytes[b+3*n]<<8))<<16>>16
        p[3*j+a]=(center[a]+step[a]*x)*.001
        normals[3*j+a]=bytes[b+6*n]
      }
    }
    offset+=v
    const next=offset+i
    let last=0
    for(let j=0;j<m;j++){
      let value=0,shift=0,b
      do{b=bytes[offset++];value|=(b&127)<<shift;shift+=7}while(b&128)
      last+=(value>>>1)^-(value&1);idx[j]=last
    }
    if(offset!==next)throw Error('Bad Mobile geometry batch')
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.BufferAttribute(p,3))
    g.setAttribute('normal',new T.BufferAttribute(normals,3,true))
    g.setIndex(new T.BufferAttribute(idx,1))
    const group=layers[layer]??=new T.Group()
    group.name=layer
    const mesh=new T.Mesh(g,null)
    mesh.name=material;mesh.userData.parts=parts
    mesh.userData.fixed=!!fixed
    if(role)mesh.userData.role=role
    // Functional batches carry the DC10 R2 unit and source rows separately
    // from the shared finishes used by Rendered and Deploy.
    if(unit)Object.assign(mesh.userData,{unit,processHex:parseInt(hex,16),ids})
    group.add(mesh)
  }
  if(offset!==bytes.length)throw Error('Incomplete Mobile geometry')
  layers.second=layers.Milling.clone()
  layers.second.position.x=2.462
  // Reflect only the feed axis about the midpoint of the frame station.
  // The frame discharge stays on the operator side (-Z).
  layers.Deframe.scale.x=-1
  layers.Deframe.position.x=-11.631
  return layers
}

// Process-only finish overrides. The CAD finishes remain intact in Deploy and Rendered.
const unitColor={
  'Mill Dust shoe':0x2996a6,'Mill Dust shoe lift':0x207e90,'S06 Extraction':0x64bcc5,
  'Mill DG400':0xe7b600,'Mill Vacuum bed':0xffe161
}
function processFinish(group,mesh){
  const {unit,processHex}=mesh.userData
  if(unit)return unitColor[unit]??processHex
  if(group.name==='header'||mesh.name==='flex'||mesh.name==='466177')return 0x116577
  if(group.name==='Transport'){
    if(mesh.name==='126392')return processColor.motor
    if(mesh.name==='eab630')return processColor.air
  }
}

function displayMap(){
  const c=document.createElement('canvas');c.width=336;c.height=560
  const ctx=c.getContext('2d')
  ctx.fillStyle='#0c1826';ctx.fillRect(0,0,336,560)
  ctx.fillStyle='#f2f6ff';ctx.font='bold 23px Arial';ctx.fillText('PV Circulator',16,39)
  ctx.fillStyle='#f8c924';ctx.fillRect(16,54,302,4)
  for(let j=0;j<7;j++){
    const y=84+65*j
    ctx.fillStyle='#213445';ctx.fillRect(14,y,309,54)
    ctx.fillStyle='#8adbaf';ctx.fillRect(25,y+18,12,16)
    ctx.fillStyle='#e3eaf1';ctx.font='18px Arial'
    ctx.fillText(['Infeed','Measurement','Frame removal','Milling I','Milling II','Adhesive removal','Outfeed'][j],52,y+32)
    ctx.fillStyle='#89bad2';ctx.fillRect(248,y+22,58,8)
  }
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=8
  return map
}

export async function loadAssembly(environment){
  const res=await fetch(typeof __MOBILE_DC__==='undefined'?'/mobile-dc10.gz':__MOBILE_DC__)
  if(!res.ok)throw Error('Mobile assembly unavailable')
  const buf=await res.arrayBuffer()
  const layers=unpack(new Uint8Array(buf)[0]===31?
    await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer():buf)
  const grain=powderCoat(),materials=new Map()
  const finish=(color,metalness=.28,roughness=.46,extra={})=>new T.MeshStandardMaterial({color,metalness,roughness,side:T.DoubleSide,...extra})
  const glass=opacity=>({opacity,transparent:true,depthWrite:false,forceSinglePass:true})
  const paint={
    cylinder:finish(0xb3bdc8,.5,.33),chrome:finish(0xc1d1d9,.79,.24,{envMap:environment}),
    fitting:finish(0x314254,.32,.37),fixture:finish(0xe58a26,.23,.38),
    smoke:finish(0x52636c,.12,.19,glass(.43)),window:finish(0x142938,.13,.19,glass(.82)),
    barrel:finish(0xb4bcc2,.93,.216,{map:brushed(),envMap:environment,envMapIntensity:.94}),
    enamel:finish(0xeff1f0,.22,.36),ring:finish(0x919ba3,.93,.165,{envMap:environment,envMapIntensity:1.05}),
    flex:finish(0x536e7e,.29,.4),extrusion:finish(0xacbac2,.48,.42),hmi:finish(0x142938)
  }
  const cutaway={
    barrel:finish(0x75bbc9,0,.23,{...glass(.145),forceSinglePass:false}),
    extrusion:extrusionMaterial(paint.extrusion)
  }
  for(const key of ['cylinder','chrome','fitting','fixture'])cutaway[key]=finish(processColor.air)
  const switches=[],functional=new Map()
  // Use the same single-blend stencil for all stationary parts. Only the
  // Process material changes, so shared finishes on moving parts stay opaque.
  function switchFinish(mesh,processMaterial){
    switches.push({mesh,processMaterial,original:mesh.material})
  }
  for(const group of Object.values(layers)){
    for(const m of group.children){
      const key=m.name
      if(key==='fabric'){m.visible=false;continue} // Replace the STEP bag envelopes with the matching woven bags.
      if(!materials.has(key))materials.set(key,paint[key]||finish(processColor[key]??parseInt(key,16)))
      m.material=materials.get(key)
      m.castShadow=m.receiveShadow=!m.material.transparent
      if(key==='f0f2f3'&&group!==layers.air)m.material=finish(0xc3ced6,.18,.5)
      const hex=processFinish(group,m)
      // The unassigned mill 'air' batch is eight cylinder mounts per mill
      // (472–474, 480–482, 519–520). The actuators have their own units.
      const mount=!m.userData.unit&&key==='air'&&(group===layers.Milling||group===layers.second)
      const portPlate=group===layers.utilities&&key==='82939e'
      if(m.userData.fixed||mount||portPlate)switchFinish(m,cutaway.extrusion)
      else if(hex!=null){
        if(!functional.has(hex))functional.set(hex,finish(hex))
        switchFinish(m,functional.get(hex))
      }
      else if(cutaway[key])switchFinish(m,cutaway[key])
      if(key==='enamel')coat(m.geometry,m.material,grain)
      if(key==='barrel'){
        const p=m.geometry.attributes.position,uv=new Float32Array(2*p.count)
        for(let j=0;j<p.count;j++)uv[j*2+1]=(p.getY(j)-1.380)/1.388
        m.geometry.setAttribute('uv',new T.BufferAttribute(uv,2))
      }
    }
  }
  collectorParts(layers,cutaway,switchFinish)
  const makeBag=textileKit()
  for(const [i,{x,z,size}] of bagLayout.entries()){
    const bag=makeBag(x,size)
    bag.name=size===1?'Filter bag':'Cyclone bag'
    switchFinish(bag.getObjectByName('hooks'),cutaway.extrusion)
    // Layout order is filter then cyclone, opposite to the PLC outlet order.
    bag.userData.outlet=[3,2,5,4][i]
    bag.position.set(x,.173,z)
    layers.dust.add(bag)
  }
  const line=new T.Group(),drive=new T.Group(),shell=new T.Group(),support=new T.Group()
  drive.add(layers.Cart,layers.Intake,layers.Deframe,layers.Transport,layers.Milling,layers.second,layers.Exit,layers.brushSensors,layers.Q01,layers.Q03,layers.Q05)
  line.add(drive,layers.header,layers.panels,layers.mainFeet)
  shell.add(layers.mainShell,layers.shortShell,layers.wall,layers.vent)
  support.add(layers.dust,layers.air,layers.supportFeet)
  const flow=materialFlow(support)
  const bridge=new T.Group();bridge.add(layers.ducts,layers.utilities)
  // I052 faces the leading frame. The metal batch includes the hanger
  // and studs as well as the 106 x 4 x 48 arm. Reverse the arm at its
  // mounting face without pulling the hanger away from the optical head.
  const sensor=layers.Intake.children.filter(m=>m.userData.unit==='S01 I052 horizontal')
  const mount=sensor.find(m=>m.userData.ids.includes('I052 mounting arm'))
  const arm=mount.geometry.clone(),vertices=arm.attributes.position
  const dx=beamOrigin[0]+10.05
  for(let i=0;i<vertices.count;i++){
    if(vertices.getY(i)>1.3699&&Math.abs(Math.abs(vertices.getZ(i)+.570)-.024)<.00001)
      vertices.setX(i,vertices.getX(i)+.106-dx)
  }
  arm.computeBoundingBox();arm.computeBoundingSphere()
  const originalArm=mount.geometry
  const cladding=renderedPanels(layers.panels,grain)
  const originals=[...layers.panels.children]
  layers.panels.add(cladding)
  const decals=[]
  function faceOperator(front){
    for(const badge of decals)badge.scale.x=front?-1:1
  }
  function decorate(logo){
    for(const [map,w,h,x,y,z]of [[displayMap(),.264,.452,-9.78,1.456,-.9985],[logo,.87,.095,-9.11,1.231,-.9465]]){
      const badge=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map,transparent:true,depthWrite:false}))
      badge.rotation.y=Math.PI;badge.position.set(x,y,z);layers.panels.add(badge)
      originals.push(badge)
      const label=badge.clone()
      label.position.set(x,map===logo?1.065:y,map===logo?-.8465:-.8985)
      cladding.add(label);decals.push(label)
    }
  }
  function style(mode){
    const process=mode==='process'
    for(const {mesh:m,processMaterial,original} of switches){
      m.material=process?processMaterial:original
      m.castShadow=m.receiveShadow=!m.material.transparent
    }
    mount.geometry=mode==='deploy'?originalArm:arm
    for(const part of sensor){
      if(mode==='deploy')part.position.set(0,0,0)
      else part.position.set(dx,0,beamOrigin[2]+.556)
    }
    layers.Cart.visible=mode!=='deploy'
    layers.air.visible=!process
    flow(0)
    layers.panels.visible=!process
    cladding.visible=mode==='rendered'
    for(const mesh of originals)mesh.visible=!cladding.visible
    shell.visible=mode==='rendered'
    bridge.visible=support.visible=mode!=='deploy'
    drive.visible=true
  }
  return {layers,line,drive,shell,support,bridge,style,decorate,flow,faceOperator}
}
