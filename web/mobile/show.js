import {bindMotion,poseAt,measuringBeltTravel} from './motion.js'
import {platform,exchange,infeedAt} from './platform.js'
import {frameHeight,index,lastSheet,beamOrigin,frameFront,dropStroke,beltTop} from './infeed-position.js'
import {modelData} from './assets.js'
import {loadFine} from './detail4.js'
import {pusherPhase} from './timing.js'
import {loadAssembly} from './dc04.js'
import {access} from './access.js'
import {loadJoint} from './quick.js'
import {centre,collectionX,wallZ} from './layout.js'
import {deployment} from './site.js'
import {ease,mix} from './lift.js'
import {panelData,finish} from './skin.js'
import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js'
import * as T from 'three';
import {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js';
const $=s=>document.querySelector(s),S=$('#mobile-stage'),R=new T.WebGLRenderer({canvas:S.querySelector('canvas'),alpha:true,antialias:true,stencil:true}),W=new T.Scene(),C=new T.OrthographicCamera(-10,10,6,-6,.1,140),O=new OrbitControls(C,R.domElement),V=(...args)=>new T.Vector3(...args);
const envGen=new T.PMREMGenerator(R),env=new RoomEnvironment()
W.environment=envGen.fromScene(env,.04).texture
W.environmentIntensity=.345
env.dispose();envGen.dispose()
R.setPixelRatio(Math.min(2,Math.max(1.6,window.devicePixelRatio||1),Math.sqrt(10500000/(innerWidth*innerHeight)))); R.shadowMap.enabled=true;R.shadowMap.type=T.PCFSoftShadowMap;
O.maxPolarAngle=Math.PI*.495;O.minZoom=.5;O.maxZoom=8;O.enablePan=true;O.screenSpacePanning=true;
const key=new T.DirectionalLight(0xfff9f2,1.58);key.position.set(-15,24,7);key.target.position.set(-4,0,-4);W.add(key.target);key.castShadow=true;key.shadow.mapSize.setScalar(window.devicePixelRatio>1&&innerWidth>=1900?4096:2048);Object.assign(key.shadow.camera,{left:-21,right:21,top:21,bottom:-21,near:.1,far:60});key.shadow.normalBias=.024;key.shadow.bias=-.0003;W.add(key,new T.HemisphereLight(0xf7fcff,0xe2e7f2,1.36));
const floor=new T.Mesh(new T.PlaneGeometry(110,110),new T.ShadowMaterial({opacity:.19,color:0x19354b}));floor.rotation.x=-Math.PI/2;floor.position.y=-.014;floor.receiveShadow=true;W.add(floor)
const grid=new T.GridHelper(100,100,0xb1becc,0xb1becc);grid.material.transparent=true;grid.material.opacity=.154;grid.position.y=-.02;W.add(grid);
const navy=0x253b50,steel=0x858f99,blue=0x2e6898,yellow=0xf5bd13,pale=0xd0d6db,green=0x457e68,orange=0xbd6939;
const cube=new T.BoxGeometry(),group=()=>{const g=new T.Group;W.add(g);return g},mats=new Map;
function mesh(g,geo,c){if(!mats.has(c))mats.set(c,new T.MeshStandardMaterial({color:c,roughness:.66,metalness:.22,side:T.DoubleSide}));const m=new T.Mesh(geo,mats.get(c));m.castShadow=true;m.receiveShadow=true;g.add(m);return m}
function box(g,c,x,y,z,a,b,d){const m=mesh(g,cube,c);m.position.set(x,y,z);m.scale.set(a,b,d);return m}
let animate,internal,assembly,feedLift,exitLift
// STEP has the operator on -Z. Reflect the complete Process presentation in
// depth so +X runs left to right from the operator side, without swapping stations.
const presentation=group(),outside=group(),area=group()
const fill=new T.DirectionalLight(0xfafcff,.98)
fill.position.set(5,7,-12);fill.visible=false;W.add(fill)
const bagTags=[]
let view='orbit',station=-1,manual=false,cachedW=0,cachedH=0,busy=false
const phone=matchMedia('(max-width:780px)')
for(let [x,z,w,d] of [[-3.972,3.951,17.8,.034],[-3.972,-centre-3.951,17.8,.034],[-12.872,-centre/2,.034,13.1],[4.928,-centre/2,.034,13.1]])box(area,navy,x,.001,z,w,.012,d)
const accessMarks=access(T);W.add(accessMarks);accessMarks.visible=false
const tailLine=new T.LineDashedMaterial({color:0xb1800a,dashSize:.21,gapSize:.135})
const alignment=new T.Line(new T.BufferGeometry().setFromPoints([V(2.125,.025,-10),V(2.125,.025,2.87)]),tailLine)
alignment.computeLineDistances();area.add(alignment)
let cad=[],mode='deploy',ready=false,film,labels=[],sceneTime=0
function decode(t){return Uint8Array.from(atob(t),c=>c.charCodeAt(0))}
export async function init(onOrbit,onSelect,onMaterial){
 const [raw,model]=await Promise.all([modelData('shell'),loadAssembly(W.environment),loadJoint(),loadFine(W)])
 cad=raw.map((gs,i)=>{const g=group();gs.forEach((enc,j)=>{
 const a=new Int16Array(decode(enc).buffer),p=new Float32Array(a.length);for(let k=0;k<p.length;k++)p[k]=a[k]*.0005;
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(panelData(p,i,j),3));geo.computeVertexNormals();
 const col=i===4?steel:[0xd6dce1,steel,0xdfe3e6,0xd8dfe4,0x687683,(i===1||i===3)?0xe3e7ea:0x425c74,(i===0||i===2)?0xdde4e8:steel,steel,green,0xe6e1d4,orange][j];
 const ob=mesh(g,geo,col);ob.userData.idx=j;
 if([0,2,3,5,6,8,9,10].includes(j)){let line=new T.LineSegments(new T.EdgesGeometry(geo,32),new T.LineBasicMaterial({color:0x172d44,transparent:true,opacity:.20}));ob.add(line)}
 });return g});

 const img=$('#home img:last-child');await img.decode();const cn=document.createElement('canvas');cn.width=968;cn.height=106;cn.getContext('2d').drawImage(img,9,2,950,102);const logo=new T.CanvasTexture(cn);logo.colorSpace=T.SRGBColorSpace;
 logo.anisotropy=Math.min(8,R.capabilities.getMaxAnisotropy())
 for (let i=0;i<4;i++)finish(cad[i],i,logo)
 assembly=model
 assembly.decorate(logo)
 internal=model.line
 presentation.add(model.shell)
 animate=bindMotion(model.layers)
 presentation.add(outside,sheet,rails,beam,model.support,model.bridge)
 model.layers.Intake.add(beltMarks)
 outside.add(model.layers.lift0,model.layers.lift1,model.layers.scale)
 film=deployment(W,cad,model)
 feedLift=platform(model.layers.lift0,xs[0],true)
 exitLift=platform(model.layers.lift1,xs[6],false)

 O.addEventListener('start',()=>{if(!busy){manual=true;onOrbit()}})
 O.addEventListener('change',paint)
 new ResizeObserver(()=>{if(S.clientWidth&&S.clientHeight&&(S.clientWidth!==cachedW||S.clientHeight!==cachedH))fit()}).observe(S)
 // Single taps open a material. Keep drag, pinch and double-click inspection separate.
 for(const bag of model.layers.dust.children){
   const id=bag.userData.outlet
   if(id==null)continue
   const el=document.createElement('button')
   el.className='bag-label'
   el.hidden=true
   el.textContent=id===4?'Cell powder':id===5?'EVA':'Backsheet'
   el.setAttribute('aria-label','View material · '+bag.name+' · '+el.textContent)
   el.onclick=()=>onMaterial(id)
   S.append(el)
   bagTags.push({bag,el})
 }
 model.layers.Cart.userData.outlet=1
 model.layers.lift1.userData.outlet=6
 let press,timer,lastTap
 const canvas=R.domElement
 S.ownerDocument.addEventListener('pointerdown',e=>{if(e.target!==canvas)lastTap=null},true)
 canvas.addEventListener('pointerdown',e=>{
   clearTimeout(timer)
   press=e.isPrimary&&e.button===0&&mode!=='deploy'?e:null
 })
 canvas.addEventListener('pointercancel',()=>{press=lastTap=null})
 canvas.addEventListener('pointerup',e=>{
   const start=press
   press=null
   if(!start||start.pointerId!==e.pointerId||Math.hypot(e.x-start.x,e.y-start.y)>8){lastTap=null;return}
   // A tap on the close icon and one on the tray can generate a native double click.
   // Only two taps on the 3D canvas may open the station.
   const prior=lastTap
   lastTap=e.pointerType==='touch'?e:null
   if(lastTap&&prior&&e.timeStamp-prior.timeStamp<340&&Math.hypot(e.x-prior.x,e.y-prior.y)<20){
     lastTap=null
     return inspectStation(e)
   }
   const bounds=canvas.getBoundingClientRect(),ray=new T.Raycaster()
   ray.setFromCamera({x:2*(e.x-bounds.left)/bounds.width-1,y:1-2*(e.y-bounds.top)/bounds.height},C)
   const targets=[]
   for(const root of [internal,outside,assembly.support,assembly.shell,assembly.bridge,sheet]){
     root.traverseVisible(m=>{if(m.isMesh&&!m.material.transparent)targets.push(m)})
   }
   const hit=ray.intersectObjects(targets,false)[0]
   let node=hit?.object
   while(node&&node.userData.outlet==null)node=node.parent
   let outlet=node?.userData.outlet
   // The empty weighing cart has an open centre between the frame rails.
   if(outlet==null&&internal.visible&&assembly.layers.Cart.visible){
     const box=new T.Box3().setFromObject(assembly.layers.Cart)
     const pt=ray.ray.intersectBox(box,V())
     if(pt&&(!hit||pt.distanceTo(ray.ray.origin)<hit.distance))outlet=1
   }
   if(outlet==null)return
   const previous=station,displayed=mode
   timer=setTimeout(()=>{if(station===previous&&mode===displayed&&!S.hidden)onMaterial(outlet)},340)
 })
 S.addEventListener('dblclick',e=>{if(!e.sourceCapabilities?.firesTouchEvents&&!lastTap)inspectStation(e)})
 function inspectStation(e){
   clearTimeout(timer)
   if(mode==='deploy'||e.target!==R.domElement)return
   const rect=S.getBoundingClientRect(),ray=new T.Raycaster()
   ray.setFromCamera({x:2*(e.clientX-rect.left)/rect.width-1,y:1-2*(e.clientY-rect.top)/rect.height},C)
   const hits=[]
   for(const root of [internal,outside,assembly.support,assembly.bridge])root.traverseVisible(m=>{if(m.isMesh)hits.push(m)})
   const hit=ray.intersectObjects(hits,false)[0]
   if(hit){
     const point=presentation.worldToLocal(hit.point)
     onSelect(hit.object.parent===assembly.layers.Cart?2:hit.object.parent===assembly.layers.brushSensors?5:point.z < -2.5?7:nearest(point.x))
   }
 }
 ready=true
}

