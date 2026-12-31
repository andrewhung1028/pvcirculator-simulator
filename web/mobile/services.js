import {receiver} from './receiver.js'
import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {compressor} from './compressor.js'
import {dx,dz,wallZ,centre} from './layout.js'
import {mix,ease} from './lift.js'
const V=(...a)=>new T.Vector3(...a)
const pi=Math.PI,X=-3.254
const shade=(c,m=.12,r=.48)=>new T.MeshStandardMaterial({color:c,metalness:m,roughness:r})
const light=shade(0xe6eaee),navy=shade(0x1e354e),black=shade(0x182732),
  metal=shade(0xb4c2ca,.51,.27),brass=shade(0xd4ac5e,.57,.29),
  gold=shade(0xf5c628),sky=shade(0x1d85d9),green=shade(0x119683)
function piece(g,a,m,x=0,y=0,z=0){
 const o=new T.Mesh(a,m);o.castShadow=o.receiveShadow=true;o.position.set(x,y,z);g.add(o);return o
}
function block(g,m,x,y,z,w,h,d,r=0){
 return piece(g,r?new RoundedBoxGeometry(w,h,d,1,r):new T.BoxGeometry(w,h,d),m,x,y,z)
}
function round(g,m,x,y,z,r,h,s=32){
 const a=piece(g,new T.CylinderGeometry(r,r,h,s),m,x,y,z);a.rotation.x=pi/2;return a
}
function line(g,m,pts,r){
 return piece(g,new T.TubeGeometry(new T.CatmullRomCurve3(pts),52,r,12,false),m)
}
function group(g,id){const obj=new T.Group();g.add(obj);obj.name=id;return obj}
function label(g,str,x,y,z,w,h){
 const el=document.createElement('canvas');el.width=512;el.height=120
 const c=el.getContext('2d');c.fillStyle='#192d42';c.fillRect(0,0,512,120)
 c.textAlign='center';c.textBaseline='middle';c.font='bold 69px Arial'
 c.fillStyle='#fff';c.fillText(str,256,62,456)
 const tex=new T.CanvasTexture(el);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=6
 const tag=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:tex}))
 tag.position.set(x,y,z);g.add(tag)
}
function cabinet(internal){
 const g=group(internal,'PV Circulator · integrated controls')
 // Built into the processing bed. All line controls are integrated in the main unit.
 for(const x of [-3.72,-2.83]){
   block(g,navy,x,.535,0,.873,.526,1.701,.02)
   for(const s of [-1]){
     const door=group(g,'Integrated panel')
     door.position.set(x,.532,.851*s);door.rotation.y=s>0?0:pi
     block(door,light,0,0,.006,.842,.496,.018,.007)
     block(door,navy,.349,.018,.028,.022,.13,.022,.005)
     for(let j=0;j<5;j++)block(door,metal,-.264,-.147+j*.016,.018,.193,.008,.008)
     block(door,navy,-.20,.103,.019,.26,.046,.008)
     for(let j=0;j<3;j++)round(door,[green,gold,navy][j],.12+.051*j,.098,.023,.012,.014)
   }
 }
}
// Rectangular modular coupling. Two isolated inserts, a common latch, and
// separate strain reliefs for the two leads. Layout is illustrative only.
function socket(g){
 block(g,navy,0,0,.019,.209,.124,.036,.008)
 block(g,metal,0,0,.041,.198,.113,.035,.008)
 block(g,black,0,0,.061,.181,.096,.011,.005)
 for(const [x,w,m] of [[-.033,.102,black],[.054,.053,sky]]){
   block(g,m,x,0,.065,w,.075,.011,.003)
   block(g,navy,x,0,.071,w-.008,.060,.006,.003)
 }
 for(const i of [-1,1])for(const j of [-1,1]){
   round(g,metal,-.034+i*.023,j*.015,.075,.009,.004)
   round(g,black,-.034+i*.023,j*.015,.077,.006,.004)
 }
 block(g,metal,.054,0,.075,.034,.029,.005)
 block(g,black,.054,0,.079,.026,.019,.005)
}
function powerPlug(g){
 block(g,black,0,0,-.057,.187,.106,.012,.005)
 block(g,metal,0,0,-.009,.197,.113,.087,.011)
 block(g,navy,0,0,.042,.187,.107,.024,.006)
 block(g,navy,0,0,.064,.167,.096,.033,.008)
 for(const s of [-1,1]) {
   block(g,metal,s*.098,0,.002,.012,.092,.028,.005)
   piece(g,new T.CylinderGeometry(.011,.011,.029,24),metal,s*.108,0,-.004).rotation.z=pi/2
   for(let i=0;i<3;i++)block(g,metal,s*.09,.026*i-.026,.046,.011,.009,.018,.003)
 }
 for(const [x,r,coat] of [[-.038,.0155,black],[.046,.008,sky]]){
   round(g,metal,x,0,.084,r+.014,.021,8)
   round(g,coat,x,0,.109,r+.009,.035)
   for(let j=0;j<4;j++)round(g,coat,x,0,.131+j*.009,r+.008-j*.0015,.005)
 }
}
function latch(g){
 const h=group(g,'Power and Ethernet · common locking bail')
 h.position.z=.031
 for(const s of [-1,1]){
    block(h,navy,.117*s,0,.057,.013,.023,.119,.005)
    const pivot=piece(h,new T.CylinderGeometry(.015,.015,.038,24),navy,.113*s,0,0)
    pivot.rotation.z=pi/2
    piece(h,new T.CylinderGeometry(.009,.009,.041,8),metal,.113*s,0,0).rotation.z=pi/2
    block(h,gold,s*.117,.04,.108,.014,.098,.021,.006)
 }
 block(h,gold,0,.086,.108,.246,.022,.029,.008)
 block(h,black,0,.087,.108,.127,.023,.031,.006)
 for(let j=-4;j<=4;j++)block(h,navy,.012*j,.087,.124,.004,.018,.004)
 return h
}
function airJack(g){
 round(g,navy,0,0,.019,.049,.026)
 round(g,brass,0,0,.046,.032,.05,8)
 round(g,metal,0,0,.078,.035,.029)
 for(let j=0;j<3;j++)round(g,green,0,0,.070+j*.006,.036,.003)
 round(g,black,0,0,.093,.023,.003)
}
function airPlug(g){
 round(g,metal,0,0,-.038,.019,.056)
 round(g,brass,0,0,.004,.028,.047,8)
 round(g,green,0,0,.044,.022,.042)
 for(let j=0;j<4;j++)round(g,black,0,0,.048+.008*j,.02-j*.001,.004)
}
function connections(root,dust,machine){
 const tray=group(root,'Service bridge · two quick connections')
 const jobs=[]
 for(const air of [true,false]){
   const name=air?'AIR OUT':'POWER + ETHERNET', x=X+(air?-.232:.092),y=.588
   const w=air?.197:.342, face=group(dust,name+' · support port')
   face.position.set(x-dx,y,wallZ-dz+.008)
   block(face,metal,0,.036,0,w,.338,.016,.01)
   label(face,name,0,.175,.009,air?.134:.258,.038)
   for(const i of [-1,1])for(const j of [-1,1])round(face,navy,(w/2-.016)*i,.036+.150*j,.010,.006,.007,6)
   const feed=group(machine,name+' · main connection')
   feed.position.set(x,y,-.974);feed.rotation.y=pi
   const buildSocket=air?airJack:socket, buildPlug=air?airPlug:powerPlug
   buildSocket(face);buildSocket(feed)
   const plug=group(tray,name+' · support plug'),fixed=group(tray,name+' · machine plug')
   buildPlug(plug);buildPlug(fixed)
   fixed.position.set(x,y,-1.105);fixed.rotation.y=pi
   const rearBail=air?null:latch(feed), bail=air?null:latch(face)
   if(rearBail)rearBail.rotation.z=pi
   // Flip the cable entries for the opposing side to prevent crossed leads.
   if(!air){fixed.rotation.z=pi;feed.rotation.z=pi}
   const run=group(tray,name+' · leads')
   const z=wallZ+.008+.131
   const leads=(air?[[0,.0135,green,.066]]:[[-.038,.0155,black,.154],[.046,.008,sky,.154]]).map(([off,r,coat,tail])=>{
     const a=x+off
     const pts=[V(a,y,-1.105-tail),V(a,y,-1.268),V(a,.52,-1.401),V(a,.14,-1.571),V(a,.051,-1.719),V(a,.025,-1.94),V(a,.025,wallZ+.84)]
     line(run,coat,pts,r)
     const tip=line(run,coat,[pts.at(-1),V(a,y,z+tail)],r)
     return {tip,a,r,tail}
   })
   let last=-1
   jobs.push(t=>{
     const p=air?ease(52.02,52.98,t):ease(53.39,54.62,t)
     run.visible=plug.visible=fixed.visible=t>=(air?51.7:53.13)
     if(bail)bail.rotation.x=-.65*(1-ease(54.62,55.31,t))
     if(!run.visible||last===p)return
     last=p
     const end=z+mix(air?.185:.17,0,p)
     plug.position.set(x,y,end)
     for(const {tip,a,r,tail} of leads){
       const pts=[V(a,.025,wallZ+.84),V(a,.034,wallZ+.71),V(a,.130,end+tail+.208),
          V(a,.438,end+tail+.129),V(a,.548,end+tail+.081),V(a,y,end+tail)]
       tip.geometry.dispose()
       tip.geometry=new T.TubeGeometry(new T.CatmullRomCurve3(pts),42,r,12,false)
     }
   })
 }
 const ramp=group(tray,'Low-profile service crossing')
 block(ramp,black,X,.026,-centre/2,.698,.052,1.10)
 for(const s of [-1,1]){
   block(ramp,gold,X+s*.395,.021,-centre/2,.102,.034,1.10).rotation.z=-s*.31
   for(let j=-4;j<=4;j++)block(ramp,navy,X+s*.39,.046,-centre/2+j*.112,.054,.011,.052).rotation.z=-s*.29
 }
 for(const k of [-1,1])block(ramp,metal,X+k*.108,.057,-centre/2,.008,.011,1.10)
 return t=>{tray.visible=t>=51.7;if(tray.visible)jobs.forEach(job=>job(t))}
}
export function serviceKit(root,cad,internal){
 cabinet(internal)
 const kit=new T.Group(),comp=compressor(),tank=receiver(T)
 const localZ=8.3-5.438 // reference for the original local take-off dimensions
 kit.name='20 ft · Air supply'
 kit.add(comp,tank)
 comp.position.set(-3.262-dx,.173,-5.898-localZ)
 tank.position.set(-3.080-dx,.173,-4.928-localZ)
 // Show the air circuit upstream of the support wall. Actual take-off
 // coordinates and required filtration depend on the chosen hardware.
 const rel=(x,y,z)=>V(x-dx,y,z-localZ)
 line(kit,green,[rel(-3.262,.953,-5.398),rel(-3.262,.953,-5.34),
    rel(-3.20,.883,-5.313),rel(-3.10,.72,-5.296),rel(-3.08,.688,-5.256),rel(-3.08,.688,-5.224)],.014)
 line(kit,green,[rel(-3.08,1.728,-4.632),rel(-3.08,1.728,-4.546),rel(-3.135,1.688,-4.49),
    rel(-3.43,1.554,-4.469),rel(X-.232,1.43,-4.459),rel(X-.232,.741,-4.459),
    rel(X-.232,.614,-4.402),V(X-.232-dx,.588,wallZ-dz)],.014)
 // Interior wall outlet and pipe clips shown in cutaway.
 const u=X-.232-dx,wall=wallZ-dz
 block(kit,metal,u,.588,wall-.065,.166,.19,.012,.006)
 round(kit,brass,u,.588,wall-.089,.028,.061,8)
 for(const yy of [.822,1.34]){
   block(kit,metal,u,yy,wall-.139,.019,.038,.162,.002)
   piece(kit,new T.CylinderGeometry(.019,.019,.026,24),metal,u,yy,-4.459-localZ)
 }
 cad[1].add(kit);cad[0].add(kit.clone())
 return connections(root,cad[1],internal)
}
