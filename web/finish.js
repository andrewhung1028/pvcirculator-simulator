import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {available,phase,projectX,stops} from './process.js'

// Cosmetic surfaces only. Combine repeated fittings per material and per removable bay.
function fittings(group){
  const pieces=new Map()
  function add(material,geo,x,y,z){
    if(!pieces.has(material))pieces.set(material,[])
    pieces.get(material).push(geo.translate(x,y,z))
  }
  function panel(m,x,y,z,w,h,d,r=.006){
    const geo=r>0?new RoundedBoxGeometry(w,h,d,1,r):new T.BoxGeometry(w,h,d).toNonIndexed()
    add(m,geo,x,y,z)
  }
  function drum(m,x,y,z,r,h,horizontal=false){
    const geo=new T.CylinderGeometry(r,r,h,40).toNonIndexed()
    if(horizontal)geo.rotateX(Math.PI/2)
    add(m,geo,x,y,z)
  }
  function publish(){
    for(const [material,parts] of pieces){
      const mesh=new T.Mesh(mergeGeometries(parts),material)
      mesh.castShadow=!material.transparent
      mesh.receiveShadow=true
      group.add(mesh)
      for(const part of parts)part.dispose()
    }
    pieces.clear()
  }
  return {panel,drum,publish}
}

function screen(parent,x,y,z,w,h,pixels){
  const canvas=document.createElement('canvas')
  canvas.width=pixels
  canvas.height=Math.round(pixels*h/w)
  const map=new T.CanvasTexture(canvas)
  map.anisotropy=8
  map.colorSpace=T.SRGBColorSpace
  const mesh=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map,toneMapped:false,alphaTest:.25}))
  mesh.position.set(x,y,z)
  parent.add(mesh)
  return {c:canvas.getContext('2d'),map}
}

// A front-panel readout of the public animation. No inputs or equipment telemetry.
function operatorPanel(parent,x){
  const {c,map}=screen(parent,x,1.275,.865,.268,.476,512)
  const {panel,publish}=fittings(parent)
  const casing=new T.MeshStandardMaterial({color:0x9cabb5,metalness:.78,roughness:.23})
  const bezel=new T.MeshStandardMaterial({color:0x10141b,metalness:.24,roughness:.17})
  panel(casing,x,1.275,.82,.348,.558,.077,.016)
  panel(bezel,x,1.275,.851,.332,.542,.026,.012)
  publish()
  let last=''
  return ({time,run,plan})=>{
    const i=phase(time,plan)
    const key=[Math.round(time*10),run,plan].join('/')
    if(key===last)return
    last=key
    const rect=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h)}
    const text=(str,x,y,size,color='#f7fbff')=>{
      c.fillStyle=color;c.font='bold '+size+'px Arial';c.fillText(str,x,y)
    }
    const steel='#a1b5c8',green='#55e2af',gold='#ffd312'
    rect(0,0,512,912,'#101920')
    rect(0,0,512,94,'#f7fafb')
    text('PV Circulator',23,61,45,'#141e27')
    text('2.2',432,60,33,'#223042')
    text('LINE STATUS',24,142,23,steel)
    text(run?'RUNNING':time===7?'COMPLETE':time?'PAUSED':'READY',316,142,27,run?green:gold)
    for(const [j,s] of stops.entries()){
      const y=174+j*94,enabled=available(j,plan)
      const active=i===j&&time<7,done=enabled&&time>=j+1
      rect(14,y,484,85,active?'#335063':'#202f3c')
      rect(14,y,7,85,active?gold:done?green:'#4c6073')
      text('0'+(j+1),35,y+52,32,active?gold:steel)
      text(s.short,103,y+52,28,enabled?'#f7fbff':steel)
      c.beginPath();c.arc(451,y+42,14,0,Math.PI*2)
      c.fillStyle=active?gold:done?green:'#526375';c.fill()
    }
    rect(14,849,484,8,'#526375');rect(14,849,484*time/7,8,gold)
    text('SIMULATION',18,893,20,steel)
    text(plan.toUpperCase(),364,893,20)
    map.needsUpdate=true
  }
}

