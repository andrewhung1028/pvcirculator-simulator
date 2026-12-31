import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {technician} from './crew.js'

// Installation study. The projection from the face is independent of the cylinder stroke.
// Twin guided heads follow the sequence of the 2.2 inlet in the mobile enclosure datum.
const face=-9.961, projection=.763, pitch=.338, sides=[-1,1], pi=Math.PI
const navy=0x24394e, orange=0xee891b, gold=0xffb523, dark=0x26323a, rubber=0x161e26
const alloy=0xa8b9c7, chrome=0xdde4ea, steel=0x627787, blue=0x267eae
const v=(...p)=>new T.Vector3(...p), up=v(0,1,0),down=v(0,-1,0)
const ease=(a,b,x)=>T.MathUtils.smoothstep(x,a,b)
function group(parent,name) {
  const g=new T.Group()
  g.name=name;parent.add(g)
  return g
}

// Bake one coloured mesh per rigid part. Left and right cylinders share the buffers.
function casting(name,draw){
  const parts=[],mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.39,metalness:.36})
  function add(g,c,x,y,z,q){
    if(q)g.applyQuaternion(q)
    g.translate(x,y,z)
    const tint=new T.Color(c), rgb=new Float32Array(g.attributes.position.count*3)
    for(let j=0;j<rgb.length;j+=3)tint.toArray(rgb,j)
    g.setAttribute('color',new T.BufferAttribute(rgb,3));parts.push(g)
  }
  const box=(c,x,y,z,w,h,d)=>add(new T.BoxGeometry(w,h,d),c,x,y,z)
  const rod=(c,a,b,r,n=16)=>{
    const dir=v(...b).sub(v(...a))
    const g=new T.CylinderGeometry(r,r,dir.length(),n)
    add(g,c,(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,new T.Quaternion().setFromUnitVectors(up,dir.normalize()))
  }
  const X=(c,x0,x1,y,z,r,n)=>rod(c,[x0,y,z],[x1,y,z],r,n)
  const Y=(c,x,z,y0,y1,r,n)=>rod(c,[x,y0,z],[x,y1,z],r,n)
  const bolt=(x,y,z,r=.011)=>{
    X(steel,x,x-.004,y,z,r*1.34);X(chrome,x-.004,x-.013,y,z,r,6)
    X(navy,x-.013,x-.014,y,z,r*.49,6)
  }
  draw({box,rod,X,Y,bolt})
  const mesh=new T.Mesh(mergeGeometries(parts),mat)
  for(const g of parts)g.dispose()
  mesh.name=name;mesh.castShadow=mesh.receiveShadow=true
  return mesh
}

function hardware(){
  const clamp=casting('Infeed arm · mounting saddle',({box,rod,X,Y,bolt})=>{
    box(steel,-.007,1.529,0,.014,.224,.238)
    box(orange,-.029,1.53,0,.03,.204,.212)
    box(gold,-.207,1.436,0,.341,.032,.192)
    for(const s of sides){
      const z=s*.082
      box(orange,-.209,1.482,z,.332,.066,.023)
      rod(gold,[-.048,1.6,z],[-.323,1.478,z],.015)
      for(const y of [1.45,1.595])bolt(-.044,y,z)
      box(navy,-.37,1.532,s*.098,.067,.126,.022)
      rod(steel,[-.345,1.437,s*.099],[-.46,1.351,s*.108],.013)
      X(rubber,-.507,-.429,1.349,s*.108,.018)
    }
    // Fixed vertical guide body with ports, front retaining plate and two bushings.
    box(alloy,-.311,1.565,0,.115,.182,.142)
    box(gold,-.377,1.565,0,.022,.195,.151)
    for(const s of sides){
      box(steel,-.311,1.565,s*.071,.061,.166,.008)
      Y(steel,-.307,s*.049,1.41,1.679,.018)
      Y(chrome,-.307,s*.049,1.663,1.685,.012)
      bolt(-.389,1.635,s*.048,.008)
    }
    Y(navy,-.31,0,1.657,1.677,.029)
    Y(blue,-.31,0,1.677,1.702,.012)
    box(navy,-.393,1.585,0,.013,.04,.075)
    box(chrome,-.401,1.588,0,.004,.014,.055)
  })
  const lift=casting('Guided vertical slide',({box,X,Y,bolt})=>{
    for(const s of sides)Y(chrome,-.307,s*.049,1.369,1.55,.011)
    Y(alloy,-.307,0,1.374,1.567,.017)
    box(gold,-.319,1.369,0,.201,.027,.161)
    box(orange,-.185,1.322,0,.268,.074,.142)
    box(alloy,-.185,1.338,0,.296,.021,.158)
    for(const s of sides){
      const z=.052*s
      X(steel,-.34,-.024,1.309,z,.021)
      for(const x of [-.334,-.026])X(navy,x-.013,x+.014,1.309,z,.023)
      box(orange,-.325,1.362,.099*s,.082,.031,.047)
      bolt(-.366,1.362,.099*s,.009)
      box(alloy,-.185,1.319,.077*s,.206,.013,.009)
    }
    X(navy,-.337,-.028,1.313,0,.031)
    X(alloy,-.312,-.055,1.313,0,.032)
    Y(blue,-.203,.059,1.348,1.378,.01)
  })
  const slider=casting('Infeed push block · twin guide rods',({box,X,bolt})=>{
    for(const s of sides){
      X(chrome,-.719,-.1,1.309,s*.052,.012)
      X(steel,-.107,-.092,1.309,s*.052,.016)
      bolt(-.749,1.309,.052*s,.01)
    }
    X(chrome,-.719,-.121,1.313,0,.015)
    box(orange,-.734,1.304,0,.03,.079,.154)
    box(alloy,-.734,1.26,0,.052,.034,.110)
    box(chrome,-.698,1.259,0,.02,.036,.110)
    X(navy,-projection,-.748,1.31,0,.02)
  })
  const screw=casting('Lock screw',({X})=>{
    X(steel,0,-.007,0,0,.022);X(chrome,-.007,-.023,0,0,.016,6)
    X(dark,-.023,-.024,0,0,.009,6)
  })
  const sensor=casting('Infeed height sensor',({box,X})=>{
    box(orange,-.221,1.449,.115,.126,.026,.044)
    box(0x634489,-.215,1.419,.132,.066,.063,.037)
    box(steel,-.214,1.414,.152,.039,.02,.004)
    X(blue,-.26,-.248,1.426,.133,.008)
    box(0x54cb96,-.249,1.442,.136,.005,.008,.01)
  })
  return {clamp,lift,slider,screw,sensor}
}

