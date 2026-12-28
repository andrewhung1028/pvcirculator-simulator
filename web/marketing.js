// A tab-scoped ID and last tagged campaign. Never copy URLs, form data or access tokens.
const key='showroom-campaign'
const params=new URLSearchParams(location.search)
export const campaigns=[
  {source:'apollo',medium:'email',label:'Apollo Email'},
  {source:'linkedin',medium:'social',label:'LinkedIn'}
]
export function campaignUrl(channel){
  const query=new URLSearchParams({utm_source:channel.source,utm_medium:channel.medium,utm_campaign:'us_demo_2027'})
  return 'https://www.pvcirculator.com/?'+query
}
function referringChannel(){
  if(!document.referrer)return
  const host=new URL(document.referrer).hostname
  if(/(^|\.)(linkedin\.com|lnkd\.in)$/.test(host))return campaigns[1]
  if(/(^|\.)apollo\.io$/.test(host))return campaigns[0]
}
export const privacySignal=navigator.globalPrivacyControl||navigator.doNotTrack==='1'
export function enabled(){
  return !privacySignal&&!sessionStorage.getItem('desk')&&!sessionStorage.getItem('no-metrics')
}
export function resetCampaign(){sessionStorage.removeItem(key)}
export function context({version,plan,plus}){
  const config={version,plan,plus}
  if(!enabled()||!crypto.randomUUID)return {config}
  let tracking
  try{tracking=JSON.parse(sessionStorage.getItem(key))}catch{}
  if(!tracking?.session)tracking={session:crypto.randomUUID()}
  if(!tracking.source&&!params.has('utm_source')){
    const channel=referringChannel()
    if(channel)Object.assign(tracking,{source:channel.source,medium:channel.medium})
  }
  if(params.has('utm_source')){
    for(const k of ['source','medium','campaign','content']){
      const value=params.get('utm_'+k)
      tracking[k]=value&&/^[a-z0-9][a-z0-9 _.-]{0,39}$/i.test(value)?value:''
    }
  }
  sessionStorage.setItem(key,JSON.stringify(tracking))
  return {config,tracking}
}
export function track(event,state,station){
  if(!enabled()||document.body.classList.contains('following'))return
  const payload=context(state)
  if(!payload.tracking)return
  const body=JSON.stringify({action:'event',event,...payload,station})
  fetch('/api/ces',{method:'POST',headers:{'Content-Type':'application/json'},body,keepalive:true}).catch(()=>{})
}
