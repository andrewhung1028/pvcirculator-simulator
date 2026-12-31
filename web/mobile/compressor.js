import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

// Illustrative unbranded compressor enclosure.
// Operator side -Z. The +Z take-off is a layout assumption.
export function compressor(){
  const root=new T.Group()
  root.name='10 HP screw compressor'
  const white=0xe6e9eb,silver=0xcdd4da,trim=0xa7b2bc,navy=0x15304c,
    dark=0x16232f,black=0x09121b,blue=0x005791
  const parts=[]
  function add(g,c,x,y,z){
    g.translate(x,y,z)
    g.deleteAttribute('uv')
    const n=g.attributes.position.count,rgb=new Float32Array(3*n),color=new T.Color(c)
    if(!g.index)g.setIndex(Array.from({length:n},(_,i)=>i))
    for(let i=0;i<n;i++)color.toArray(rgb,i*3)
    g.setAttribute('color',new T.BufferAttribute(rgb,3))
    parts.push(g)
  }
  function box(c,x,y,z,w,h,d,r=0){
    add(r?new RoundedBoxGeometry(w,h,d,2,r):new T.BoxGeometry(w,h,d),c,x,y,z)
  }
  function disc(c,x,y,z,r,len,n=28){
    add(new T.CylinderGeometry(r,r,len,n).rotateX(Math.PI/2),c,x,y,z)
  }
  // Open fork pockets run the full depth of the skid.
  const base=new T.Shape()
  base.moveTo(-.394,0);base.lineTo(.394,0);base.lineTo(.394,.127);base.lineTo(-.394,.127);base.closePath()
  for(const s of [-1,1]){
    const x=.221*s,h=new T.Path()
    h.moveTo(x-.085,.019);h.lineTo(x-.085,.097);h.lineTo(x+.085,.097);h.lineTo(x+.085,.019);h.closePath()
    base.holes.push(h)
    for(const k of [-1,1]){
      for(const a of [-1,1])box(trim,x,.058+a*.041,.497*k,.179,.004,.004)
    }
  }
  add(new T.ExtrudeGeometry(base,{depth:.992,bevelEnabled:false}),navy,0,0,-.496)
  box(dark,0,.61,0,.78,.976,.966,.023)
  box(silver,0,1.102,0,.8,.056,1,.019)
  box(silver,0,.15,0,.798,.05,.996,.013)
  // Removable painted doors and continuous return around the corners.
  for(const s of [-1,1]){
    box(white,s*.367,.625,0,.062,.898,.982,.017)
    box(white,s*.389,.625,0,.018,.89,.873,.007)
    box(white,0,.625,s*.482,.671,.895,.017,.008)
    for(const y of [.262,.871]){
      box(dark,s*.303,y,s*.492,.027,.053,.006,.003)
      disc(trim,s*.303,y,s*.496,.009,.003)
      box(black,s*.303,y,s*.498,.003,.011,.001)
    }
    // Intake and discharge louvres with inset screens and turned edges.
    const y=s>0?.736:.527
    box(trim,s*.396,y,.015,.005,.512,.648,.002)
    box(black,s*.398,y,.015,.002,.49,.632)
    for(let j=-9;j<=9;j++)box(silver,s*.399,y+j*.025,.015,.002,.012,.617)
    for(const z of [-.14,.17])box(dark,s*.399,y,z,.002,.49,.005)
  }
  for(const x of [-.171,.171]){
    box(black,x,.665,.492,.203,.642,.004)
    for(let j=-11;j<=11;j++)box(trim,x,.665+.027*j,.495,.193,.011,.004)
  }
  box(navy,0,.268,-.492,.48,.103,.005,.002)
  for(let j=-2;j<=2;j++)box(silver,0,.268+j*.019,-.496,.462,.009,.005)
  // Top ventilation grille.
  box(dark,0,1.131,.104,.558,.002,.56)
  for(let j=-12;j<=12;j++)box(trim,0,1.1335,.104+j*.021,.545,.003,.009)
  // Operator panel, touch display and recessed emergency stop.
  box(navy,0,.873,-.491,.54,.222,.008,.004)
  box(black,.046,.873,-.496,.273,.168,.005,.002)
  box(0x24678b,.046,.873,-.4985,.237,.129,.001)
  box(0x94e5eb,.046,.915,-.4992,.211,.012,.0005)
  for(let i=0;i<5;i++)box(i===4?0x4cd2ad:0x8bbad2,.13-i*.042,.841,-.4992,.035,.029,.0005)
  disc(0xffca14,-.177,.873,-.496,.048,.003)
  disc(0x9a1e15,-.177,.873,-.498,.031,.002)
  disc(0xe42d1b,-.177,.873,-.499,.025,.002)
  box(navy,0,.5,-.492,.37,.06,.005,.002)
  // Assumed air outlet centre, flush with the rear envelope.
  disc(navy,0,.78,.494,.047,.006)
  disc(0xc2984d,0,.78,.497,.032,.005,6)
  disc(black,0,.78,.499,.017,.002)
  const mesh=new T.Mesh(mergeGeometries(parts),new T.MeshStandardMaterial({vertexColors:true,roughness:.47,metalness:.16}))
  mesh.castShadow=mesh.receiveShadow=true
  root.add(mesh)
  for(const g of parts)g.dispose()
  if(typeof document!=='undefined'){
    const canvas=document.createElement('canvas')
    canvas.width=1024;canvas.height=512
    const ctx=canvas.getContext('2d')
    ctx.textAlign='center';ctx.textBaseline='middle'
    ctx.fillStyle='#f7fbff';ctx.font='bold 76px Arial, sans-serif'
    ctx.fillText('10 HP    /    7.5 kW',512,398,677)
    const map=new T.CanvasTexture(canvas)
    map.colorSpace=T.SRGBColorSpace;map.anisotropy=8
    const label=new T.Mesh(new T.PlaneGeometry(.54,.27),new T.MeshBasicMaterial({map,transparent:true,depthWrite:false}))
    label.position.set(0,.575,-.496);label.rotation.y=Math.PI
    root.add(label)
  }
  return root
}
