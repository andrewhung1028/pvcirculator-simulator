import {fairing} from './aero.js'
import * as T from 'three'
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'

const white=0xf3f5f4, shell=0xdfe5e8, silver=0xb6c1c8, bright=0xe0e6ea, dark=0x253241,
      frame=0x303b47, gun=0x687583, seal=0x131c25, black=0x0b1118, tyre=0x20242a,
      glass=0x102638, amber=0xff9b22, yellow=0xffcc13, red=0xc41f2e, ice=0xe3f5ff
const tau=Math.PI*2, radius=.506, V=(...p)=>new T.Vector3(...p), sides=[-1,1]

// Bake by finish, including the smooth normals of rolled steel and tyres.
// Wheel pairs use a separate origin, on the live axle, and share geometry.
function batch(wheel=false){
  const buffers=new Map(),cube=new T.BoxGeometry(),cylinders=new Map()
  const mat=new T.Matrix4(),norm=new T.Matrix3(),v=V(),color=new T.Color()
  const q=new T.Quaternion(),up=V(0,1,0),dir=V()
  function add(g,c,x=0,y=0,z=0,w=1,h=1,d=1,rotation=null){
    const finish=wheel?'wheel':c===glass||c===ice?'glass':
      [silver,bright,gun].includes(c)?'metal':'paint'
    if(!buffers.has(finish))buffers.set(finish,{p:[],n:[],rgb:[],idx:[]})
    const b=buffers.get(finish),base=b.p.length/3
    mat.identity()
    if(rotation)mat.makeRotationFromQuaternion(rotation)
    mat.scale(v.set(w,h,d));mat.setPosition(x,y,z)
    norm.getNormalMatrix(mat);color.setHex(c)
    const {position,normal}=g.attributes,idx=g.index?.array
    for(let i=0;i<position.count;i++){
      v.fromBufferAttribute(position,i).applyMatrix4(mat);b.p.push(v.x,v.y,v.z)
      v.fromBufferAttribute(normal,i).applyNormalMatrix(norm);b.n.push(v.x,v.y,v.z)
      b.rgb.push(color.r,color.g,color.b)
    }
    for(let i=0;i<(idx?.length??position.count);i++)b.idx.push(base+(idx?idx[i]:i))
  }
  function box(c,x,y,z,w,h,d,r=0,angle=0){
    const rot=angle?q.setFromAxisAngle(v.set(0,0,1),angle):null
    if(!r)return add(cube,c,x,y,z,w,h,d,rot)
    const rounded=new RoundedBoxGeometry(w,h,d,r>.075?2:1,r)
    add(rounded,c,x,y,z,1,1,1,rot);rounded.dispose()
  }
  function tube(c,a,b,r,segments=10){
    if(!cylinders.has(segments))cylinders.set(segments,new T.CylinderGeometry(1,1,1,segments))
    dir.fromArray(b).sub(v.fromArray(a));const len=dir.length()
    q.setFromUnitVectors(up,dir.normalize())
    add(cylinders.get(segments),c,(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,r,len,r,q)
  }
  function surface(c,p,idx){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(idx)
    g.computeVertexNormals();add(g,c);g.dispose()
  }
  function plate(c,pts,z){
    const coords=pts.map(([x,y])=>new T.Vector2(x,y))
    surface(c,pts.flatMap(([x,y])=>[x,y,z]),T.ShapeUtils.triangulateShape(coords,[]).flat())
  }
  // Revolve a radial profile about Z. A partial turn is a pressed mudguard.
  function turn(c,x,y,profile,n=40,start=0,end=tau){
    const p=[],idx=[],stride=profile.length
    for(let i=0;i<=n;i++){
      const a=start+(end-start)*i/n
      for(let j=0;j<stride;j++){
        const [r,z]=profile[j],k=i*stride+j
        p.push(x+r*Math.cos(a),y+r*Math.sin(a),z)
        if(i&&j)idx.push(k-stride-1,k-1,k,k-stride-1,k,k-stride)
      }
    }
    surface(c,p,idx)
  }
  function finish(){
    const group=new T.Group()
    for(const [name,b] of buffers){
      const g=new T.BufferGeometry()
      for(const [key,arr] of [['position',b.p],['normal',b.n],['color',b.rgb]])g.setAttribute(key,new T.Float32BufferAttribute(arr,3))
      g.setIndex(b.idx);g.computeBoundingBox();g.computeBoundingSphere()
      const [roughness,metalness]={glass:[.18,.32],paint:[.51,.16],metal:[.31,.53],wheel:[.58,.21]}[name]
      const obj=new T.Mesh(g,new T.MeshStandardMaterial({vertexColors:true,roughness,metalness,side:T.DoubleSide}))
      obj.name=name;obj.castShadow=true;obj.receiveShadow=true;group.add(obj)
    }
    cube.dispose();for(const c of cylinders.values())c.dispose()
    return group
  }
  return {box,tube,surface,plate,turn,finish}
}

function wheelPair(steer){
  const {turn,tube,box,finish}=batch(true)
  for(const s of sides){
    const face=1.166, tread=steer ? .325:.278
    const disk=(c,x,y,r,a,b,n=24)=>tube(c,[x,y,s*a],[x,y,s*b],r,n)
    function tyreBody(z){
      const profile=[[.277,-1],[.335,-1],[.435,-.99],[.483,-.90],[.500,-.78],[radius,-.69]]
      for(const f of [-.43,0,.43])profile.push([radius,f-.054],[.493,f-.03],[.493,f+.03],[radius,f+.054])
      profile.push([radius,.69],[.500,.78],[.483,.90],[.435,.99],[.335,1],[.277,1])
      turn(tyre,0,0,profile.map(([r,k])=>[r,s*(z+(k-1)*tread/2)]),48)
      disk(gun,0,0,.288,z-tread,z-.025,36)
    }
    tyreBody(face)
    if(!steer)tyreBody(face-tread-.022)
    // Moulded sidewall rings, polished flange and a dished ventilated steel wheel.
    for(const r of [.324,.442])turn(0x32353b,0,0,[[r-.007,s*(face-.005)],[r,s*(face+.003)],[r+.007,s*(face-.005)]])
    turn(bright,0,0,[[.287,1.151],[.286,1.177],[.277,1.185],[.260,1.182],[.249,1.151],[.232,1.145],[.228,1.154]].map(([r,z])=>[r,z*s]))
    disk(silver,0,0,.23,1.11,1.154,40)
    disk(gun,0,0,.155,1.155,1.16,32)
    disk(bright,0,0,.105,1.156,1.195,28)
    disk(steer?silver:gun,0,0,.084,1.19,1.207,24)
    disk(bright,0,0,.055,1.206,1.21)
    for(let j=0;j<10;j++){
      const a=j*tau/10,co=Math.cos(a),si=Math.sin(a)
      disk(seal,.196*co,.196*si,.027,1.151,1.158,10)
      disk(bright,.128*co,.128*si,.015,1.159,1.182,6)
    }
    box(amber,.247,.011,s*1.163,.018,.012,.02)
  }
  return finish()
}

export function truck(length){
  const h=length/2,back=-h-.95,tip=h+.95,steerX=h+4.25
  const trailer=length>9?[-h+.51,-h+1.78,-h+3.05]:[-h+.49,-h+1.76]
  const tractor=[h-1.87,h-.53]
  const root=new T.Group(),axles=[]
  root.name='Side loader · tractor and semi-trailer'
  const {box,tube,plate,turn,surface,finish}=batch()
  const wheels=wheelPair(false)
  function axle(x,steer=false){
    const a=steer?wheelPair(true):wheels.clone()
    a.name=steer?'Steering axle':x<0?'Trailer axle':'Drive axle'
    a.position.set(x,radius,0);root.add(a);axles.push(a)
    tube(gun,[x,radius,-.96],[x,radius,.96],.084)
    box(dark,x,radius,0,.32,.29,.39,.07)
    for(const s of sides){
      box(frame,x,.78,s*.445,.48,.35,.18)
      if(!steer){
        const z=s*.575,edge=s*1.208
        turn(frame,x,radius,[[.551,z],[.585,z],[.585,edge],[.548,edge],[.548,z]],28,.17,Math.PI-.17)
        turn(gun,x,radius,[[.559,edge],[.562,edge+s*.008],[.575,edge+s*.008],[.577,edge]],28,.18,Math.PI-.18)
      }
      box(seal,x-.585,.405,s*(steer?1:.898),.036,.45,steer ? .35:.615)
      box(gun,x-.607,.57,s*(steer?1:.898),.01,.031,steer ? .35:.60)
    }
  }
  for(const x of [...trailer,...tractor])axle(x)
  axle(steerX,true)
  // Low-bed trailer with paired I-beams, crossmembers and an articulated fifth wheel.
  for(const s of sides){
    box(dark,0,1.197,s*.485,2*tip,.245,.084)
    for(const y of [1.082,1.319])box(frame,0,y,s*.485,2*tip,.042,.165)
    box(frame,0,1.252,s*1.17,2*tip,.168,.102)
    box(gun,0,1.346,s*1.17,2*tip,.028,.111)
    for(let x=back+.23;x<tip-.12;x+=.99){
      box(silver,x,1.264,s*1.224,.42,.042,.008)
      box(red,x+.31,1.264,s*1.224,.187,.042,.008)
    }
    for(let j=0;j<=6;j++){
      const x=back+.135+(2*tip-.27)*j/6
      box(black,x,1.196,s*1.224,.118,.054,.015)
      box(amber,x,1.196,s*1.235,.091,.033,.011)
    }
    box(dark,h+1.471,.828,s*.424,7.96,.22,.154)
    const lo=trailer.at(-1)+.77,hi=tractor[0]-.74,mid=(hi+lo)/2
    if(hi>lo+.35){
      for(let x=lo+.08;x<hi;x+=1.32)box(gun,x,.822,s*1.004,.085,.75,.08)
      for(let y of [.482,.786])box(silver,mid,y,s*1.065,hi-lo,.114,.058,.014)
      box(dark,mid,.77,s*.78,Math.min(1.6,hi-lo),.53,.375,.032)
    }
  }
  for(let x=back+.17;x<tip-.05;x+=.84)box(frame,x,1.253,0,.101,.142,2.317)
  for(const s of sides){
    box(frame,s*(h+.472),1.29,0,.94,.14,2.43)
    for(const j of sides)box(gun,s*(h-.095),1.38,j*1.122,.185,.04,.172)
  }
  box(gun,h-1.09,1.012,0,1.24,.106,1.024,.05)
  tube(black,[h-1.09,.90,0],[h-1.09,1.108,0],.287,24)
  box(dark,back+.097,1.106,0,.142,.39,2.454)
  box(silver,back+.064,.509,0,.098,.149,2.29,.024)
  box(shell,back+.018,1.105,0,.012,.165,.49)
  for(const s of sides){
    box(gun,back+.088,.762,s*.721,.088,.554,.086)
    box(seal,back+.030,1.081,s*.832,.043,.201,.651,.018)
    for(let j=0;j<3;j++){
      const z=s*(.659+j*.177)
      tube(j===0?bright:j===1?red:amber,[back+.001,1.079,z],[back+.020,1.079,z],.064,20)
    }
    box(red,back+.009,.505,s*.971,.017,.081,.26)
  }
  fairing(h,{box,tube,plate,surface},{white,shell,bright,silver,frame,gun,black,seal,glass,amber,ice})
  const body=finish()
  for(const m of [...body.children])root.add(m)
  function drive(metres){
    const angle=-metres/radius
    for(const a of axles)a.rotation.z=angle
  }
  return {root,drive}
}
