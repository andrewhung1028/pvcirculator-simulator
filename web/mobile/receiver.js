// Upright receiver for the mobile layout. Metres, origin at floor centre.
// The nozzle and fitting locations are illustrative, not fabrication data.
export function receiver(T){
  const root=new T.Group()
  root.name='AIR RECEIVER · 300 L'
  root.userData.ports={
    inlet:{position:[0,.515,-.296],normal:[0,0,-1]},
    outlet:{position:[0,1.555,.296],normal:[0,0,1]}
  }
  const {PI,sin,cos}=Math,q=PI/2,front=-3*PI/4
  const paint=0xdce3e7,edge=0xb0bfc9,navy=0x1b3955,blue=0x27597f
  const dark=0x18232d,zinc=0x9fafbf,chrome=0xe0e8ed,brass=0xc89141,yellow=0xffbd10
  const parts=[[],[]]
  let yaw=0
  function add(g,tint,x=0,y=0,z=0,metal=false){
    g.translate(x,y,z).rotateY(yaw)
    parts[+metal].push([g,new T.Color(tint)])
  }
  function block(c,x,y,z,w,h,d,metal=false,angle=0){
    add(new T.BoxGeometry(w,h,d).rotateZ(angle),c,x,y,z,metal)
  }
  function post(c,x,y,z,r,h,n=24,metal=true){
    add(new T.CylinderGeometry(r,r,h,n),c,x,y,z,metal)
  }
  function neck(c,x,y,z,r,len,n=24,metal=true){
    add(new T.CylinderGeometry(r,r,len,n).rotateX(q),c,x,y,z,metal)
  }
  function ring(c,y,r,t,metal=false){
    add(new T.TorusGeometry(r,t,8,72).rotateX(q),c,0,y,0,metal)
  }
  // One lathed section keeps the Ø500 mm shell tangent to both dished ends.
  const profile=[]
  for(const s of [-1,1])for(let j=0;j<=14;j++){
    const a=(s<0?14-j:j)*q/14
    profile.push(new T.Vector2(.25*cos(a),(s<0?.292:1.664)+s*.117*sin(a)))
  }
  add(new T.LatheGeometry(profile,72),paint)
  for(const y of [.292,1.664]){
    ring(edge,y,.249,.003)
    ring(0xf3f5f6,y+.003,.249,.0017)
  }
  post(navy,0,1.132,0,.251,.119,72,false)
  ring(blue,1.193,.250,.0028)
  ring(yellow,1.069,.250,.0034)

  // Four folded saddles and low-profile anchor shoes leave the drain clear.
  for(let i=0;i<4;i++){
    yaw=i*q
    block(dark,0,.006,.213,.122,.012,.112)
    block(navy,0,.021,.213,.124,.018,.114)
    block(blue,0,.145,.222,.083,.234,.012)
    for(const s of [-1,1]){
      block(navy,s*.038,.14,.196,.009,.223,.048)
      post(zinc,s*.039,.034,.248,.011,.006)
      post(chrome,s*.039,.041,.248,.008,.01,6)
    }
    block(edge,0,.254,.235,.093,.056,.023)
  }
  // Inlet and outlet bosses share their end planes with the hose routes.
  for(const {position,normal} of Object.values(root.userData.ports)){
    yaw=normal[2]<0?PI:0
    const y=position[1]
    neck(edge,0,y,.247,.043,.019,40,false)
    neck(zinc,0,y,.265,.029,.023)
    neck(brass,0,y,.279,.032,.019,6)
    neck(chrome,0,y,.291,.025,.009)
    neck(dark,0,y,.295,.017,.002,24,false)
  }

  yaw=front
  // Large unnumbered pressure dial facing the service aisle.
  const level=1.486
  neck(zinc,0,level,.248,.049,.029)
  neck(dark,0,level,.264,.081,.029,48,false)
  neck(0xf8f9f6,0,level,.279,.073,.003,48,false)
  add(new T.TorusGeometry(.076,.005,10,48),chrome,0,level,.28,true)
  for(let i=-12;i<=12;i++){
    const a=i*PI/16
    block(i>=9?0xd64825:navy,.059*sin(a),level+.059*cos(a),.2815,
      i%3?.0018:.003,i%3?.007:.014,.0015,false,-a)
  }
  block(0xca3819,-.011,level+.016,.283,.004,.073,.002,false,.602)
  neck(navy,0,level,.285,.007,.003,20,false)
  // Top relief valve, side vent, cap and pull ring.
  post(edge,0,1.78,0,.048,.02,36,false)
  post(brass,0,1.802,0,.03,.033,6)
  post(brass,0,1.846,0,.027,.062)
  neck(brass,0,1.838,.036,.019,.068)
  neck(brass,0,1.838,.071,.024,.024,6)
  neck(dark,0,1.838,.083,.014,.002)
  post(zinc,0,1.88,0,.031,.013,6)
  post(yellow,0,1.902,0,.024,.036,24,false)
  post(chrome,0,1.928,0,.006,.019)
  add(new T.TorusGeometry(.021,.0035,8,32),zinc,0,1.956,0,true)
  // Bottom drain with a forward-facing valve and short downturned tail.
  post(zinc,0,.154,0,.022,.051,6)
  post(brass,0,.12,0,.018,.041)
  neck(brass,0,.113,.096,.012,.19)
  neck(brass,0,.113,.15,.021,.063,6)
  neck(zinc,0,.113,.201,.014,.05)
  post(zinc,0,.089,.22,.014,.063)
  post(brass,0,.061,.22,.016,.014,6)
  post(zinc,0,.141,.144,.008,.034)
  block(yellow,.031,.16,.144,.092,.01,.018)

  // Two indexed solids plus a curved, high-contrast name band.
  for(const [i,list] of parts.entries()){
    const positions=[],normals=[],colors=[],indices=[]
    for(const [g,color] of list){
      const {position,normal}=g.attributes,base=positions.length/3
      positions.push(...position.array)
      normals.push(...normal.array)
      for(let k=0;k<position.count;k++)colors.push(color.r,color.g,color.b)
      for(const k of g.index.array)indices.push(base+k)
      g.dispose()
    }
    const g=new T.BufferGeometry()
    for(const [key,array] of [['position',positions],['normal',normals],['color',colors]])
      g.setAttribute(key,new T.Float32BufferAttribute(array,3))
    g.setIndex(indices)
    const mesh=new T.Mesh(g,new T.MeshStandardMaterial({
      vertexColors:true,metalness:i?.52:.13,roughness:i?.32:.47
    }))
    mesh.castShadow=mesh.receiveShadow=true
    mesh.name=i?'Receiver fittings':'Receiver shell and feet'
    root.add(mesh)
  }
  if(typeof document!=='undefined'){
    const canvas=document.createElement('canvas')
    canvas.width=1024
    canvas.height=240
    const ctx=canvas.getContext('2d')
    ctx.fillStyle='#ffffff'
    ctx.textAlign='center'
    ctx.textBaseline='middle'
    ctx.font='700 96px Arial, sans-serif'
    ctx.fillText(root.name,512,124,977)
    const map=new T.CanvasTexture(canvas)
    map.colorSpace=T.SRGBColorSpace
    map.anisotropy=8
    const label=new T.Mesh(
      new T.CylinderGeometry(.252,.252,.104,48,1,true,front-.88,1.76),
      new T.MeshBasicMaterial({map,transparent:true,depthWrite:false}))
    label.position.y=1.132
    root.add(label)
  }
  return root
}
