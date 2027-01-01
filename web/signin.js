import {startAuthentication} from '@simplewebauthn/browser'

const logo='<svg aria-hidden="true" width="19" height="19" viewBox="0 0 21 21"><path fill="#f25022" d="M0 0h10v10H0z"/><path fill="#7fba00" d="M11 0h10v10H11z"/><path fill="#00a4ef" d="M0 11h10v10H0z"/><path fill="#ffb900" d="M11 11h10v10H11z"/></svg>'
const key='<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M14 12a6 6 0 1 0-2-2L2 20v2h5v-3h3v-3z"/><circle cx="17" cy="7" r=".7"/></svg>'
export const firstTime='<div class="first-time">First time? <a href="/portal.html?activate">Use your equipment account</a></div>'
export const rememberBox='<label class="remember-device"><input type="checkbox" id="remember-device"><span>Remember this device for 30 days<small>Use only on a personal device. You’ll still verify your identity.</small></span></label>'

// Inform other open workspaces without broadcasting identities or tokens.
const changes=typeof BroadcastChannel==='function'?new BroadcastChannel('pvc-account'):null
export function changed(event='session'){changes?.postMessage(event)}
export function watchAccount(handler){changes?.addEventListener('message',e=>handler(e.data))}

export function signInPanel(hint,mode=''){
  if(hint&&hint.until>Date.now()&&(!mode||mode===hint.kind)){
    const staff=hint.kind==='staff'
    return '<div id="signin" class="quick"><section><div class="returning"><small>'+
      (staff?'PV Circulator staff':'Customer')+'</small><strong id="remembered-label"></strong></div>'+
      '<button id="quick-continue" class="'+(staff?'microsoft':'primary')+'">'+(staff?logo+'Continue with Microsoft':key+'Continue with passkey')+
      '</button><button id="use-another">Use another account</button></section>'+
      '<div class="device-note"><span id="remember-until"></span><button id="forget-device">Forget this device</button></div></div>'
  }
  return '<div id="signin">'+(mode==='staff'?'':'<section><h3>Customers</h3><button id="login" class="primary">'+key+'Sign in with a passkey</button>'+firstTime+'</section>')+
    (mode==='customer'?'':'<section><h3>PV Circulator staff</h3><button class="microsoft" id="'+(mode?'login':'staff-login')+'">'+logo+'Sign in with Microsoft</button></section>')+
    rememberBox+'</div>'
}
export const until=hint=>'Until '+new Date(hint.until).toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'})
export function bindSignIn({api,hint,mode,full,done,error}){
  const panel=document.getElementById('signin')
  const find=id=>panel.querySelector('#'+id)
  const quick=!!find('quick-continue')
  if(quick){
    find('remembered-label').textContent=hint.label
    find('remember-until').textContent=until(hint)
    find('use-another').onclick=full
    find('forget-device').onclick=async()=>{
      try{await api('account-forget');changed('forget');if(panel.isConnected)full()}
      catch{error('This device could not be forgotten. Try again.')}
    }
  }
  async function authorize(staff){
    if(panel.inert)return
    panel.inert=true
    const remember=!!find('remember-device')?.checked
    try{
      if(staff){
        const {url}=await api('portal-login',{quick,remember})
        if(new URL(url).origin!=='https://login.microsoftonline.com')throw Error()
        if(panel.isConnected)location.assign(url)
      }else{
        if(!window.PublicKeyCredential)return error('Use a browser that supports passkeys.')
        const {options}=await api('account-options',{register:false,quick})
        if(!panel.isConnected)return
        const response=await startAuthentication({optionsJSON:options})
        if(!panel.isConnected)return
        await api('account-verify',{response,remember})
        changed()
        if(panel.isConnected)await done()
      }
    }catch(e){
      if(!panel.isConnected)return
      if(quick&&e.status===401)full()
      error(e.name==='NotAllowedError'?'Passkey prompt cancelled or unavailable.':quick?'Quick sign-in unavailable. Try another account.':'Sign-in unavailable. Please try again.')
    }finally{panel.inert=false}
  }
  if(quick)find('quick-continue').onclick=()=>authorize(hint.kind==='staff')
  else{
    find('login').onclick=()=>authorize(mode==='staff')
    if(find('staff-login'))find('staff-login').onclick=()=>authorize(true)
  }
}
