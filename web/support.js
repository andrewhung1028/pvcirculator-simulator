import {$,esc,icon,dialog} from './ui.js'
import {manualLinks} from './manuals.js'
import {liveChat} from './live-chat.js'
import {assistant} from './support-assistant.js'

export function supportPanel({root,display,help,choose}){
  const trigger=$('help')
  const modes=[['ask','Ask AI'],['live','Live chat'],['help','Help & manuals']]
  root.innerHTML='<div class="support-head"><h2>'+icon('support',22)+'Support</h2>'+
    '<button id="support-close" aria-label="Close Support" title="Close Support">'+icon('close',17)+'</button></div>'+
    '<nav aria-label="Support options">'+modes.map(([id,name])=>'<button data-support-mode="'+id+'" aria-controls="support-'+id+'">'+name+'</button>').join('')+'</nav>'+
    '<section id="support-ask" aria-label="Ask AI"></section><section id="support-live" aria-label="Live chat" hidden></section>'+
    '<section id="support-help" aria-label="Help and manuals" hidden><div id="support-access"></div>'+
    '<h3>Showroom guide</h3><div id="support-showroom"></div></section>'
  trigger.insertAdjacentHTML('beforeend','<b id="support-waiting" hidden></b>')
  const guide=$('support-access'),waiting=$('support-waiting')
  const live=liveChat($('support-live'),n=>{
    waiting.hidden=!n
    waiting.textContent=n?String(n):''
    labelTrigger()
  })
  let mode='ask',shown=false,active=false,identity='',info=null,features=[]
  const has=id=>features.some(f=>f.id===id)
  const ai=assistant($('support-ask'),{has,go(id,book){
    if(id==='help'||id==='live')select(id)
    else if(id==='signin')$('account').click()
    else if(id==='plc'||has(id))choose(id,id==='documents'?book:undefined)
  }})
  function access(){
    // Only list navigation the current workspace grants. Document reads still go through the server.
    const order=info?.order,role=info?.platform?.role||order?.roles?.[0]
    const catalogue=info?.staff&&has('documents')&&!order?.permissions?.includes(30)
    const pack=has('documents')&&(catalogue||order?.manualPack)
    const title=info?.staff?'Staff workspace'+(role?' · '+role:''):info?'Customer workspace':'Visitor'
    const label=catalogue?'Preview model documents':info?.staff?'Review customer copies':'Operation, maintenance and SAT'
    const action=(id,text,sub,symbol)=>'<button class="support-link" data-help-go="'+id+'">'+icon(symbol,19)+'<span>'+esc(text)+(sub?'<small>'+esc(sub)+'</small>':'')+'</span>'+icon('next',16)+'</button>'
    guide.innerHTML='<p class="support-role">'+esc(title)+'</p>'+
      (order?'<p class="support-equipment">'+esc([order.site,order.equipment].filter(Boolean).join(' · '))+'</p>':'')+
      (has('documents')?manualLinks(action('documents','Manuals & Handover',pack?label:'Check document availability','folder'),pack,'support-manual-links'):
        info?'<p class="support-locked">'+icon('lock',16)+'<span>'+(order?'Manuals are unavailable for this assignment. Ask your administrator about document access.':'No equipment is assigned to this account.')+'</span></p>':
          ($('account').hidden?'':action('signin','Sign in for equipment manuals','Customers and staff','lock')))+
      (has('guide')?action('guide','Workspace guide','Tasks, access and navigation','help'):'')+
      (has('training')?action('training','Training','View your training permissions','training'):'')+
      (has('support')?action('support','Technical Support','View your service permissions','support'):'')+
      action('plc','PLC simulator','Practice with a simulated line','plc')
  }
  function select(next){
    mode=next
    for(const [id] of modes){
      root.querySelector('[data-support-mode="'+id+'"]').setAttribute('aria-pressed',String(id===mode))
      $('support-'+id).hidden=mode!==id
    }
    if(next==='help'){
      if(!$('support-showroom').hasChildNodes())help($('support-showroom'))
      if(!guide.hasChildNodes())access()
    }
    sync()
  }
  function labelTrigger(){
    const label=info?'My Support':'Support'
    const count=waiting.hidden?'':' · '+waiting.textContent+' waiting'
    trigger.setAttribute('aria-label',label+count)
    trigger.title=label+count+' · Ask AI, Live chat, Help & manuals'
  }
  function title(){
    const text=info?'My Support':'Support'
    labelTrigger()
    root.querySelector('h2').innerHTML=icon('support',22)+text
    root.setAttribute('aria-label',text)
  }
  function sync(){
    const on=shown&&active
    trigger.setAttribute('aria-expanded',String(on))
    live.visible(on&&mode==='live')
    if(on&&mode==='ask')ai.show()
  }
  function close(){
    shown=false
    display(false)
    trigger.focus({preventScroll:true})
  }
  function open(){
    if(dialog.open)dialog.close()
    shown=true
    select(!waiting.hidden||mode==='live'?'live':'ask')
    display(true)
    root.querySelector('[aria-pressed=true]')?.focus({preventScroll:true})
  }
  trigger.onclick=()=>{
    if(shown&&active&&(waiting.hidden||mode==='live'))close()
    else open()
  }
  $('support-close').onclick=close
  root.querySelector('nav').onclick=e=>{
    const tab=e.target.closest('[data-support-mode]')
    if(tab)select(tab.dataset.supportMode)
  }
  root.onkeydown=e=>{
    if(e.key==='Escape'&&!e.defaultPrevented){e.preventDefault();e.stopPropagation();close()}
  }
  guide.onclick=e=>{
    const button=e.target.closest('button')
    if(!button)return
    if(button.hasAttribute('aria-controls')){
      const links=$('support-manual-links')
      links.hidden=!links.hidden
      button.setAttribute('aria-expanded',String(!links.hidden))
    }else if(button.dataset.read&&has('documents'))choose('documents',button.dataset.read)
    else if(button.dataset.helpGo==='signin')$('account').click()
    else if(button.dataset.helpGo==='plc'||has(button.dataset.helpGo))choose(button.dataset.helpGo)
  }
  function reset(){
    ai.reset()
    live.reset()
    identity=''
    waiting.hidden=true
    waiting.textContent=''
    labelTrigger()
  }
  addEventListener('pagehide',reset)
  return {
    visible(value){if(active!==value){active=value;sync()}},
    clear(full){
      if(full&&identity){
        reset()
        shown=false
        mode='ask'
        display(false)
      }
      info=null
      title()
      features=[]
      guide.replaceChildren()
      if(mode==='help'&&shown)access()
    },
    update(data,items,switched){
      const key=data.staff?'staff:'+(data.platform?.email||data.platform?.role||'staff'):'customer:'+data.account
      if(key!==identity){reset();identity=key}
      info=data
      title()
      features=items
      const m01=!!data.staff&&data.platform?.role==='M01'
      live.setRole(m01)
      const keep=!switched&&$('support-manual-links')?.hidden===false
      guide.replaceChildren()
      if(shown&&mode==='help'){
        access()
        if(keep)guide.querySelector('[aria-controls="support-manual-links"]')?.click()
      }
      if(switched)ai.reset()
      else ai.refreshAccess()
      sync()
    }
  }
}
