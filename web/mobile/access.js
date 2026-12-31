// Illustrative handling directions, in fixed site coordinates. Seen from +Y,
// +X runs right and the operator side (−Z) is up the page.
import {bagLayout} from './layout.js'
export function access(T){
  const root=new T.Group()
  root.name='Operator-side access'
  const atlas=document.createElement('canvas')
  atlas.width=2048
  atlas.height=1024
  const ctx=atlas.getContext('2d')
  const scale=160,ink='#122c46'
  const positions=[],uv=[],indices=[]
  // Four small quads share one texture. No full-site transparent overlay.
  function patch(u,v,x,z,width,height,paint){
    ctx.save()
    ctx.setTransform(scale,0,0,scale,u+width*scale/2,v)
    ctx.lineJoin='round'
    paint()
    ctx.restore()
    const n=positions.length/3
    for(const [i,j] of [[0,0],[0,1],[1,1],[1,0]]){
      positions.push(x+(i-.5)*width,.018,z+j*height)
      uv.push((u+i*width*scale)/atlas.width,1-(v+j*height*scale)/atlas.height)
    }
    indices.push(n,n+1,n+2,n,n+2,n+3)
  }
  function arrow(x,start,end,w){
    const direction=Math.sign(end-start),neck=end-direction*w*.56
    ctx.beginPath()
    ctx.moveTo(x-w*.17,start)
    ctx.lineTo(x+w*.17,start)
    ctx.lineTo(x+w*.17,neck)
    ctx.lineTo(x+w*.5,neck)
    ctx.lineTo(x,end)
    ctx.lineTo(x-w*.5,neck)
    ctx.lineTo(x-w*.17,neck)
    ctx.closePath()
    ctx.strokeStyle='#ffffff'
    ctx.lineWidth=.124
    ctx.stroke()
    ctx.fillStyle='#ffd41c'
    ctx.fill()
    ctx.strokeStyle=ink
    ctx.lineWidth=.052
    ctx.stroke()
  }
  function label(text,y,w,x=0){
    ctx.save()
    ctx.translate(x,0)
    ctx.beginPath()
    ctx.roundRect(-w/2,y-.368,w,.736,.129)
    ctx.strokeStyle='#ffffff'
    ctx.lineWidth=.059
    ctx.stroke()
    ctx.fillStyle=ink
    ctx.fill()
    ctx.fillStyle='#ffffff'
    ctx.textAlign='center'
    ctx.textBaseline='middle'
    ctx.translate(0,y+.02)
    ctx.scale(.01,.01)
    ctx.font='bold 56px Manrope, Arial, sans-serif'
    ctx.fillText(text,0,0,(w-.31)*100)
    ctx.restore()
  }
  // Keep both end markings outside the lifted end panels. The nearer
  // edge of the open side panel is farther out at the frame-cart bay.
  // Keep the badge above the footprint dimension on narrow screens.
  patch(14,14,-11.15,-4.30,2.82,3.00,()=>{
    arrow(0,1.11,2.86,1.04)
    label('Infeed',.46,1.88,-.03)
  })
  patch(612,14,3.2,-3.73,3.28,2.43,()=>{
    arrow(0,2.29,1.11,1.04)
    label('Outfeed',.46,2.43,.27)
  })
  patch(1260,14,-5.82,-6.62,3.60,2.59,()=>{
    arrow(0,2.45,1.13,1.04)
    label('Frame cart',.46,3.34)
  })
  const bags=bagLayout.map(b=>b.x)
  const mid=(bags[0]+bags[3])/2
  patch(14,546,mid,-12.03,4.68,2.85,()=>{
    for(const x of bags)arrow(x-mid,2.75,.92,.774)
    label('Bag change',.437,3.73)
  })
  const map=new T.CanvasTexture(atlas)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=4
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setIndex(indices)
  const layer=new T.Mesh(geo,new T.MeshBasicMaterial({
    map,transparent:true,depthWrite:false,toneMapped:false
  }))
  layer.name='Infeed · Frame cart · Bag change · Outfeed'
  layer.renderOrder=2
  root.add(layer)
  return root
}
