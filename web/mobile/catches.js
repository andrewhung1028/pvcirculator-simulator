import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {wallZ} from './layout.js'
import {ease} from './lift.js'
// Visual concept only. The removable jaws are absent during the opening sweep.
// Nominal CAD edge at 85 degrees, 22.55 mm from the short container datum.
// No transfer of lifting or wind loads is assumed in the actuator calculation.
export function wingCatches(site){
 const root=new T.Group();site.add(root);root.name='Removable hold-downs · concept'
 const metal=(color,m=.35,r=.42)=>new T.MeshStandardMaterial({color,metalness:m,roughness:r})
 const navy=metal(0x18344d),gold=metal(0xffbc15,.15),steel=metal(0xd4dfeb,.64,.32),black=metal(0x202b33,.06)
 function part(p,shape,c,x,y,z){
   const o=new T.Mesh(shape,c);o.position.set(x,y,z);o.castShadow=o.receiveShadow=true;p.add(o);return o
 }
 const bar=(p,m,x,y,z,a,b,c)=>part(p,new RoundedBoxGeometry(a,b,c,1,.0014),m,x,y,z)
 const pin=(p,m,x,y,z,r,h,n=24)=>part(p,new T.CylinderGeometry(r,r,h,n),m,x,y,z)
 const sets=[]
 for(const x of [-3.1285,-1.1825,.7635,1.3195]){
   const g=new T.Group();root.add(g);g.position.set(x,2.620,wallZ)
   const stand=new T.Group();g.add(stand)
   bar(stand,navy,0,0,.012,.146,.204,.012)
   for(const side of [-1,1])for(const dx of [-.048,.048]){
     pin(stand,steel,dx,side*.082,.022,.012,.01,6).rotation.x=Math.PI/2
   }
   const seat=new T.Group();stand.add(seat)
   seat.position.set(0,-.02259,.02647);seat.rotation.x=-Math.PI/36
   bar(seat,navy,0,-.012,.041,.138,.013,.107)
   bar(seat,black,0,-.0035,.048,.124,.005,.086)
   bar(seat,steel,0,-.019,.051,.118,.004,.077)
   for(const dx of [-.05,.05]){
     bar(seat,navy,dx,-.036,.014,.009,.036,.047)
     bar(seat,navy,dx,.083,.005,.009,.038,.026)
   }
   const clamp=new T.Group();seat.add(clamp)
   bar(clamp,gold,0,.054,.042,.137,.012,.106)
   bar(clamp,black,0,.0475,.048,.123,.003,.086)
   bar(clamp,gold,0,.068,.003,.112,.024,.023)
   pin(clamp,steel,0,.073,.004,.008,.151).rotation.z=Math.PI/2
   pin(clamp,gold,.076,.073,.004,.016,.012).rotation.z=Math.PI/2
   bar(clamp,gold,.08,.074,.029,.011,.018,.044)
   pin(clamp,black,.08,.074,.056,.012,.036).rotation.x=Math.PI/2
   sets.push({g,stand,clamp})
 }
 return t=>{
   root.visible=t>=35.56
   for(const {stand,clamp} of sets){
     stand.position.y=-.105*(1-ease(35.56,36.17,t))
     clamp.visible=t>=36.18
     clamp.position.y=.091*(1-ease(36.18,36.87,t))
   }
 }
}
