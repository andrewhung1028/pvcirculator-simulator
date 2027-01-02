import './locale.js'
import {sections,titles} from './workspace-data.js'
import {journey,journeyList} from './order-journey.js'
import {teamPanel,bindTeam} from './customer-access.js'
import {signInPanel,bindSignIn,changed,watchAccount,rememberBox,until} from './signin.js'
import {activate,issuePanel} from './activate.js'

const $=id=>document.getElementById(id)
const view=$('view'), notice=$('notice')
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const labels={record:'Record change',submit:'Submit for review',verify:'Verify',approve:'Approve release',
  publish:'Publish to customer',withdraw:'Withdraw',discard:'Discard draft',return:'Return for correction'}
const time=x=>new Date(x).toLocaleString('en-GB',{dateStyle:'medium',timeStyle:'short'})
const args=new URLSearchParams(location.hash.slice(1))
const callback=args.has('code')||args.has('error')
const query=new URLSearchParams(location.search)
const staff=callback||query.has('staff')
const setup=!staff&&query.has('activate')
const settings=!setup&&!callback&&query.has('settings')
if(location.hash)history.replaceState(null,'','/portal.html'+(settings?staff?'?staff&settings':'?settings':staff?'?staff':''))
$('title').textContent=settings?'My Setting':staff?'My Overview':'Customer Portal'
if(settings){
  document.querySelector('main').classList.add('settings')
  $('switch').hidden=true
}
$('switch').textContent=staff?'Customer Portal':'Staff sign-in'
$('switch').href=staff?'/portal.html':'/portal.html?staff'
document.title=$('title').textContent+' | PV Circulator'
let scope=callback?'':args.get('scope')||'',epoch=0,connected=false,version='',writing=false

