import * as T from 'three'
import {projectX,stops} from './process.js'

// Display-only trim. The outer skin itself comes from the fused presentation model.
export function finish(group,part){
  const bays=[]
  const ink=0x273746,alloy=0x98a7b1
  function decal(parent,x,y,w,h,paint){
    const canvas=document.createElement('canvas')
    canvas.width=1024;canvas.height=Math.round(1024*h/w)
    paint(canvas.getContext('2d'),canvas.width,canvas.height)
    const map=new T.CanvasTexture(canvas)
    map.colorSpace=T.SRGBColorSpace
    map.anisotropy=4
    const plane=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map,alphaTest:.4}))
    plane.position.set(x,y,.784)
    parent.add(plane)
  }
  const panels=[[-7.67,-4.91],[-4.91,-2.15],[-2.15,.64],[.64,3.24],[3.805,6.405]]
  panels.forEach(([a,b],index)=>{
    const n=index+2,W=b-a,small=n<4
    const g=new T.Group()
    group.add(g)
    bays.push([g,(a+b)/2,n])
    const x=n===2?.235:0,y=small?1.275:1.115,w=small?1.78:2.26,h=small?.18:.30
    // Recessed glass with a dark seal and a thin satin return.
    for(const edge of [-1,1]){
      part(g,ink,x,y+edge*(h/2+.012),.767,w+.055,.024,.024)
      part(g,ink,x+edge*(w/2+.012),y,.767,.024,h,.024)
      part(g,alloy,edge*(W/2-.009),1.03,.76,.012,1.94,.009)
      part(g,alloy,edge*(W/2-.009),2.019,-.113,.009,.004,1.715)
      for(const lift of [1.45,1.56])part(g,ink,edge*(W/2-.11),lift,.786,.039,.029,.052)
      part(g,ink,edge*(W/2-.11),1.505,.815,.029,.141,.021)
    }
    part(g,alloy,0,1.688,.764,W-.014,.012,.011)
    part(g,ink,0,1.723,.766,W-.014,.04,.012)
    part(g,0xffc600,-W/2+.27,1.723,.775,.51,.04,.01)
    decal(g,-W/2+.58,1.855,1.02,.145,(c,w,h)=>{
      c.fillStyle='#172433';c.textBaseline='middle'
      c.font='800 120px sans-serif';c.fillText('0'+n,0,h*.52)
      c.fillRect(194,18,5,h-36)
      c.font='bold 92px sans-serif';c.fillText(stops[n-1].short,235,h*.51,w-240)
    })
    if(n!==4){
      for(let j=0;j<6;j++)part(g,0x667786,W/2-.27,.165+j*.025,.764,.28,.009,.014)
    }
    if(n===2){
      const u=-1.025
      part(g,ink,u,1.26,.797,.35,.485,.064)
      part(g,0x48687c,u,1.32,.834,.302,.214,.018)
      for(let i=0;i<3;i++)part(g,[0x15ad76,0xf7cd18,0xdf3224][i],u-.09+.09*i,1.116,.842,.04,.04,.037)
      for(let i=0;i<4;i++)part(g,0xbfe0f0,u-.05,1.375-i*.035,.846,.14,.009,.005)
    }
  })
  return plan=>{
    for(const [bay,x,n] of bays){
      bay.position.x=projectX(x,plan)
      bay.visible=!(n===3&&plan!=='Premium'||n===6&&plan==='Economic')
    }
  }
}
