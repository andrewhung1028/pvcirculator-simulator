import {$,icon} from './ui.js'
import {businessCaseMarketForCountry} from './calculator/market.ts'

// Same public market keys used by the Business Case and equipment inquiry.
export const markets={
  US:'United States',JP:'Japan',AU:'Australia',CA:'Canada',UK:'United Kingdom',EU:'Europe'
}
const key='showroom-market'
const params=new URLSearchParams(location.search)
const kiosk=params.has('kiosk')
function initialMarket(){
  const requested=params.get('market')?.toUpperCase()
  if(Object.hasOwn(markets,requested))return requested
  if(!kiosk)try{
    const saved=localStorage.getItem(key)
    if(saved==='auto')return undefined
    if(Object.hasOwn(markets,saved))return saved
  }catch{}
  return 'US'
}
let manual=initialMarket()
let lookup
export let market=manual
export let region

async function detect(){
  try{
    const response=await fetch('/api/ces',{
      method:'POST',credentials:'omit',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({action:'market'}),signal:AbortSignal.timeout(2500)
    })
    if(response.ok)return (await response.json()).country
  }catch{}
  return null
}

// Remember the selected mode, never the detected country.
export async function marketReady(){
  if(manual || market!==undefined)return
  lookup??=detect()
  const detected=await lookup
  if(manual)return
  // Keep the original default on lookup failure. An unlisted country has
  // metric units but no default calculator assumptions.
  market=detected ? businessCaseMarketForCountry(detected)??null : 'US'
  region=market==='EU'?detected:undefined
  render()
}

function render(){
  const name=market===undefined?'Detecting…':markets[market]??'International'
  const label='Language and market · English · '+name
  $('language').title=label
  $('language').setAttribute('aria-label',label)
  $('auto-market').setAttribute('aria-pressed',String(!manual))
  $('auto-name').textContent=manual?'':name
  for(const button of $('markets').children){
    button.setAttribute('aria-pressed',String(button.value===market))
  }
}
export function chooseMarket(code){
  if(code===manual || (code!==undefined&&!Object.hasOwn(markets,code)))return false
  const changed=market!==code
  manual=market=code
  region=undefined
  if(!kiosk)try{
    localStorage.setItem(key,code??'auto')
  }catch{}
  const url=new URL(location.href)
  if(url.searchParams.has('market')){
    if(code)url.searchParams.set('market',code)
    else url.searchParams.delete('market')
    history.replaceState(history.state,'',url)
  }
  render()
  marketReady()
  return changed
}
export function bindPreferences(onMarketChange){
  function select(code){
    if(chooseMarket(code))onMarketChange()
    $('languages').hidePopover()
    $('language').focus({preventScroll:true})
  }
  $('auto-market').onclick=()=>select(undefined)
  for(const [code,label] of Object.entries(markets)){
    const button=document.createElement('button')
    button.type='button'
    button.value=code
    button.innerHTML=label+icon('check',17)
    button.onclick=()=>select(code)
    $('markets').append(button)
  }
  render()
  marketReady()
}
