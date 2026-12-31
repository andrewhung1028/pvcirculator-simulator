import {modelData} from './assets.js'
import {loadFine} from './detail4.js'
import {pusherPhase} from './timing.js'
import {enclosure} from './enclosure.js'
import {access} from './access.js'
import {processAir} from './independent.js'
import {loadJoint} from './quick.js'
import {centre,collectionX,wallZ} from './layout.js'
import {deployment} from './site.js'
import {ease,mix} from './lift.js'
import {panelData,finish} from './skin.js'
import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js'
import * as T from 'three';
import {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js';
const $=s=>document.querySelector(s),S=$('#mobile-stage'),R=new T.WebGLRenderer({canvas:S.querySelector('canvas'),alpha:true,antialias:true}),W=new T.Scene(),C=new T.OrthographicCamera(-10,10,6,-6,.1,140),O=new OrbitControls(C,R.domElement),V=(...args)=>new T.Vector3(...args);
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
const internal=group(),outside=group(),area=group(),roll=new T.CylinderGeometry(.047,.047,1.8,12)
const workingParts=new T.Group()
internal.add(workingParts)
const fill=new T.DirectionalLight(0xfafcff,.98)
fill.position.set(5,7,-12);fill.visible=false;W.add(fill)
let panels,view='orbit',station=-1,manual=false,cachedW=0,cachedH=0,busy=false
const phone=matchMedia('(max-width:780px)')
function unit(x0,w,c){
 const X=x0+w/2
 box(workingParts,steel,X,.95,0,w-.03,.25,1.88)
 for(let side of [-1,1]){
  for(let x of [x0+.07,X,x0+w-.07])box(workingParts,c,x,1.3,side*.93,.07,2.25,.07)
  for(let y of [.27,1.1,2.34]){
   // Clearance for the two mill outlets and the lower brush connection.
   const rail=side<0&&y>2&&x0>-4.5?(x0<-2?2.2:2.01):y
   box(workingParts,c,X,rail,side*.93,w,.078,.065)
  }
  for(let x of [x0+.07,x0+w-.07])box(workingParts,c,x,2.34,0,.08,.08,1.94)
 }
 for(let x=x0+.11;x<x0+w-.06;x+=.2){const m=mesh(workingParts,roll,pale);m.position.set(x,1.12,0);m.rotation.x=Math.PI/2}
}
unit(-9.97,2.76,green);unit(-7.2,2.79,0xb5954a);unit(-4.4,3.21,steel);unit(-1.18,3.2,steel)
for(let x of [-2.55,-.12]){box(workingParts,blue,x,1.32,0,.58,2.26,1.99);for(let side of [-1,1]){box(workingParts,navy,x,1.41,side*1.004,.42,1.12,.04);box(workingParts,0xa3cbda,x,1.56,side*1.032,.31,.41,.02);box(workingParts,yellow,x,2.25,side*1.006,.58,.06,.03)}}
for(let x of [-8.86,-8.51,-6.55,-5.05]){box(workingParts,steel,x,2.05,0,.12,.12,1.83);for(let z of [-.58,.58])box(workingParts,navy,x,1.81,z,.08,.45,.08)}
for(let x of [-5.85])box(workingParts,0xaeb6bb,x,.56,0,1.35,.66,1.72)
box(workingParts,yellow,1.06,1.38,0,.5,.44,1.9)
workingParts.scale.set(.994,.912,.856)
workingParts.position.set(-.022,.022,0)
processAir(internal)
for(let x of [-11.15,3.2]){box(outside,navy,x,.04,0,2,.08,1.2);box(outside,steel,x,.59,0,2,.095,1.2);for(let s of [-1,1])for(let z of [-.48,.48])box(outside,steel,x,.313,z,1.66,.06,.07).rotation.z=s*.31}
for(let [x,z,w,d] of [[-3.972,3.951,17.8,.034],[-3.972,-centre-3.951,17.8,.034],[-12.872,-centre/2,.034,13.1],[4.928,-centre/2,.034,13.1]])box(area,navy,x,.001,z,w,.012,d)
const accessMarks=access(T);W.add(accessMarks);accessMarks.visible=false
const tailLine=new T.LineDashedMaterial({color:0xb1800a,dashSize:.21,gapSize:.135})
const alignment=new T.Line(new T.BufferGeometry().setFromPoints([V(2.125,.025,-10),V(2.125,.025,2.87)]),tailLine)
alignment.computeLineDistances();area.add(alignment)
let cad=[],mode='deploy',ready=false,film,labels=[],sceneTime=0
function decode(t){return Uint8Array.from(atob(t),c=>c.charCodeAt(0))}
export async function init(onOrbit,onSelect){
 const [raw]=await Promise.all([modelData('shell'),loadJoint(),loadFine(W)])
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
 panels=enclosure(logo)
 internal.add(panels)
 film=deployment(W,cad,internal)

 O.addEventListener('start',()=>{if(!busy){manual=true;onOrbit()}})
 O.addEventListener('change',paint)
 new ResizeObserver(()=>{if(S.clientWidth&&S.clientHeight&&(S.clientWidth!==cachedW||S.clientHeight!==cachedH))fit()}).observe(S)
 S.addEventListener('dblclick',e=>{
   if(mode==='deploy'||e.target!==R.domElement)return
   const rect=S.getBoundingClientRect(),ray=new T.Raycaster()
   ray.setFromCamera({x:2*(e.clientX-rect.left)/rect.width-1,y:1-2*(e.clientY-rect.top)/rect.height},C)
   const hits=[]
   for(const root of [internal,outside,cad[0],cad[2]])root.traverseVisible(m=>{if(m.isMesh)hits.push(m)})
   const hit=ray.intersectObjects(hits,false)[0]
   if(hit)onSelect(hit.point.z < -2.5?7:nearest(hit.point.x))
 })
 ready=true
}

const xs=[-11.15,-8.59,-5.82,-2.55,-.12,1.06,3.2]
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
 mode=next;pick=onSelect;sheet.visible=false
 const deploy=mode==='deploy'
 C.near=.1;C.far=140;manual=false;station=-1
 film.site.add(cad[1])
 film.site.visible=deploy
 if(deploy)cad[3].add(internal)
 else {W.add(internal);film.setArms(61)}
 internal.visible=outside.visible=fill.visible=!deploy
 panels.visible=mode!=='process'
 area.visible=grid.visible=accessMarks.visible=false
 for(const n of [0,2,4]){
   const g=cad[n]
   g.visible=!deploy&&n!==4
   g.children.forEach(m=>m.visible=![2,3,4,5,6].includes(m.userData.idx))
 }
 cad[0].children[0].visible=mode==='rendered'
 labels=[];tagLayer.replaceChildren()
 if(deploy){
   mark('17.8 m',-3.97,.01,3.95);mark('13.1 m',-12.86,.01,-5.23)
   mark('40 ft · Processing',-5.19,3,.12);mark('20 ft · Collection',collectionX,3,-centre)
   mark('2.74 m',-2.76,.01,-centre/2)
 }else{
   xs.forEach((x,i)=>mark(document.querySelectorAll('#stations button')[i].getAttribute('aria-label'),x,i===0||i===6?.75:i===5?1.8:2.48,0,i))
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
 [35.52,-3.52,1.23,-1.55,28,11,21.1,9.1],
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
  [0,-12.28+1.64*track+.30*zoom,1.10+.28*zoom-.021*trial,0,-49+19*zoom-7*trial,8+5*zoom+3*trial,5.08-2.79*zoom-1.01*trial,2.94-1.62*zoom-.39*trial]:
  fastener?[0,1.3195,2.622,wallZ+.050,74,12,.665,.419]:close?[0,.1655,2.409,wallZ+.168-.051*phase,79-11*phase,2,.70-.124*phase,.42-.055*phase]:
  lines?[0,-3.262,.521,wallZ+.101,15+11*ease(51.7,55.55,t),13,.975,.621]:
  bagAccess?[0,-.91,1.44,-centre-.76,177-8*ease(57.7,59.34,t),2.2,6.92,3.62]:
  compressor?[0,-3.14,1.14,-centre+.081,-134+11*ease(55.55,57.7,t),17,2.46,2.62]:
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
   cad[0].visible=station===7||station<0&&['top','orbit'].includes(view)
   internal.visible=outside.visible=cad[2].visible=station!==7
 }
 const ratio=cachedW/cachedH
 const dir={operator:V(.18,.20,-1),service:V(-.18,.20,1),top:V(0,1,.016),front:V(0,.015,1),orbit:V(-.34,.62,1)}[view]||V(-.34,.62,1)
 const site=mode==='deploy'
 const dust=station===7
 const target=station>=0?(dust?V(collectionX,1.35,-centre):V(xs[station],1.2,0)):V(-3.97,1.23,site||view==='orbit'||view==='top'?-centre/2:0)
 if(station>=0&&view!=='service')dir.set(.18,.17,-1)
 if(dust)dir.set(.22,.22,-1)
 const wide=site?23:station<0?(view==='orbit'?21.1:19.4):dust?9.7:5.3
 const high=site?19:station>=0?5.3:view==='top'?14.5:view==='orbit'?11.4:5.6
 const size=Math.max(wide/ratio,high)
 O.target.copy(target);C.position.copy(target).addScaledVector(dir.normalize(),48);C.zoom=1;O.update()
 const offset=station<0?0:cachedW>720?size*ratio*.13:0
 const lift=station>=0&&cachedW<=720?size*.13:0
 Object.assign(C,{left:-size*ratio/2-offset,right:size*ratio/2-offset,top:size/2-lift,bottom:-size/2-lift})
 C.updateProjectionMatrix();busy=false;paint()
}
function paint(){
 if(!ready||busy||!S.clientWidth)return
 R.render(W,C)
 if(tagLayer.hidden)return
 for(const [el,p]of labels){
   const v=p.clone().project(C)
   el.style.left=(v.x+1)*cachedW/2+'px';el.style.top=(1-v.y)*cachedH/2+'px'
   el.hidden=Math.abs(v.x)>.98||Math.abs(v.y)>.98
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
 fill.visible=t>=55.55&&t<59.34
 if(support&&cad[1].parent!==W)W.add(cad[1])
 if(!support&&cad[1].parent!==film.site)film.site.add(cad[1])
 film.seek(t)
 const airView=t>=55.55&&t<57.7
 film.site.visible=!airView&&!support
 cad[0].visible=airView
 if(airView)cad[0].children[0].visible=false
 resize()
 if(!manual)cameraShot(t)
 busy=false;paint()
}

// Illustrative panel travel, independent of fixed-line PLC recipes.
const sheet=group()
box(sheet,0x8fb9c5,0,0,0,1.72,.018,1.04)
const layer=group();sheet.add(layer)
box(layer,0x17385e,0,.014,0,1.70,.009,1.02)
for(let i=-4;i<=4;i++)box(layer,0xbbcad1,i*.17,.020,0,.003,.002,1.01)
for(let i=-2;i<=2;i++)box(layer,0xbbcad1,0,.020,i*.17,1.7,.002,.003)
const frame=group();sheet.add(frame)
for(const d of [-1,1]){
 box(frame,steel,0,0,d*.531,1.76,.05,.022)
 box(frame,steel,d*.871,0,0,.022,.05,1.04)
}
export function processAt(progress){
 const i=Math.min(6,Math.floor(progress)),f=progress-i
 sheet.visible=mode!=='deploy'&&progress>0&&station!==7
 const x=mix(xs[i],xs[i+1]??xs[i],ease(.25,1,f))
 sheet.position.set(x,1.095-.43*(1-ease(0,.25,progress)+ease(6.25,7,progress)),0)
 frame.visible=progress<2.25;layer.visible=progress<4.25
 tagLayer.hidden=station>=0
 for(let j=0;j<labels.length;j++)labels[j][0].classList.toggle('current',progress>0&&i===j)
 paint()
}
