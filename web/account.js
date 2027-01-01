import {startAuthentication,startRegistration} from '@simplewebauthn/browser'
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
    button.title=customer?'My account':'Customer sign in'
    button.setAttribute('aria-label',button.title)
    return customer
  }
  async function open(){
    const user=await check()
    if(user){
      show('My account',`<div id="profile" class="stack">
        <strong>${esc(user.name)} · Simulation</strong>
        <p class="note">Review approved order updates for your assigned equipment or save a showroom configuration.</p>
        <a class="button primary" href="/portal.html">Customer Portal</a>
        <div class="roi-output"><div class="spec">Current line <b>${modelName(state)}</b></div>
        <div class="spec">Saved line <b>${user.saved?modelName(user.saved):'None'}</b></div></div>
        <button id="save-line" class="primary">${user.saved?'Replace saved configuration':'Save current configuration'}</button>
        ${user.saved?'<button id="restore-line">Review saved configuration</button>':''}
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
          button.title='Customer sign in'
          button.setAttribute('aria-label',button.title)
          dialog.close()
        }catch{notify('Could not sign out. Please try again.')}
      }
      return
    }
    show('Customer sign in',`<div id="signin" class="stack">
      <p>Review assigned orders or save your PV Circulator configuration.</p>
      <button id="login" class="primary">Sign in with a passkey</button>
      <button id="register">Create a customer account</button>
      <a class="button" href="/portal.html?staff">Staff · My Overview</a>
      <p class="note">Use a passkey on a personal device. Keep access to your passkey to sign in again. Sessions last up to 8 hours.</p>
      <p class="note">You can explore and simulate without an account. Customer sign-in does not grant machine access.</p>
    </div>`)
    const panel=$('signin')
    if(!window.PublicKeyCredential||location.hostname==='127.0.0.1'){
      panel.textContent='Open www.pvcirculator.com in a browser that supports passkeys.'
      return
    }
    async function authorize(register){
      panel.inert=true
      try{
        const {options}=await api('account-options',{register})
        if(!panel.isConnected)return
        const response=await (register?startRegistration:startAuthentication)({optionsJSON:options})
        if(!panel.isConnected)return
        await api('account-verify',{response})
        if(panel.isConnected)await open()
      }catch(e){
        if(panel.isConnected)notify(e.name==='NotAllowedError'?'Passkey prompt cancelled or unavailable.':'Could not verify a passkey. Please try again.')
      }finally{panel.inert=false}
    }
    $('login').onclick=()=>authorize(false)
    $('register').onclick=()=>authorize(true)
  }
  button.onclick=()=>open().catch(()=>notify('Account service unavailable. Please try again.'))
  check().catch(()=>{})
}
