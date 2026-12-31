import {inletJob} from './infeed.js'
import {changeover,motion} from './changeover.js'
import {barrelX,separator} from './separation.js'
import {railPose,sampleTime,separationTimes,outfeedPose,glassPitch} from './sequence.js'
import {stackHeight} from './recovery.js'
import * as T from 'three'
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js'
import {createAGV,placeAGV} from './agv.js'
import {createFactory} from './factory.js'
import {receivers} from './receivers.js'
import {materialFor} from './recovered.js'
import {studioReflection,contactPass} from './lighting.js'
import {finish} from './finish.js'
import {enclosures30,handling30,exteriorFrame} from './line30.js'
import {projectX,available,stops,panelTimes,palletView,palletLift,palletSize} from './process.js'

// Raise the sampling rate for stills without reallocating on each animation tick.
export function resolution(w,h,dpr,still,maxSide,process=false){
  if(process){
    const small=w<720, pixels=small?(still?4200000:2800000):(still?13200000:8400000)
    const width=small?(still?1600:1120):(still?5120:3840)
    return Math.min(still?4:3,Math.max(dpr,width/w,still?2.4:2),Math.sqrt(pixels/(w*h)),maxSide/Math.max(w,h))
  }
  const phone=w<720
  const budget=still?(phone?3500000:9200000):4500000
  const target=still?Math.min(phone?3.2:4,Math.max(dpr,2.35,3840/w)):Math.min(2.35,Math.max(dpr,1.6))
  return Math.min(target,Math.sqrt(budget/(w*h)),maxSide/Math.max(w,h))
}