// Curves follow the centerlines of the three hoses on the public display mesh.
// Model corrugations around the curve, keeping a smooth cross section at close range.
function ducts(g,steel){
  const routes=[
    [[1.845,2.705,2.04],[1.86,2.84,2.05],[2,2.946,2.1],[2.14,2.911,2.166],[2.38,2.657,2.265],[2.59,2.432,2.35],[2.711,2.373,2.38],[2.795,2.37,2.38]],
    [[3.61,2.08,-.35],[3.446,2.097,-.16],[3.14,2.216,.2],[2.91,2.35,.578],[2.803,2.38,.88],[2.787,2.3,1.2],[2.84,2.08,1.6],[2.865,1.8,1.9],[2.775,1.625,2.03],[2.625,1.58,2.04]],
    [[3.61,2.08,.216],[3.457,2.102,.396],[3.266,2.235,.7],[3.201,2.29,.97],[3.198,2.217,1.2],[3.162,1.842,1.603],[3.029,1.42,1.9],[2.87,1.29,2.03],[2.625,1.276,2.04]]
  ]
  const m=new T.MeshStandardMaterial({color:0x6c8896,metalness:.38,roughness:.34,vertexColors:true})
  for(const route of routes){
    const path=new T.CatmullRomCurve3(route.map(p=>new T.Vector3(...p)))
    const length=path.getLength(),rows=Math.round(length/.032)*4
    const tube=new T.TubeGeometry(path,rows,.062,20)
    const {position,normal}=tube.attributes
    const tint=new T.BufferAttribute(new Float32Array(position.count*3),3)
    const v=new T.Vector3()
    for(let j=0;j<position.count;j++){
      const ring=Math.floor(j/21)
      const ridge=.5+.5*Math.cos(ring*Math.PI/2)
      const c=.48+.52*ridge
      tint.setXYZ(j,c,c,c)
      v.fromBufferAttribute(position,j).addScaledVector(new T.Vector3().fromBufferAttribute(normal,j),.005*ridge)
      position.setXYZ(j,v.x,v.y,v.z)
    }
    tube.setAttribute('color',tint)
    const mesh=new T.Mesh(tube,m)
    mesh.castShadow=mesh.receiveShadow=true
    g.add(mesh)
    for(const t of [.037/length,1-.037/length]){
      const clamp=new T.Mesh(new T.CylinderGeometry(.071,.071,.089,32),steel)
      clamp.position.copy(path.getPointAt(t))
      clamp.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),path.getTangentAt(t))
      g.add(clamp)
    }
  }
}