const xs=[-11.1105,-8.5905,-5.8155,-1.778,.684,1.061,3.1675]
const nearest=x=>xs.reduce((j,v,i)=>Math.abs(x-v)<Math.abs(x-xs[j])?i:j,0)
const tagLayer=$('#mobile-labels')
function mark(text,x,y,z,i){
 const el=document.createElement(i==null?'span':'button')
 if(i!=null){
   el.className='pin'
   el.style.setProperty('--stem','42px')
   el.setAttribute('aria-label',text)
   el.textContent=String(i+1).padStart(2,'0')
   el.onclick=()=>pick(i)
 }else el.textContent=text
 tagLayer.append(el)
 labels.push([el,V(x,y,z)])
}
let pick
export function display(next,onSelect){
 mode=next;pick=onSelect;beltMarks.visible=heightRay.visible=inspection.visible=frameRay.visible=gapRay.visible=sheet.visible=rails.visible=beam.visible=false
 const process=mode==='process'
 key.position.set(...(process?[-15,18,8]:[-15,24,7]))
 key.intensity=process?1.37:1.58
 fill.position.set(...(process?[12,6,-7]:[5,7,-12]))
 fill.intensity=process?.68:.98
 floor.material.opacity=process?.11:.19
 animate(0,poseAt(0))
 const deploy=mode==='deploy'
 C.near=.1;C.far=140;manual=false;station=-1
 film.site.add(cad[1])
 film.site.visible=deploy
 presentation.scale.z=deploy?1:-1
 if(deploy)cad[3].add(internal)
 else {presentation.add(internal);film.setArms(61)}
 internal.visible=outside.visible=fill.visible=!deploy
 assembly.style(mode)
 area.visible=grid.visible=accessMarks.visible=false
 for(const n of [0,2,4])cad[n].visible=false
 labels=[];tagLayer.replaceChildren()
 if(deploy){
   mark('17.8 m',-3.97,.01,3.95);mark('13.1 m',-12.86,.01,-5.23)
   mark('40 ft · Processing',-5.19,3,.12);mark('20 ft · Collection',collectionX,3,-centre)
   mark('2.74 m',-2.76,.01,-centre/2)
 }else{
   xs.forEach((x,i)=>mark(document.querySelectorAll('#stations button')[i].getAttribute('aria-label'),x,i===5?(mode==='rendered'?2.18:1.68):mode==='rendered'?(i===0||i===6?2.5:3.12):i===0||i===6?.65:2.48,0,i))
 }
}
export function camera(name,index=-1){
 view=name;station=index;manual=mode==='deploy'&&name!=='orbit';fit()
}
export function zoom(factor){
 if(!ready)return
 manual=true;C.zoom=T.MathUtils.clamp(C.zoom*factor,.5,8);C.updateProjectionMatrix();paint()
}
// Per-shot centre, azimuth, elevation and minimum world width/height.
// Use the same geometry and framing when seeking, playing and replaying.
const shots=[
 [0,-10.61,2.54,-2.3,24,13,22.35,9.52],
 [4,-1.86,2.02,-2.22,30,15,23.3,10.3],
 [7.35,-1.92,2.38,-1.85,34,21,23.3,11.2],
 [10.82,-2.48,2.01,-1.36,43,24,21.9,11.6],
 [14.22,-2.5,1.56,-1.29,41,19,22.4,10.1],
 [16,-3.46,1.35,-2.86,29,26,21.4,12.1],
 [19.18,1.12,1.98,-7.448,33,22,17.93,9.35],
 [22.1,1.08,2.35,-7.008,37,24,17.9,10.28],
 [25.1,.46,1.60,-6.298,43,22,17.45,9.35],
 [28,.47,1.52,-6.298,42,19,17.35,8.38],
 [30.4,-3.71,1.43,-2.73,29,22,18.92,10.26],
 [35.52,-3.97,1.38,-2.19,8,5,21.1,9.1],
 [37.2,-3.42,1.23,-2.18,24,12,30.35,11.05],
 [39.8,3.75,1.11,0,27,9,7.5,4.15],
 [42.12,3.36,1.12,0,35,7,6.14,3.56],
 [44.26,.04,1.31,-2.93,55,5.6,6.21,3.84],
 [47.74,-.34,1.37,-2.74,65,3,6.82,3.72],
 [59.34,-3.67,1.23,-2.71,27,29,23.2,14.15],
 [60.4,-3.9715,1.52,-3.91,0,89.9,22.25,17.52]
]
function cameraShot(t){
 const i=shots.findIndex(a=>a[0]>t)
 const l=shots[(i<0?shots.length:i)-1],r=shots[i]||l
 const k=l===r?0:ease(l[0],r[0],t)
 const armShot=t>=37.16&&t<37.2
 const u=pusherPhase(t),track=ease(.005,.49,u),zoom=ease(.27,.61,u),trial=ease(.715,.82,u)
 const fastener=t>=35.56&&t<37.16
 const close=(t>=47.92&&t<51.7)
 const phase=ease(47.92,51.6,t)
 const lines=t>=51.7&&t<55.55
 const bagAccess=t>=57.7&&t<59.34
 const compressor=t>=55.55&&t<57.7
 C.far=fastener?50.49:close?50.84:140
 C.near=fastener?49.55:close?49.39:lines?48.87:.1
 const [,x,y,z,az,el,w,h]=armShot?
  [0,-13.18+2.34*track+.51*zoom,1.11+.42*zoom-.083*trial,0,-54+18*zoom-7*trial,9+5*zoom+3*trial,5.16-2.65*zoom-.89*trial,3.02-1.49*zoom-.57*trial]:
  fastener?[0,1.3195,2.622,wallZ+.050,74,12,.665,.419]:close?[0,.1655,2.409,wallZ+.168-.051*phase,79-11*phase,2,.70-.124*phase,.42-.055*phase]:
  lines?[0,-3.262,.521,wallZ+.101,15+11*ease(51.7,55.55,t),13,.975,.621]:
  bagAccess?[0,-.91,1.48,-centre-.76,176-7*ease(57.7,59.34,t),2.2,7.81,4.24]:
  compressor?[0,-3.14,1.01,-centre+.081,-134+11*ease(55.55,57.7,t),14,3.75,3.19]:
  t>=42.04&&t<44.26?[0,mix(1.31,.04,ease(42.04,44.26,t)),1.31,-2.93,55,5.6,mix(8.35,6.21,ease(42.04,44.26,t)),mix(4.43,3.84,ease(42.04,44.26,t))]:
  l.map((v,j)=>j<6?mix(v,r[j],k):v*Math.pow(r[j]/v,k))
 const yaw=az*Math.PI/180,pitch=el*Math.PI/180
 const dir=V(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch))
 const ratio=cachedW/cachedH,size=Math.max(w/ratio,h,t>=59.34?22.8:0)
 O.target.set(x,y,z);C.position.copy(O.target).addScaledVector(dir,50);C.zoom=1;O.update()
 const off=phone.matches&&cachedH>200?size*.043*(1-ease(59.34,60.4,t)):0
 Object.assign(C,{left:-size*ratio/2,right:size*ratio/2,top:size/2-off,bottom:-size/2-off})
 C.updateProjectionMatrix()
}
function resize(){
 const w=S.clientWidth,h=S.clientHeight
 if(!w||!h)return
 if(w!==cachedW||h!==cachedH){cachedW=w;cachedH=h;R.setSize(w,h,false)}
}