async function api(action,body={}){
  const response=await fetch('/api/ces',{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({...body,action}),signal:AbortSignal.timeout(14000),cache:'no-store'})
  const data=await response.json()
  if(!response.ok)throw Object.assign(Error(data.error),{status:response.status})
  return data
}
function clear(){
  epoch++
  connected=false
  version=''
  view.replaceChildren()
  $('back-overview').hidden=true
  $('back-overview').removeAttribute('href')
  $('logout').hidden=true
  notice.textContent='Checking access…'
}
async function login(message,forceFull=false){
  scope=''
  clear()
  const turn=epoch
  const mode=staff?'staff':'customer'
  const state=forceFull?{}:await api('account').catch(()=>({}))
  if(turn!==epoch)return
  const hint=state.device?.kind===mode&&state.device.until>Date.now()?state.device:null
  notice.textContent=message
  view.innerHTML='<section class="panel portal-signin"><h2>'+(hint?'Welcome back':staff?'Staff access':'Your equipment')+'</h2>'+
    signInPanel(hint,mode)+'</section>'
  bindSignIn({api,hint,mode,full:()=>login(message,true),error:text=>{notice.textContent=text},
    done:()=>location.replace('/#workspace=customer')})
}
const name=o=>[o.organization,o.site,o.order_ref,o.equipment,o.audience].map(esc).join(' · ')
const selector=orders=>{
  const order=orders.find(o=>o.id===scope)
  return '<section class="panel"><div class="bar"><h2>'+esc(order.equipment)+'</h2><strong>'+esc(order.order_ref)+'</strong></div><p>'+
    [order.organization,order.site,order.audience].map(esc).join(' · ')+'</p><label '+(orders.length===1?'hidden':'')+
    '>Switch order or equipment<select id="orders">'+orders.map(o=>
    '<option value="'+esc(o.id)+'" '+(o.id===scope?'selected':'')+'>'+name(o)+'</option>').join('')+'</select></label></section>'
}
function platformPanel(platform,hasOrders){
  if(!platform)return ''
  if(platform.role!=='M01')return '<section class="panel"><h2>'+esc(platform.role)+' · Staff access</h2><p>'+esc(platform.email)+'</p>'+
    (platform.delegate?'<p><a href="/portal.html?staff&amp;settings">Staff &amp; Roles · MS08</a></p>':'')+
    (hasOrders?'':'<p>No orders assigned</p>')+'</section>'
  return `<section class="panel staff-profile" aria-label="Platform access">
    <div class="bar"><h2>Manufacturer Administrator</h2><span class="tag active">M01 · Active</span></div>
    <p>${esc(platform.email)}</p>
    <p class="muted">MS08 staff administration is included. Customer data requires an order assignment.</p><p><a href="/portal.html?staff&amp;settings">Staff &amp; Roles</a></p>
  </section>`+(hasOrders?'':`<section class="panel"><h2>Orders and equipment</h2>
    <p>No orders assigned</p>
    <p class="muted">To issue an initial password, you need an order assignment and approval for the equipment and recipient.</p>
  </section>`)
}
function settingsPanel({platform},order,team){
  const staffAccess=staff&&(platform?.role==='M01'||platform?.delegate)
  const orderAccess=staff&&order&&(!order.permissions||order.permissions.includes(55))
  const personal='<section class="panel" id="settings-device" aria-label="Quick Sign-in"></section>'
  const admin=staffAccess?'<section class="panel"><h2>Staff &amp; Roles</h2><p class="muted">'+
    (platform.role==='M01'?'Manage staff accounts, roles and permissions.':'Manage staff for your assigned department.')+
    '</p><a class="button primary" id="settings-staff" href="/staff.html">Manage staff &amp; roles</a></section>':''
  const selected=orderAccess||(!staff&&order)
  const equipment=selected?'<section class="panel"><h2>'+esc(order.equipment)+'</h2><p>'+name(order)+'</p>'+
    (orderAccess?'<a class="button" id="settings-order" href="/portal.html?staff#scope='+encodeURIComponent(order.id)+'">Open order management</a>':'')+
    '</section>':''
  return admin+personal+equipment+(!staff&&order?teamPanel(order,team,esc):'')
}
function devicePanel(device){
  const node=$('settings-device'),kind=staff?'staff':'customer'
  const saved=device?.kind===kind&&device.until>Date.now()
  const marker=saved?String(device.until):'off'
  if(node.dataset.until===marker)return
  node.dataset.until=marker
  node.innerHTML='<div class="bar"><h2>Quick Sign-in</h2><span class="tag '+(saved?'active':'')+'">'+
    (saved?'On · '+esc(until(device)):'Off')+'</span></div>'+
    (saved?'<p class="muted">This browser remembers your sign-in method. You still verify your identity.</p>'+
      '<button id="forget-device">Forget this device</button>':rememberBox)
  const toggle=$('forget-device')||$('remember-device')
  const update=async()=>{
    if(writing||!connected)return
    writing=true
    const request=++epoch
    toggle.disabled=true
    try{
      await api(saved?'account-forget':'portal-remember',{kind})
      const state=await api('account')
      if(request!==epoch||!node.isConnected)return
      if(saved?!!state.device:state.device?.kind!==kind)throw Error()
      if(saved)changed('forget')
      devicePanel(state.device)
      notice.textContent=saved?'Device forgotten.':'Quick Sign-in enabled for 30 days.'
      node.querySelector('button,input').focus({preventScroll:true})
    }catch(err){
      if(request!==epoch)return
      if(err.status===401||err.status===403){clear();await refresh();return}
      toggle.checked=false
      notice.textContent='Could not update this device. Refresh and try again.'
    }finally{writing=false;toggle.disabled=false}
  }
  if(saved)toggle.onclick=update
  else toggle.onchange=update
}
function customer(order){
  const path=journey(order)
  return '<section class="panel journey"><div class="bar"><h2>Order journey</h2><strong>'+esc(path.title)+'</strong></div>'+
    '<p class="muted">'+(path.post?'Handover is complete for this equipment.':'Only published updates move the current stage.')+'</p>'+
    journeyList(order)+'</section>'+
    '<div class="grid">'+Object.entries(titles).map(([kind,title])=>{
    const item=order.updates.find(x=>x.kind===kind)
    const meter=item&&['CS01','CS02','CS05'].includes(kind)?
      '<progress aria-label="'+title+'" max="100" value="'+parseFloat(item.display)+'"></progress>':''
    return '<article><h3>'+title+'</h3>'+(item?
      '<p class="value">'+esc(item.display)+'</p>'+meter+'<p class="muted">Published '+time(item.published)+' · v'+item.revision+'</p>':
      '<p class="muted">No published update</p>')+'</article>'
  }).join('')+'</div>'
}
function fields(c,sources){
  const k=c.kind
  let inputs=''
  if(['CS01','CS02'].includes(k))inputs='<label>Verified progress (%)<input type="number" name="value" min="0" max="100" step="0.000001" required></label>'
  else{
    if(k==='CS04')inputs='<label>Revised delivery date<input type="date" name="date" required></label>'+
      '<label><input type="checkbox" name="committed"> Contract commitment</label>'+
      '<label><input type="checkbox" name="major"> Material impact</label>'
    const list=sources.filter(s=>s.kind===(k==='CS04'?'MS07':k))
    inputs+='<label>'+(k==='CS04'?'MS07 reference for commitments':'Verified source')+
      '<select name="source" '+(k==='CS04'?'':'required')+'><option value="">Select evidence</option>'+
      list.map(s=>'<option value="'+esc(s.id)+'">'+esc(s.evidence)+'</option>').join('')+'</select></label>'
  }
  return '<div class="inputs">'+inputs+'</div>'
}
function card(c,sources){
  const p=c.pending,d=c.draft,urgent=['progress decrease','major delay'].includes(c.reason)
  const info=p?'<p><strong>Locked · PUB'+p.level+'</strong> · '+esc(p.stage)+'</p><p class="value">'+esc(p.display)+
    '</p><p>Source '+esc(p.evidence)+' · Submitted '+time(p.submitted)+'</p><p>'+esc(p.reason)+' · '+esc(p.submission)+'</p>'+
    (p.cause?'<p class="alert">'+esc(p.cause)+' · '+esc(p.actionPlan)+'</p>':'')+
    (p.verification?'<p>Verification · '+esc(p.verification)+'</p>':'')+
    (p.approval?'<p>Approval · '+esc(p.approval)+'</p>':''):''
  const draft=d?'<p><strong>Draft · '+d.count+' change'+(d.count===1?'':'s')+'</strong> · '+esc(d.display)+
    (c.delta!==null?' ('+(c.delta>0?'+':'')+c.delta.toFixed(2)+' pp)':'')+'</p><p class="'+(urgent?'alert':'muted')+'">'+
    esc(c.reason)+(d.late!==undefined?' · '+d.late+' days':'')+' · '+esc(d.evidence)+'</p>':''
  const canRecord=c.options.includes('record')&&(!['CS03','CS05','CS06'].includes(c.kind)||sources.some(x=>x.kind===c.kind))
  const options=c.options.filter(op=>op!=='record'||canRecord).sort((a,b)=>Number(a==='record')-Number(b==='record'))
  const priority=options.find(o=>['submit','verify','approve','publish'].includes(o))
  const actions=options.length?'<details class="work" '+(priority?'open':'')+'><summary>'+esc(priority?labels[priority]:canRecord?'Record change':'Review actions')+'</summary><form data-kind="'+c.kind+'" data-revision="'+c.revision+'"><label>Next action<select name="operation">'+
    options.map(op=>'<option value="'+op+'" '+(op===(priority||(canRecord?'record':options[0]))?'selected':'')+'>'+labels[op]+'</option>').join('')+'</select></label>'+
    (canRecord?fields(c,sources):'')+
    (urgent?'<div class="resolution"><label>Cause<input name="cause" maxlength="150" required></label><label>Corrective action<input name="actionPlan" maxlength="150" required></label></div>':'')+
    '<label>Evidence or decision reference<input required name="evidence" maxlength="150"></label><button class="primary">Continue</button></form></details>':(c.options.includes('record')?'<p class="muted">Awaiting verified source</p>':'')
  return '<article><div class="bar"><small>'+c.kind+'</small><span class="tag '+(p?'active':'')+'">'+
    (p?'Awaiting '+esc(p.stage):d?'Draft':c.visible&&!c.hidden?'Published':'No release')+'</span></div><h3>'+titles[c.kind]+'</h3><p class="muted">Customer sees · '+
    (c.visible&&!c.hidden?esc(c.visible.display):'No update')+'</p>'+
    (c.visible&&!c.hidden&&['CS01','CS02','CS05'].includes(c.kind)?'<progress aria-label="Current" max="100" value="'+parseFloat(c.visible.display)+'"></progress>':'')+info+draft+
    (c.next?'<p class="muted">Weekly review from '+time(c.next)+'</p>':'')+
    (c.blocked||c.hidden?'<p class="alert">Access or evidence changed. Review the record before release.</p>':'')+
    actions+'</article>'
}
function overview({order,cards,sources,history,readers,activation}){
  if(order.permissions&&!cards.length)return '<section class="panel"><h2>Assigned equipment</h2><p>Order details are outside your permissions.</p></section>'
  const urgent=cards.filter(c=>[c.reason,c.pending?.reason].some(x=>['progress decrease','major delay'].includes(x)))
  const eligible=cards.filter(c=>c.options.some(o=>['submit','verify','approve','publish'].includes(o)))
  return issuePanel(activation,esc,time)+'<section class="panel"><div class="bar"><h2>Review queue</h2><span class="tag">'+esc(order.roles.join(' · '))+
   '</span></div><p>'+eligible.length+' ready for your action · '+cards.filter(c=>c.pending).length+' in review · '+urgent.length+' exceptions</p>'+
   (!readers?'<p class="alert">No active customer assignment. Publication is blocked.</p>':'')+
   urgent.map(c=>'<p class="alert">'+titles[c.kind]+' · '+esc(c.pending?.cause?c.pending.reason:c.reason)+' · Review impact and recovery plan.</p>').join('')+
   '</section><div class="grid">'+cards.map(c=>card(c,sources)).join('')+'</div>'+
   '<details><summary>Recent change history</summary><div class="scroll"><table><thead><tr><th>Time</th><th>Outcome</th><th>Action</th><th>Value</th><th>Reference</th><th>Assignment</th></tr></thead><tbody>'+
   history.map(h=>'<tr><td>'+time(h.created)+'</td><td>'+esc(h.kind)+' · #'+h.revision+(h.edition?' · v'+h.edition:'')+'</td><td>'+esc(h.operation)+'</td><td>'+esc(h.display)+
    '</td><td>'+esc(h.evidence)+'</td><td>'+esc(h.actor)+'</td></tr>').join('')+'</tbody></table></div></details>'
}
function bind(form){
  const op=form.elements.operation
  function update(){
    for(const [selector,operation] of [['.inputs','record'],['.resolution','submit']]){
      const section=form.querySelector(selector)
      if(section){
        section.hidden=op.value!==operation
        for(const input of section.querySelectorAll('input,select'))input.disabled=section.hidden
      }
    }
    const button=form.querySelector('button')
    button.textContent=labels[op.value]
    button.className=['withdraw','return','discard'].includes(op.value)?'danger':'primary'
  }
  op.onchange=update
  update()
  form.onsubmit=async e=>{
    e.preventDefault()
    if(writing)return
    const b=Object.fromEntries(new FormData(form))
    if(['withdraw','publish','discard','return','approve','submit'].includes(b.operation)&&
      !confirm(labels[b.operation]+' · '+titles[form.dataset.kind]+'?\n'+$('orders').selectedOptions[0].textContent))return
    writing=true
    view.inert=true
    epoch++
    try{
      await api('portal-change',{...b,scope,kind:form.dataset.kind,revision:Number(form.dataset.revision),
        committed:!!b.committed,major:!!b.major})
      await refresh('Saved. ')
    }catch(err){
      const msg=err.status===409?'A newer version exists. Check it before retrying. ':
        err.status===400?'Check the values and evidence. ':err.status===403?'Access or evidence unavailable. ':'No confirmation. Check history before retrying. '
      await refresh(msg)
      notice.scrollIntoView({block:'center'})
    }finally{writing=false;view.inert=false}
  }
}
async function refresh(message='',poll=false){
  const turn=++epoch
  if(!poll)notice.textContent='Checking access…'
  try{
    const data=await api(staff?'portal-orders':'portal-customer')
    if(turn!==epoch)return
    const {orders}=data
    // An expired settings link must never fall through to another equipment assignment.
    const order=orders.find(o=>o.id===scope)||(settings&&scope?null:orders[0])
    if(!settings||order)scope=order?.id||''
    const detail=!settings&&staff&&scope?await api('portal-overview',{scope}):null
    const team=!staff&&order?.management?await api('portal-team',{scope}):null
    const account=settings?await api('account'):null
    if(turn!==epoch)return
    const current=JSON.stringify([data,scope,detail,team])
    connected=true
    $('logout').hidden=false
    if(poll&&version===current){
      if(settings)devicePanel(account.device)
      return
    }
    version=current
    const staffNote=data.platform?'Signed in with Microsoft':'Internal review · Only verified releases are shared.'
    notice.textContent=message+(staff?staffNote:'Only published updates for your assigned equipment are shown.')
    const reopen=view.querySelector('#team')?.open
    if(settings){
      notice.textContent=message+(scope&&!order?'This equipment is no longer available. Choose another in My Overview.':
        staff?'Signed in with Microsoft'+(data.platform?.email?' · '+data.platform.email:''):'Signed in with a personal passkey.')
      view.innerHTML=settingsPanel(data,order,team)
      devicePanel(account.device)
    }else if(staff){
      view.innerHTML=platformPanel(data.platform,!!order)+(order?selector(orders)+overview(detail):'')
    }else{
      view.innerHTML=order?selector(orders)+teamPanel(order,team,esc)+(order.invitation?'':customer(order))+'<details><summary>My account ID</summary><code>'+esc(data.account)+'</code></details>':
        '<section class="panel"><h2>No equipment assigned</h2><p>Ask your organization administrator to assign access. If requested, share this account ID with your project contact.</p><code>'+esc(data.account)+'</code></section>'
    }
    const area=!callback&&!settings&&args.get('section')
    const selectedArea=area&&sections({...data,staff,order,detail}).find(x=>x.id===area)
    const back=$('back-overview')
    back.hidden=false
    back.href='/#'+new URLSearchParams({workspace:staff?'staff':'customer',scope:order?.id||'',section:selectedArea?.id||''})
    if(selectedArea){
      view.insertAdjacentHTML('afterbegin','<section class="panel"><h2>'+esc(selectedArea.title)+'</h2>'+
        selectedArea.lines.map(x=>'<p>'+esc(x)+'</p>').join('')+
        (selectedArea.guide.length?'<h3>Role guide</h3><ul>'+selectedArea.guide.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul>':'')+'</section>')
      if(area==='organization'&&$('team'))$('team').open=true
    }
    if($('orders'))$('orders').onchange=e=>{scope=e.target.value;clear();refresh()}
    if(staff&&!settings){
      view.querySelectorAll('form[data-kind]').forEach(bind)
      view.querySelectorAll('[data-issue]').forEach(button=>{
        const item=detail.activation[button.dataset.issue]
        button.onclick=async()=>{
          if(writing||!confirm('Issue an initial password for '+item.email+' on '+order.equipment+'?'))return
          const request=++epoch
          writing=true
          view.inert=true
          try{
            const info=await api('portal-issue',{scope,contact:item.id,previous:item.issue})
            if(request!==epoch)return
            view.innerHTML='<section class="panel"><h2>Initial password</h2><p>Provide these details only to '+esc(item.email)+
              ', separately from the email verification code. This password is shown once.</p><p>Equipment account<br><code id="issued-account">'+esc(info.account)+
              '</code></p><p>Initial password<br><code id="issued-password">'+esc(info.password)+'</code></p><p>Expires '+time(info.expires)+
              ' · Switching tabs or leaving this page hides the password.</p><button id="done" class="primary">Done</button></section>'
            $('done').onclick=()=>{clear();refresh()}
            version=''
          }catch{if(request===epoch)await refresh('Password not confirmed. Check the latest issue before retrying. ')}
          finally{writing=false;view.inert=false}
        }
      })
    }
    if(!staff&&order){
      if(reopen&&$('team'))$('team').open=true
      bindTeam(view,order,team,esc,async fields=>{
        if(writing||scope!==order.id)return
        writing=true
        view.inert=true
        const saveTurn=++epoch
        let msg='Access updated. '
        try{await api('portal-member',{...fields,scope:order.id})}
        catch(err){
          if(err.status===400&&saveTurn===epoch){
            notice.textContent='Check the role, view permissions, authorization reference and expiry.'
            notice.scrollIntoView({block:'center'})
            return
          }
          msg=err.status===409?'Assignment changed. Review the current version. ':'Update not confirmed. Check access history. '
        }finally{writing=false;view.inert=false}
        if(saveTurn===epoch)await refresh(msg)
      })
    }
  }catch(err){
    if(turn===epoch)login(err.status===401?(staff?'Sign in to open My Overview.':'Sign in to view your assigned orders.'):'Access unavailable. Refresh or sign in again.')
  }
}
watchAccount(event=>{
  if(event==='forget'){
    if($('quick-continue'))login('Sign in to continue.',true)
    else if(settings&&connected&&!writing)refresh('',true)
    return
  }
  scope=''
  clear()
  if(setup)activate(view,notice,api)
  else if(!document.hidden)refresh()
})
if(setup){
  $('refresh').hidden=true
  $('title').textContent='First sign-in'
  document.title='First sign-in | PV Circulator'
  document.querySelector('main').classList.add('setup')
  activate(view,notice,api)
  window.addEventListener('pagehide',clear)
  window.addEventListener('pageshow',e=>{if(e.persisted)activate(view,notice,api)})
}else{
  $('refresh').onclick=()=>{clear();refresh()}
  $('logout').onclick=async()=>{
    clear()
    try{await api(staff?'portal-signout':'account-logout');changed();login('Signed out.')}
    catch{login('Sign-out was not confirmed. Refresh and try again.')}
  }
  window.addEventListener('pagehide',clear)
  window.addEventListener('pageshow',e=>{if(e.persisted)refresh()})
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden&&connected)clear()
    else if(!document.hidden&&!connected&&!$('signin'))refresh()
  })
  setInterval(()=>{if(connected&&!document.hidden&&!writing&&!$('issued-password'))refresh('',true)},15000)
  if(callback)api('portal-return',{state:args.get('state'),code:args.get('code')}).then(()=>{changed();location.replace('/#workspace=staff')}).catch(err=>{
    const message=err.message==='staff_access_required'?'Microsoft sign-in succeeded. This account has no active staff access.':
      err.status===401?'Microsoft sign-in could not be verified. Please sign in again.':'Sign-in service unavailable. Please try again.'
    login(err.message==='account_mismatch'?'Microsoft returned a different account. Choose your work account.':message,true)
  })
  else refresh()
}
