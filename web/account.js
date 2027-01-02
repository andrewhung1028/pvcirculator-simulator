import {workspace} from './workspace.js'
import {signInPanel,bindSignIn,rememberBox,changed,watchAccount,until} from './signin.js'
import {$,api,notify,show,dialog,esc,fragment} from './ui.js'
import {modelName,modelFor} from './models.js'
import {resetCampaign} from './marketing.js'

export function accounts(state,client,layout){
  const button=$('account')
  const kiosk=new URLSearchParams(location.search).has('kiosk')
  if(kiosk||sessionStorage.getItem('desk')){
    button.hidden=true
    return
  }
  const desk=workspace({...layout,profile})
  let epoch=0,device=null
  const preference='workspace-kind'
  if(['customer','staff'].includes(fragment.get('workspace')))sessionStorage.setItem(preference,fragment.get('workspace'))
  function mark(active){
    button.classList.toggle('signed-in',active)
    button.title=active?'My account':'Sign in'
    button.setAttribute('aria-label',button.title)
  }
  function clear(reset=true){
    ++epoch
    desk.clear(reset)
    mark(false)
    if($('profile'))dialog.close()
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
  function profile(node,user,staff){
    const kind=staff?'staff':'customer'
    const saved=device?.kind===kind&&device.until>Date.now()
    node.innerHTML='<div id="profile" class="stack">'+(staff?'<strong>Signed in with Microsoft</strong>':
      '<strong>'+esc(user.name)+' · Simulation</strong>'+
      '<div class="roi-output"><div class="spec">Current line <b>'+esc(modelName(state))+'</b></div>'+
      '<div class="spec">Saved line <b>'+esc(user.saved?modelName(user.saved):'None')+'</b></div></div>'+
      '<button id="save-line" class="primary">'+(user.saved?'Replace saved configuration':'Save current configuration')+'</button>'+
      (user.saved?'<button id="restore-line">Review saved configuration</button>':'')+
      '<a class="button" href="/portal.html?staff">Staff sign-in</a>')+
      '<button id="open-workspace">My Overview</button>'+
      (saved?'<p class="remember-until">Quick Sign-in · '+esc(until(device))+'</p><button id="forget-device">Forget this device</button>':rememberBox)+
      '<button id="switch-account">Switch account</button><button id="logout">Sign out</button></div>'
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
        profile(node,user,staff)
        notify(saved?'Device forgotten.':'Quick Sign-in enabled for 30 days.')
      }catch{toggle.checked=false;notify('Could not update this device. Please try again.')}
      finally{toggle.disabled=false}
    }
    if(saved)toggle.onclick=update
    else toggle.onchange=update
    $('open-workspace').onclick=()=>desk.back()
    if(!staff){
      $('save-line').onclick=async()=>{
        try{const {plan,version,plus}=state;await api('account-save',{config:{plan,version,plus}});await check();notify('Configuration saved.')}
        catch{notify('Could not save. Reopen your account and try again.')}
      }
      if(user.saved)$('restore-line').onclick=()=>client.configure(modelFor(user.saved),user.saved.plus)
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
    if(user){desk.open('account');return}
    choose(device)
  }
  watchAccount(event=>{
    device=null
    if(event==='forget'){
      if($('profile'))desk.open('account')
      if(dialog.open&&$('quick-continue'))choose(null)
      return
    }
    sessionStorage.removeItem(preference)
    if(dialog.open&&$('signin'))dialog.close()
    clear()
    if(!document.hidden)resume()
  })
  button.onclick=()=>open().catch(()=>notify('Account service unavailable. Please try again.'))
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
}