function fit(){
 if(!ready||!S.clientWidth)return
 busy=true;resize()
 if(mode==='deploy'&&!manual){cameraShot(sceneTime);busy=false;paint();return}
 C.near=.1;C.far=140
 if(mode!=='deploy'){
   const all=station<0,dust=station===7
   assembly.shell.visible=mode==='rendered'&&all
   assembly.support.visible=all||dust
   assembly.bridge.visible=all
   internal.visible=outside.visible=!dust
 }
 const ratio=cachedW/cachedH
 const dir={operator:V(-.42,.135,-1),service:V(-.18,.20,1),top:V(0,1,.016),front:V(0,.015,1),orbit:V(-.34,.62,1)}[view]||V(-.34,.62,1)
 const site=mode==='deploy'
 const dust=station===7
 const operator=mode==='process'&&station<0&&view==='operator'
 // Keep the transport axis pointing screen-right in every line preset.
 // Reflect the complete installation together, including shell and utilities.
 const flipped=!site&&view!=='service'
 presentation.scale.z=flipped?-1:1
 assembly.faceOperator(flipped)
 // Raise the operator view above the collectors to keep the mill heads visible.
 if(operator)dir.set(-.10,.72,-1)
 const processDust=mode==='process'&&dust
 const target=station<0?V(-3.97,operator?1.64:1.23,-centre/2):
   dust?V(processDust?-.45:collectionX,1.35,-centre):V(xs[station],1.2,0)
 if(station>=0&&view!=='service')dir.set(.18,.17,-1)
 if(dust)dir.set(.24,.24,-1)
 // Look back from the outfeed so the milling spindles do not hide the brush.
 const brush=mode==='process'&&station===5
 if(brush){
   target.set(1.155,1.405,0)
   dir.set(1,.36,-.47)
 }
 if(flipped)target.z*=-1
 if(!site)dir.z=Math.abs(dir.z)
 if(mode==='rendered'&&station<0&&view==='operator'){dir.set(-.16,.17,1);target.y=1.5}
 const wide=site?23:station<0?(view==='orbit'||mode==='rendered'?22.4:19.4):dust?9.7:5.3
 const high=site?19:station>=0?5.3:view==='top'?15.8:view==='orbit'?12.6:operator?10:mode==='rendered'?7.2:5.6
 const detail=mode==='process'&&station>=0&&!dust
 if(detail&&!brush){
   if(station===0){
     target.set(-11.00,1.03,1.42)
     dir.set(-.90,.52,1)
   }
   if(station===2)target.set(-5.68,.98,.90)
   if(station===6){target.set(3.10,.96,.75);dir.set(-.40,.37,1)}
   if(station===1||station===2)dir.set(-.15,.46,1)
   if(station===3||station===4)dir.set(.57,.42,1)
 }
 const review=detail&&station===0&&['infeed','return'].includes(new URLSearchParams(location.search).get('review'))
 if(review){
   target.set(-10.22,1.41,0)
   dir.set(-.2,.27,1)
 }
 const finalLoad=detail&&station===0&&lastSheet
 if(finalLoad){
   target.set(-10.96,.91,0)
   dir.set(-.12,.19,1)
 }
 const size=finalLoad?Math.max(3.95/ratio,2.7):review?Math.max(2.35/ratio,1.35):detail&&station===0?Math.max(6.25/ratio,4.1):brush?Math.max(2.65/ratio,1.72):processDust?Math.max(7.5/ratio,4.7):detail?Math.max((station===2||station===6?5.8:4.15)/ratio,station===6?4.15:3.25):Math.max(wide/ratio,high)
 O.target.copy(target);C.position.copy(target).addScaledVector(dir.normalize(),48);C.zoom=1;O.update()
 const offset=station<0?0:cachedW>720?size*ratio*.13:0
 // Make room for the view switch above the paired Mill II and brush pins.
 const lift=station>=0&&cachedW<=720?size*(dust?.19:.13):
   operator&&cachedW<=720&&cachedH<420?-size*22/cachedH:0
 Object.assign(C,{left:-size*ratio/2-offset,right:size*ratio/2-offset,top:size/2-lift,bottom:-size/2-lift})
 C.updateProjectionMatrix();busy=false;paint()
}
function paint(){
 if(!ready||busy||!S.clientWidth)return
 R.render(W,C)
 const tagsVisible=station===7&&mode!=='deploy'&&cachedW>720
 const placedTags=[]
 for(const {bag,el} of bagTags){
   el.hidden=!tagsVisible
   if(!tagsVisible)continue
   const pos=bag.localToWorld(V(0,.45,0)).project(C)
   const x=(pos.x+1)*cachedW/2,y=(1-pos.y)*cachedH/2
   el.hidden=x<55||x>cachedW-55||y<20||y>cachedH-20||
     placedTags.some(t=>Math.abs(t.x-x)<105&&Math.abs(t.y-y)<32)
   if(!el.hidden){
     placedTags.push({x,y})
     el.style.transform='translate('+x+'px,'+y+'px) translate(-50%,-50%)'
   }
 }
 if(tagLayer.hidden)return
 for(const [el,p]of labels){
   const v=p.clone();if(mode!=='deploy')v.z*=presentation.scale.z;v.project(C)
   el.style.left=(v.x+1)*cachedW/2+'px';el.style.top=(1-v.y)*cachedH/2+'px'
   el.hidden=Math.abs(v.x)>.98||Math.abs(v.y)>.98
 }
 if(mode!=='deploy'&&station<0){
   const placed=[]
   const gap=cachedW<=720?30:40
   const base=mode==='process'&&cachedW<=720&&cachedH<420?21:42
   for(const [el] of labels){
     if(el.hidden)continue
     const x=parseFloat(el.style.left),y=parseFloat(el.style.top)
     // The brush and second mill are only 377 mm apart along the line.
     let stem=mode==='process'&&view==='operator'&&el.textContent==='05'?base+gap:base
     while(placed.some(([a,b])=>Math.abs(a-x)<gap&&Math.abs(b-y+stem)<gap))stem+=gap
     el.style.setProperty('--stem',stem+'px')
     // Keep the longer leader behind the numbered targets it crosses.
     el.style.zIndex=String(labels.length-Math.round((stem-base)/gap))
     placed.push([x,y-stem])
   }
 }
}
export function deploy(t){
 busy=true
 sceneTime=t
 const done=t>=60.4
 tagLayer.hidden=!done
 area.visible=grid.visible=accessMarks.visible=done
 grid.material.opacity=.15
 const support=t>=57.7&&t<59.34
 fill.visible=t>=30.5&&t<59.34
 if(support&&cad[1].parent!==W)W.add(cad[1])
 if(!support&&cad[1].parent!==film.site)film.site.add(cad[1])
 film.seek(t)
 const airView=t>=55.55&&t<57.7
 film.site.visible=!airView&&!support
 cad[0].visible=false
 assembly.support.visible=airView
 resize()
 if(!manual)cameraShot(t)
 busy=false;paint()
}

