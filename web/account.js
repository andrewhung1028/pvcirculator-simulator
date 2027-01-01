import {signInPanel,staffLogin,customerLogin} from './signin.js'
import {$,api,notify,show,dialog,esc} from './ui.js'
import {modelName,modelFor} from './models.js'
import {resetCampaign} from './marketing.js'

export function accounts(state,client){
  const button=$('account')
  const kiosk=new URLSearchParams(location.search).has('kiosk')
  if(kiosk||sessionStorage.getItem('desk')){
    button.hidden=true
    return
  }
  async function check(){
    if(location.hostname==='127.0.0.1')return null
    const {customer}=await api('account')
    button.classList.toggle('signed-in',!!customer)
    button.title=customer?'My account':'Sign in'
    button.setAttribute('aria-label',button.title)
    return customer
  }
  async function open(){
    const user=await check().catch(()=>null)
    if(user){
      show('My account',`<div id="profile" class="stack">
        <strong>${esc(user.name)} · Simulation</strong>
        <p class="note">Review approved order updates for your assigned equipment or save a showroom configuration.</p>
        <a class="button primary" href="/portal.html">Customer Portal</a>
        <div class="roi-output"><div class="spec">Current line <b>${modelName(state)}</b></div>
        <div class="spec">Saved line <b>${user.saved?modelName(user.saved):'None'}</b></div></div>
        <button id="save-line" class="primary">${user.saved?'Replace saved configuration':'Save current configuration'}</button>
        ${user.saved?'<button id="restore-line">Review saved configuration</button>':''}
        <a class="button" href="/portal.html?staff">Staff sign-in</a>
        <button id="logout">Sign out</button></div>`)
      $('save-line').onclick=async()=>{
        try{const {plan,version,plus}=state;await api('account-save',{config:{plan,version,plus}});await open();notify('Configuration saved.')}
        catch{notify('Could not save. Reopen your account and try again.')}
      }
      if(user.saved)$('restore-line').onclick=()=>client.configure(modelFor(user.saved),user.saved.plus)
      $('logout').onclick=async()=>{
        try{
          await api('account-logout')
          client.clear()
          resetCampaign()
          button.classList.remove('signed-in')
          button.title='Sign in'
          button.setAttribute('aria-label',button.title)
          dialog.close()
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
        else if(await customerLogin(api,panel))location.assign('/portal.html')
      }catch(e){
        if(panel.isConnected)notify(e.name==='NotAllowedError'?'Passkey prompt cancelled or unavailable.':'Sign-in unavailable. Please try again.')
      }finally{panel.inert=false}
    }
    $('login').onclick=()=>authorize(false)
    $('staff-login').onclick=()=>authorize(true)
  }
  button.onclick=()=>open().catch(()=>notify('Account service unavailable. Please try again.'))
  check().catch(()=>{})
}
