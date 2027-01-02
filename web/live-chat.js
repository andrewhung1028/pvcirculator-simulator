import {api,icon,esc} from './ui.js'

const request = (op,values={}) => api('support-chat',{op,...values})
const email = '<div class="lc-email"><a id="live-email" class="button" href="mailto:business@pvcirconomy.com">'+
  icon('arrow',17)+'Open email app</a><p>Review your email before sending it to business@pvcirconomy.com. No chat or account details are attached.</p></div>'
const privacy = '<p class="lc-privacy">'+icon('shield',17)+'<span>Keep personal details, passwords and confidential information out of chat. Chats end after 15 minutes without a message.</span></p>'
const unavailable = 'The live chat service is unavailable. Please try again.'
const composer = '<form id="live-compose"><label for="live-input">Message</label>'+
  '<textarea id="live-input" rows="2" maxlength="1000" placeholder="Type a message…" required></textarea>'+
  '<div class="lc-line"><small id="live-count">0 / 1,000</small><button class="primary" id="live-send" disabled>Send'+icon('right',16)+'</button></div></form>'

export function liveChat(root,onWaiting=()=>{}){
  const find = selector => root.querySelector(selector)
  let agent=false,available=false,shown=false,online=null,rooms=[],chat=null,ended=false
  let notice='',view='',draft='',timer,version=0,busy=false,waiting=0
  let selected=false,recheck=false
  const count = () => {
    const next=rooms.filter(r=>r.state==='waiting').length
    if(next!==waiting){waiting=next;onWaiting(next)}
  }
  const assigned = () => rooms.some(r=>r.state==='active')
  const deskActive = () => agent&&(available||assigned()||chat)
  const roomData=()=>agent?{id:chat.id}:{id:chat.id,token:chat.token}
  // Keep the capability and desk heartbeat, never a hidden transcript or queue preview.
  function conceal(){
    if(!busy&&find('#live-input'))draft=find('#live-input').value
    if(chat)chat=roomData()
    rooms=rooms.map(({id,state})=>({id,state}))
    recheck=!!(chat||deskActive()||busy)
    if(!shown&&!agent&&!chat)online=null
    view=''
    root.replaceChildren()
    delete root.dataset.chat
  }
  const updateInput = () => {
    const input=find('#live-input')
    if(!input)return
    input.disabled=busy
    find('#live-count').textContent=input.value.length+' / 1,000'
    find('#live-send').disabled=busy||!input.value.trim()
  }

  function draw(){
    count()
    if(!shown||recheck)conceal()
    if(!shown)return
    // Only a fresh, successful read may restore a previously hidden conversation.
    if(recheck){
      root.dataset.chat='reconnecting'
      root.innerHTML='<p id="live-notice" role="status">'+esc(notice||'Checking the conversation…')+'</p>'+
        (notice?'<button id="live-reconnect" type="button">Try again</button>'+(!agent?email:''):'')
      return
    }
    const next=chat?'chat':ended?'ended':agent?'desk':online===null?'checking':online?'start':'offline'
    if(view!==next){
      if(view==='start'&&next==='offline')draft=find('#live-input').value
      view=next
      const back='<button type="button" id="live-queue">'+icon('left',16)+'Queue</button>'
      const status='<div id="live-notice" role="status"></div>'
      const title='<div class="lc-title">'+icon('support',22)+'<h3>Talk to our team</h3></div>'
      let html
      if(view==='desk'){
        html='<div class="lc-line"><strong id="live-status"></strong><button id="live-available"></button></div>'+
          status+'<div id="live-rooms"></div>'
      }else if(view==='chat'){
        html='<div class="lc-line">'+(agent?back:'')+'<strong id="live-status"></strong><button type="button" id="live-end">End chat</button></div>'+
          '<div id="live-log" role="log" aria-label="Conversation" aria-live="polite" tabindex="0"></div>'+status+
          '<div id="live-fallback" hidden>'+email+'</div>'+composer
      }else if(view==='ended'){
        html='<div class="lc-title">'+icon('check',22)+'<h3>Chat ended</h3></div>'+status+
          (agent?back:'<button id="live-again" class="primary">Start a new chat</button>')
      }else if(view==='checking'){
        html=title+'<p role="status">Checking team availability…</p>'
      }else if(view==='offline'){
        html=title+'<p id="live-status"></p>'+status+email+
          '<button type="button" id="live-retry">Check availability</button>'
      }else{
        html=title+'<strong id="live-status" class="lc-online">Team available</strong>'+
          '<p>Send your question to a team member. We only share what you type here.</p>'+privacy+status+composer
      }
      root.dataset.chat=view
      root.innerHTML=html
      if(view==='start'||view==='chat'){find('#live-input').value=draft;draft=''}
    }
    const status=find('#live-status')
    if(view==='offline'){
      status.textContent=notice?'':'Our team is offline.'
      status.hidden=!!notice
    }else if(view==='desk'){
      const toggle=find('#live-available')
      toggle.textContent=available?'Go offline':'Available'
      toggle.classList.toggle('primary',!available)
      status.textContent=available?'Online':'Offline'
      status.classList.toggle('lc-online',available)
      const list=find('#live-rooms')
      const intro=available?'Waiting ('+waiting+')':'You are offline'
      const explain=available?'New requests will appear here.':'Select Available to receive new requests. You can finish any active chats while offline.'
      const group=(state,action,label)=>rooms.filter(r=>r.state===state).map(r=>
        '<li><p>'+esc(r.preview)+'</p><button data-live-'+action+'="'+esc(r.id)+'">'+label+icon('right',15)+'</button></li>').join('')
      const content='<h3>'+intro+'</h3>'+(!waiting?'<p>'+explain+'</p>':'<ul>'+group('waiting','claim','Accept')+'</ul>')+
        (assigned()?'<h3>My chats</h3><ul>'+group('active','open','Open')+'</ul>':'')
      if(list.innerHTML!==content)list.innerHTML=content
    }else if(view==='chat'){
      if(agent)find('#live-queue').lastChild.textContent='Queue'+(waiting?' ('+waiting+')':'')
      status.textContent=agent?'Active':chat.state==='waiting'?(chat.online===false?'Team offline':'Waiting for the team'):'Connected'
      status.classList.toggle('lc-online',chat.state==='active')
      find('#live-fallback').hidden=agent||chat.state!=='waiting'||chat.online!==false
      const log=find('#live-log')
      const follow=log.scrollHeight-log.scrollTop-log.clientHeight<48
      // Messages only append. Leave earlier text and the reader's scroll position intact.
      for(const item of chat.messages.slice(log.childElementCount)){
        const own=item.from===(agent?'staff':'user')
        log.insertAdjacentHTML('beforeend','<div class="lc-msg'+(own?' lc-own':'')+'"><small>'+
          (own?'You':agent?'User':'PV Circulator team')+'</small><p>'+esc(item.text)+'</p></div>')
        if(follow||own)log.scrollTop=log.scrollHeight
      }
    }
    if(find('#live-notice'))find('#live-notice').textContent=notice
    for(const button of root.querySelectorAll('button'))button.disabled=busy
    updateInput()
  }

  function schedule(delay){
    clearTimeout(timer)
    if(busy||!(agent?deskActive():shown&&!ended))return
    timer=setTimeout(poll,delay??(chat||rooms.length?2500:8000))
  }
  function receive(result,room=chat){
    if(result.state==='ended'){
      chat=null
      draft=''
      ended=true
      rooms=rooms.filter(r=>r.id!==room?.id)
    }else{
      chat={...room,...result}
      ended=false
    }
  }
  function failed(error,write){
    if(agent&&[401,403].includes(error.status)){
      reset()
      if(!document.hidden)root.innerHTML='<p role="status">Staff access changed. Sign in again to use the support desk.</p>'
      return
    }
    if(!write||!error.status||error.status>=500)conceal()
    const messages={
      support_offline:'The team went offline. Try again later or email us.',
      already_claimed:'Someone else accepted this request.',
      queue_full:'The team is busy. Try again later or email us.',
      invalid_message:'Enter a message of up to 1,000 characters.',
      message_limit:'This chat has reached its message limit. End it to start a new one.',
      rate_limited:'Please wait before sending another message.'
    }
    notice=messages[error.message]||(write?'Action not confirmed. Check the conversation before retrying.':unavailable)
    if(!agent&&!chat)online=false
  }
  async function poll(){
    if(busy||!(agent?deskActive():shown&&!ended))return
    const turn=++version
    try{
      if(agent){
        const result=await request('desk',{available})
        if(turn!==version)return
        rooms=result.rooms
        if(chat&&!rooms.some(r=>r.id===chat.id&&r.state==='active'))receive({state:'ended'})
        else if(chat&&shown){
          const response=await request('agent-read',{id:chat.id})
          if(turn!==version)return
          receive(response)
        }
      }else if(chat){
        const response=await request('read',{id:chat.id,token:chat.token})
        if(turn!==version)return
        receive(response)
      }else{
        const result=await request('status')
        if(turn!==version)return
        online=result.online
      }
      if(shown)recheck=false
      if(notice===unavailable||(!agent&&online&&view==='offline'))notice=''
    }catch(error){
      if(turn===version)failed(error,false)
    }finally{
      if(turn===version){draw();schedule()}
    }
  }

  async function act(op,values){
    if(busy)return
    clearTimeout(timer)
    const turn=++version
    busy=true
    notice=''
    draw()
    try{
      const result=await request(op,values)
      if(turn!==version)return
      if(op==='desk'){
        available=values.available
        rooms=result.rooms
      }else{
        receive(result,{id:values.id,token:values.token})
        if(op==='claim')rooms=rooms.map(r=>r.id===values.id?{...r,state:'active'}:r)
      }
      if(find('#live-input'))find('#live-input').value=''
    }catch(error){
      if(turn===version)failed(error,true)
    }finally{
      if(turn===version){
        busy=false
        draw()
        if(shown&&['start','claim','agent-read','send','reply'].includes(op))find('#live-input')?.focus({preventScroll:true})
        schedule(recheck&&shown?0:undefined)
      }
    }
  }
  root.oninput=updateInput
  root.onsubmit=e=>{
    e.preventDefault()
    const message=find('#live-input').value.trim()
    if(message&&!busy)act(!chat?'start':agent?'reply':'send',{...(chat?roomData():{}),message})
  }
  root.onkeydown=e=>{
    if(e.target.id==='live-input'&&e.key==='Enter'&&!e.shiftKey&&!e.isComposing){
      e.preventDefault()
      e.target.form.requestSubmit()
    }
  }
  root.onclick=e=>{
    const b=e.target.closest('button')
    if(!b||busy)return
    if(b.id==='live-available')act('desk',{available:!available})
    if(b.dataset.liveClaim)act('claim',{id:b.dataset.liveClaim})
    if(b.dataset.liveOpen)act('agent-read',{id:b.dataset.liveOpen})
    if(b.id==='live-end'&&chat)act(agent?'finish':'end',roomData())
    if(b.id==='live-reconnect'){notice='';draw();schedule(0)}
    if(['live-again','live-retry','live-queue'].includes(b.id)){
      ++version
      chat=null;ended=false;online=null;notice=''
      if(b.id!=='live-retry')draft=''
      draw();schedule(0)
    }
  }

  function reset(){
    ++version
    clearTimeout(timer)
    if(deskActive())request('desk',{available:false}).catch(()=>{})
    if(!agent&&chat)request('end',roomData()).catch(()=>{})
    agent=available=selected=shown=recheck=busy=ended=false
    chat=online=null
    rooms=[];notice=view=draft=''
    root.replaceChildren()
    delete root.dataset.chat
    count()
  }
  function setRole(isM01){
    if(agent===!!isM01)return
    const wasSelected=selected
    reset()
    agent=!!isM01
    visible(wasSelected)
  }
  function visible(on){
    selected=!!on
    const next=selected&&!document.hidden
    if(shown===next)return
    shown=next
    // Discard stale polls, but let in-flight writes return their room ID.
    if(!busy)++version
    draw()
    schedule(shown?0:undefined)
  }
  document.addEventListener('visibilitychange',()=>visible(selected))
  window.addEventListener('offline',()=>{
    if(!shown&&!deskActive())return
    if(!busy)++version
    conceal()
    notice=unavailable
    if(!agent&&!chat)online=false
    draw()
    schedule()
  })
  window.addEventListener('online',()=>schedule(0))
  window.addEventListener('pagehide',reset)
  return {setRole,visible,reset}
}
