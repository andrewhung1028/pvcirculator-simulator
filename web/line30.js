import * as T from 'three'
import panels from './enclosures30.json' with {type:'json'}
import {available,projectX} from './process.js'

// S01 shares the upstream end of the measurement roof. Each mill uses
// the downstream corner of its port cover to clear the 2.2 extraction hose.
function stationLights(line){
  const mounts=[[-7.857,2.002],[-5.28,2.002],[-2.52,2.002],[.58,1.990],
    [3.744,2.0035],[6.909,2.0035],[7.86,2.002]]
  const lights=new T.Group()
  lights.name='3.0 station lights'
  line.add(lights)
  function section(name,radius,bottom,height,color,emissiveIntensity=0){
    const shape=new T.CylinderGeometry(radius,radius,height,24)
    shape.translate(0,bottom+height/2,0)
    const material=new T.MeshStandardMaterial({
      color,metalness:.08,roughness:.32,emissive:color,emissiveIntensity
    })
    const mesh=new T.InstancedMesh(shape,material,mounts.length)
    mesh.name=name
    mesh.castShadow=mesh.receiveShadow=true
    lights.add(mesh)
  }
  // 2.2 lens diameter and pitch. Green denotes the illustrative running
  // state only. The recessed core is visible between the three lenses.
  section('Foot',.048,0,.028,0x9a9ea0)
  section('Core',.042,.028,.157,0x34363b)
  section('Green',.043,.032,.047,0x00f500,.44)
  section('Amber',.043,.083,.047,0x9c5800)
  section('Red',.043,.134,.047,0x850c0c)
  section('Cap',.044,.185,.012,0xfcfcfb)
  const matrix=new T.Matrix4()
  return (active,plan)=>{
    lights.visible=active
    if(!active)return
    let count=0
    mounts.forEach(([x,y],index)=>{
      if(!available(index,plan))return
      matrix.makeTranslation(projectX(x,plan),y,.66)
      for(const mesh of lights.children)mesh.setMatrixAt(count,matrix)
      count++
    })
    for(const mesh of lights.children){
      mesh.count=count
      mesh.instanceMatrix.needsUpdate=true
      mesh.computeBoundingSphere()
    }
  }
}

// Common operator-side panel and 2.2 sightline across S02 and S03.
// Rear doors and glazing retain their EP23 geometry.
function operatorWindow(bay,paint,part,key){
  const [left,right,cx]=key==='2'?[-7.918,-5.221,-6.315]:[-5.218,-2.461,-3.84]
  const cy=1.275
  function bezel(x,y,w,h,openingW,openingH,z,material){
    const panel=new T.Shape()
    panel.moveTo(x,y)
    panel.lineTo(x+w,y);panel.lineTo(x+w,y+h);panel.lineTo(x,y+h);panel.closePath()
    const hole=new T.Path(),l=cx-openingW/2,r=cx+openingW/2,b=cy-openingH/2,t=cy+openingH/2
    hole.moveTo(l,b);hole.lineTo(l,t);hole.lineTo(r,t);hole.lineTo(r,b);hole.closePath()
    panel.holes.push(hole)
    const face=new T.Mesh(new T.ShapeGeometry(panel),material)
    face.position.z=z
    if(material===paint)face.name='S0'+key+' operator panel'
    face.castShadow=face.receiveShadow=true
    bay.add(face)
  }
  bezel(left,.908,right-left,.770,1.78,.18,.723,paint)
  for(const y of [.906,1.68])part(bay,0xbbc1c3,(left+right)/2,y,.718,right-left,.014,.003)
  const black=new T.MeshStandardMaterial({color:0x161e25,roughness:.45,side:T.DoubleSide})
  bezel(cx-.89,cy-.09,1.78,.18,1.75,.15,.723,black)
  const pane=new T.Mesh(new T.PlaneGeometry(1.75,.15),new T.MeshStandardMaterial({
    color:0x2c3844,roughness:.25,metalness:.16,transparent:true,opacity:.76,depthWrite:false,side:T.DoubleSide
  }))
  pane.position.set(cx,cy,.723)
  pane.name='S0'+key+' operator window'
  bay.add(pane)
}

