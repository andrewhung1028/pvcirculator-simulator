import * as T from 'three'
import {outlets} from './layout.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
// Illustrative mill table suction and blower discharge. Dust collection is separate.
export function processAir(line){
 const metal=new T.MeshStandardMaterial({color:0xbac9d3,metalness:.44,roughness:.31})
 const ink=new T.MeshStandardMaterial({color:0x20374b}),cyan=new T.MeshStandardMaterial({color:0x159ec4})
 const V=(x,y,z)=>new T.Vector3(x,y,z)
 const add=(g,geo,mat,x,y,z)=>{
    const a=new T.Mesh(geo,mat);g.add(a);a.position.set(x,y,z);a.castShadow=a.receiveShadow=true;return a
 }
 const box=(g,mat,x,y,z,w,h,d)=>add(g,new T.BoxGeometry(w,h,d),mat,x,y,z)
 const blower=new T.Group(),extract=new T.Group()
 blower.name='Mill 2 · DG400-36 table vacuum and S07B air knife'
 extract.name='Main · extraction hoods only'
 // Local plan follows the engineering sheet. -Z is the operator side.
 blower.scale.z=-.832
 line.add(blower,extract)
 const blue=new T.MeshStandardMaterial({color:0x135ca2,metalness:.27,roughness:.38})
 const rim=new T.MeshStandardMaterial({color:0x3181c1,metalness:.27,roughness:.41})
 const suction=new T.MeshStandardMaterial({color:0xcf8536,metalness:.21,roughness:.48})
 const cyl=(mat,x,y,z,r,h,axis='z',n=24)=>{
   const m=add(blower,new T.CylinderGeometry(r,r,h,n),mat,x,y,z)
   if(axis==='z')m.rotation.x=Math.PI/2
   if(axis==='x')m.rotation.z=Math.PI/2
   return m
 }
 function tube(mat,r,points){
   const path=new T.CatmullRomCurve3(points.map(p=>V(...p)))
   add(blower,new T.TubeGeometry(path,points.length*8,r,16),mat,0,0,0)
 }
 // Ring casing and directly coupled finned motor, seen from the operator side.
 const X=.90,Y=.535,Z=.719
 box(blower,ink,X,.239,.502,.458,.045,.626)
 for(const s of [-1,1]){
   for(const z of [.25,.755])box(blower,ink,X+s*.178,.20325,z,.074,.0265,.084)
   box(blower,blue,X+s*.122,.308,Z,.068,.126,.142)
   box(blower,metal,X+s*.122,.27,Z,.125,.022,.17)
   for(const k of [-1,1])cyl(ink,X+s*.166,.286,Z+.058*k,.012,.012,'y',6)
 }
 cyl(blue,X,Y,.409,.141,.458)
 for(let j=0;j<20;j++){
   const a=j*Math.PI/10
   box(blower,rim,X+.144*Math.sin(a),Y+.144*Math.cos(a),.407,.012,.022,.357).rotation.z=-a
 }
 cyl(ink,X,Y,.171,.139,.049)
 cyl(blue,X,Y,Z-.013,.219,.105,'z',64)
 add(blower,new T.TorusGeometry(.18,.058,16,64),blue,X,Y,Z+.018)
 add(blower,new T.TorusGeometry(.179,.009,8,64),rim,X,Y,Z+.075)
 cyl(ink,X,Y,Z+.039,.125,.02)
 cyl(blue,X,Y,Z+.061,.112,.039,'z',48)
 for(let j=0;j<32;j++){
   const a=j*Math.PI/16
   const radial=(r,fn)=>fn(X+r*Math.sin(a),Y+r*Math.cos(a))
   radial(.179,(x,y)=>box(blower,rim,x,y,Z+.062,.009,.112,.025).rotation.z=-a)
   if(j%2===0)radial(.106,(x,y)=>cyl(metal,x,y,Z+.085,.008,.015,'z',6))
 }
 cyl(rim,X,Y,Z+.083,.068,.014,'z',48)
 cyl(ink,X,Y,Z+.093,.061,.009,'z',48)
 // The vacuum manifold terminates against the underside of the second table.
 box(blower,metal,.381,.777,.561,.406,.096,.598)
 box(blower,ink,.381,.777,.863,.38,.073,.007)
 for(let i=-5;i<=5;i++)for(const y of [.762,.792])cyl(metal,.381+i*.031,y,.868,.008,.004,'z',10)
 cyl(metal,.363,.719,.719,.073,.02,'y')
 tube(suction,.046,[[.363,.718,.719],[.363,.579,.719],[.374,.507,.719],[.431,.465,.719],[.532,.463,.719],[.69,.463,.719]])
 for(const s of [-1,1]){
   cyl(blue,X+s*.219,.463,Z,.061,.128,'x')
   cyl(metal,X+s*.28,.463,Z,.073,.018,'x')
 }
 cyl(cyan,1.346,.463,Z,.049,.329,'x')
 box(blower,cyan,.89,1.663,0,.148,.125,1.453)
 box(blower,metal,.89,1.730,0,.16,.011,1.48)
 box(blower,ink,.812,1.617,0,.01,.022,1.427)
 // Two 48 mm branches pass outside the bed and the front rail before
 // returning above the brush, either side of the metal extraction fitting.
 for(let j=0;j<2;j++){
   const x=1.244+j*.226,z=.483-j*.966
   cyl(metal,x,.463,.765,.039,.043)
   tube(cyan,.024,[[x,.463,.772],[x,.463,.94],[x,.496,1.027],[x,.596,1.063],
     [x,.83,1.063],[x,1.35,1.063],[x,1.735,1.063],[x,1.84,1.038],
     [x,1.891,.956],[x,1.891,z+.111],[x-.026,1.891,z+.03],[x-.115,1.891,z],
     [.99,1.891,z],[.915,1.863,z],[.89,1.794,z],[.89,1.733,z]])
   for(const y of [.737,1.282,1.612])cyl(metal,x,y,1.063,.028,.022,'y')
   cyl(metal,.89,1.75,z,.033,.042,'y')
 }
 // Batch the fixed geometry by finish.
 for(const mat of [blue,rim,metal,ink,suction,cyan]){
   const gs=[]
   for(const m of [...blower.children])if(m.material===mat){
     m.updateMatrix()
     const g=m.geometry.index?m.geometry.toNonIndexed():m.geometry.clone()
     gs.push(g.applyMatrix4(m.matrix))
     blower.remove(m);m.geometry.dispose()
   }
   add(blower,mergeGeometries(gs),mat,0,0,0)
   for(const g of gs)g.dispose()
 }
 if(typeof document!=='undefined'){
   const canvas=document.createElement('canvas')
   canvas.width=512;canvas.height=128
   const ctx=canvas.getContext('2d')
   ctx.fillStyle='#ffffff';ctx.font='bold 85px Arial, sans-serif'
   ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText('DG400-36',256,68,484)
   const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace
   add(blower,new T.PlaneGeometry(.111,.028),new T.MeshBasicMaterial({map,transparent:true,depthWrite:false}),X,Y,.818).scale.x=-1
 }
 box(extract,metal,1.21,1.65,0,.245,.10,1.535)
 add(extract,new T.CylinderGeometry(.059,.106,.165,30),metal,1.251,1.777,-.30)
 for(const x of outlets){
   box(extract,metal,x,2.16,.427,.334,.098,1.22)
   box(extract,ink,x,2.303,.425,.283,.211,.246)
   add(extract,new T.CylinderGeometry(.112,.112,.075,40),metal,x,2.40,.30).rotation.x=Math.PI/2
   add(extract,new T.CylinderGeometry(.10,.10,.008,40),ink,x,2.40,.259).rotation.x=Math.PI/2
 }
}
