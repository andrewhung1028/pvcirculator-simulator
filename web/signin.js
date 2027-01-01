import {startAuthentication} from '@simplewebauthn/browser'

export const microsoft='<svg aria-hidden="true" width="19" height="19" viewBox="0 0 21 21"><path fill="#f25022" d="M0 0h10v10H0z"/><path fill="#7fba00" d="M11 0h10v10H11z"/><path fill="#00a4ef" d="M0 11h10v10H0z"/><path fill="#ffb900" d="M11 11h10v10H11z"/></svg>Sign in with Microsoft'
export const firstTime='<div class="first-time">First time? <a href="/portal.html?activate">Use your equipment account</a></div>'
export const signInPanel=`<div id="signin">
  <section><h3>Customers</h3>
    <button id="login" class="primary"><svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M14 12a6 6 0 1 0-2-2L2 20v2h5v-3h3v-3z"/><circle cx="17" cy="7" r=".7"/></svg>Sign in with a passkey</button>
    ${firstTime}
  </section>
  <section><h3>PV Circulator staff</h3><button class="microsoft" id="staff-login">${microsoft}</button></section>
</div>`
export async function staffLogin(api,element){
  const {url}=await api('portal-login')
  if(new URL(url).origin!=='https://login.microsoftonline.com')throw Error()
  if(element.isConnected)location.assign(url)
}
export async function customerLogin(api,element){
  const {options}=await api('account-options',{register:false})
  if(!element.isConnected)return false
  const response=await startAuthentication({optionsJSON:options})
  if(!element.isConnected)return false
  await api('account-verify',{response})
  return element.isConnected
}
