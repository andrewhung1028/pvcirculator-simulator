import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'

const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const down=v(0,-1,0), turn=2*Math.PI, {sin,cos}=Math
const ease=(x,a=0,b=1)=>T.MathUtils.smoothstep(x,a,b)
const navy=0x203650, blue=0x304c69, seam=0x132538, rubber=0x18222d, grip=0x374651
const tape=0xf1f7ee, piping=0xdce72a, steel=0xb1c1cb
const fabric=new T.MeshStandardMaterial({vertexColors:true,roughness:.76})
const shell=new T.MeshStandardMaterial({vertexColors:true,roughness:.31,metalness:.11})
const alloy=new T.MeshStandardMaterial({vertexColors:true,roughness:.31,metalness:.53})

// Elliptical sections, with the last two entries optionally specifying a
// fore/aft offset and a start angle. Partial arcs lay the tape on the vest.
function loft(rows,n=16,arc=turn){
  const pos=[],idx=[]
  for(const [y,w,d,z=0,start=0] of rows){
    const k=pos.length/3
    for(let j=0;j<=n;j++){
      const a=start+arc*j/n
      pos.push(w*sin(a),y,z+d*cos(a))
      if(k&&j){
        const b=k+j-n-2
        idx.push(b,b+1,k+j-1,k+j-1,b+1,k+j)
      }
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

// Each moving bone has one indexed buffer, including all its trim and colours.
function bone(parent,name,material=fabric){
  const mesh=new T.Mesh(new T.BufferGeometry(),material)
  mesh.name=name
  mesh.castShadow=mesh.receiveShadow=true
  parent.add(mesh)
  const p=[],c=[],n=[],indices=[]
  function add(color,g,x=0,y=0,z=0,rx=0,ry=0,rz=0){
    const tint=new T.Color(color),base=p.length/3
    if(rx||ry||rz)g.applyMatrix4(new T.Matrix4().makeRotationFromEuler(new T.Euler(rx,ry,rz)))
    const a=g.attributes.position,b=g.attributes.normal
    for(let i=0;i<a.count;i++){
      p.push(x+a.getX(i),y+a.getY(i),z+a.getZ(i))
      n.push(b.getX(i),b.getY(i),b.getZ(i))
      c.push(tint.r,tint.g,tint.b)
    }
    if(g.index)for(const i of g.index.array)indices.push(base+i)
    else for(let i=0;i<a.count;i++)indices.push(base+i)
    g.dispose()
  }
  function oval(color,x,y,z,w,h,d,...r){
    add(color,new T.SphereGeometry(1,14,10).scale(w,h,d),x,y,z,...r)
  }
  function box(color,x,y,z,w,h,d,r=0,...angles){
    add(color,r?new RoundedBoxGeometry(w,h,d,1,r):new T.BoxGeometry(w,h,d),x,y,z,...angles)
  }
  function finish(){
    const g=mesh.geometry
    for(const [key,data] of [['position',p],['normal',n],['color',c]])g.setAttribute(key,new T.Float32BufferAttribute(data,3))
    g.setIndex(indices)
    return mesh
  }
  return {mesh,add,oval,box,finish}
}

function uniform(root,orange){
  const {add,box,oval,finish}=bone(root,'High visibility vest')
  const vest=orange?0xff620c:0xd6f627, edge=orange?piping:0xff710e
  const chest=[[.039,.177,.129],[.123,.165,.121],[.195,.171,.121],[.302,.196,.14,.004],
    [.39,.205,.145,.008],[.467,.201,.116],[.51,.182,.098],[.553,.079,.077],[.553,0,0]]
  add(vest,loft([[.039,0,0],...chest],28))
  const trim=(rows,color,gap,angle=0,arc=turn)=>add(color,loft(
    rows.map(([h,w,d,z=0])=>[h,w+gap,d+gap,z,angle-arc/2]),arc===turn?28:4,arc===turn?turn:arc))
  for(const [h,w,d] of [[.106,.168,.123],[.21,.175,.124]]){
    for(const [col,t,gap] of [[edge,.029,.003],[tape,.018,.005]]){
      const slope=h<.15?-.12:.20
      trim([[h-t,w-t*slope,d-t*slope*.66],[h+t,w+t*slope,d+t*slope*.66]],col,gap)
    }
  }
  for(const s of [-1,1]){
    for(const a of [s*.59,Math.PI+s*.59]){
      trim(chest.slice(3,8),edge,.003,a,.38)
      trim(chest.slice(3,8),tape,.005,a,.24)
      trim([[.238,.181,.13],chest[3]],edge,.003,a,.38)
      trim([[.238,.181,.13],chest[3]],tape,.005,a,.24)
    }
    box(navy,s*.095,.066,.101,.091,.067,.025,.008,0,.4*s)
    box(blue,s*.095,.088,.112,.094,.024,.018,.005,0,.4*s)
  }
  trim(chest.slice(0,8),seam,.007,0,.062)
  oval(navy,0,.532,.006,.101,.051,.09)
  box(seam,.067,.376,.149,.057,.087,.024,.008,0,.17)
  box(blue,.067,.385,.162,.044,.032,.006,.002,0,.17)
  box(rubber,.084,.447,.143,.007,.061,.008,.003)
  box(tape,-.067,.373,.152,.056,.029,.006,.002,0,-.18)
  return finish()
}

function face(body,index){
  const skin=[0xbe7952,0xe6aa7c,0x935a3c,0xd49668][index%4]
  const {mesh,add,oval,box,finish}=bone(body,'Face and neck')
  const hair=0x332722
  oval(skin,0,.007,0,.061,.094,.061)
  add(skin,loft([[.025,0,0,.047],[.035,.051,.068,.045],[.079,.08,.09,.022],
    [.14,.091,.106,.008],[.196,.088,.099],[.222,.069,.084],[.245,0,0]],24))
  oval(hair,0,.142,-.032,.092,.111,.096)
  for(const s of [-1,1]){
    oval(skin,.089*s,.105,.006,.017,.032,.019)
    box(hair,s*.085,.142,.037,.012,.064,.023,.005)
  }
  oval(skin,0,.102,.111,.017,.027,.018,-.3)
  oval(0x854c39,0,.069,.112,.022,.003,.003)
  const cap=bone(mesh,'Hard hat and wraparound safety glasses',shell)
  const color=index%2?0xffbf08:0xf8f9f8
  for(const s of [-1,1]){
    cap.box(rubber,s*.044,.139,.103,.09,.055,.03,.015,0,.26*s)
    cap.box(0x235b76,s*.044,.139,.108,.082,.043,.027,.013,0,.26*s)
    cap.box(0x91c2d2,s*.044,.151,.122,.054,.004,.002,0,0,.26*s)
    cap.box(rubber,s*.094,.14,.034,.012,.014,.128,.005)
    cap.box(color,s*.044,.259,0,.013,.016,.119,.007)
  }
  cap.box(seam,0,.14,.117,.026,.018,.01,.005)
  cap.oval(color,0,.187,.017,.131,.014,.159)
  cap.add(color,loft([[.183,.12,.138],[.205,.117,.134],[.241,.104,.115],
    [.266,.075,.092],[.273,.038,.066],[.273,0,0]],24))
  cap.box(color,0,.269,0,.04,.026,.157,.012)
  cap.box(navy,0,.222,.129,.043,.019,.005,.002,-.32)
  cap.box(0xfbd31b,0,.222,.133,.029,.008,.004,.001,-.32)
  for(const s of [-1,1])for(let j=0;j<3;j++)
    cap.box(grip,s*.109,.223,-.016+j*.018,.004,.01,.011,.002,0,0,s*.32)
  cap.finish()
  return finish()
}

function leg(root,side){
  const thigh=bone(root,'Cargo trousers')
  thigh.add(navy,loft([[-.441,.064,.063],[-.357,.079,.077],[-.201,.09,.094],
    [-.074,.096,.104],[0,.091,.097],[.055,.048,.053],[.065,0,0]]))
  thigh.box(blue,side*.087,-.209,.008,.036,.144,.139,.015)
  thigh.box(seam,side*.103,-.157,.008,.013,.042,.141,.006)
  thigh.box(steel,side*.11,-.164,.037,.006,.011,.023)
  thigh.oval(seam,0,-.422,0,.078,.082,.082)
  thigh.box(blue,0,-.411,.067,.104,.115,.032,.016)
  const calf=bone(root,'Reflective gaiter')
  calf.add(navy,loft([[-.424,.054,.064],[-.355,.06,.06],[-.32,.056,.059],
    [-.235,.064,.069,-.003],[-.125,.073,.077,-.012],[-.038,.069,.069],[0,.067,.065]]))
  calf.add(piping,loft([[-.277,.062,.068,-.003],[-.212,.068,.073,-.005]]))
  calf.add(tape,loft([[-.266,.065,.07,-.003],[-.225,.069,.075,-.005]]))
  const boot=bone(root,'Safety boot')
  boot.box(rubber,0,-.085,.058,.139,.03,.286,.013)
  boot.box(0x86705b,0,-.068,.058,.134,.012,.277,.005)
  boot.box(0x473f38,0,-.033,.055,.132,.087,.265,.036)
  boot.box(rubber,0,.003,0,.135,.142,.155,.034)
  boot.box(grip,0,-.041,.143,.13,.059,.101,.025)
  for(let i=0;i<3;i++)boot.box(0xb89565,0,.011+i*.012,.1-i*.013,.072,.008,.009,.003)
  return {upper:thigh.finish(),lower:calf.finish(),foot:boot.finish()}
}

function arm(root,side){
  const sleeve=bone(root,'Shirt sleeve')
  sleeve.add(navy,loft([[-.32,.057,.06],[-.286,.063,.064],[-.241,.057,.059],
    [-.112,.074,.071],[-.054,.078,.078],[.005,.075,.075],[.047,.052,.054],[.07,0,0]]))
  sleeve.add(blue,loft([[-.205,.067,.067],[-.128,.075,.074]]))
  sleeve.add(tape,loft([[-.179,.071,.072],[-.158,.073,.073]]))
  sleeve.oval(navy,0,-.31,0,.062,.063,.064)
  const cuff=bone(root,'Forearm')
  cuff.add(blue,loft([[-.279,.041,.042],[-.24,.048,.045],[-.221,.046,.046],
    [-.118,.06,.059],[-.057,.061,.062],[0,.054,.055]]))
  cuff.add(seam,loft([[-.283,.042,.044],[-.243,.05,.049]]))
  const hand=bone(root,'Work glove')
  hand.box(grip,0,0,0,.075,.094,.08,.026)
  hand.box(0x84939b,side*.032,0,0,.014,.068,.06,.006)
  for(let i=0;i<4;i++)hand.box(rubber,0,.031-i*.021,.034,.064,.021,.034,.009)
  hand.oval(0x697985,-side*.036,.013,.016,.017,.033,.021,-.55)
  if(side<0){
    const driver=bone(hand.mesh,'Compact impact driver',alloy)
    driver.box(rubber,0,-.007,0,.034,.14,.047,.012,-.08)
    driver.box(0xf6ae0b,0,-.066,0,.078,.03,.099,.009)
    driver.box(seam,0,-.085,0,.08,.018,.104,.005)
    driver.box(0xf9af0f,0,.066,0,.08,.078,.148,.026)
    driver.box(rubber,0,.066,-.063,.081,.08,.039,.019)
    for(const [r,len,z,col] of [[.034,.026,.075,grip],[.021,.025,.1,steel],
        [.014,.012,.117,rubber],[.006,.04,.14,steel],[.011,.021,.169,steel]]){
      driver.add(col,new T.CylinderGeometry(r,r,len,12),0,.066,z,Math.PI/2)
    }
    for(const s of [-1,1])for(let i=0;i<3;i++)driver.box(seam,s*.04,.068,-.029+i*.012,.004,.035,.005,.002)
    driver.finish()
  }
  return {upper:sleeve.finish(),lower:cuff.finish(),hand:hand.finish()}
}

// Two-link inverse kinematics. Project the knee/elbow pole into the plane
// perpendicular to the target direction and solve for the joint by cosine law.
function reach(chain,start,end,pole,a,b){
  const axis=v().subVectors(end,start)
  const d=axis.length()
  axis.normalize()
  const along=(d*d+a*a-b*b)/(2*d)
  const joint=pole.addScaledVector(axis,-pole.dot(axis)).normalize()
    .multiplyScalar(Math.sqrt(Math.max(0,a*a-along*along))).add(start).addScaledVector(axis,along)
  function place(mesh,p,q){
    mesh.position.copy(p)
    mesh.quaternion.setFromUnitVectors(down,axis.subVectors(q,p).normalize())
  }
  place(chain.upper,start,joint)
  place(chain.lower,joint,end)
}

export function technician(index=0){
  const root=new T.Group()
  root.name='Installation technician '+(index+1)
  const belt=bone(root,'Utility belt')
  belt.oval(navy,0,.004,0,.184,.119,.129)
  belt.add(rubber,loft([[-.008,.186,.133],[.041,.181,.133]]))
  belt.box(steel,0,.015,.135,.071,.036,.012,.003)
  belt.box(seam,.174,.002,-.056,.066,.106,.091,.012,0,.32)
  const hips=belt.finish(),body=uniform(root,index%2===0),head=face(body,index)
  const sides=[-1,1].map(s=>({s,arm:arm(root,s),leg:leg(root,s)}))
  const driver=root.getObjectByName('Compact impact driver')
  const cycle=1.24
  function pose(distance=0,walk=0,work=0,t=0,push=0){
    const p=T.MathUtils.clamp(push,0,1)
    const w=T.MathUtils.clamp(work,0,1)*(1-p),m=T.MathUtils.clamp(walk,0,1)*(1-w)
    driver.visible=p===0
    const phase=T.MathUtils.euclideanModulo(distance/cycle+index*.5,1)
    const swing=cos(turn*phase)*m,weight=sin(turn*phase)*m
    const action=t*6.4+index*1.74,twist=sin(action)*w
    const rise=.935-(.04+.023*cos(2*turn*phase))*m-.078*w+.004*twist
    hips.position.set(.027*weight+.015*w,rise,-.081*w)
    hips.rotation.set(0,-.105*swing-.082*w,.037*swing)
    body.position.copy(hips.position)
    body.rotation.set(.055*m+.47*w+.019*twist+.254*p,.112*swing*(1-.72*p)-.055*w,-.042*weight-.025*w,'YXZ')
    head.position.set(0,.563,0)
    head.rotation.set(.51*w+.024*twist-.138*p,-.09*swing+.072*w+.046*sin(t*1.6+index)*(1-w),0,'YXZ')
    for(const {s,leg,arm} of sides){
      const u=(phase+(s<0?.5:0))%1
      // The planted sole travels backwards at exactly the root's forward speed.
      // During swing a cubic brings the foot back with continuous velocity.
      const airborne=T.MathUtils.clamp((u-.52)/.48,0,1)
      const stride=cycle*(.26-u+ease(airborne))
      const pitch=(-.17*(1-ease(u,0,.11))+.46*ease(u,.425,.635)-.63*ease(u,.635,.95))*m
      const boot=leg.foot
      boot.rotation.set(pitch,.075*s,0,'YXZ')
      const pivot=pitch>0?.19:-.073
      const ankle=boot.position.set(s*(.109+.042*w),
        .1*cos(pitch)+pivot*sin(pitch)+m*.081*sin(Math.PI*airborne)**2,
        m*stride+s*.113*w+pivot*(1-cos(pitch))-.1*sin(pitch))
      const hip=v(s*.097,0,0).applyQuaternion(hips.quaternion).add(hips.position)
      reach(leg,hip,ankle,v(s*(.055+.32*w),0,1),.423,.419)

      const shoulder=v(.207*s,.489,0).applyQuaternion(body.quaternion).add(body.position)
      const hand=arm.hand
      hand.rotation.set(.74-.25*s*swing,0,0)
      const carried=v(.26*s,-.556+.029*Math.abs(swing),.061-.206*s*swing)
      carried.x+=body.position.x
      carried.y+=shoulder.y
      const target=s<0?v(0,.965,.52):v(.075,.977+.006*twist,.463)
      const set=new T.Quaternion().setFromEuler(new T.Euler(s<0?.022*twist:-.45,0,s<0?.19*twist:-.32))
      if(s<0)target.sub(v(0,.066,.1795).applyQuaternion(set))
      hand.quaternion.slerp(set,w)
      hand.position.lerpVectors(carried,target,w)
      hand.position.y+=.063*sin(w*Math.PI)
      // Hands stay on the cart's transverse handle even as the shoulders bob.
      if(p>0){
        hand.position.lerp(v(s*.19,.97,.5),p)
        hand.quaternion.slerp(set.setFromEuler(new T.Euler(-.46,0,s*Math.PI/2)),p)
      }
      reach(arm,shoulder,hand.position,v(s*.64,-.53,-1),.31,.277)
    }
  }
  pose()
  return {root,pose}
}