// Glass, cells and backsheet travel together. Trim from the leading edge
// under each head. Rails use a separate parent for cross-belt discharge.
const sheet=group(),cells=group(),back=group(),rails=group()
sheet.add(cells,back)
box(sheet,0x8fb9c5,0,0,0,1.584,.009,.953)
box(cells,0x17385e,0,.006,0,1.567,.003,.94)
for(let i=-4;i<=4;i++)box(cells,0xbbcad1,i*.157,.008,0,.003,.001,.94)
for(let i=-2;i<=2;i++)box(cells,0xbbcad1,0,.008,i*.157,1.567,.001,.003)
box(back,0xe1e6ea,0,.009,0,1.567,.001,.94)
for(let i=0;i<4;i++){
 if(i>=2){box(rails,steel,0,0,0,1.584,frameHeight,.022);continue}
 const end=new T.Group(),side=i?1:-1
 rails.add(end)
 // A 12 mm web and a 1.5 mm lip, instead of a solid 23 mm rectangle.
 box(end,steel,side*.006,0,0,.012,frameHeight,.998)
 box(end,steel,-side*.0115,frameHeight/2-.00075,0,.023,.0015,.998)
}
// Two DC10 belt top runs, X -9810.5…-7370.5 mm. Keep the tread
// markings on the exposed margins so they remain visible under a panel.
const beltMarks=new T.InstancedMesh(new T.PlaneGeometry(.011,.048).rotateX(-Math.PI/2),
 new T.MeshBasicMaterial({color:0x91c7e9}),32)
