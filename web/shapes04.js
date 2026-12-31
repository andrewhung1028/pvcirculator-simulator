import * as T from 'three'
import {processColor} from './processStyle.js'

// Original S04 placement. X follows the line and Y is the vertical axis.
// The STEP belt top is 12 mm above the station's nominal pass line.
const datum=.012,turn=2*Math.PI,sides=[-1,1]
const letters=a=>a<0?'A':'B',across=b=>b<0?'N':'P'

// The centering rollers ride on linear guides. Solve the two pinned links
// from the rotary plate instead of sliding the rollers through their arms.
function guideLink(a,b){
  const center=a*.5455,slider=a*.555,pin=.065/Math.SQRT2
  const gap=a===b?.53281:.53460,span=Math.hypot(slider-center+b*pin,gap-pin)
  function point(angle){
    const c=Math.cos(angle),s=Math.sin(angle)
    const x=center+b*pin*(s-c),z=b*pin*(s+c)
    const armX=slider-x,armZ=b*Math.sqrt(span*span-armX*armX)
    return {x,z,tip:z+armZ,yaw:Math.atan2(armX,armZ)}
  }
  return {point,home:point(0),gap}
}

// Four 26-link carriers bridge the fixed lower supports and the moving
// screw nuts. Reuse the first STEP link and rotate it about its end pin.
function cableCarriers(root,link){
  const count=26,r=.1,pitch=.03,arc=Math.PI*r
  const batch=new T.InstancedMesh(link.geometry,link.material,4*count)
  batch.name='Frame screw cable carriers'
  batch.castShadow=batch.receiveShadow=true
  batch.instanceMatrix.setUsage(T.DynamicDrawUsage)
  batch.boundingSphere=new T.Sphere(new T.Vector3(0,1.44,0),1.32)
  link.removeFromParent()
  root.add(batch)
  const matrix=new T.Matrix4(),origin=new T.Matrix4().makeTranslation(.679804,-1.3485,.1695)
  const reverse=new T.Matrix4().makeRotationY(Math.PI)
  let previous
  return ({seat})=>{
    if(previous===seat)return
    previous=seat
    const start=(count*pitch-arc+.949804-.693-seat)/2
    function point(d){
      const t=T.MathUtils.clamp((d-start)/r,0,Math.PI)
      return {
        x:.949804-Math.min(d,start)-r*Math.sin(t)+Math.max(0,d-start-arc),
        y:1.3485-datum+r*(1-Math.cos(t))
      }
    }
    let n=0
    for(let i=0;i<count;i++){
      const {x,y}=point(i*pitch),next=point((i+1)*pitch)
      const angle=Math.atan2(next.y-y,x-next.x)
      for(const a of sides)for(const b of sides){
        matrix.makeRotationZ(angle)
        if(a>0)matrix.premultiply(reverse)
        matrix.setPosition(a*x,y,.0008+a*.001+b*.1693).multiply(origin)
        batch.setMatrixAt(n++,matrix)
      }
    }
    batch.instanceMatrix.needsUpdate=true
  }
}

