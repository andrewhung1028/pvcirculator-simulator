import * as T from 'three'
import panels from './enclosures30.json' with {type:'json'}
import {available,projectX} from './process.js'
import {deckShift} from './route30.js'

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
    if(key==='4'){
      door(-.91,1.643,1,.528)
      // Two glazed leaves meet on the centreline of the lower service doors.
      for(const side of [-1,1]){
        part(bay,0x38454e,-.91+side*.045,1.116,-.945,.022,.136,.03)
        for(const y of [1.002,1.23])part(bay,0x969fa5,-.91+side*1.167,y,-.946,.024,.064,.016)
      }
    }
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

// The fixed lower plates share the 2.2 base mesh. The replacement 3.0
// machinery hides that mesh, while the decks and scissor arms still use
// their original motion. Keep the two plates fixed and separately pickable.
function liftPlate({obj,pos,pivot},offsets,name){
  const geo=new T.BufferGeometry()
  const colors=obj.geometry.attributes.color.array
  for(const [key,source] of [['position',pos],['color',colors]]){
    const data=new Float32Array(offsets.length*9)
    offsets.forEach((offset,i)=>data.set(source.subarray(offset,offset+9),i*9))
    geo.setAttribute(key,new T.BufferAttribute(data,3))
  }
  geo.computeBoundingBox()
  const origin=geo.boundingBox.getCenter(new T.Vector3())
  geo.translate(-origin.x,-origin.y,-origin.z)
  const count=geo.attributes.position.count
  const valid=face=>face>=0&&face<count/3
  geo.userData.partBounds=face=>valid(face)?geo.boundingBox:null
  geo.userData.partRange=face=>valid(face)?()=>({start:0,count}):null
  const plate=new T.Mesh(geo,obj.material)
  plate.name=name
  plate.position.copy(origin).add(pivot)
  plate.castShadow=plate.receiveShadow=true
  obj.parent.add(plate)
  return plate
}

// Select full triangles in the original, unprojected surface. The cart has
// already been detached and has its own index into the shared positions.
// Keep the original arrays intact so switching back restores 2.2 exactly.
export function processSurfaces(base,frame){
  let inlet,outlet,outletX
  function variant({obj,pos,pivot},extrusion){
    const {geometry}=obj,original=geometry.index
    const positions=geometry.attributes.position
    const versions=new Map()
    function prepare(plan){
      const xyz=pos.slice(),inside=[],outside=[],feedPlate=[],exitPlate=[]
      // The detached cart still shares its vertices with the fixed base.
      if(plan!=='Premium')for(let i=0;i<xyz.length;i+=3)xyz[i]=projectX(pos[i]+pivot.x,plan)-pivot.x
      const end=original?.count??positions.count
      for(let j=0;j<end;j+=3){
        const a=original?original.getX(j):j
        const x=(pos[3*a]+pos[3*a+3]+pos[3*a+6])/3+pivot.x
        const y=(pos[3*a+1]+pos[3*a+4]+pos[3*a+7])/3+pivot.y
        const z=(pos[3*a+2]+pos[3*a+5]+pos[3*a+8])/3+pivot.z
        // Include the inlet end cap at X -7.716 before the original
        // -7.89 enclosure cut. The outboard switch sits beyond Z -0.72.
        if(!extrusion&&y<0&&z>-.72&&(x< -7.7||x>7.92)){
          if(!inlet)(x<0?feedPlate:exitPlate).push(3*a)
          continue
        }
        const foot=x<-7.89&&y<.18
        const box=x>=-4.89&&x< -2.23
        if(x< -4.89&&!foot)continue
        if(box&&plan!=='Premium')continue
        if(!extrusion){
          if(x>=-2.23&&x<.64&&z<.98)continue
          if(box&&x>-4.45&&x<-3.89&&y>1.08&&y<1.19)continue
        }
        if(plan==='Economic'&&x>3.805&&x<6.97)continue
        // Resize the transparent structural bays to the assembly boundaries.
        for(let k=3*a;k<3*a+9;k+=3){
          let v=pos[k]+pivot.x
          if(foot)v+=deckShift
          else if(box)v=extrusion?-5.22+(v+4.89)*2.76/2.66:Math.max(-5.22,v-.52)
          else if(extrusion&&x<.64)v=-2.46+(v+2.23)*3.10/2.87
          xyz[k]=(box?v:projectX(v,plan))-pivot.x
        }
        inside.push(a,a+1,a+2)
        if(foot||x>7.92||z>.733||y<0||box)outside.push(a,a+1,a+2)
      }
      if(!extrusion&&!inlet){
        inlet=liftPlate(base,feedPlate,'S01 fixed lift base')
        inlet.position.x+=deckShift
        outlet=liftPlate(base,exitPlate,'S07 fixed lift base')
        outletX=outlet.position.x
      }
      return {xyz,inside:new T.Uint32BufferAttribute(inside,1),outside:new T.Uint32BufferAttribute(outside,1)}
    }
    return (modern,plan)=>{
      if(modern&&!versions.has(plan))versions.set(plan,prepare(plan))
      const view=modern?versions.get(plan):null
      positions.array.set(view?.xyz??pos)
      positions.needsUpdate=true
      geometry.computeBoundingSphere()
      geometry.setIndex(view?view.inside:original)
      return shell=>geometry.setIndex(view?(shell?view.outside:view.inside):original)
    }
  }
  const fixed=variant(base,false),transparent=variant(frame,true)
  return (modern,plan)=>{
    transparent(modern,plan)
    const select=fixed(modern,plan)
    if(inlet){
      inlet.visible=outlet.visible=modern
      outlet.position.x=projectX(outletX,plan)
    }
    return select
  }
}

// The rear cleaner follows sheet travel, including while the leading
// edge is already past the last mill. Its speed is illustrative.
export function cleaner30(line,part){
  const assembly=new T.Group(),brush=new T.Group()
  line.add(assembly)
  assembly.add(brush)
  assembly.name='Rear platform cleaner'
  function roller(parent,color,r,y){
    const m=new T.Mesh(new T.CylinderGeometry(r,r,1.18,32),new T.MeshStandardMaterial({color,metalness:.3}))
    m.rotation.x=Math.PI/2
    m.position.y=y
    m.castShadow=true
    parent.add(m)
  }
  roller(brush,0x586875,.05,0)
  roller(assembly,0x869ba5,.035,.965)
  part(assembly,0x93a5b1,0,1.17,0,.176,.062,1.35)
  for(const s of [-1,1]){
    part(assembly,0x364753,0,1.07,s*.67,.08,.22,.067)
    part(brush,0x738694,0,0,s*.63,.035,.035,.14)
    part(brush,0xf3bd22,0,.041,s*.596,.009,.012,.015)
  }
  return (active,plan,x)=>{
    assembly.visible=active
    if(!active)return
    assembly.position.set(projectX(7.22,plan),0,-.11)
    const position=T.MathUtils.clamp((x-assembly.position.x+.81)/1.62,0,1)
    brush.position.y=1.075-.02*(T.MathUtils.smoothstep(position,0,.04)-T.MathUtils.smoothstep(position,.96,1))
    brush.rotation.z=position*10*Math.PI
  }
}