beltMarks.frustumCulled=false
beltMarks.raycast=()=>{}
const markMatrix=new T.Matrix4()
function showBelt(p){
 beltMarks.visible=mode==='process'
 if(!beltMarks.visible)return
 const pitch=2.44/16,phase=measuringBeltTravel(p)%pitch
 for(let i=0;i<16;i++){
   const x=-9.8105+pitch*i+phase
   const width=Math.min(.011,2*Math.min(x+9.8105,-7.3705-x))
   for(let j=0;j<2;j++)beltMarks.setMatrixAt(2*i+j,markMatrix.makeScale(Math.max(.001,width/.011),1,1)
     .setPosition(x,beltTop+.0004,j?.533:-.533))
 }
 beltMarks.instanceMatrix.needsUpdate=true
}
const beam=box(presentation,0x00d393,0,0,0,.008,.423,.97)
beam.material=new T.MeshBasicMaterial({color:0x00b592,transparent:true,opacity:.34,depthWrite:false})
beam.castShadow=beam.receiveShadow=false
// Show only the two measurement paths sampled before the push, in CAD coordinates.
function laserPath(){
 const ray=new T.Mesh(new T.CylinderGeometry(.002,.002,1,10),new T.MeshBasicMaterial({color:0xff3535}))
 ray.visible=false
 presentation.add(ray)
 return ray
}
const frameRay=laserPath(),gapRay=laserPath(),heightRay=laserPath()
const inspection=box(presentation,0x00b592,1.453,1.30,0,.012,.01,.955)
inspection.material=new T.MeshBasicMaterial({color:0x00d4ad})
inspection.castShadow=inspection.receiveShadow=false
inspection.visible=false
frameRay.rotation.z=Math.PI/2
frameRay.rotateX(Math.atan2(.28,.96))
const beamRun=beamOrigin[0]-frameFront
frameRay.scale.y=beamRun/.96
frameRay.position.set(beamOrigin[0]-beamRun/2,beamOrigin[1],beamOrigin[2]+beamRun*.28/.96/2)
function trim(part,cut){
 part.visible=cut<1
 part.scale.x=Math.max(.00001,1-cut)
 part.position.x=-.7835*cut
}
export function processAt(progress){
 const s=poseAt(progress)
 animate(progress,s)
 showBelt(progress)
 if(mode==='process')assembly.flow(progress)
 const i=Math.min(6,Math.floor(progress))
 rails.visible=mode!=='deploy'&&station!==7
 const pallet=exchange(progress),delivery=infeedAt(progress,lastSheet)
 sheet.userData.outlet=progress>=6?6:undefined
 sheet.visible=rails.visible&&!pallet.returning
 const start=feedLift(progress,lastSheet),end=exitLift(progress)
 const bed=progress<.50?start+delivery.carried:progress>=6?end:mix(beltTop,1.289,ease(1.81,2,progress))
 const optical=mode==='process'&&station!==7
 heightRay.visible=optical&&progress>=4.22&&progress<6.47
 heightRay.position.set(2.70,(end+1.4872)/2,0)
 heightRay.scale.y=1.4872-end
 inspection.visible=optical&&Math.abs(s.x-1.453)<.8085
 const framed=1-ease(2.58,2.63,progress)
 const frameY=bed+.005+.013*framed+s.panelRise+.086*s.grip
 // Keep the laminate rigid on the jig. Underside +1.95 mm, top +6.55 mm.
 // Blend to the existing deframe drawing only during the transfer to S03.
 const seated=1-ease(1.82,1.97,progress)
 const thickness=.00460/.014
 sheet.scale.y=mix(1,thickness,seated)
 sheet.position.set(s.x+delivery.offset,frameY-(.018-.00195-.0045*thickness)*seated,progress>=6?pallet.z:delivery.z)
 film.trial(s.down,s.push)
 const sampling=mode==='process'&&station!==7&&progress>=.22&&progress<=.30
 frameRay.visible=optical&&((progress>=.20&&progress<=.30)||(!lastSheet&&progress>=index.stopAt&&progress<2.14))
 gapRay.visible=sampling
 if(sampling){
   const head=1.5925-dropStroke*s.down,surface=bed+.00655
   gapRay.position.set(-10.3895,(head+surface)/2,.25)
   gapRay.scale.y=head-surface
 }
 beam.visible=mode==='process'&&station!==7&&progress>1.37&&progress<1.65
 beam.position.set(-9.691+2.26*s.scan,1.562,0)
 trim(back,s.mills[0].cut)
 trim(cells,s.mills[1].cut)
 for(const [j,r] of s.rails.entries()){
   const rail=rails.children[j]
   const y=progress<2.25?frameY:1.393
   rail.position.set(r.x+delivery.offset,y+r.drop,r.z+delivery.z)
   rail.rotation.y=r.yaw
 }
 tagLayer.hidden=station>=0
 for(let j=0;j<labels.length;j++)labels[j][0].classList.toggle('current',progress>0&&i===j)
 paint()
}

export const manualCamera=()=>manual