// The STEP export batches windows on both sides together. Use a single outer
// face per clear PC pane so its 5 mm back face doesn't double the tint.
function splitWindows(groups){
  return groups.flatMap(([style,points,indices])=>{
    if(style!==1)return [[style,points,indices]]
    const operator=[],service=[]
    const outerZ=Math.min(...points.filter((_,i)=>i%3===2))
    for(let i=0;i<indices.length;i+=3){
      const z=points[indices[i]*3+2]
      if(z>0)operator.push(...indices.slice(i,i+3))
      else if(z===outerZ)service.push(...indices.slice(i,i+3))
    }
    return [[1,points,operator],[4,points,service]].filter(([,,faces])=>faces.length)
  })
}

// Public, simplified exterior faces from the three EP23 enclosure assemblies.
// Each shared bay occurs once. No STEP entities, BOM, fasteners or assembly tree.
export function enclosures30(line,paint,part){
  const cover=new T.Group()
  line.add(cover)
  const selectLights=stationLights(line)
  const materials=[
    paint.clone(),
    new T.MeshStandardMaterial({color:0x233947,metalness:.48,roughness:.18}),
    new T.MeshStandardMaterial({color:0x272c32,roughness:.41}),
    new T.MeshStandardMaterial({color:0xe7e9e8,roughness:.44,metalness:.14}),
    new T.MeshStandardMaterial({color:0xcbe4ea,roughness:.14,transparent:true,opacity:.18,depthWrite:false})
  ]
  for(const material of materials)material.side=T.DoubleSide
  // A faint reveal in the same grey as the 2.2 trim keeps folded edges subtle.
  const seam=new T.LineBasicMaterial({color:0xbbc1c3,transparent:true,opacity:.075,depthWrite:false})
  const bays=Object.entries(panels).map(([key,groups])=>{
    const bay=new T.Group()
    cover.add(bay)
    for(const [style,points,indices] of splitWindows(groups)){
      const shape=new T.BufferGeometry()
      shape.setAttribute('position',new T.Float32BufferAttribute(points,3))
      shape.scale(.001,.001,.001)
      shape.setIndex(indices)
      const flat=shape.toNonIndexed()
      flat.computeVertexNormals()
      const p=flat.attributes.position,uv=[]
      for(let i=0;i<p.count;i++)uv.push(2*(p.getX(i)+p.getZ(i)),2*p.getY(i))
      flat.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
      const mesh=new T.Mesh(flat,materials[style])
      if(style===4)mesh.name='S0'+key+' service PC'
      mesh.castShadow=mesh.receiveShadow=style!==4
      bay.add(mesh)
      if(style===0)bay.add(new T.LineSegments(new T.EdgesGeometry(shape,35),seam))
    }
    const center=new T.Box3().setFromObject(bay).getCenter(new T.Vector3()).x
    // Doors and electric cabinets belong to the equipment assemblies, not
    // the sheet metal export. Reproduce their outer faces only.
    const door=(x,y,w,h,side=-1)=>{
      const z=side===1?.72:-.94
      part(bay,0xbbc1c3,x,y,z-.012*side,w+.018,h+.018,.004)
      part(bay,0xeff1f0,x,y,z-.009*side,w,h,.018)
      part(bay,0x38454e,x+side*(w/2-.046),y,z+.008*side,.023,.106,.018)
      if(w>1.2)part(bay,0xbbc1c3,x,y,z+.001*side,.004,h,.003)
    }
    if(key==='2'||key==='3')operatorWindow(bay,materials[0],part,key)
    if(key==='2')door(-6.57,.265,1.5,.37)
    if(key==='3')door(-3.29,.33,1.5,.50)
    if(key==='4')door(-.91,1.643,1,.528)
    if(key==='5'||key==='6'){
      const dx=key==='6'?3.165:0
      if(key==='5')door(1.94,.43,1.6,.70,1)
      door(1.94+dx,.405,1.5,.65)
      door(1.94+dx,1.625,1.5,.45)
      for(const side of [-1,1])door(3.5225+dx,.7975,.483,1.473,side)
      part(bay,0xeff1f0,3.5225+dx,2.001,-.11,.565,.005,1.66)
      for(const z of [.2055,-.3545]){
        const port=new T.Mesh(new T.CylinderGeometry(.0975,.0975,.168,24),materials[3])
        port.position.set(3.6395+dx,2.084,z)
        port.castShadow=port.receiveShadow=true
        bay.add(port)
      }
    }
    return {bay,center,index:Number(key)-1}
  })
  return (active,plan)=>{
    cover.visible=active
    selectLights(active,plan)
    if(!active)return
    for(const {bay,center,index} of bays){
      bay.visible=available(index,plan)
      bay.position.x=projectX(center,plan)-center
    }
  }
}