// Retarget the existing two-link arms to the grip points and the socket axis.
// The walk, shoulder roll, head and leg motion still come from the shared crew rig.
function grip(tech){
  const bones=name=>tech.root.children.filter(o=>o.name===name)
  const upper=bones('Shirt sleeve'),lower=bones('Forearm'),glove=bones('Work glove')
  const tool=tech.root.getObjectByName('Compact impact driver')
  return (side,hold,work,release,turn)=>{
    const wrist=.049*Math.sin(4*pi*turn)
    tool.visible=work>.02||release>0
    for(let i=0;i<2;i++){
      const hand=glove[i],a=upper[i],b=lower[i],s=i*2-1
      const target=v(s*.107+side*.064,1.349,.481)
      const lock=i===0?v(-side*.034+.066*Math.sin(wrist),1.517-.066*Math.cos(wrist),.2895+.019*turn):v(.086+side*.064,1.437,.492)
      target.lerp(lock,work)
      hand.position.lerp(target,hold)
      const q=new T.Quaternion().setFromEuler(new T.Euler(-.32*(1-work),0,s*1.13*(1-work)+wrist))
      hand.quaternion.slerp(q,hold)
      if(!hold)continue
      const dir=v().subVectors(hand.position,a.position)
      const d=dir.length();dir.normalize()
      const reach=(.31**2-.277**2+d*d)/(2*d)
      const pole=v(s*.58,-1,-.17)
      b.position.copy(pole).addScaledVector(dir,-pole.dot(dir)).normalize()
        .multiplyScalar(Math.sqrt(Math.max(0,.31**2-reach**2))).addScaledVector(dir,reach).add(a.position)
      a.quaternion.setFromUnitVectors(down,v().subVectors(b.position,a.position).normalize())
      b.quaternion.setFromUnitVectors(down,v().subVectors(hand.position,b.position).normalize())
    }
  }
}

export function installPusher(parent){
  const parts=hardware(),root=group(parent,'Infeed · removable loading arms')
  const pairs=sides.map((s,i)=>{
    const arm=group(root,'Removable arm '+(i+1)),slide=group(arm,'Downstroke'),head=parts.slider.clone()
    arm.add(parts.clamp.clone());slide.add(parts.lift.clone(),head)
    if(i)arm.add(parts.sensor)
    const screw=parts.screw.clone()
    arm.add(screw)
    const tech=technician(4+i)
    root.add(tech.root);tech.root.rotation.y=pi/2
    const hands=grip(tech)
    return u=>{
      // Seat at .47, lock by .62, release both grips and retreat before .74.
      const time=8*u,phase=T.MathUtils.clamp((u-.005)/.406,0,1)
      const step=(phase<.15?phase*phase/.3:phase>.85?.85-(1-phase)**2/.3:phase-.075)/.85
      const dock=ease(.39,.47,u)
      const carried=2.52*step+.088*dock,travel=carried-2.608
      const work=ease(.47,.53,u),lock=ease(.53,.62,u),release=ease(.62,.684,u)
      const retreat=ease(.634,.973,u),walk=ease(0,.15,phase)-ease(.85,1,phase)+Math.sin(pi*retreat)
      const downstroke=ease(.74,.792,u)-ease(.885,.933,u)
      const push=ease(.795,.882,u)-ease(.936,.998,u)
      const align=1-ease(.32,.47,u)
      arm.position.set(face+travel,-.006*align,s*(pitch+.036*align))
      slide.position.y=-.135*downstroke
      head.position.x=.35*push
      screw.position.set(-.405-.019*(1-lock),1.517,s*.098)
      screw.rotation.x=lock*4*pi
      tech.root.visible=u<1
      tech.root.position.set(arm.position.x-.94+.023*work-1.54*retreat,0,arm.position.z+s*(.064+.37*retreat))
      tech.pose(carried-1.54*retreat,walk,0,time,1-release)
      hands(s,1-release,work,release,lock)
    }
  })
  function update(u){
    const t=T.MathUtils.clamp(u,0,1)
    for(const run of pairs)run(t)
  }
  update(0)
  return update
}