export function bindFrameShapes(root,groups){
  const motion=[]
  function shift(name,x=0,y=0,z=0){
    const o=groups[name]
    if(o)o.position.set(x,y-datum,z)
  }
  for(const key in groups)shift(key)
  if(groups.chain04)motion.push(cableCarriers(root,groups.chain04))
  // Every vertex starts in the station coordinate system. Moving a pivot
  // rather than the geometry keeps the same surface reusable across models.
  function pivot(name,x,y,z){
    const obj=groups[name]
    if(!obj)return null
    const joint=new T.Group()
    joint.name=name+' joint'
    root.add(joint)
    joint.position.set(x,y-datum,z)
    joint.add(obj)
    obj.position.set(-x,-y,-z)
    return joint
  }
  function spin(name,x,y,z,axis,angle){
    const axle=pivot(name,x,y,z)
    if(axle)motion.push(p=>axle.rotation[axis]=angle(p))
  }
  // End sensors look through the inlet roller gap and over the leading
  // rail. Align the exit lens with the reference panel, not with a pulley.
  shift('entry',.09,-.075,-.008)
  shift('gaugeB',.003)
  if(groups.obstacle){
    const receiver=groups.obstacle.clone()
    receiver.rotation.y=Math.PI
    root.add(receiver)
  }
  // The negative-Z head in the assembly faces away from its reflector.
  // Reverse it about its own centre, then move it with the matching bracket.
  const lens=pivot('beamLensN',1.4733,1.04835,-.5809)
  if(lens){
    lens.rotation.y=Math.PI
    lens.position.z-=.061
  }
  // The display laminate is thicker than the production section. Preserve
  // the lower edge contact of the tool and the top stop of the lifted sheet.
  shift('upper',0,.017)
  motion.push(p=>shift('lift',0,.005+.0965*p.lift))
  spin('drive',-1.068,.98,0,'z',p=>-3.086*p.feed/.032)
  spin('idler',1.068,.98,0,'z',p=>-3.086*p.feed/.032)
  spin('inInner',-1.299,.9925,0,'z',p=>-3.086*p.feed/.02)
  spin('inOuter',-1.469,.9925,0,'z',p=>-3.086*p.feed/.02)
  spin('outInner',1.3145,.982,0,'z',p=>-3.086*p.out/.03)
  spin('outOuter',1.4665,.982,0,'z',p=>-3.086*p.out/.03)
  spin('crossFront',0,.480,.8135,'x',p=>1.94*p.discharge/.0375)
  spin('crossRear',0,.480,-.736,'x',p=>1.94*p.discharge/.0375)

  // Supplemental cues and simple housings for bodies with no STEP surface.
  // A single batch draws the pressure contacts, switch lights and belt marks.
  const details=[],matrix=new T.Matrix4(),color=new T.Color()
  const detail=(w,h,d,paint,locate)=>details.push({w,h,d,paint,locate})
  const fixed=(x,y,z)=>()=>[x,y,z]
  const {hydraulic,motor,digital,analog}=processColor
  const iron=0x687e8d,dark=0x192532
  // A handful of drive occurrences have no triangulatable surfaces.
  // Span the gap between each remaining shaft, mounting flange and cover.
  detail(.118,.088,.088,motor,fixed(-1.090,.64775,.94375))
  detail(.060,.060,.096,motor,fixed(-.96526,.89907,.3365))
  detail(.09,.09,.088,iron,fixed(-1.359,.781,.6405))
  for(const a of sides){
    const key=letters(a),cam=pivot('cam'+key,a*.5455,0,0)
    const links=sides.map(b=>{
      const link=guideLink(a,b)
      const joint=pivot('link'+key+across(b),link.home.x,0,link.home.z)
      return {...link,joint,b}
    })
    // Stop the cam as soon as the first 25 mm radius roller touches the
    // 995 mm outer width. Both links and all four rollers follow one shaft.
    let lo=0,hi=Math.PI/2
    for(let j=0;j<26;j++){
      const angle=(lo+hi)*.5
      const gap=Math.min(...links.map(l=>Math.abs(l.point(-angle).tip)+.061))
      if(gap>.5225)lo=angle
      else hi=angle
    }
    motion.push(p=>{
      const angle=-lo*p.guide
      if(cam)cam.rotation.y=angle
      for(const {b,home,point,joint} of links){
        const next=point(angle)
        shift('jaw'+key+across(b),0,0,next.tip-home.tip)
        if(joint){
          joint.position.x=next.x
          joint.position.z=next.z
          joint.rotation.y=next.yaw-home.yaw
        }
      }
    })
    spin('screw'+key,0,1.256,0,'x',p=>a*turn*p.seat/.005)
    spin('gear'+key,a*.051,.67,.973,'y',p=>a*turn*p.discharge*3)
    // Portal flags move with the two nuts. The switch row is fixed, with
    // home at the flag and the outer switch 311 mm beyond it.
    shift('limit'+key+'Home',a*.003)
    shift('limit'+key+'Out',-a*.006)
    shift('endEye'+key+'In',-a*.022)
    shift('endEye'+key+'Out',-a*.022)
    shift('catchEye'+key+'In',a*.021)
    shift('catchEye'+key+'Out',-a*.01)
    motion.push(p=>{
      shift('seat'+key,a*p.seat)
      // The exported end plates start at 755 mm and the fully extended
      // catch starts at 765.5 mm. Register both to the fixed showroom rail.
      shift('short'+key,a*(p.endTravel-.022),.0175)
      shift('catch'+key,a*(.2245+p.catchTravel))
    })
    detail(.148,.085,.085,motor,fixed(a*1.144,1.403,0))
    detail(.058,.08,.12,iron,fixed(a*1.207,1.244,0))
    for(const i of [-1,1]){
      detail(.012,.089,.089,dark,fixed(a*1.144+i*.066,1.403,0))
    }
    for(const b of sides){
      const side=across(b)
      // The double-ended THD arm turns about the transverse cylinder,
      // bringing its lower end down outside the rail. Retraction traps
      // the section between its outside cheek and the inner blade face.
      const clamp=pivot('clamp'+key+side,a*.5285,1.2135,0)
      if(clamp)motion.push(p=>{
        clamp.rotation.z=-a*(1-p.rotate)*Math.PI/2
        clamp.position.y=1.2135+.0175-datum
        clamp.position.z=b*(.016+p.sideTravel+.03*(1-p.press))
      })
      detail(.084,.165,.13,hydraulic,fixed(a*.31,.79,b*.2))
      detail(.232,.066,.063,hydraulic,p=>[a*(.767+p.endTravel),1.209,b*.387])
      detail(.097,.004,.026,hydraulic,p=>[a*(.720+p.endTravel),1.1174,b*.362])
      detail(.043,.015,.005,p=>p.weigh?0x29c999:analog,fixed(a*.776,.927,b*.541))
      // One status cue per rotating arm. Only the diagonal pair have
      // physical photoeyes in the source assembly.
      const lamp=p=>[a*.5285,1.255,b*(.399+p.sideTravel)]
      detail(.036,.009,.03,dark,lamp)
      detail(.026,.012,.02,p=>p.clamped?0x7be871:dark,lamp)
    }
  }
  for(const b of sides){
    const side=across(b)
    // Keep the through-beam and reflector opposite one another, directly
    // under the separated long rail. Both diagonal clamp eyes follow MF-06.
    shift('beam'+side,0,0,b*.061)
    motion.push(p=>{
      shift('side'+side,0,.0175,b*p.sideTravel)
      shift('tip'+side,0,.0175,b*(p.sideTravel-p.compression-.001))
      shift('clampEye'+side,b*.0401,.0175+.07,b*p.sideTravel)
    })
    // The original pair of 0114 brackets have empty M4 holes at Y750.
    detail(.004,.004,.022,digital,fixed(0,.750,b*.612))
    for(const i of [-1,0,1]){
      const x=i*.575,sx=i?i*.487:.088
      detail(.06,.06,.216,hydraulic,fixed(i?i*.603:-.028,i?1.14:1.1755,b*.19))
      detail(.13,.004,.035,hydraulic,p=>[x,1.1174,b*(.4145+p.sideTravel)])
      const lamp=h=>p=>[sx,h,b*(.418+p.sideTravel)]
      detail(.052,.052,.015,digital,lamp(1.18))
      detail(.039,.015,.019,p=>p.reedOn?0x70dd65:dark,lamp(1.19))
      detail(.039,.012,.019,p=>p.halfOpen?0x00d9d3:dark,lamp(1.17))
    }
    for(let i=0;i<12;i++)detail(.008,.001,.111,iron,p=>[-1.06+2.12*((i/12+p.feed*1.45)%1),1,b*.391])
    for(let i=0;i<8;i++)detail(.01,.003,.077,iron,p=>[b*(1.17-1.1*((i/8+p.discharge)%1)),.559,.973])
  }
  for(let i=0;i<14;i++)detail(2.23,.002,.009,iron,p=>[0,.508,-.71+1.52*((i/14+p.discharge*1.27)%1)])
  const marks=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshStandardMaterial({metalness:.32,roughness:.43}),details.length)
  marks.name='Frame removal contacts and indicators'
  marks.castShadow=marks.receiveShadow=true
  marks.boundingSphere=new T.Sphere(new T.Vector3(0,.7,0),2.15)
  marks.instanceMatrix.setUsage(T.DynamicDrawUsage)
  root.add(marks)
  return p=>{
    for(const update of motion)update(p)
    details.forEach(({w,h,d,paint,locate},i)=>{
      const [x,y,z]=locate(p)
      marks.setMatrixAt(i,matrix.makeScale(w,h,d).setPosition(x,y,z))
      marks.setColorAt(i,color.setHex(typeof paint==='function'?paint(p):paint))
    })
    marks.instanceMatrix.needsUpdate=marks.instanceColor.needsUpdate=true
  }
}
