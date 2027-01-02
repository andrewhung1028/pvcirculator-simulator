import {workspace} from './workspace.js'
import {signInPanel,bindSignIn,rememberBox,changed,watchAccount,until} from './signin.js'
import staffRoles from '../server/staff-matrix.json' with {type:'json'}
import customerRoles from '../server/customer-matrix.json' with {type:'json'}
import {$,api,notify,show,dialog,esc,fragment,icon} from './ui.js'
import {modelName,modelFor} from './models.js'
import {resetCampaign} from './marketing.js'

export function accounts(state,client,layout){
  const button=$('account'),menu=$('account-menu')
  const desk=workspace({...layout,profile})
  const kiosk=new URLSearchParams(location.search).has('kiosk')
  if(kiosk||sessionStorage.getItem('desk')){
    button.hidden=true
    return desk
  }
  let epoch=0,device=null
  const preference='workspace-kind'
  if(['customer','staff'].includes(fragment.get('workspace')))sessionStorage.setItem(preference,fragment.get('workspace'))
  function mark(active){
    button.classList.toggle('signed-in',active)
    if(!active){
      menu.hidePopover()
      menu.replaceChildren()
      button.removeAttribute('popovertarget')
    }else button.setAttribute('popovertarget',menu.id)
    button.title=active?'My account':'Sign in'
    button.setAttribute('aria-label',button.title)
  }
  function clear(reset=true){
    ++epoch
    desk.clear(reset)
    mark(false)
  }
  async function check(){
    if(location.hostname==='127.0.0.1')return null
    const id=++epoch
    let response
    try{response=await api('account')}
    catch(err){if(id!==epoch)return;clear();throw err}
    const {customer,checkStaff}=response
    if(id!==epoch)return
    device=response.device||null
    const staff=!!checkStaff&&(!customer||sessionStorage.getItem(preference)!=='customer')
    if(!staff&&!customer){clear();return null}
    if(desk.active&&desk.staff!==staff)desk.clear()
    try{
      if(!await desk.load(staff,undefined,customer)||id!==epoch)return
      mark(true)
      return staff?{staff:true}:customer
    }catch(err){
      if(id!==epoch)return
      clear()
      if(err.status===401||err.status===403)return null
      throw err
    }
  }
  function profile(data,opening=false){
    if(!data||!opening&&!menu.matches(':popover-open'))return
    const {user,staff,platform,order}=data
    const kind=staff?'staff':'customer'
    const saved=device?.kind===kind&&device.until>Date.now()
    const roles=[...new Set(staff?[platform?.role,...(order?.roles||[])]:order?.access?.roles||[])].filter(Boolean)
    const roleName=code=>staff?staffRoles.roles[Number(code.slice(1))-1]:customerRoles[order?.phase]?.[code]?.[0]
    const settings='/portal.html?'+(staff?'staff&':'')+'settings'+(order?'#scope='+encodeURIComponent(order.id):'')
    const identity=staff?platform?.email:user?.name
    const isAdmin=staff&&platform?.role==='M01'
    const roleList=roles.map(code=>esc(roleName(code)||code)).join(' · ')||(staff?'Staff':'Customer')
    const access=[isAdmin?'MS08 included':platform?.delegate?'MS08 delegated':'',platform?.until?'Access until '+platform.until:''].filter(Boolean)
    const line=!staff?'<details class="profile-line"><summary>'+icon('box',17)+'Simulation<small>'+esc(modelName(state))+'</small></summary>'+
      '<div class="stack"><div class="spec">Saved line <b>'+esc(user.saved?modelName(user.saved):'None')+'</b></div>'+
      '<button id="save-line">'+(user.saved?'Replace saved configuration':'Save current configuration')+'</button>'+
      (user.saved?'<button id="restore-line">Review saved configuration</button>':'')+'</div></details>':''
    menu.innerHTML='<div id="profile">'+
      '<div class="profile-info"><div class="profile-status"><span>'+(staff?'Microsoft 365':'Personal passkey')+'</span>'+
      '<b id="workspace-tag">'+(roles.length?esc(roles.join(' · '))+' · ':'')+'Active</b></div>'+
      '<strong>'+roleList+'</strong>'+(identity?'<p>'+esc(identity)+'</p>':'')+
      (access.length?'<small>'+esc(access.join(' · '))+'</small>':'')+'</div>'+
      '<div class="profile-nav"><button id="open-workspace">'+icon('layers',18)+'My Overview</button>'+
      '<a id="my-setting" target="_blank" rel="noopener" title="Open My Setting in a new tab" href="'+esc(settings)+'">'+icon('config',18)+'My Setting'+icon('arrow',16)+'</a>'+line+'</div>'+
      '<div class="profile-device">'+(saved?'<p class="remember-until">Quick Sign-in · '+esc(until(device))+'</p><button id="forget-device">Forget this device</button>':rememberBox)+'</div>'+
      '<div class="profile-session"><button id="switch-account">'+icon('users',17)+'Switch account</button><button id="logout">'+icon('signout',17)+'Sign out</button></div></div>'
    const toggle=$('forget-device')||$('remember-device')
    const update=async()=>{
      toggle.disabled=true
      try{
        await api(saved?'account-forget':'portal-remember',{kind})
        const state=await api('account')
        if(!toggle.isConnected)return
        device=state.device||null
        if(!saved&&device?.kind!==kind)throw Error()
        if(saved)changed('forget')
        profile(data)
        notify(saved?'Device forgotten.':'Quick Sign-in enabled for 30 days.')
      }catch{toggle.checked=false;notify('Could not update this device. Please try again.')}
      finally{toggle.disabled=false}
    }
    if(saved)toggle.onclick=update
    else toggle.onchange=update
    $('open-workspace').onclick=()=>{
      menu.hidePopover()
      desk.back()
      $('task-minimize').focus({preventScroll:true})
    }
    $('my-setting').onclick=()=>menu.hidePopover()
    if(!staff){
      $('save-line').onclick=async()=>{
        try{const {plan,version,plus}=state;await api('account-save',{config:{plan,version,plus}});await check();notify('Configuration saved.')}
        catch{notify('Could not save. Reopen your account and try again.')}
      }
      if(user.saved)$('restore-line').onclick=()=>{menu.hidePopover();client.configure(modelFor(user.saved),user.saved.plus)}
    }
    async function signOut(switchAccount){
      clear()
      try{
        await api(staff?'portal-signout':'account-logout',{switchAccount})
        changed()
        sessionStorage.removeItem(preference)
        if(!staff){client.clear();resetCampaign()}
        if(switchAccount){device=null;choose(null)}
        else notify('Signed out.')
      }catch{notify('Sign-out was not confirmed. Refresh and try again.')}
    }
    $('logout').onclick=()=>signOut(false)
    $('switch-account').onclick=()=>signOut(true)
  }
  function choose(hint){
    if(hint?.until<=Date.now())hint=null
    show(hint?'Welcome back':'Sign in',signInPanel(hint))
    bindSignIn({api,hint,full:()=>choose(null),error:notify,done:async()=>{
      sessionStorage.setItem(preference,'customer')
      dialog.close()
      await check()
    }})
    ;($('quick-continue')||$('login')).focus({preventScroll:true})
  }
  async function open(){
    const user=await check()
    if(user===undefined)return
    if(user){menu.showPopover({source:button});return}
    choose(device)
  }
  watchAccount(event=>{
    device=null
    if(event==='forget'){
      if($('profile'))profile(desk.identity)
      if(dialog.open&&$('quick-continue'))choose(null)
      return
    }
    sessionStorage.removeItem(preference)
    if(dialog.open&&$('signin'))dialog.close()
    clear()
    if(!document.hidden)resume()
  })
  menu.addEventListener('beforetoggle',e=>{
    if(e.newState!=='open')return
    if(!desk.identity)return e.preventDefault()
    profile(desk.identity,true)
    menu.scrollTop=0
  })
  menu.addEventListener('toggle',e=>{
    if(e.newState==='closed'&&!menu.matches(':popover-open'))menu.replaceChildren()
  })
  button.onclick=e=>{
    // Check current access before rendering any role from a past session.
    e.preventDefault()
    if(menu.matches(':popover-open'))return menu.hidePopover()
    open().catch(()=>notify('Account service unavailable. Please try again.'))
  }
  function resume(){
    check().catch(()=>{})
  }
  addEventListener('pagehide',()=>clear(false))
  addEventListener('pageshow',e=>{if(e.persisted)resume()})
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden)clear(false)
    else if(!dialog.open||desk.active)resume()
  })
  setInterval(()=>{if(desk.active&&!desk.busy&&!document.hidden)resume()},15000)
  resume()
  return desk
}
