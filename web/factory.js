import * as T from 'three'

const route='#00756f', danger='#bc4329', ink='#30485c'

// Paint once per edit, in metres from the rear left corner of the building.
// The floor belongs to the scene so the equipment occludes the markings.
function paintFloor(ctx,{span,envelope,required,fits,bay,aisle,lines,stops}){
  const {length:w,width:h}=span, end=required.length, mid=bay+aisle/2
  ctx.setTransform(ctx.canvas.width/w,0,0,ctx.canvas.height/h,0,0)
  const fill=(color,x,z,l,d)=>{ctx.fillStyle=color;ctx.fillRect(x,z,l,d)}
  function path(color,size,points,dash=[]){
    ctx.beginPath()
    for(const [x,z] of points)ctx.lineTo(x,z)
    ctx.setLineDash(dash)
    ctx.strokeStyle=color
    ctx.lineWidth=size
    ctx.stroke()
  }
  fill('#edf2f5',0,0,w,h)
  for(let x=1;x<w;x++)path('#d7e1e7',.022,[[x,0],[x,h]])
  for(let z=1;z<h;z++)path('#d7e1e7',.022,[[0,z],[w,z]])
  fill('#b8e9e2',0,bay,end,aisle)
  for(const z of [bay,bay+aisle])path('#369e96',.065,[[0,z],[end,z]])
  path(route,.09,[[.45,mid],[end-.45,mid]],[.45,.23])
  // Two-way trunk and service points. The second line faces the first.
  for(const side of [0,1]){
    const x=side?end-.46:.46, dx=side?-.48:.48, dz=Math.min(.32,aisle*.34)
    path(route,.12,[[x+dx,mid-dz],[x,mid],[x+dx,mid+dz]])
  }
  for(let i=0;i<lines;i++){
    const z=i?bay+aisle:bay, far=i?z+bay:0
    fill('#c3d8e654',0,Math.min(z,far),end,bay)
    path('#7390a4',.045,[[0,z],[0,far],[end,far],[end,z]],[.23,.17])
    for(const stop of stops){
      const x=i?end-stop.x:stop.x
      path(route,.09,[[x,mid],[x,i?required.width-stop.z:stop.z]],[.29,.14])
      ctx.beginPath()
      ctx.arc(x,mid,.2,0,2*Math.PI)
      ctx.fillStyle='white'
      ctx.fill()
      ctx.setLineDash([])
      ctx.strokeStyle=route
      ctx.lineWidth=.1
      ctx.stroke()
    }
  }
  const {length:l,width:d}=envelope
  if(!fits){
    ctx.save()
    ctx.beginPath()
    ctx.rect(0,0,end,required.width)
    ctx.rect(0,0,Math.min(l,end),Math.min(d,required.width))
    ctx.clip('evenodd')
    fill('#ffd6c8b0',0,0,w,h)
    for(let x=-h;x<w;x+=.52)path('#db7156',.065,[[x,h],[x+h,0]])
    ctx.restore()
  }
  path(fits?ink:danger,Math.max(.09,Math.max(w,h)/520),[[0,0],[l,0],[l,d],[0,d],[0,0]])
}

// A second visual instance shares geometry and materials with the live line.
// It does not create another simulation, picking target or PLC connection.
function parallelLine(){
  const group=new T.Group(), copies=new Map()
  group.rotation.y=Math.PI
  function sync(root){
    root.updateWorldMatrix(true,true)
    root.traverseVisible(source=>{
      if(!source.isMesh||!source.layers.isEnabled(0))return
      let mesh=copies.get(source)
      if(!mesh){
        mesh=source.isInstancedMesh?new T.InstancedMesh(source.geometry,source.material,0):new T.Mesh(source.geometry,source.material)
        if(source.isInstancedMesh){
          mesh.instanceMatrix=source.instanceMatrix
          mesh.instanceColor=source.instanceColor
          mesh.frustumCulled=false
        }
        mesh.matrixAutoUpdate=false
        mesh.castShadow=source.castShadow
        mesh.receiveShadow=source.receiveShadow
        mesh.renderOrder=source.renderOrder
        copies.set(source,mesh)
        group.add(mesh)
      }
      if(source.isInstancedMesh)mesh.count=source.count
      mesh.visible=true
      mesh.material=source.material
      mesh.matrix.copy(source.matrixWorld)
      mesh.matrixWorldNeedsUpdate=true
    })
  }
  return {group,update(model,line,option){
    group.visible=model.lines===2
    if(!group.visible)return
    group.position.set(2*model.x+model.required.length,0,2*model.z+model.required.width)
    for(const mesh of copies.values())mesh.visible=false
    sync(line)
    if(option.visible)sync(option)
  }}
}

