import {icon,esc} from './ui.js'

// A deterministic showroom guide is always available, including when the AI provider is offline.
// Private manuals and order data are never included in the model request.
const topics=[
  [/\b(?:emergency|bypass\w*|electrical|emergency stop|guard|conveyor|injur\w*|motor|fire|smoke|jams?|jammed|stuck|remote plc|malfunction\w*|wiring|lockout|interlock)\b|危險|緊急|實機|急停|通電|強制|冒煙|故障|夾住|卡住|卡料|受傷|漏電|觸電|無法啟動/i,
    'For work on physical equipment, consult qualified personnel and approved site procedures. The simulator cannot control equipment.', 'live','Live chat'],
  [/\b(bom|spares?|parts?|part number|parts list)\b|零件|備品|料號|物料/i,
    'In Manuals & Handover, open Parts list · Service BOM. Search by station, part name or code. Confirm the installed revision before ordering.', 'documents','Open parts list','bom'],
  [/\b(manuals?|documents?|handover|maintenance|installation|sat|training)\b|手冊|交機|保養|安裝/i,
    'Select your equipment in My Overview. In My Support, choose Help & manuals, then Manuals & Handover. Use the arrow to see available titles. Viewing and downloading require separate permissions.', 'documents','Open manuals'],
  [/\b(orders?|progress|dates?|delivery|shipping)\b|進度|交期|訂單/i,
    'In My Overview, select the site and equipment. Open Track my order or Order details to see published updates for that equipment.', 'orders','Open order details'],
  [/\b(plc|start|simulate|simulator|simulation|pause|resume|feed|line|batch)\b|模擬|進料/i,
    'PLC Monitor simulates the line in your browser. Open Guide in the monitor to review the simulation controls. The showroom cannot control real equipment.', 'plc','Show PLC Monitor'],
  [/\b(account|log ?in|sign ?in|passkey|password|microsoft)\b|登入|密碼/i,
    'Staff sign in with Microsoft. New customers use the equipment account supplied by the company. Returning customers use their personal passkey. Select the account icon at the top right to check your role, open My Setting or switch accounts.', 'signin','Account options'],
  [/\b(staff|members?|roles?|access|permissions?)\b|權限|同仁/i,
    'My Overview lists the tools available to your role. Staff administrators select the account icon, My Setting, then Manage staff & roles. Customer administrators use Members & access for their organization.', 'guide','Workspace guide'],
  [/\b(real|contact|email|human|person|agent|team|chat|quote|pricing|service|support|price)\b|聯絡|真人|客服|報價/i,
    'Choose Live chat to check whether a team member is available. If the team is offline, you can prepare an email and review it before sending.', 'live','Live chat'],
  [/\b(measure|space|layout|dimensions|model|3d|tour|rotate|markers?|zoom|station|showroom)\b|尺寸|廠房|導覽|視角|工站/i,
    'Choose a yellow station marker for a close-up. Drag to rotate or scroll to zoom. For a floor plan, select Measure in the top bar.', 'help','Showroom guide']
]
export function assistant(root,{has,go}){
  let connected=false,knowledge=false,checked=false,busy=false,epoch=0
  root.innerHTML='<div class="ask-scroll"><div class="ask-intro">'+
    '<h3>How can we help?</h3><p>Ask about the showroom or find the right place to start.</p><div class="ask-suggestions"></div></div>'+
    '<div class="ask-log" role="log" aria-label="Questions and answers"></div></div>'+
    '<form class="ask-form"><p class="ask-privacy" role="status">Omit private details and IDs.</p><div><textarea rows="2" maxlength="1000" aria-label="Your question" placeholder="Ask a question…"></textarea>'+
    '<button class="primary" aria-label="Send question" disabled>'+icon('right',18)+'</button></div><button type="button" class="ask-clear" hidden>Clear conversation</button></form>'
  const find=s=>root.querySelector(s),input=find('textarea'),form=find('form'),send=find('button.primary'),log=find('.ask-log'),clear=find('.ask-clear')
  // An answer can outlive an individual permission on the same order.
  const shortcuts=new Map()
  function refreshAccess(){
    if(!log.children.length)welcome()
    for(const [button,link] of shortcuts)renderShortcut(button,link)
  }
  function renderShortcut(button,{id,label,book}){
    if(!['help','live','plc','signin'].includes(id)&&!has(id)){
      if(has('guide')){id='guide';label='Check workspace access'}
      else{id='signin';label='Sign in'}
    }
    button.hidden=id==='signin'&&document.getElementById('account').hidden
    button.textContent=label
    button.onclick=()=>go(id,book)
  }
  function status(){
    find('.ask-privacy').textContent=connected?(knowledge?'AI matches your question to reviewed answers on this site. Omit private details and IDs.':'Only your question goes to AI. Omit private details, order numbers and equipment IDs.'):'AI is offline. The website guide can answer common questions on this device. For personal help, choose Live chat.'
  }
  function welcome(){
    const list=['How do I use the PLC simulator?',has('documents')?'Where are my equipment manuals?':'How do I explore a station?',has('orders')?'How do I check my order?':'How do I sign in?']
    find('.ask-suggestions').innerHTML=list.map(q=>'<button type="button" data-question="'+esc(q)+'">'+esc(q)+icon('next',16)+'</button>').join('')
  }
  async function show(){
    if(!log.children.length)welcome()
    if(checked)return
    checked=true
    try{
      const r=await fetch('/api/assistant',{credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(4000)})
      const state=r.ok?await r.json():{}
      connected=state.enabled===true
      knowledge=connected&&state.mode==='knowledge'
    }catch{connected=false}
    status()
  }
  function bubble(label,text,mine=false){
    const item=document.createElement('article')
    if(mine)item.className='ask-mine'
    item.innerHTML='<strong>'+esc(label)+'</strong><p>'+esc(text)+'</p>'
    log.append(item)
    return item
  }
  const scroll=()=>{const el=find('.ask-scroll');el.scrollTop=el.scrollHeight}
  function update(){send.disabled=busy||!input.value.trim()}
  async function ask(text,shown=text){
    if(!text||busy)return
    const stamp=epoch
    busy=true
    input.value=''
    update()
    find('.ask-intro').hidden=true
    clear.hidden=false
    bubble('You',shown,true)
    const match=topics.find(([pattern])=>pattern.test(text))
    let [,answer,id,label,book]=match||[null,'I can help with the 3D tour, order navigation, manuals and PLC simulation. For other questions, contact our team.','live','Live chat']
    const waiting=bubble(connected?(knowledge?'AI guide':'AI assistant'):'Website guide','Checking…')
    scroll()
    let source='Website guide'
    if(/@|\b(?:SO-\d{4}-\d+|PVC-\d{2}-[A-Z]{2}-\d+|sk-[\w-]{12,})\b|(?:\+?\d[ ().-]*){10}/i.test(text)){
      answer='For privacy, remove contact details, account information and equipment numbers before asking a question.'
      id=null
    }else if(connected){
      try{
        const r=await fetch('/api/assistant',{method:'POST',credentials:'omit',headers:{'Content-Type':'application/json'},body:JSON.stringify({message:text}),signal:AbortSignal.timeout(18000)})
        const reply=await r.json()
        if(stamp!==epoch)return
        if(!r.ok||!reply.answer)throw Error()
        source=knowledge?'AI guide':'AI assistant'
        if(knowledge){
          const labels={help:'Help & manuals',guide:'Workspace guide',signin:'Account options',orders:'Open order details',documents:'Manuals & Handover',tasks:'My Tasks',live:'Live chat',plc:'Show PLC Monitor',organization:'Members & access'}
          id=Object.hasOwn(labels,reply.action)?reply.action:null
          label=labels[id]
          book=['maintenance','installation','handover','bom'].includes(reply.book)?reply.book:null
        }
        answer=reply.answer
      }catch{
        if(stamp!==epoch)return
        connected=false
        checked=false
        status()
      }
    }
    if(stamp!==epoch)return
    waiting.remove()
    const result=bubble(source,answer)
    if(id){
      const button=document.createElement('button'),link={id,label,book}
      shortcuts.set(button,link)
      renderShortcut(button,link)
      result.append(button)
    }
    busy=false
    update()
    scroll()
  }
  find('.ask-suggestions').onclick=e=>{
    const q=e.target.closest('button')
    if(q)ask(q.dataset.question||q.textContent,q.textContent)
  }
  form.onsubmit=e=>{e.preventDefault();ask(input.value.trim())}
  input.oninput=update
  input.onkeydown=e=>{
    if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();form.requestSubmit()}
  }
  function reset(){
    epoch++
    busy=false
    input.value=''
    clear.hidden=true
    find('.ask-intro').hidden=false
    shortcuts.clear()
    log.replaceChildren()
    update()
    welcome()
    find('.ask-scroll').scrollTop=0
  }
  clear.onclick=()=>{reset();input.focus()}
  return {show,reset,refreshAccess}
}