export async function createScene(container,pins,onMaterial){
  const data = await fetch('/line.gz')
  if(!data.ok)throw Error('surface unavailable')
  const bytes = data.body.pipeThrough(new DecompressionStream('gzip'))
  return buildPresentation(container,pins,await new Response(bytes).json(),onMaterial)
}
// One self-contained viewer. Only the approved, fused colour surface and
// normalized display keyframes are available here. No engineering loader.
export function buildPresentation(container,pins,[grid,frames,colors,track,batches,surfaces,vehicleKeys],onMaterial){
  const V=(...a)=>new T.Vector3(...a),clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
  const stage=new T.Scene(),camera=new T.PerspectiveCamera(19,1,.05,360);
  const render=new T.WebGLRenderer({antialias:true,alpha:true,stencil:true,powerPreference:'high-performance'});
  const studio=new RoomEnvironment(),pmrem=new T.PMREMGenerator(render)
  const environment=pmrem.fromScene(studio,.04).texture
  const reflection=studioReflection(pmrem)
  const shadeContacts=contactPass(render,stage,camera)
  studio.dispose();pmrem.dispose()
  render.toneMapping=T.NeutralToneMapping;
  render.setClearColor(0,0);
  const canvas=render.domElement;
  container.append(canvas);
  const processLights=new T.Group(),renderLights=new T.Group(),white=new T.Color(0xffffff)
  stage.add(processLights,renderLights)
  renderLights.add(new T.HemisphereLight(0xeaf6ff,0x798b84,1.08))
  for(const [x,y,z,c,intensity] of [[-7,14,8,0xfffaf2,2.68],[5,8,-10,0xe4f6ff,1.39]]){
    const light=new T.DirectionalLight(c,intensity)
    light.position.set(x,y,z)
    renderLights.add(light)
    if(intensity>2)shadowKey(light)
  }
  processLights.add(new T.HemisphereLight(0xfffcf8,0x99aabd,.94));
  for(const [x,y,z,c,intensity] of [[-6,12,9,0xfffaf5,2.09],[7,7,-9,0xe2edff,1.22]]){
    const light=new T.DirectionalLight(c,intensity);light.position.set(x,y,z);processLights.add(light);
    if(intensity>2)shadowKey(light,.016,-.00025)
  }
  function shadowKey(light,normalBias=.009,bias=-.00012){
    render.shadowMap.enabled=true
    render.shadowMap.type=T.PCFSoftShadowMap
    light.castShadow=true
    Object.assign(light.shadow.camera,{left:-14,right:14,bottom:-12,top:12,near:.5,far:44})
    light.shadow.normalBias=normalBias
    light.shadow.bias=bias
    light.shadow.mapSize.set(2048,2048)
  }
  const ground=new T.Mesh(new T.PlaneGeometry(65,65),new T.ShadowMaterial({opacity:.135,color:0x1b3248}))
  ground.rotation.x=-Math.PI/2;ground.position.y=-.132;ground.receiveShadow=true;stage.add(ground)
  const floor=new T.GridHelper(100,100,0x9dabb8,0x9dabb8);
  floor.position.y=-.13;floor.material.transparent=true;floor.material.opacity=.105;stage.add(floor);
  const line=new T.Group();stage.add(line);
  const shade=document.createElement('canvas');shade.width=256;shade.height=192;
  const brush=shade.getContext('2d');
  brush.filter='blur(12px)';brush.fillStyle='#17283a88';brush.fillRect(23,23,210,146);
  const shadowMaterial=new T.MeshBasicMaterial({map:new T.CanvasTexture(shade),transparent:true,depthWrite:false});
  const geometry=[];
  const palette=colors.map(c=>new T.Color(c)),moving=[];
  const layers=Array.from({length:4},(_,i)=>{
    const group=new T.Group();line.add(group);
    const material=new T.MeshStandardMaterial({side:T.DoubleSide,flatShading:true,vertexColors:true,
      metalness:.36,roughness:.44,transparent:i===1,depthWrite:i!==1,opacity:i===1?.25:1});
    if(i===1)Object.assign(material,{stencilWrite:true,stencilRef:1,stencilFunc:T.NotEqualStencilFunc,stencilZPass:T.ReplaceStencilOp});
    material.forceSinglePass=true;
    return {group,material};
  });
  function shadow(x,z,w,d,parent=line){
    const o=new T.Mesh(new T.PlaneGeometry(w,d),shadowMaterial);
    o.userData.x=x
    o.rotation.x=-Math.PI/2;o.position.set(x,-.121,z);parent.add(o);
  }
  shadow(.12,-.11,24.4,3.2)
  const stockShade=new T.Group()
  line.add(stockShade)
  shadow(0,0,3.05,2.1,stockShade)
  for(const x of [2.9,6.1])shadow(x,2.15,3.48,1.39,layers[2].group);
  for(const [surfaceIndex,[kind,keys,coords,indices]] of batches.entries()){
    if(kind===2)continue // use the detailed collector meshes below
    const points=new Float32Array(coords.length);
    for(let j=0;j<coords.length;j++)points[j]=(j<3?0:points[j-3])+coords[j];
    const n=indices.length/4*9,pos=new Float32Array(n),rgb=new Float32Array(n);
    let base=0,k=0;
    for(let i=0;i<indices.length;i+=4){
      base+=indices[i+1];
      let v=base;
      for(let j=1;j<=3;j++){
        if(j>1)v+=indices[i+j];
        for(let l=0;l<3;l++)pos[k+l]=points[3*v+l]/grid;
        palette[indices[i]].toArray(rgb,k);k+=3;
      }
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.BufferAttribute(pos,3));
    geo.setAttribute('color',new T.BufferAttribute(rgb,3));
    geo.computeBoundingBox();
    const pivot=geo.boundingBox.getCenter(V());
    geo.translate(-pivot.x,-pivot.y,-pivot.z);
    const obj=new T.Mesh(geo,layers[kind].material);
    geometry.push({obj,pivot,pos:pos.slice(),fixed:keys.length<=2});
    obj.receiveShadow=true;obj.castShadow=kind!==1;
    obj.position.copy(pivot);layers[kind].group.add(obj);
    // Rotate around the local visual centre to avoid long sweeps when seeking.
    obj.userData.surfaceIndex=surfaceIndex
    if(surfaceIndex===132)obj.userData.outlet=6 // empty outfeed lift
    obj.userData.measurement=pivot.x>-7.1&&pivot.x<-4.58
    if(keys.length>2)moving.push([obj,keys.map(([t,x,y,z,...q])=>{
      if(x==null)return {t};
      const rot=new T.Quaternion(...q).normalize();
      return {t,rot,pos:pivot.clone().applyQuaternion(rot).add(V(x,y,z).divideScalar(grid))};
    })]);
  }
  const solid=new T.BoxGeometry(),paints=new Map();
  function part(parent,color,x,y,z,w,h,d){
    if(!paints.has(color))paints.set(color,new T.MeshStandardMaterial({color,roughness:.46,metalness:.22}));
    const obj=new T.Mesh(solid,paints.get(color));obj.castShadow=obj.receiveShadow=true;obj.position.set(x,y,z);obj.scale.set(w,h,d);
    parent.add(obj);return obj;
  }
  const stock=new T.Group()
  line.add(stock)
  const stack=Array.from({length:palletSize-1},(_,j)=>part(stock,0xb5c6d3,0,-.021-.04*j,0,1.63,.036,.99))
  part(stock,0xf1f2ef,0,-.002,0,1.58,.003,.95)
  function sheet(){
    const panel=new T.Group(),frame=new T.Group()
    line.add(panel);panel.add(frame);panel.name='sheet';frame.name='frame'
    const glass=part(panel,0x80c9d4,0,.004,0,1.62,.008,.98)
    const back=part(panel,0xe9edeb,0,.016,0,1.61,.004,.978)
    const cells=part(panel,0x265485,0,.011,0,1.61,.005,.978)
    const box=part(panel,0x132029,.50,.046,0,.17,.057,.135)
    box.name='junction';back.name='backsheet';cells.name='cells'
    const rails=[]
    for(const side of [-1,1])rails.push(part(frame,0xf0ab37,side*.803,.02,0,.024,.04,.99))
    for(const side of [1,-1])rails.push(part(frame,0xf0ab37,0,.02,side*.488,1.63,.04,.019))
    return {panel,frame,back,cells,box,rails,glass}
  }
  const sheets=[sheet()]
  const agv=createAGV()
  line.add(agv.chassis)
  function sample(at){
    const index=Math.floor(at),a=track[index],b=track[index+1]||a
    return j=>a[j]+((b[j]??a[j])-a[j])*(at-index)
  }
  // Select the original linkage pose at the requested deck height.
  const liftKeys=moving.find(([obj])=>obj.userData.surfaceIndex===132)[1]
  function liftTime(height){
    const y=liftKeys[0].pos.y+height
    const i=liftKeys.findIndex(k=>k.t>=277&&k.pos.y>=y)
    if(i<0)return 288
    const a=liftKeys[i-1],b=liftKeys[i]
    return a.t+(y-a.pos.y)/(b.pos.y-a.pos.y)
  }
  function animate(state){
    const times=panelTimes(state).map(sampleTime),feed=palletView(state)
    const job=inletJob(state)
    const staging=job?.stage==='loading'||job?.stage==='ready'
    const returning=job?.stage==='pickup'
    const removed=job?.stage==='returned'
    const lift=palletLift(feed),atFeed=feed.time*frames
    const palletFrame=job?.frame??atFeed
    placeAGV(agv,vehicleKeys,grid,palletFrame)
    const stockAt=sample(palletFrame)
    const stacked=staging?job.size:feed.size-feed.index
    const offset=(palletSize-stacked)*.04
    stock.position.set(stockAt(7),stockAt(8),stockAt(9)).divideScalar(grid)
    stock.position.y+=lift-offset
    stockShade.position.set(stock.position.x,0,stock.position.z)
    stockShade.visible=!removed
    stock.visible=stacked>1
    stack.forEach((obj,j)=>obj.visible=j<stacked-1)
    let deck=.045
    const lower=state.exchange===6?(state.progress<.5?motion(state.progress).lower:1-T.MathUtils.smoothstep(state.progress,.9,1)):0
    const sheetCount=state.exchange===6&&state.progress>=.5?0:state.glassSheets
    const {height,incoming}=outfeedPose(times[0]*frames,sheetCount,lower,state.glassReady||state.exchange===6)
    const receiving=liftTime(height)
    // Match each animated component to the sheet nearest its work interval.
    // The carrier, lift table and scissor assembly always follow S01.
    const pick=sample(Math.min(frames,atFeed))
    handle30(modern,current,atFeed,pick(0)/grid,pick(1)/grid+.022+lift-offset)
    for(const [obj,keys] of moving){
      const id=obj.userData.surfaceIndex
      if(modern&&(id===2||id===4)){obj.visible=false;continue}
      const inlet=id<=5||id>=133&&id<=136
      const middle=(keys[1].t+keys.at(-2).t)/2
      let at=inlet?atFeed:times.reduce((best,t)=>Math.abs(t*frames-middle)<Math.abs(best-middle)?t*frames:best,times[0]*frames)
      if(id===5&&removed){obj.visible=false;continue}
      if(id===5&&(staging||returning))at=palletFrame
      if(id===132||id>=137&&id<=143)at=receiving
      let i=0
      while(i+1<keys.length&&keys[i+1].t<=at)i++
      const a=keys[i],b=keys[i+1]
      obj.visible=!!a.pos
      if(!obj.visible)continue
      obj.position.copy(a.pos);obj.quaternion.copy(a.rot)
      if(b?.pos){
        const u=(at-a.t)/(b.t-a.t)
        obj.position.lerp(b.pos,u);obj.quaternion.slerp(b.rot,u)
      }
      if(id===132)deck=obj.position.y
      if(id===3||id===5)obj.position.y+=lift
      if(id>=133&&id<=136&&lift>0){
        // The crossed arms pivot at a common centre as the sliding end moves in.
        const span=1.08,base=.16,height=base+lift
        const angle=Math.asin(height/span)-Math.asin(base/span)
        const slide=(Math.sqrt(span*span-base*base)-Math.sqrt(span*span-height*height))/2
        obj.position.y+=lift/2
        obj.position.x-=slide
        if(id!==135)obj.rotateZ(id===133?angle:-angle)
      }
      if(current!=='Premium')obj.position.x=projectX(obj.position.x,current)
    }
    // Display the replacement stack without inserting it into the live queue.
    if(staging)times.push(palletFrame/frames)
    while(sheets.length<times.length)sheets.push(sheet())
    sheets.forEach((s,i)=>{
      s.panel.visible=i<times.length&&!feed.idle&&times[i]<7
      if(s.panel.visible)moveSheet(s,times[i],i===times.length-1&&times[i]<.7?lift-offset:0,stackHeight(state.frameSets,state.frameLeveled)/1000,incoming)
    })
    return swap(state,deck,sheetCount)
  }
  function moveSheet({panel,frame,box,rails,back,cells,glass},time,yOffset,cartHeight,incoming){
    const at=time*frames,val=sample(at)
    glass.userData.outlet=time>=6?6:undefined
    panel.position.set(val(0),val(1),val(2)).divideScalar(grid)
    panel.position.y+=yOffset-(at>=300?incoming*glassPitch:0)
    glass.scale.y=T.MathUtils.lerp(.008,glassPitch,T.MathUtils.smoothstep(at,276,288))
    glass.position.y=glass.scale.y/2
    const loose=track[Math.floor(at)].length>10
    box.visible=current==='Premium'&&(val(3)<100||loose)
    if(loose){
      box.position.set(val(10),val(11),val(12)).divideScalar(grid).sub(panel.position)
      box.position.y+=.036
    }else box.position.set(.50,.046,0)
    if(current!=='Premium'){
      panel.position.x=projectX(panel.position.x,current)
      if(time>=1&&time<2)panel.position.x=T.MathUtils.lerp(track[frames][0]/grid,projectX(track[3*frames][0]/grid,current),T.MathUtils.smoothstep(time,1.65,2))
    }
    // The head returns before the junction box drops into its own bag.
    if(current==='Premium'&&at>=127&&at<144){
      box.visible=true
      const drop=T.MathUtils.smoothstep(at,138,144)
      box.position.set(-310/grid+.23*drop,87/grid+.036-drop*drop*1.02,.04+.1*drop).sub(panel.position)
    }
    frame.visible=at<192
    rails.forEach((obj,i)=>{
      const pose=railPose(i,at,cartHeight)
      obj.rotation.y=pose.yaw
      obj.position.set(pose.x,at<159?.02:pose.y-panel.position.y,pose.z)
      if(at>=159)obj.position.x+=projectX(-.45,current)-panel.position.x
    })
    for(const [obj,j] of [[back,5],[cells,6]]){
      const cut=current==='Economic'&&j===6?0:val(j)/100;obj.visible=cut<1;obj.scale.x=1.61*(1-cut);obj.position.x=-.805*cut;
    }
  }
  // The optional unit is a footprint mock-up. It contains no internal components.
  const option = new T.Group()
  stage.add(option)
  part(option,0x343b42,0,.11,0,5.147,.22,1.883)
  part(option,0xe6eaed,0,1.05,0,5.147,1.7,1.883)
  part(option,0xffcf09,0,2.01,0,5.147,.22,1.883)
  for(const x of [-1.65,0,1.65]){
    part(option,0x25303a,x,1.16,0,1.5,.84,1.89)
    part(option,0x42515d,x,1.16,0,1.41,.75,1.9)
  }
  shadow(0,0,6.3,2.6,option)
  const exterior=finish(layers[3].group,surfaces,geometry,layers[2].group)
  const cover30=enclosures30(layers[3].group,exterior.paint,part)
  const handle30=handling30(line,part)
  const arrangeBags=receivers(line)
  const swap=changeover(line,geometry[0].obj,arrangeBags.groups,part,shadow)
  // Identify the two different streams in the shared Mill II close-up.
  const bagLabels=arrangeBags.groups.flatMap(group=>{
    const item=materialFor(group.userData.load.userData.outlet,'Premium')
    if(item.station!==5)return []
    const tag=document.createElement('span')
    tag.className='bag-label'
    tag.hidden=true
    tag.textContent=item.name
    tag.dataset.material=item.key
    container.append(tag)
    return [{tag,group}]
  })
  const showEnds=exteriorFrame(geometry[0].obj)
  const filter=separator(layers[2].group)
  let current='Premium',modern
  function configure(plan,version){
    if(plan===current&&modern===(version==='3.0'))return
    modern=version==='3.0'
    current=plan
    exterior.select(modern,plan)
    cover30(modern,plan)
    arrangeBags(plan)
    const collectorOffset=projectX(0,plan)
    // Collapse the omitted equipment bays in the fused exterior and shift
    // the remaining batches together. No manufacturing dimensions are inferred.
    for(const {obj,pivot,pos,fixed,collector} of geometry){
      const p=obj.geometry.attributes.position
      if(fixed){
        for(let n=0;n<pos.length;n+=3)p.array[n]=collector?pos[n]+collectorOffset:projectX(pos[n]+pivot.x,plan)-pivot.x
        p.needsUpdate=true
        obj.geometry.computeBoundingSphere()
      }else obj.layers.set((obj.userData.measurement&&plan!=='Premium')||Math.abs(projectX(pivot.x+.01,plan)-projectX(pivot.x,plan))<.001?1:0)
    }
    line.traverse(o=>{
      if(o.material!==shadowMaterial||o.parent===stockShade)return
      if(o.geometry.parameters.width<20){
        const x=o.userData.x
        o.position.x=projectX(x,plan)
        o.visible=plan!=='Economic'||x<4
        return
      }
      const gap=10-projectX(10,plan);o.scale.x=1-gap/20.1;o.position.x=.12-gap/2
    })
  }
  const pointers=new Map()
  const base={yaw:-.29,pitch:.395,zoom:1,panX:0,panY:0,view:'orbit',detail:false,dx:0,dy:0,dz:0,flowPaused:matchMedia('(prefers-reduced-motion: reduce)').matches}
  const cam={...base}
  let pickTimer,hoverTimer
  let dirty=true,tween=true,dist=0,stageW=0,stageH=0
  function view(name='orbit',shell=false,focus=-1,measuring=false){
    cancelPick()
    let yaw=-.29,pitch=.395
    if(name==='top'){yaw=0;pitch=Math.PI/2-.001}
    if(name==='front'){yaw=0;pitch=.125}
    if(name==='station'){yaw=focus===0?-.62:-.38;pitch=focus===0?.31:.46}
    if(name==='orbit'&&container.clientWidth<720){yaw=-1.03;pitch=.73}
    if(name==='filter'){yaw=-.42;pitch=.39}
    if(name==='bags'){yaw=focus===2?.11:-.32;pitch=focus===2?.09:.31}
    if(name==='receiver'){yaw=focus===3?-.30:.62;pitch=focus===3?.53:.54}
    if(shell&&!['station','bags','receiver'].includes(name)){
      const [x,y,z]=({operator:[-.55,.28,1],service:[.36,.21,-1],orbit:[.32,.69,1],top:[0,1,.0001],front:[0,.0001,1]})[name]
      yaw=Math.atan2(x,z)
      pitch=Math.atan2(y,Math.hypot(x,z))
    }
    if(measuring&&name==='orbit'){
      yaw=container.clientWidth<720?0:-.19
      pitch=container.clientWidth<720?1.02:.84
    }
    Object.assign(cam,base,{yaw,pitch,view:name})
    dirty=tween=true
  }
  view()
  let processMode=false,previewTime=0
  function zoom(factor){cam.zoom=clamp(cam.zoom*factor,.38,processMode?12:6);dirty=true}
  // Only the nearest visible solid can be picked. The transparent frame
  // remains see-through, just as it is for Process detail inspection.
  function surfaceAt(e){
    const r=canvas.getBoundingClientRect(),ray=new T.Raycaster(),targets=[]
    ray.setFromCamera({x:2*(e.clientX-r.left)/r.width-1,y:1-2*(e.clientY-r.top)/r.height},camera)
    line.traverseVisible(mesh=>{
      if(mesh.isMesh&&!mesh.material.transparent&&mesh.layers.test(camera.layers))targets.push(mesh)
    })
    return ray.intersectObjects(targets,false)[0]
  }
  function outletAt(e){
    if(!onMaterial||document.body.classList.contains('following'))return
    let obj=surfaceAt(e)?.object
    while(obj){
      if(obj.userData.outlet!=null)return obj.userData.outlet
      obj=obj.parent
    }
  }
  function inspect(e){
    cancelPick()
    if(!processMode||document.body.classList.contains('following'))return
    const hit=surfaceAt(e)
    if(!hit)return
    const {x:dx,y:dy,z:dz}=hit.point
    Object.assign(cam,{detail:true,dx,dy,dz,panX:0,panY:0,zoom:cam.detail?Math.min(6,cam.zoom*1.5):1,yaw,pitch})
    dirty=true
  }
  canvas.ondblclick=e=>{if(!e.sourceCapabilities?.firesTouchEvents)inspect(e)}
  let pressStart,tap
  function cancelPick(){
    clearTimeout(pickTimer)
    clearTimeout(hoverTimer)
    canvas.style.cursor=''
  }
  canvas.addEventListener('pointerleave',()=>{canvas.style.cursor=''})
  canvas.addEventListener('pointercancel',()=>{pressStart=tap=null;cancelPick()})
  canvas.addEventListener('pointerup',e=>{
    if(!pressStart||pressStart.pointerId!==e.pointerId||e.button!==0||Math.hypot(e.x-pressStart.x,e.y-pressStart.y)>8)return
    pressStart=null
    if(processMode&&e.pointerType==='touch'){
      if(tap&&e.timeStamp-tap.timeStamp<350&&Math.hypot(e.x-tap.x,e.y-tap.y)<28){inspect(e);tap=null;return}
      tap=e
    }
    const outlet=outletAt(e)
    if(outlet==null)return
    // Reserve the double-click / double-tap gesture for Process inspection.
    if(processMode)pickTimer=setTimeout(()=>onMaterial(outlet),350)
    else onMaterial(outlet)
  })
  const pinch=()=>{const [a,b]=pointers.values();return Math.hypot(a.x-b.x,a.y-b.y)}
  canvas.addEventListener('pointerdown',e=>{
    cancelPick()
    canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,e)
    pressStart=pointers.size===1?e:null
    if(pointers.size===2){dist=pinch();tap=null}
  })
  canvas.addEventListener('pointermove',e=>{
    const last=pointers.get(e.pointerId)
    if(!last){
      if(e.pointerType==='mouse'&&!e.buttons){
        clearTimeout(hoverTimer)
        hoverTimer=setTimeout(()=>{
          if(!pointers.size&&canvas.matches(':hover'))canvas.style.cursor=outletAt(e)!=null?'pointer':''
        },60)
      }
      return
    }
    if(pressStart&&Math.hypot(e.x-pressStart.x,e.y-pressStart.y)>8)pressStart=tap=null
    pointers.set(e.pointerId,e)
    if(pointers.size===2){
      const d=pinch();zoom(d/Math.max(1,dist));dist=d
    }else if(e.shiftKey||e.buttons===2){
      cam.panX=clamp(cam.panX-(e.x-last.x)/stageW,-1,1)
      cam.panY=clamp(cam.panY+(e.y-last.y)/stageH,-1,1)
    }else{
      cam.yaw-=(e.x-last.x)*.007
      cam.pitch=clamp(cam.pitch+(e.y-last.y)*.006,.04,1.569)
      if(!['bags','filter','receiver'].includes(cam.view))cam.view='custom'
    }
    dirty=true
  })
  canvas.onlostpointercapture=e=>{pointers.delete(e.pointerId);dirty=true}
  canvas.oncontextmenu=e=>e.preventDefault()
  canvas.addEventListener('wheel',e=>{cancelPick();e.preventDefault();zoom(Math.exp(-e.deltaY*.0013))},{passive:false})
  new ResizeObserver(()=>dirty=true).observe(container)
  const center=V()
  let distance=0,yaw=0,pitch=0,offsetX=0,offsetY=0
  // World span and principal point align pen marks across phone and monitor views.
  const projection={}
  let factory
  function draw(state,dt,model=null){
    const {focus,time,shell,plan,plus,run}=state
    const w=container.clientWidth,h=container.clientHeight
    if(!w||!h)return
    stageW=w;stageH=h;processMode=!shell
    container.classList.toggle('studio',shell)
    processLights.visible=floor.visible=shadowMaterial.visible=!shell
    ground.material.opacity=shell?.18:.135
    renderLights.visible=layers[3].group.visible=shell
    layers[2].group.visible=!shell
    stage.environment=shell?reflection:environment
    stage.environmentIntensity=shell?.81:.43
    stage.background=shell?white:null
    render.toneMapping=shell?T.ACESFilmicToneMapping:T.NeutralToneMapping
    for(const {material} of layers){
      material.metalness=shell?.24:.36
      material.roughness=shell?.58:.44
    }
    configure(plan,state.version)
    layers[1].group.visible=!(modern&&shell)
    showEnds(modern&&shell)
    const mobile=innerWidth<720 && h>w*.6,close=focus!==-1
    const x=n=>projectX(n,plan)
    option.visible=plus
    const changing=animate(state)
    const layout=!close&&!cam.detail&&!changing?model:null
    option.position.x=layout?-10+(layout.base+layout.machine)/2:x(13.2)
    if(layout){
      floor.visible=false
      factory??=createFactory(container,stage,line,option)
    }
    factory?.update(layout)
    const dest=close?stops[focus].pin:null
    const mid=(x(plus?15.85:10.12)-9.97)*.5
    const target=close?V(x(focus===6?8.93:dest[0]),1.03,focus===0?1.39:focus===6?-.11:[4,5].includes(focus)?.59:dest[2]):V(mid,1.1,.53)
    const extent=close?V(focus===3?2.12:1.78,1.38,focus===0?2.55:[4,5].includes(focus)?1.91:1.36):V(x(plus?15.85:10.12)-mid,1.38,1.9)
    const bags=cam.view==='bags'&&[2,4,5].includes(focus)
    const receiver=cam.view==='receiver'&&[3,6].includes(focus)
    if(receiver){
      if(focus===3){
        target.set(x(-.757),.28,1.49)
        extent.set(1.47,.5,.84)
      }else{
        target.set(x(8.96),.48,-.11)
        extent.set(1.18,.72,.82)
      }
    }
    if(bags){
      if(focus===2){
        target.set(x(-3.96),.33,.1385)
        extent.set(.46,.52,.46)
      }else{
        target.set(x(focus===4?2.39:5.555),.46,2.14)
        extent.set(1.09,.62,.6)
      }
    }
    const filtering=cam.view==='filter'&&[4,5].includes(focus)&&!shell&&!changing
    const preview=filtering&&!run&&!state.batch&&!state.draining
    const flowing=preview&&!cam.flowPaused
    if(flowing)previewTime+=dt
    if(!shell)filter(plan,separationTimes(panelTimes(state)),preview?focus:-1,previewTime,filtering?focus:-1)
    if(filtering){
      target.set(x(barrelX(focus)),1.8,2.04)
      extent.set(.32,.96,.26)
    }
    const detail=cam.detail&&!shell&&!changing
    if(detail){
      target.set(cam.dx,cam.dy,cam.dz)
      extent.set(.25,.24,.22)
    }
    if(changing){
      target.set(changing.x,.96,changing.z+1.08)
      extent.set(changing.agv?1.65:1.12,1.28,1.87)
    }
    const full=shell&&!close&&!changing
    const side=cam.view==='operator'||cam.view==='service'
    camera.fov=full?(side?24:35):19
    camera.near=shell?.05:detail?.008:.04
    if(full){
      const shift=(x(plus?15.85:9.96)-9.96)/2
      target.set(.08+shift,1.44649,2.18375)
      extent.set(9.88+shift,1.56649,3.20475)
    }
    if(layout){
      const {length,width}=layout.span
      target.set(layout.x+length/2,.65,layout.z+width/2)
      extent.set(length/2,1.85,width/2)
      camera.fov=32
    }
    const k=layout||full||distance===0||matchMedia('(prefers-reduced-motion: reduce)').matches?1:1-Math.exp(-dt*9)
    center.lerp(target,k)
    const targetYaw=changing?(changing.agv?.91:-.76):!detail&&cam.view==='station'&&focus===6?.57:cam.yaw
    yaw+=Math.atan2(Math.sin(targetYaw-yaw),Math.cos(targetYaw-yaw))*k
    const targetPitch=changing?.33:!detail&&cam.view==='station'&&[4,5].includes(focus)?.68:cam.pitch
    pitch+=(targetPitch-pitch)*k
    const eye=V(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch))
    const right=V(0,1,0).cross(eye).normalize(),up=eye.clone().cross(right)
    const half=Math.tan(camera.fov*Math.PI/360)
    camera.aspect=w/h
    let fit=1
    const consoleOpen=innerWidth<1024&&document.body.matches('.with-plc,.with-booking,.with-measure')
    const collecting=bags||receiver
    const toolsWidth=collecting&&!mobile&&!consoleOpen?Math.min(.1,84/w):0
    const areaW=layout?Math.max(.68,1-(consoleOpen?64:154)/w):changing?1:consoleOpen?1:collecting&&mobile?.82:close&&!mobile?1-Math.min(375,w*.36)/w-toolsWidth:1
    const areaH=layout?Math.max(.45,1-(consoleOpen?146:226)/h):changing?.77:consoleOpen&&close?.75:close&&mobile?(collecting?.32:filtering?.364:.47):1
    for(const a of [-1,1])for(const b of [-1,1])for(const c of [-1,1]){
      const v=V(a*extent.x,b*extent.y,c*extent.z)
      fit=Math.max(fit,v.dot(eye)+Math.max(Math.abs(v.dot(right))/(camera.aspect*areaW),Math.abs(v.dot(up))/areaH)/half)
    }
    const wanted=fit*(layout?1.01:full?1.07:close?1.045:mobile?1.02:plan==='Premium'?1.11:1.19)/(changing?1:cam.zoom)
    distance+=(wanted-distance)*k
    if(layout)camera.near=Math.max(.15,distance/250)
    camera.far=layout||shell?Math.max(140,distance*3):320
    const ox=layout||changing?0:consoleOpen&&close?0:collecting&&mobile?-.041:full?0:close&&!mobile?(1-areaW)*.49-toolsWidth:mobile?0:.029
    // Leave room for the length annotation, which moves to the far edge on overflow.
    const layoutY=layout&&consoleOpen?(layout.spare.width< -1e-9?-.012:.018):0
    const oy=layout?layoutY:changing?-.032:consoleOpen&&close?0:collecting&&mobile?.255:filtering&&mobile?.286:full?0:close&&mobile?.24:mobile?.025:.038
    offsetX+=(ox-offsetX)*k;offsetY+=(oy-offsetY)*k
    Object.assign(projection,{w:distance*2*half*camera.aspect,h:distance*2*half,cx:.5+offsetX-cam.panX,cy:.5-offsetY+cam.panY})
    const aim=center.clone().addScaledVector(right,(changing?0:cam.panX)*distance*2*half*camera.aspect).addScaledVector(up,(changing?0:cam.panY)*distance*2*half)
    camera.position.copy(aim).addScaledVector(eye,distance)
    camera.lookAt(aim)
    camera.setViewOffset(w,h,-offsetX*w,offsetY*h,w,h)
    camera.updateMatrixWorld(true)
    if(layout)factory.annotate(camera,w,h)
    for(const {tag,group} of bagLabels){
      tag.hidden=!bags||focus!==5||detail||!!changing||Math.cos(yaw)<.75||cam.zoom<.82
      if(tag.hidden)continue
      const p=group.position.clone().add(V(0,.53,.49)).project(camera)
      const left=(p.x+1)*w/2,top=(1-p.y)*h/2
      tag.hidden=left<48||left>w-48||top<20||top>h-20||p.z>1||p.z< -1
      tag.style.transform='translate('+left+'px,'+top+'px) translate(-50%,-50%)'
    }
    // Project both callouts from their parts so they follow the orbit.
    for(const [id,xx,yy,zz] of [['mesh-tag',-.177,2.23,.076],['baffle-tag',.012,1.37,.074]]){
      const tag=document.getElementById(id)
      const show=filtering&&!detail&&!mobile&&!consoleOpen&&w>=870&&cam.zoom<=1.4
      tag.hidden=!show
      if(!show)continue
      const p=V(x(barrelX(focus)+xx),yy,2.04+zz).project(camera)
      const left=(p.x+1)*w/2,top=(1-p.y)*h/2
      tag.hidden=left<Math.min(375,w*.36)+180||left>w-30||top<30||top>h-48||p.z>1
      tag.style.transform='translate('+left+'px,'+top+'px)'
    }
    const placed=[]
    const mode=document.getElementById('mode')
    const rightEdge=mode.offsetLeft-23,belowMode=mode.offsetTop+mode.offsetHeight+24
    pins.forEach((pin,i)=>{
      if(layout||close||detail||!available(i,plan)){pin.hidden=true;return}
      const [px,py,pz]=stops[i].pin
      const p=V(x(px),py,pz).project(camera)
      let left=(p.x+1)*w/2,top=(1-p.y)*h/2
      let stem=mobile?-31:-48
      const gap=mobile?37:51
      if(left<12||left>w-12||top<10||top>h-15||p.z>1){pin.hidden=true;return}
      if(mobile&&cam.view==='orbit')stem=-25
      if(top+stem<25)stem=-29
      if(top+stem>h-40)stem=-38
      const preferred=stem
      for(const dy of [preferred,-30,preferred-gap,40,40+gap,preferred-2*gap,40+gap*2]){
        if(left>rightEdge&&top+dy<belowMode)continue
        if(top+dy<19||top+dy>h-22||placed.some(([a,b])=>Math.hypot(left-a,top+dy-b)<gap))continue
        stem=dy;break
      }
      pin.hidden=false
      pin.style.setProperty('--stem',Math.abs(stem)+'px')
      pin.classList.toggle('down',stem>0)
      pin.style.transform='translate3d('+left+'px,'+(top+stem)+'px,0) translate(-50%,-50%)'
      placed.push([left,top+stem])
    })
    tween=center.distanceTo(target)>.002||Math.abs(distance-wanted)>.002||Math.abs(Math.sin((yaw-targetYaw)/2))>.0005||Math.abs(pitch-targetPitch)>.001||Math.abs(offsetX-ox)+Math.abs(offsetY-oy)>.001
    const still=!changing&&!tween&&!run&&!state.delivery&&!flowing&&!pointers.size
    const ratio=resolution(w,h,devicePixelRatio||1,still,render.capabilities.maxTextureSize,!shell)
    if(canvas.width!==Math.floor(w*ratio)||canvas.height!==Math.floor(h*ratio))render.setDrawingBufferSize(w,h,ratio)
    render.render(stage,camera)
    if(still)shadeContacts(w,h)
    dirty=flowing
  }
  return {projection,draw,view,zoom,dirty:()=>dirty||tween,cam,restore(value){
    if(value && Object.keys(base).every(key=>typeof value[key]===typeof base[key])){
      for(const key of Object.keys(base))cam[key]=value[key]
      dirty=true
    }
  }}
}