// Project the three dimension lines independently of the texture resolution.
// Text stays upright, including when viewing the line from the service side.
function dimensions(svg,model,camera,w,h){
  const {x,z,bay,aisle,envelope,required,spare,labels}=model
  const project=(u,v)=>{
    const p=new T.Vector3(x+u,-.13,z+v).project(camera)
    return new T.Vector2((p.x+1)*w/2,(1-p.y)*h/2)
  }
  const l=envelope.length,d=envelope.width,end=required.length
  const center=project(l/2,d/2)
  const small=w<610||h<360, font=small?12:w>1500?16:14
  const offset=small?15:24
  const marks=[]
  function dim(key,a,b,label,color,dist){
    const vector=b.clone().sub(a), len=vector.length()
    const mid=a.clone().lerp(b,.5)
    const normal=new T.Vector2(-vector.y,vector.x).normalize()
    if(normal.dot(mid.clone().sub(center))<0)normal.negate()
    const start=a.clone().addScaledVector(normal,dist)
    const finish=b.clone().addScaledVector(normal,dist)
    const tick=p=>`M${p.x-normal.x*5} ${p.y-normal.y*5}l${normal.x*10} ${normal.y*10}`
    const line=`M${start.x} ${start.y}L${finish.x} ${finish.y}${tick(start)}${tick(finish)}`
    const pos=mid.addScaledVector(normal,dist)
    let angle=Math.atan2(vector.y,vector.x)*180/Math.PI
    if(angle>90)angle-=180
    if(angle< -90)angle+=180
    const agv=key==='aisle'
    if(agv){
      label=(small?'AGV ':'AGV aisle · ')+label
      const space=font*label.length*.28+10
      const rightLimit=w-(innerWidth<1024?4:84)
      pos.x+=pos.x+space*2<rightLimit?space:-space
      angle=0
    }else if(!small&&len>190){
      label=(key==='length'?'Length · ':'Width · ')+label
    }
    marks.push(`<path d="${line}" stroke="${color}" stroke-width="1.4" fill="none"/>
      <text data-dim="${key}" transform="translate(${pos.x} ${pos.y}) rotate(${angle})" fill="${color}">${label}</text>`)
    const half=font*label.length*.29
    const marginX=Math.abs(Math.cos(angle*Math.PI/180))*half+6
    const marginY=Math.abs(Math.sin(angle*Math.PI/180))*half+6
    return len<font*(agv?1.2:label.length*.59+1)||pos.x<marginX||pos.x>w-marginX||
      pos.y<marginY||pos.y>h-marginY
  }
  const lengthColor=spare.length< -1e-9?danger:ink,widthColor=spare.width< -1e-9?danger:ink
  const edge=spare.width< -1e-9?0:d
  const lengthShort=dim('length',project(0,edge),project(l,edge),labels[0],lengthColor,offset)
  const widthShort=dim('width',project(0,0),project(0,d),labels[1],widthColor,offset)
  const aisleShort=dim('aisle',project(end,bay),project(end,bay+aisle),labels[2],route,0)
  if(lengthShort||widthShort||aisleShort){
    // A front elevation collapses the width to a point. Give it a readable key.
    const y=innerWidth<1024?64:Math.min(h*.31,160)
    const key=(id,px,color,label)=>`<text data-dim="${id}" x="${px}" y="${y}" fill="${color}">${label}</text>`
    const step=Math.min(w*.32,155)
    marks.splice(0,marks.length,
      key('length',w/2-step-6,lengthColor,'L '+labels[0]),
      key('width',w/2-6,widthColor,'W '+labels[1]),
      key('aisle',w/2+step,route,'AGV '+labels[2]))
  }
  svg.innerHTML=`<g font-size="${font}" font-weight="700" text-anchor="middle" dominant-baseline="central" stroke="white" stroke-width="5" stroke-linejoin="round" paint-order="stroke">${marks.join('')}</g>`
}

export function createFactory(container,stage,line,option){
  const canvas=document.createElement('canvas')
  canvas.width=2048
  canvas.height=1024
  const texture=new T.CanvasTexture(canvas)
  texture.colorSpace=T.SRGBColorSpace
  texture.anisotropy=4
  const surface=new T.Mesh(new T.PlaneGeometry(),new T.MeshBasicMaterial({map:texture,toneMapped:false}))
  surface.rotation.x=-Math.PI/2
  const slab=new T.Mesh(new T.BoxGeometry(),new T.MeshBasicMaterial({color:0xa9b9c6,toneMapped:false}))
  const second=parallelLine()
  const group=new T.Group()
  group.add(surface,slab,second.group)
  stage.add(group)
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg')
  svg.setAttribute('class','factory-dimensions')
  svg.setAttribute('role','img')
  let previous,projection
  function update(model){
    group.visible=Boolean(model)
    if(!model){
      if(svg.parentNode)svg.remove()
      previous=null
      return
    }
    if(model!==previous){
      previous=model
      projection=null
      const {x,z,span,envelope,labels}=model
      surface.position.set(x+span.length/2,-.14,z+span.width/2)
      surface.scale.set(span.length,span.width,1)
      slab.position.set(x+envelope.length/2,-.23,z+envelope.width/2)
      slab.scale.set(envelope.length,.16,envelope.width)
      paintFloor(canvas.getContext('2d'),model)
      texture.needsUpdate=true
      svg.dataset.lineCount=model.lines
      svg.setAttribute('aria-label',`Factory length ${labels[0]}, width ${labels[1]}, AGV aisle ${labels[2]}`)
      if(!svg.parentNode)container.append(svg)
    }
    second.update(model,line,option)
  }
  function annotate(camera,w,h){
    const key=[w,h,...camera.matrixWorld.elements,...camera.projectionMatrix.elements].join()
    if(key===projection)return
    dimensions(svg,previous,camera,w,h)
    projection=key
  }
  return {update,annotate}
}
