import {workspace} from './workspace.js'
import {signInPanel,staffLogin,customerLogin} from './signin.js'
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
  const desk=workspace(layout)
  let epoch=0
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
    const staff=!!checkStaff&&(!customer||sessionStorage.getItem(preference)!=='customer')
    if(!staff&&!customer){clear();return null}
    if(desk.active&&desk.staff!==staff)desk.clear()
    try{
      if(!await desk.load(staff)||id!==epoch)return
      mark(true)
      return staff?{staff:true}:customer
    }catch(err){
      if(id!==epoch)return
      clear()
      if(err.status===401||err.status===403)return null
      throw err
    }
  }
  function bindWorkspace(){
    $('open-workspace').onclick=()=>{dialog.close();desk.open()}
  }
  async function open(){
    const user=await check()
    if(user===undefined)return
    if(user?.staff){
      show('My account','<div id="profile" class="stack"><strong>Signed in with Microsoft</strong>'+
        '<button id="open-workspace" class="primary">My Overview</button><a class="button" href="/portal.html?staff">Staff Portal</a><button id="logout">Sign out</button></div>')
      bindWorkspace()
      $('logout').onclick=async()=>{
        clear()
        try{await api('portal-signout');sessionStorage.removeItem(preference);notify('Signed out.')}
        catch{notify('Sign-out was not confirmed. Refresh and try again.')}
      }
      return
    }
    if(user){
      show('My account',`<div id="profile" class="stack">
        <strong>${esc(user.name)} · Simulation</strong>
        <p class="note">Review approved order updates for your assigned equipment or save a showroom configuration.</p>
        <button id="open-workspace" class="primary">My Overview</button>
        <a class="button" href="/portal.html">Customer Portal</a>
        <div class="roi-output"><div class="spec">Current line <b>${modelName(state)}</b></div>
        <div class="spec">Saved line <b>${user.saved?modelName(user.saved):'None'}</b></div></div>
        <button id="save-line" class="primary">${user.saved?'Replace saved configuration':'Save current configuration'}</button>
        ${user.saved?'<button id="restore-line">Review saved configuration</button>':''}
        <a class="button" href="/portal.html?staff">Staff sign-in</a>
        <button id="logout">Sign out</button></div>`)
      bindWorkspace()
      $('save-line').onclick=async()=>{
        try{const {plan,version,plus}=state;await api('account-save',{config:{plan,version,plus}});await open();notify('Configuration saved.')}
        catch{notify('Could not save. Reopen your account and try again.')}
      }
      if(user.saved)$('restore-line').onclick=()=>client.configure(modelFor(user.saved),user.saved.plus)
      $('logout').onclick=async()=>{
        try{
          await api('account-logout')
          clear()
          sessionStorage.removeItem(preference)
          client.clear()
          resetCampaign()
        }catch{notify('Could not sign out. Please try again.')}
      }
      return
    }
    show('Sign in',signInPanel)
    const panel=$('signin')
    async function authorize(staff){
      panel.inert=true
      try{
        if(staff)await staffLogin(api,panel)
        else if(!window.PublicKeyCredential)notify('Use a browser that supports passkeys.')
        else if(await customerLogin(api,panel)){sessionStorage.setItem(preference,'customer');dialog.close();await check()}
      }catch(e){
        notify(e.name==='NotAllowedError'?'Passkey prompt cancelled or unavailable.':'Sign-in unavailable. Please try again.')
      }finally{panel.inert=false}
    }
    $('login').onclick=()=>authorize(false)
    $('staff-login').onclick=()=>authorize(true)
  }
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
