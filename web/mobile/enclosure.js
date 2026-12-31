import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {enclosures30} from '../line30.js'
import {outlets} from './layout.js'

// Equipment enclosure, independent of the lifting leaves of the freight container.
// 3.0 Standard panels adapted to the Mobile frame, portals and utilities.
export function enclosure(logo){
  const root=new T.Group()
  root.name='40 ft · machine enclosure'
  const mat=(color,metalness=.13,roughness=.46,extra={})=>new T.MeshStandardMaterial({color,metalness,roughness,...extra})
  const white=mat(0xfcfcfb),lid=mat(0xf0f3f5),shadow=mat(0x7a8791),metal=mat(0xabb7be,.56,.32)
  const gasket=mat(0x202c35),ink=mat(0x142335),pull=mat(0x2e3943,.36,.35)
  const green=mat(0x65bb90,.1,.28,{emissive:0x1e7d34}),amber=mat(0xffc01d),red=mat(0xc93422)
  const add=(parent,m,geo,x,y,z)=>{
    const o=new T.Mesh(geo,m);o.position.set(x,y,z);parent.add(o)
    o.castShadow=!m.transparent;o.receiveShadow=true
    return o
  }
  const xmin=-9.961,xmax=2.017,half=.9495
  const ybase=.222,ytop=2.284
  // Local X is left to right when viewed from outside each face.
  function face(x,z,angle=0){
    const g=new T.Group();g.position.set(x,0,z);g.rotation.y=angle;root.add(g)
    const box=(m,u,y,d,w,h,dep,r=0)=>add(g,m,r?new RoundedBoxGeometry(w,h,dep,1,r):new T.BoxGeometry(w,h,dep),u,y,d)
    const bolt=(m,u,y,d,r,dep)=>add(g,m,new T.CylinderGeometry(r,r,dep,18).rotateX(Math.PI/2),u,y,d)
    const sheet=(l,r,b,t,material=white,depth=0)=>{
      if(r-l<.008||t-b<.008)return
      box(material,(l+r)/2,(b+t)/2,depth-.014,r-l-.004,t-b-.004,.028,.0028)
    }
    const slot=(l,r,b,t)=>{
      const w=r-l,h=t-b,xc=(l+r)/2,yc=(b+t)/2
      // A clear opening through the sheet with its own black rebates and seal.
      for(const s of [-1,1]){
        box(gasket,xc,yc+s*(h/2-.012),-.013,w,.024,.046,.003)
        box(gasket,xc+s*(w/2-.012),yc,-.013,.024,h-.04,.046,.003)
        box(metal,xc,yc+s*(h/2-.005),.011,w-.012,.005,.003)
      }
    }
    function vent(u,y,w=.22){
      for(let j=0;j<5;j++){
        box(shadow,u,y+j*.014,.001,w,.008,.002)
        box(lid,u,y+.004+j*.014,.004,w,.004,.007)
      }
    }
    return {g,box,sheet,slot,vent,bolt}
  }
  // Use the same shared STEP-derived panel meshes as Standard. Re-map each
  // station separately and reverse Z because the operating aisle faces -Z.
  const src=new T.Group(),skin=new T.Group()
  enclosures30(src,white,(parent,c,x,y,z,w,h,d)=>add(parent,mat(c),new T.BoxGeometry(w,h,d),x,y,z))(true,'Basic')
  const standard=[...src.children[0].children]
  const smoked=mat(0x485059,.07,.19,{side:T.DoubleSide,transparent:true,opacity:.38,depthWrite:false})
  smoked.name='Mobile · light smoke · service windows only'
  const bounds=[[0,-7.922,-5.221,xmin,-7.206],[2,-2.458,.639,-7.206,-4.408],
    [3,.642,3.804,-4.408,-1.182],[4,3.807,6.969,-1.182,1.265],[5,6.972,7.922,1.265,xmax]]
  let panes=0
  for(const [idx,l,r,a,b] of bounds){
    const bay=standard[idx]
    bay.visible=true
    bay.scale.set((b-a-.003)/(r-l),1.02,-1.14)
    bay.position.set(a+.0015-l*bay.scale.x,ybase,-.1254)
    for(const o of [...bay.children]){
      if(o.name.endsWith(' service PC')){
        // S04 uses the two centre-closing 3.0 leaves. Each pane is rendered
        // once on the outer surface so overlapping tints cannot darken it.
        if(o.name==='S04 service PC' && o.geometry.attributes.position.count!==12)
          throw Error('Expected two S04 service panes')
        o.material=smoked
        panes++
      }
      if(o.geometry.type==='CylinderGeometry'){bay.remove(o);continue}
      if(idx===2&&o.position.z===0){
        const p=o.geometry.attributes.position
        for(let i=0;i<p.count;i++)if(p.getZ(i)>.722)p.setZ(i,.722+.15*(p.getZ(i)-.722))
        if(o.isMesh)o.geometry.computeVertexNormals()
      }
    }
    skin.add(bay)
    for(const sign of [-1,1])add(root,gasket,new T.BoxGeometry(b-a-.005,.058,.057),(a+b)/2,.199,sign*(half-.033))
  }
  // Mobile backing behind the lower maintenance cutout and the frame chute.
  add(root,shadow,new T.BoxGeometry(1.68,.48,.015),-8.58,.51,.91)
  add(root,gasket,new T.BoxGeometry(2.71,.28,.015),-5.81,.87,-.906)
  if(panes!==bounds.length)throw Error('Missing Mobile service glazing')
  const lamps=src.children[1],matrix=new T.Matrix4()
  for(const lamp of lamps.children){
    const mounts=[xmin+.09,...bounds.map(b=>b[4]-.095)]
    lamp.count=mounts.length
    mounts.forEach((x,i)=>lamp.setMatrixAt(i,matrix.makeTranslation(x,i===2?2.252:2.266,-.875)))
    lamp.instanceMatrix.needsUpdate=true;lamp.computeBoundingSphere()
  }
  skin.add(lamps)
  {
    const {box,bolt,g}=face(0,-half,Math.PI),dx=9.64,end=9.30
    box(ink,3.30,.613,.008,.752,.462,.029,.01)
    box(ink,dx,1.503,.023,.392,.645,.051,.019)
    box(pull,dx,1.503,.05,.359,.605,.009,.004)
    const c=document.createElement('canvas');c.width=336;c.height=560
    const context=c.getContext('2d')
    context.fillStyle='#0c1826';context.fillRect(0,0,336,560)
    context.fillStyle='#f2f6ff';context.font='bold 23px Arial';context.fillText('PV Circulator',16,39)
    context.fillStyle='#f8c924';context.fillRect(16,54,302,4)
    for(let j=0;j<7;j++){
    const y=84+65*j
    context.fillStyle='#213445';context.fillRect(14,y,309,54)
    context.fillStyle='#8adbaf';context.fillRect(25,y+18,12,16)
    context.fillStyle='#e3eaf1';context.font='18px Arial'
    context.fillText(['Infeed','Measurement','Frame removal','Milling 1','Milling 2','Adhesive removal','Outfeed'][j],52,y+32)
    context.fillStyle='#89bad2';context.fillRect(248,y+22,58,8)
    }
    const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=8
    add(g,new T.MeshBasicMaterial({map:tex}),new T.PlaneGeometry(.335,.561),dx,1.506,.056)
    add(g,new T.MeshBasicMaterial({map:logo,transparent:true,depthWrite:false}),new T.PlaneGeometry(.906,.098),end-.46,1.183,.005)
    bolt(amber,dx,1.003,.01,.049,.017);bolt(red,dx,1.003,.036,.032,.041)
  }
  for(const side of [-1,1]){
    const {box,sheet,slot,bolt,vent}=face(side<0?xmin:xmax,0,side*Math.PI/2)
    box(gasket,0,.199,-.032,half*2,.055,.055)
    sheet(-half,half,ybase,.702);sheet(-half,half,1.397,1.924);sheet(-half,half,1.924,ytop,lid)
    sheet(-half,-.803,.702,1.397);sheet(.803,half,.702,1.397)
    slot(-.803,.803,.702,1.397)
    for(const s of [-1,1]){
      box(ink,.773*s,1.045,-.064,.026,.668,.131)
      for(const y of [.839,1.263])bolt(metal,.858*s,y,.005,.013,.012)
      vent(.617*s,.316)
    }
    // Recessed light curtain and roller threshold. Keep the product opening free.
    box(gasket,0,1.368,-.057,1.564,.043,.118)
    box(metal,0,.745,-.049,1.562,.044,.103)
    box(pull,0,1.665,.007,.42,.097,.015,.006)
    for(let k=0;k<3;k++)box(k===1?green:shadow,(k-1)*.09,1.668,.016,.056,.014,.004)
  }
  // Visible collars for the two extraction circuits above the enclosure.
  for(const x of outlets){
    const tube=(m,r,z,len,open=false)=>{const mesh=add(root,m,new T.CylinderGeometry(r,r,len,48,1,open),x,2.390,z);mesh.rotation.x=Math.PI/2}
    tube(metal,.102,-.382,1.351);tube(gasket,.109,-1.025,.035)
    tube(metal,.106,-1.062,.044,true);tube(ink,.099,-1.059,.004)
  }
  // Combine static geometry by finish. Decals and glazing retain their own materials.
  const groups=new Map()
  root.updateMatrixWorld(true)
  root.traverse(o=>{
    if(!o.isMesh||o.material.map)return
    if(!groups.has(o.material))groups.set(o.material,[])
    const geo=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone()
    groups.get(o.material).push(geo.applyMatrix4(o.matrixWorld))
    o.visible=false
  })
  for(const [m,geos] of groups){
    const mesh=add(root,m,mergeGeometries(geos),0,0,0)
    mesh.name='Machine panel assembly'
    geos.forEach(g=>g.dispose())
  }
  for(const g of [...root.children])if(g.isGroup){
    for(const o of [...g.children])if(!o.visible){g.remove(o);o.geometry.dispose()}
    if(!g.children.length)root.remove(g)
  }
  root.add(skin)
  return root
}
