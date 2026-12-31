import {models} from './models.js'
import {projectX} from './process.js'

// Named positions on the same clock as the public 3D tour. X refers to the
// Premium assembly before the optional stations are removed.
const poses={
  measure:['02 · Intake and weighing',1.08,-6.73,1.01,-.11,-.31,.28,.42],
  lift:['02 · Scissor lift',.55,-6.57,.72,-.11,-.36,.11,.56],
  screw:['02 · Motor and screw',.55,-6.04,.66,-.11,-.47,.13,1.12],
  scan:['02 · Line scan',.94,-6.63,1.08,-.11,-.22,1.05,.46],
  frame:['04 · Frame removal',3.34,-.91,1.09,-.11,-.29,.12,.39],
  contact:['04 · Half-open position',3.256,-1.46,1.18,.31,-.42,.27,1.9],
  clamp:['04 · Hydraulic clamp',3.34,-1.46,1.18,.31,-.42,.27,1.9],
  blade:['04 · Blade contact',3.49,-.91,1.149,.434,-.51,.27,2.65],
  conveyor:['05 · Conveyor',0,1.46,1.01,-.06,-.29,.395,.67]
}
const variants=models.filter(m=>m.version==='3.0')

export function inspectionPose(view,plan,narrow=false){
  if(!Object.hasOwn(poses,view))return null
  if(view==='scan'&&plan!=='Premium')view='measure'
  const [,time,x,dy,dz,yaw,pitch,zoom]=poses[view]
  const scale=narrow?(zoom<.7?.6:.72):1
  return {time,cam:{view,detail:true,dx:projectX(x,plan),dy,dz,yaw,pitch,zoom:zoom*scale}}
}

// The two selectors are only present on an explicit mechanism inspection
// link. Exiting detail returns to the standard showroom controls.
export function inspectLink(state,scene,show){
  const url=new URL(location.href)
  const key=url.searchParams.get('inspect')
  if(!Object.hasOwn(poses,key)||state.version!=='3.0'||state.focus!==-1||state.run||state.batch)return
  const bar=document.getElementById('views'),stage=document.getElementById('stage')
  function select(label,items){
    const s=document.createElement('select')
    s.setAttribute('aria-label',label)
    for(const [value,text] of items)s.add(new Option(text,value))
    bar.append(s)
    return s
  }
  const version=select('Inspect model',variants.map(m=>[m.plan,m.label]))
  const view=select('Inspect mechanism',Object.entries(poses).map(([k,[text]])=>[k,text]))
  const requested=url.searchParams.get('model')?.toLowerCase()
  version.value=variants.find(m=>m.label.toLowerCase()===requested)?.plan??state.plan
  view.value=key
  function apply(){
    const pose=inspectionPose(view.value,version.value,stage.clientWidth<stage.clientHeight*1.15)
    view.value=pose.cam.view
    const scan=view.querySelector('[value=scan]')
    scan.hidden=scan.disabled=version.value!=='Premium'
    view.querySelector('[value=measure]').textContent=version.value==='Premium'?'02 · Measurement':poses.measure[0]
    show(version.value,pose)
    url.searchParams.set('model',version.selectedOptions[0].text)
    url.searchParams.set('inspect',view.value)
    history.replaceState(history.state,'',url)
  }
  version.onchange=view.onchange=apply
  apply()
  return ()=>{
    if(state.shell||!scene.cam.detail||state.focus>=0||state.batch||document.body.classList.contains('following')){
      bar.classList.remove('inspection')
      version.remove()
      view.remove()
      const current=new URL(location.href)
      current.searchParams.delete('model')
      current.searchParams.delete('inspect')
      history.replaceState(history.state,'',current)
      return
    }
    bar.classList.add('inspection')
    return true
  }
}
