import {visitorOrigin,$,api,copy,dialog,fragment,icon,notify,show,submit} from './ui.js'
import {staff} from './staff.js'

// Only the 3D viewport, simulation controls and pen coordinates are shared.
// Modal data and invitations never enter the room state.
export function guided({state,getScene,overview,select,refresh,openUpdates}){
  const ink=$('ink'),bar=$('tourline')
  let room=null,strokes=[],stroke=null,lastState='',lastSent='',previous=null
  let anchor
  function align(){
    const dest=getScene()?.projection
    if(!anchor||!dest?.w||!strokes.length)return
    const {w,h,cx,cy}=anchor
    const sx=w/dest.w,sy=h/dest.h
    ink.querySelector('g')?.setAttribute('transform',
      'matrix('+sx+' 0 0 '+sy+' '+(dest.cx-cx*sx)*1000+' '+(dest.cy-cy*sy)*1000+')')
  }
  function lock(following){
    for(const node of document.querySelectorAll('#stage,#pins,#tools,#views,#mode,footer,#hmi-controls,#hmi-stations,#hmi-recovery,.wordmark,#pages,#menu'))
      node.inert=following
  }
  function paint(){
    ink.innerHTML='<g>'+strokes.map(s=>'<polyline points="'+s.map(([x,y])=>(1000*x)+','+(1000*y)).join(' ')+'" fill="none" stroke="#e4511a" stroke-width="4" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/>').join('')+'</g>'
    align()
  }
  function add(e){
    if(!stroke||!room?.hosting)return
    const r=ink.getBoundingClientRect()
    const scale=n=>Math.round(1000*Math.max(0,Math.min(1,n)))/1000
    const projection=getScene()?.projection
    if(!projection?.w)return
    anchor??={...projection}
    const x=anchor.cx+((e.clientX-r.left)/r.width-projection.cx)*projection.w/anchor.w
    const y=anchor.cy+((e.clientY-r.top)/r.height-projection.cy)*projection.h/anchor.h
    const point=[scale(x),scale(y)]
    const last=stroke.at(-1)
    if(!last||Math.hypot(last[0]-point[0],last[1]-point[1])>.004)stroke.push(point)
    while(strokes.length>1&&strokes.reduce((sum,s)=>sum+s.length,0)>1000)strokes.shift()
    if(stroke.length>1000)stroke.splice(1,500,...stroke.slice(1,501).filter((_,i)=>i%2===0))
    paint()
  }
  ink.onpointerdown=e=>{
    if(!room?.hosting)return
    ink.setPointerCapture(e.pointerId)
    stroke=[];strokes.push(stroke);add(e)
  }
  ink.onpointermove=add
  ink.onlostpointercapture=()=>stroke=null
  function apply(data){
    if(!data||JSON.stringify(data)===lastState)return
    lastState=JSON.stringify(data)
    const focus=state.focus
    const {strokes:lines=[],camera,...settings}=data
    Object.assign(state,settings)
    if(state.focus!==focus){
      if(state.focus===-1)overview()
      else select(state.focus,true)
    }
    if(camera)getScene()?.restore(camera)
    anchor=camera?.anchor
    lock(true)
    strokes=lines;paint();refresh()
  }
  function stop(){
    if(!room)return
    const {hosting,code}=room
    room=null;lastSent=lastState=''
    bar.hidden=true;bar.replaceChildren()
    ink.classList.remove('drawing')
    anchor=null;lock(false)
    document.body.classList.remove('following','inroom')
    strokes=[];stroke=null;paint()
    if(!hosting&&previous){
      Object.assign(state,previous,{run:false,stepping:false})
      overview();previous=null
    }
    if(hosting)api('end',{code}).catch(()=>notify('Could not close the room. It expires automatically.'))
  }
  async function sync(active){
    if(room!==active)return
    if(Date.now()>=Date.parse(room.expiresAt)){stop();notify('The guided tour has ended.');return}
    const {hosting,code}=active
    try{
      const scene=getScene()
      if(hosting){
        const view=JSON.stringify([state.focus,state.version,state.plan,state.plus,scene?.cam])
        if(active.view&&active.view!==view&&strokes.length){
          strokes=[];anchor=null;stroke=null;paint()
        }
        active.view=view
        const value={...state,strokes,camera:{...scene?.cam,anchor:anchor||undefined}}
        const serialized=JSON.stringify(value)
        if(serialized!==lastSent){await api('push',{code,state:value});lastSent=serialized}
      }else{
        const r=await api('join',{code})
        if(room===active&&scene)apply(r.state)
      }
      active.failures=0
    }catch(e){
      if(room!==active)return
      if([403,404].includes(e.status)||++active.failures>=4){
        stop();notify(e.status===404?'This tour has ended.':'Connection lost. Rejoin with the room code.');return
      }
    }
    if(room===active)setTimeout(()=>sync(active),hosting?220:360)
  }
  function connect({code,expiresAt},hosting){
    dialog.close()
    if(room)stop()
    room={code,hosting,expiresAt,failures:0}
    if(!hosting){lock(true);previous={...state};state.run=state.stepping=false}
    bar.hidden=false
    document.body.classList.add('inroom')
    document.body.classList.toggle('following',!hosting)
    bar.innerHTML=hosting?`<button id="copyRoom" title="Copy invite link">${icon('copy',16)}${code}</button><button id="draw" aria-pressed="false" aria-label="Draw">${icon('pen',16)}</button><button id="erase" aria-label="Clear marks">${icon('clear',16)}</button><button id="leave">End tour</button>`:'<b>Following host</b><button id="leave">Leave tour</button>'
    if(hosting){
      $('copyRoom').onclick=()=>copy(visitorOrigin+'/#room='+code)
      $('draw').onclick=()=>$('draw').setAttribute('aria-pressed',ink.classList.toggle('drawing'))
      $('erase').onclick=()=>{strokes=[];stroke=null;anchor=null;paint()}
    }
    $('leave').onclick=stop
    sync(room)
  }
  async function startHost(){connect(await api('host'),true)}
  async function desk(){
    show('Sales desk','')
    await staff({container:$('body'),api,startHost,copy,notify,openUpdates})
  }
  async function guide(){
    if(room){notify('Use the tour controls above the machine.');return}
    show('Guided tour',`<form id="join" class="stack"><p>Follow your host’s view of the equipment and see their annotations. Only the 3D scene is shared.</p>
      <label>Room code<input required maxlength="8" minlength="8" name="code" autocomplete="off" placeholder="8 characters" autocapitalize="characters"></label>
      <button class="primary">Join tour ${icon('right')}</button>
      <div class="note">Each room lasts up to 20 minutes. Ask a sales representative for a code.</div>
      <div class="row" id="deskControls"></div></form>`)
    submit('join',async ({code})=>{connect({code,...await api('join',{code})},false)})
    try{
      const {staff:allowed}=await api('info')
      if(!allowed||!$('deskControls'))return
      $('deskControls').innerHTML='<button type="button" id="host">Host a tour</button><button type="button" id="desk">Sales desk</button>'
      $('host').onclick=()=>startHost().catch(()=>notify('Unable to create a room. Try again.'))
      $('desk').onclick=desk
    }catch{}
  }
  async function init(){
    if(fragment.has('desk'))return desk()
    if(fragment.has('room')){
      const code=fragment.get('room')
      try{connect({code,...await api('join',{code})},false)}catch{notify('This room is no longer available.')}
    }
  }
  return {init,guide,align}
}