export function finish(group,invalidate){
  const bays=[]
  const paint=(color,metalness,roughness)=>new T.MeshStandardMaterial({color,metalness,roughness})
  const enamel=paint(0xeff1ef,.12,.34),gasket=paint(0x141b22,.12,.54)
  const alloy=paint(0xadb7be,.72,.29),bright=paint(0xe2e6ea,.84,.2)
  const dark=paint(0x34404a,.48,.32),gold=paint(0xffbb00,.35,.31)
  const glass=new T.MeshPhysicalMaterial({color:0x102638,roughness:.09,metalness:.26,
    clearcoat:1,clearcoatRoughness:.08,transparent:true,depthWrite:false,opacity:.69})
  // A diffuse softbox reflection across lacquer and a sharper strip along stainless.
  function softboxes(material,strength){
    material.onBeforeCompile=shader=>{
      shader.vertexShader='varying vec3 studioPoint;\n'+shader.vertexShader.replace('#include <project_vertex>',
        '#include <project_vertex>\nstudioPoint=(modelMatrix*vec4(transformed,1.)).xyz;')
      shader.fragmentShader='varying vec3 studioPoint;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
        vec3 r=reflect(normalize(studioPoint-cameraPosition),inverseTransformDirection(normal,viewMatrix));
        vec3 p=studioPoint;
        float soft=pow(clamp(.50+.5*cos(p.x*.84+.51*p.y+r.x*2.),0.,1.),3.);
        float f=clamp(p.y*.43+.12,0.,1.);
        float strip=pow(max(.0,cos(7.5*r.x+1.3*r.z)),7.);
        outgoingLight*=mix(vec3(.59,.64,.71),vec3(.99,1.,1.),f);
        outgoingLight+=${strength.toFixed(3)}*vec3(.83,.928,1.)*(.48*soft+.50*strip)*(.55+.45*f);
        #include <opaque_fragment>`)
    }
    material.customProgramCacheKey=()=>String(strength)
  }
  softboxes(enamel,.31)
  softboxes(glass,.29)
  const steel=paint(0xa6b0b7,.84,.19)
  softboxes(steel,.87)
  const lights=[]
  let lcd
  function bayGroup(a,b,n){
    const g=new T.Group()
    group.add(g)
    bays.push({g,x:(a+b)/2,n})
    return g
  }
  const panels=[[-7.67,-4.91,2],[-4.91,-2.15,3],[-2.15,.64,4],[.64,3.24,5],
    [3.24,3.805,5],[3.805,6.405,6],[6.405,6.97,6],[6.97,7.92,7]]
  for(const [a,b,n] of panels){
    const g=bayGroup(a,b,n)
    const {panel,drum,publish}=fittings(g)
    const W=b-a,small=n<4,narrow=W<.8
    const x=n===2?.235:0,y=small?1.275:1.115,w=n===7?.648:small?1.78:2.26,h=small?.18:.30
    const bottom=small?.869:.899,top=small?1.694:narrow?1.555:n===7?1.38:1.36
    const left=-W/2+.006,right=W/2-.006
    // Small radii on powder-coated folded edges catch the studio light.
    function face(l,r,lo,hi,z=.765){
      if(r-l>.008&&hi-lo>.008)panel(enamel,(l+r)/2,(lo+hi)/2,z,r-l-.004,hi-lo-.004,.026,.006)
    }
    face(left,right,top+.005,2.016)
    if(n===3){
      face(left,-.91,.034,bottom)
      face(.29,right,.034,bottom)
      face(-.91,.29,.83,bottom)
    }else if(n===4){
      face(left,right,.035,.389,.747)
      face(left+.02,right-.02,.50,.803,.971)
      panel(alloy,0,.511,.985,W-.07,.018,.012)
    }else face(left,right,.034,bottom)
    for(const level of [bottom,top])panel(alloy,0,level,.765,W-.01,.01,.012,0)
    if(narrow)face(left,right,bottom+.005,top-.005)
    else{
      const lo=y-h/2,hi=y+h/2
      face(left,right,bottom+.004,lo)
      face(left,right,hi,top-.004)
      face(left,x-w/2,lo-.003,hi+.003)
      face(x+w/2,right,lo-.003,hi+.003)
      panel(glass,x,y,.773,w,h,.005,0)
      for(const sign of [-1,1]){
        panel(gasket,x,y+sign*h/2,.777,w+.024,.024,.02)
        panel(gasket,x+sign*w/2,y,.777,.024,h,.02)
        panel(bright,x,y+sign*(h/2+.013),.779,w+.02,.003,.005,0)
      }
      panel(alloy,x,hi-.016,.781,w-.036,.003,.003,0)
      // Low-profile silk-screen on the operator side. No projecting handles on fixed panels.
      const label=screen(g,left+.44,1.861,.781,.74,.098,1024)
      const ctx=label.c
      ctx.fillStyle='#141d26';ctx.font='bold 124px Arial';ctx.fillText('0'+n,0,111)
      ctx.fillStyle='#f7b400';ctx.fillRect(173,18,10,96)
      ctx.font='bold 87px Arial';ctx.fillStyle='#25333d'
      ctx.fillText(stops[n-1].short,224,103,793)
      if(n===2){
        lcd=operatorPanel(g,-1.031)
        const mark=screen(g,-.341,.987,.782,.85,.093,1536)
        const {c}=mark
        const logo=document.querySelector('.wordmark img:last-child')
        const draw=()=>{if(logo.naturalWidth)c.drawImage(logo,0,0,c.canvas.width,c.canvas.height)}
        if(logo.complete)draw()
        else logo.addEventListener('load',()=>{draw();mark.map.needsUpdate=true;invalidate()},{once:true})
      }
      if(n!==4&&n!==7){
        for(let j=0;j<7;j++){
          panel(dark,right-.27,.16+j*.023,.779,.297,.011,.006,0)
          panel(enamel,right-.27,.167+j*.023,.784,.307,.009,.015,.003)
        }
      }
    }
    // Roof panels, feet and vertical joints. Leave extraction risers unobstructed.
    if(!narrow){
      const wing=small?.52:n===4?.52:.62
      const edges=n===7?[left,right]:[left,-wing,wing,right]
      for(let j=1;j<edges.length;j++)for(const z of [-.542,.319]){
        panel(enamel,(edges[j-1]+edges[j])/2,2.018,z,edges[j]-edges[j-1]-.008,.021,.851,.005)
      }
      for(const side of [-1,1]){
        const post=side*(W/2-.09)
        for(const z of [-.85,.64]){
          drum(alloy,post,-.027,z,.027,.127)
          drum(gasket,post,-.11,z,.063,.039)
          drum(bright,post,-.087,z,.058,.011)
        }
      }
    }
    for(const sign of [-1,1]){
      panel(alloy,sign*(W/2-.004),1.027,.757,.009,1.985,.018,0)
      for(const u of [.097,1.95])drum(alloy,sign*(W/2-.045),u,.779,.009,.004,true)
    }
    if(n!==3)panel(dark,0,.029,.746,W-.016,.041,.043)
    // Recessed pulls on the service side.
    const leaves=narrow||n===7?1:2
    for(let j=0;j<leaves;j++){
      const u=(j+.5-leaves/2)*(W-.09)/leaves
      const dir=j?-1:1
      const handle=u+dir*((W-.09)/leaves/2-.056)
      panel(gasket,handle,y,-1.008,.068,.198,.017,.008)
      panel(bright,handle+dir*.019,y,-1.018,.017,.179,.018)
      for(const v of [bottom+.055,top-.055]){
        drum(alloy,u-dir*((W-.09)/leaves/2-.023),v,-1.022,.014,.084)
      }
    }
    if(!narrow){
      const dx=n===7?.435:W/2-.04
      const lamp=paint(0x48af81,.12,.18)
      lights.push({lamp,n})
      drum(dark,dx,2.049,.676,.045,.013)
      drum(lamp,dx,2.102,.676,.045,.096)
      drum(bright,dx,2.154,.676,.044,.009)
      for(let j=0;j<4;j++)drum(alloy,dx,2.071+j*.02,.676,.0455,.002)
    }
    publish()
  }
  for(const shift of [0,3.165]){
    const g=bayGroup(shift,shift,shift===0?5:6)
    const {drum,panel,publish}=fittings(g)
    ducts(g,bright)
    // Polished collars, drawn-steel jackets and an access cover for the collectors.
    drum(steel,1.845,1.784,2.041,.207,1.596)
    for(const v of [1.015,1.079,1.818,2.23,2.524,2.578]){
      drum(dark,1.845,v,2.041,.215,.023)
      drum(bright,1.845,v+.006,2.041,.217,.014)
    }
    for(let j=0;j<10;j++){
      const a=j*Math.PI*.2
      drum(alloy,1.845+.201*Math.cos(a),2.593,2.041+.201*Math.sin(a),.009,.018)
    }
    const cyclone=new T.Mesh(new T.CylinderGeometry(.296,.139,.555,56),steel)
    cyclone.position.set(3.149,1.655,2.15)
    cyclone.castShadow=cyclone.receiveShadow=true
    g.add(cyclone)
    drum(steel,3.149,2.245,2.15,.301,.7)
    for(const y of [1.92,2.52])drum(bright,3.149,y,2.15,.311,.027)
    drum(dark,3.149,1.391,2.15,.161,.026)
    panel(enamel,3.899,1.794,2.599,.855,1.597,.028,.012)
    panel(dark,3.899,1.794,2.616,.793,1.507,.009)
    panel(enamel,3.899,1.794,2.625,.778,1.493,.016)
    for(const y of [1.225,2.346])panel(alloy,3.512,y,2.64,.037,.106,.029)
    panel(dark,4.226,1.81,2.638,.051,.18,.025)
    panel(bright,4.228,1.81,2.656,.022,.146,.016)
    for(let j=0;j<10;j++)panel(dark,3.898,1.141+j*.019,2.633,.482,.008,.008,0)
    panel(gold,3.898,2.366,2.636,.168,.043,.007)
    publish()
  }
  let lastPlan
  return state=>{
    const {plan,run,time}=state
    if(plan!==lastPlan){
      for(const {g,x,n} of bays){
        g.position.x=projectX(x,plan)
        g.visible=!(n===3&&plan!=='Premium'||n===6&&plan==='Economic')
      }
      lastPlan=plan
    }
    lcd(state)
    for(const {lamp,n} of lights){
      const active=run&&phase(time,plan)===n-1
      const live=available(n-1,plan)
      lamp.color.setHex(live?0x149865:0x747d7e)
      lamp.emissive.setHex(0x00fa72)
      lamp.emissiveIntensity=live?(active?1.45:.19):0
    }
  }
}
