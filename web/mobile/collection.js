import * as T from 'three'
import {windows} from './cycle.js'
import {stageTicks} from '../timing.js'
import {bagLayout} from './layout.js'

// DC10 publishes indexed batches by finish. Keep each original triangle and
// share its vertex attributes when a batch needs two different Process styles.
function extract(mesh,name,inside){
  const g=mesh.geometry,p=g.attributes.position,idx=g.index.array
  const selected=[],rest=[]
  const match=i=>inside(p.getX(i),p.getY(i),p.getZ(i))
  for(let i=0;i<idx.length;i+=3){
    const a=idx[i],b=idx[i+1],c=idx[i+2]
    const dest=match(a)&&match(b)&&match(c)?selected:rest
    dest.push(a,b,c)
  }
  g.setIndex(rest)
  const detail=new T.BufferGeometry()
  for(const [key,attr] of Object.entries(g.attributes))detail.setAttribute(key,attr)
  detail.setIndex(selected)
  const part=new T.Mesh(detail,mesh.material)
  part.name=name
  part.castShadow=part.receiveShadow=mesh.castShadow
  return part
}

export function collectorParts(layers,cutaway,switchFinish){
  // Both CX-505 cones and boots are forward of the cabinet, under the top cap.
  const body=layers.dust.getObjectByName('enamel')
  const cyclone=extract(body,'Cyclone jackets',(x,y,z)=>z< -5.09&&y>1.08&&y<2.64)
  body.add(cyclone)
  switchFinish(cyclone,cutaway.barrel)
  // B17–B24 are the eight air equipment mounts. B01 and B02 on the
  // adjacent filter share the same X range at Z = -4.914 and -6.034.
  for(const base of layers.supportFeet.children){
    const mount=extract(base,'Air equipment mounts',(x,y,z)=>
      x< -2.68&&(x< -3.2||Math.abs(z+4.914)>.05&&Math.abs(z+6.034)>.05))
    layers.air.add(mount)
  }
}

// Illustrative paths in assembly metres. Coarse chips fall into the filter
// bag. Fines rise to the side link, enter tangentially and spiral down the cone.
function path(filter,cyclone,fine,lane){
  const points=[],r=.124+.011*lane
  const add=(x,y,z)=>points.push(new T.Vector3(x,y,z))
  add(filter.x,1.683,filter.z+.21)
  add(filter.x,1.683,filter.z+.09)
  for(let i=0;i<=24;i++){
    const t=i/24,a=1.57+t*(fine?7.9:4.8)
    add(filter.x+r*Math.cos(a),1.68+(fine?.719:-.38)*t,filter.z+r*Math.sin(a))
  }
  if(fine){
    const z=cyclone.z+.21
    add(filter.x,2.399,z-.145)
    add(filter.x+.21,2.399,z-.145)
    add(cyclone.x-.24,2.399,z-.145)
    add(cyclone.x-.1,2.399,z-.145)
    for(let i=0;i<=64;i++){
      const t=i/64,y=2.399-1.31*t,a=-1.57+(18.8+lane*.6)*t
      const radius=(.1+.125*T.MathUtils.clamp((y-1.434)/.5,0,1))*(.72+.038*lane)
      add(cyclone.x+radius*Math.cos(a),y,z+radius*Math.sin(a))
    }
  }
  return new T.CatmullRomCurve3(points)
}

export function materialFlow(parent){
  const chip=new T.IcosahedronGeometry(1,0),pose=new T.Object3D()
  const streams=[]
  for(const mill of [0,1]){
    for(const fine of [false,true]){
      const count=fine?120:32
      const mesh=new T.InstancedMesh(chip,new T.MeshStandardMaterial({
        color:fine?0x006980:0xe46709,roughness:.56
      }),count)
      mesh.name='Mill '+(mill+1)+(fine?' fines':' chips')
      mesh.frustumCulled=false
      mesh.visible=false
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
      parent.add(mesh)
      const lanes=Array.from({length:5},(_,i)=>path(bagLayout[2*mill],bagLayout[2*mill+1],fine,i))
      streams.push({mesh,lanes,mill,fine,count})
    }
  }
  // Use the panel timeline for pause, rewind and playback at any speed.
  return progress=>{
    for(const {mesh,lanes,mill,fine,count} of streams){
      const window=windows[3+mill]
      const tick=stageTicks(window,Math.max(0,Math.min(1,progress-3-mill)))
      const t=(tick-window[4][1])/100,cut=(window[5][1]-window[4][1])/100
      const duration=fine?3.4:1.5
      mesh.visible=t>0&&t<cut+duration
      if(!mesh.visible)continue
      let n=0
      for(let i=0;i<count;i++){
        const age=t/duration-(i+.35*Math.sin(i*9))/count
        const u=age-Math.floor(age)
        if(age<0||t-u*duration>cut)continue
        lanes[i%lanes.length].getPointAt(u,pose.position)
        const spin=u*16+i
        pose.rotation.set(spin,spin*.43,spin*.81)
        const size=Math.min(1,u*60,(1-u)*60)*(.94+.17*Math.sin(i*7))
        pose.scale.set(fine?.014:.027,.012,fine?.014:.019).multiplyScalar(size)
        pose.updateMatrix()
        mesh.setMatrixAt(n++,pose.matrix)
      }
      mesh.count=n
      mesh.instanceMatrix.needsUpdate=true
    }
  }
}
