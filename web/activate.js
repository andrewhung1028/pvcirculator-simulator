import {rememberBox,changed} from './signin.js'
import {startRegistration} from '@simplewebauthn/browser'

export function activate(view,notice,api){
  const reset=()=>{
    notice.textContent='Step 1 of 2 · Use the details provided by PV Circulator.'
    view.innerHTML=`<section class="panel"><h2>Enter your credentials</h2>
    <form autocomplete="off" method="post">
      <label>Equipment account<input id="equipment" type="email" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="pvc-22-US-001@pvcirculator.com" maxlength="80" required></label>
      <label>Initial password<input id="initial" type="password" autocomplete="off" maxlength="64" required></label>
      <button class="primary">Continue</button>
    </form><a href="/portal.html">Sign in with a passkey</a></section>`
    const form=view.querySelector('form')
    form.onsubmit=async e=>{
      e.preventDefault()
      if(form.inert)return
      const input=form.querySelector('#initial')
      const credentials={equipment:form.querySelector('#equipment').value.trim(),password:input.value.trim()}
      input.value=''
      form.inert=true
      try{
        const {firstOwner}=await api('account-activation',credentials)
        if(form.isConnected)verify(credentials,firstOwner)
      }catch{
        notice.textContent='Check your equipment account and initial password. Contact PV Circulator if your password has expired.'
        form.inert=false
        input.focus()
      }
    }
  }
  function verify(credentials,owner){
    notice.textContent='Step 2 of 2 · Verify your work email and set up your personal passkey.'
    view.innerHTML=`<section class="panel"><h2>Set up your passkey</h2>
      <p>Enter the code PV Circulator sent separately to your approved work email. Use a personal device.</p>
      <form method="post" autocomplete="off">
        <label>Verification code<input id="proof" type="password" maxlength="64" autocomplete="one-time-code" autocapitalize="none" spellcheck="false" required></label>
        ${owner?'<p>You will be the Organization Owner.</p><label><input type="checkbox" id="admin"> Also serve as Organization Administrator</label>':'<p>Your administrator will assign your equipment access.</p>'}
        ${rememberBox}
        <button class="primary">Create personal passkey</button>
      </form><button id="back">Back</button></section>`
    const form=view.querySelector('form'),proof=view.querySelector('#proof')
    proof.focus()
    view.querySelector('#back').onclick=reset
    form.onsubmit=async e=>{
      e.preventDefault()
      if(form.inert)return
      form.inert=true
      let prompt=false
      try{
        const {options}=await api('account-options',{...credentials,register:true,code:proof.value.trim(),asAdmin:!!form.querySelector('#admin')?.checked})
        if(!form.isConnected)return
        prompt=true
        const response=await startRegistration({optionsJSON:options})
        if(!form.isConnected)return
        const result=await api('account-verify',{response,remember:form.querySelector('#remember-device').checked})
        if(!result.activated)throw Error()
        changed()
        location.replace('/#workspace=customer')
      }catch{
        if(!form.isConnected)return
        notice.textContent=prompt?'Passkey setup was not confirmed. Try again or go back to sign in.':'Check your verification code or request new activation details.'
        form.inert=false
        proof.value=''
        proof.focus()
      }
    }
  }
  reset()
}

export function issuePanel(items,esc,time){
  if(!items.length)return ''
  return '<section class="panel"><h2>Equipment account setup</h2><p>Only approved contacts are listed. Reissuing a password cancels the previous one.</p>'+
    items.map((item,i)=>'<div class="teamline"><div><strong>'+esc(item.email)+'</strong><br><small>'+
      (item.first_owner?'Organization Owner':'Member')+' · Approval ends '+time(item.valid_until)+
      (item.issue?' · Password expires '+time(item.expires):'')+'</small></div><button data-issue="'+i+'">'+
      (item.issue?'Reissue':'Issue')+' initial password</button></div>').join('')+'</section>'
}
