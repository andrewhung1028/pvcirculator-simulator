import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'

const paint=0xdbdee1,edge=0xcdd2d5
const mat=(color,metalness=.07,roughness=.59,props={})=>new T.MeshStandardMaterial({color,metalness,roughness,...props})
const shell=mat(paint), trim=mat(edge), metal=mat(0xa8b7c0,.47,.34),dark=mat(0x273241,.25),inner=mat(0x19212b,.14), steel=mat(0x78848e,.55)
const up=T.MathUtils.degToRad(85)
const v=(x,y,z)=>new T.Vector3(x,y,z)
export function panelData(p,i,j){
 if(i===4||j!==3)return p
 // Replace just the outward planes. Keep the STEP hinges, door edges and backs.
 const vertices=[],origin=i<2?-8.3:0,opened=!(i%2)
 for(let a=0;a<p.length;a+=9){
  let x=[],d=[]
  for(let n=a;n<a+9;n+=3){
   x.push(p[n])
   const z=Math.abs(p[n+2]-origin)
   d.push(opened?(p[n+1]-2.881)*Math.sin(up)+(z-1.207)*Math.cos(up):z-1.217)
  }
  if(Math.max(...x)-Math.min(...x)>2&&d.every(t=>Math.abs(t)<.001))continue
  for(let n=a;n<a+9;n++)vertices.push(p[n])
 }
 return new Float32Array(vertices)
}
function extrudeFace(g,w,h,depth,radius){
 const q=new T.Shape()
 q.moveTo(-w/2,-h/2);q.lineTo(w/2,-h/2);q.lineTo(w/2,h/2);q.lineTo(-w/2,h/2);q.closePath()
 const hole=new T.Path(),dy=.013
 hole.moveTo(radius,-dy);hole.absarc(0,-dy,radius,0,Math.PI,true);hole.lineTo(-radius,dy)
 hole.absarc(0,dy,radius,Math.PI,0,true);hole.closePath();q.holes.push(hole)
 return new T.ExtrudeGeometry(q,{depth,curveSegments:9,bevelThickness:.002,bevelSize:.0018,bevelSegments:2})
}
function fasten(group,geo,material,x,y,z,ry=0,rx=0){
 const m=new T.Mesh(geo,material);m.position.set(x,y,z);m.rotation.order='YXZ';m.rotation.y=ry;m.rotation.x=rx;group.add(m);m.castShadow=m.receiveShadow=true;return m
}
function block(g,c,x,y,z,a,b,d,r=0){
 return fasten(g,r?new RoundedBoxGeometry(a,b,d,1,r):new T.BoxGeometry(a,b,d),c,x,y,z)
}
function stamp(g,label,x,y,z,w,h,column=false){
 const el=document.createElement('canvas'),ctx=el.getContext('2d')
 el.width=column?80:512;el.height=column?814:180
 ctx.fillStyle='#182534';ctx.textAlign='center';ctx.textBaseline='middle'
 ctx.font=column?'bold 68px Arial':'bold 71px Arial'
 if(column)label.split('').forEach((c,i)=>ctx.fillText(c,40,i*92+44,55))
 else label.split('|').forEach((c,i)=>ctx.fillText(c,256,i*83+50,460))
 const tx=new T.CanvasTexture(el);tx.anisotropy=8;tx.colorSpace=T.SRGBColorSpace
 const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:tx,transparent:true,depthWrite:false}))
 m.position.set(x,y,z);g.add(m)
}
function stencil(g,w,main,sign){
 const pitch=(w-.086)/Math.round((w-.086)/.28)
 const rib=n=>sign*(w/2-.043-pitch*n)
 stamp(g,'MOBILE',rib(2),-.964,.0015,.099,1.04,true)
 stamp(g,main?'40FT':'20FT',rib(1),-.964,.0015,.099,1.04,true)
 for(const x of [rib(2),rib(6)]){
  block(g,trim,x,-.213,.009,.073,.215,.018,.004)
  block(g,metal,x,-.212,.02,.056,.146,.023,.004)
  for(let i=0;i<4;i++)block(g,dark,x,-.259+i*.01,.032,.045,.004,.003)
  for(let k of [-1,1])for(const s of [-1,1])block(g,steel,x+.023*k,-.213+.09*s,.02,.01,.01,.006)
 }
}
function skin(g,w,signedX,sign,logo){
 const border=.043, count=Math.round((w-2*border)/.28),pitch=(w-2*border)/count
 const pos=[],uv=[],colors=[],outline=[],u0=-w/2+border
 const push=(x,d,a)=>outline.push([x,d,a])
 push(-w/2,0,1)
 for(let i=0;i<count;i++){
  const x=u0+i*pitch
  for(const [u,d,a]of [[0,0,1],[.165,0,1],[.19,-.002,.99],[.32,-.034,.91],[.345,-.036,.89],[.655,-.036,.89],[.68,-.034,.91],[.81,-.002,.99],[.835,0,1]])push(x+pitch*u,d,a)
 }
 push(w/2,0,1)
 const bottom=-2.712,top=0
 const point=([x,z,c],y)=>{pos.push(x,y,z);colors.push(c,c,c);uv.push((x*sign+signedX)/1.98+.5,(y+1.05)/.217+.5)}
 for(let i=1;i<outline.length;i++){
  const a=outline[i-1],b=outline[i]
  point(a,bottom);point(b,bottom);point(a,top);point(b,bottom);point(b,top);point(a,top)
 }
 const geom=new T.BufferGeometry()
 for(const [key,arr,n] of [['position',pos,3],['uv',uv,2],['color',colors,3]])geom.setAttribute(key,new T.Float32BufferAttribute(arr,n))
 geom.computeVertexNormals()
 fasten(g,geom,mat(paint,.075,.57,{vertexColors:true}),0,0,0)
 block(g,shell,0,-1.356,-.041,w,2.712,.008,.002)
 for(const s of [-1,1])block(g,trim,s*(w/2-.005),-1.356,-.02,.01,2.712,.044)
 if(logo){
  const ink=new T.MeshBasicMaterial({map:logo,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-3})
  ink.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>', 'if (any(greaterThan(abs(vMapUv - 0.5),vec2(0.499)))) discard;\n#include <map_fragment>')}
  const label=new T.Mesh(geom,ink)
  g.add(label)
 }
 block(g,trim,0,-.037,.002,w,.074,.012,.002)
 block(g,trim,0,-2.675,.002,w,.07,.013,.002)
 for(const s of [-1,1]){
  block(g,trim,s*(w/2-.018),-1.356,.001,.035,2.712,.011,.001)
  block(g,dark,s*(w/2-.002),-1.356,.004,.004,2.712,.004)
 }
}
function corners(g,xmin,xmax,z){
 for(const s of [-1,1])for(const t of [-1,1]){
  const end=s>0?xmax:xmin
  const x=end-s*.089,side=z+t*1.219
  for(const y of [.059,2.837]){
   for(const b of [true,false]){
    const w=b?.179:.162
    const plate=new T.Group();g.add(plate)
    plate.position.set(b?x:end,y,b?side:z+t*1.138)
    plate.rotation.y=b?(t>0?0:Math.PI):s*Math.PI/2
    block(plate,inner,0,0,.002,w-.006,.114,.003)
    fasten(plate,extrudeFace(plate,w,.115,.008,.025),shell,0,0,.004)
   }
  }
 }
}
function combine(g){
 g.updateMatrixWorld(true)
 const byMat=new Map()
 g.traverse(o=>{
  if(!o.isMesh||o.material.map)return
  const a=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone()
  a.applyMatrix4(o.matrixWorld)
  if(!byMat.has(o.material))byMat.set(o.material,[])
  byMat.get(o.material).push(a)
 })
 const obj=new T.Group()
 for(const [m,geos]of byMat)fasten(obj,mergeGeometries(geos),m,0,0,0)
 return obj
}
export function finish(g,i,logo){
 const isMain=i>=2,closed=!!(i%2),z=isMain?0:-8.3
 const panels=isMain?[[-9.9655,-7.2155],[-7.2055,-4.4255],[-4.4155,-.5505],[-.5405,2.0225]]:[[-2.3985,.9835],[.9935,3.4555]]
 const xmin=isMain?-10.0675:-2.5005,xmax=isMain?2.1245:3.5575,cx=(xmin+xmax)/2,l=xmax-xmin
 const fixed=new T.Group(),exterior=new T.Group()
 for(const sign of [-1,1]){
  if(isMain||sign<0)panels.forEach(([a,b],index)=>{
   const p=new T.Group(),x=(a+b)*.5
   p.position.set(x,closed?2.834:2.881,z+sign*(closed?1.217:1.207))
   p.rotation.order='YXZ';p.rotation.y=sign<0?Math.PI:0;p.rotation.x=closed?0:-up
   skin(p,b-a,0,sign,closed&&index===0?logo:null)
   if(index===panels.length-1)stencil(p,b-a,isMain,sign)
   exterior.add(p)
  })
  const side=z+sign*1.219
  block(fixed,shell,cx,2.844,side,l-.354,.1,.024,.004)
  block(fixed,shell,cx,.077,side,l-.354,.148,.026,.003)
  for(let s of [-1,1]){
   block(fixed,shell,s<0?xmin+.056:xmax-.056,1.448,side,.11,2.664,.02,.003)
   const pole=s<0?xmin:xmax
   block(fixed,shell,pole,1.448,z+sign*1.164,.015,2.665,.109,.004)
   const x=cx+s*.998
   block(fixed,steel,x,.065,side+sign*.014,.385,.127,.006,.005)
   block(fixed,inner,x,.063,side+sign*.018,.352,.103,.008,.004)
   block(fixed,dark,x,.017,side+sign*.023,.335,.01,.012)
  }
  const x=sign<0?xmin:xmax
  block(fixed,trim,x,2.836,z,.028,.112,2.12,.003)
  block(fixed,trim,x,.075,z,.028,.143,2.12,.003)
  if(!isMain){
   for(let n=0;n<8;n++)block(fixed,shell,x+sign*.005,1.51,z+(n-3.5)*.26,.035,2.59,.124,.008)
   if(sign===1){
    block(fixed,dark,x+.036,2.045,z,.028,.82,1.63)
    for(let n=0;n<14;n++)block(fixed,trim,x+.057,1.689+n*.055,z,.043,.04,1.58).rotation.z=.3
   }
  }
 }
 for(let a=xmin+.34;a<xmax-.3;a+=.33)block(fixed,trim,a,2.9,z,.13,.022,2.122,.01)
 corners(fixed,xmin,xmax,z)
 const fittings=combine(fixed)
 fittings.userData.idx=2
 g.add(fittings)
 exterior.userData.idx=3
 g.add(exterior)
}