// The 2.2 process frame sits a few mm outside the new service doors. Retain
// the ends and exposed mechanisms without cutting the process view or cart.
export function exteriorFrame(frame){
  const {geometry,position}=frame
  const p=geometry.attributes.position,all=geometry.index
  const visible=[]
  for(let i=0;i<all.count;i+=3){
    const j=all.getX(i)
    const x=p.getX(j)+position.x,z=p.getZ(j)+position.z
    const behindWindows=x>-7.8&&x<-2.46&&z<.69&&z>-.85
    if(Math.abs(x)>7.92||z>.733||p.getY(j)+position.y<0||behindWindows)
      visible.push(j,all.getX(i+1),all.getX(i+2))
  }
  const ends=new T.Uint32BufferAttribute(visible,1)
  return active=>geometry.setIndex(active?ends:all)
}

// The new infeed uses a vacuum carriage and a nip roller. Display poses
// follow the public animation's sheet track. They are not PLC setpoints.
export function handling30(line,part){
  const assembly=new T.Group(),pickup=new T.Group()
  line.add(assembly)
  assembly.add(pickup)
  const metal=0x93a5b1, dark=0x263746, yellow=0xf5bd22
  const cylinder=(parent,color,x,y,z,r,h,axis)=>{
    const o=new T.Mesh(new T.CylinderGeometry(r,r,h,24),new T.MeshStandardMaterial({color,metalness:.3,roughness:.42}))
    if(axis==='z')o.rotation.x=Math.PI/2
    o.position.set(x,y,z)
    o.castShadow=o.receiveShadow=true
    parent.add(o)
    return o
  }
  for(const z of [-.67,.45]){
    part(assembly,metal,-7.86,1.32,z,.045,.56,.045)
    part(assembly,metal,-7.65,1.59,z,1.22,.052,.056)
    part(assembly,dark,-7.65,1.623,z,1.14,.014,.031)
  }
  part(pickup,dark,0,.36,-.11,.086,.065,1.18)
  part(pickup,yellow,0,.12,-.11,.064,.052,.86)
  for(const z of [-.43,.21]){
    cylinder(pickup,metal,0,.24,z,.024,.2)
    cylinder(pickup,dark,0,.058,z,.018,.091)
    cylinder(pickup,0x17627a,0,.02,z,.05,.034)
    cylinder(pickup,dark,0,.006,z,.06,.011)
  }
  cylinder(assembly,0x364753,-7.36,1.072,-.11,.03,1.13,'z')
  const edge=new T.Group()
  assembly.add(edge)
  for(const z of [-.69,.47])part(edge,dark,-6.54,1.115,z,.086,.055,.053)
  for(const x of [-7.67,-5.38])part(edge,dark,x,1.115,-.11,.044,.055,.082)
  const brush=new T.Group()
  assembly.add(brush)
  cylinder(brush,metal,7.22,1.064,-.11,.017,1.37,'z')
  cylinder(brush,0x586875,7.22,1.064,-.11,.05,1.2,'z')
  part(brush,metal,7.22,1.15,-.11,.176,.061,1.35)
  for(const z of [-.78,.56])part(brush,dark,7.22,1.12,z,.08,.18,.067)
  return (active,plan,at,sheetX,top)=>{
    assembly.visible=active
    if(!active)return
    const ease=(a,b)=>T.MathUtils.smoothstep(at,a,b)
    const engaged=ease(30,35)-ease(40,42)
    const slide=T.MathUtils.clamp(sheetX+8.5,0,.7)*(1-ease(42,47))
    pickup.position.set(-7.99+slide,T.MathUtils.lerp(1.17,top,engaged),0)
    brush.position.x=projectX(7.22,plan)-7.22
  }
}
