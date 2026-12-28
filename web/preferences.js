import {$,icon} from './ui.js'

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
    if(Object.hasOwn(markets,saved))return saved
  }catch{}
  return 'US'
}
export let market=initialMarket()

function render(){
  const label='Language and market · English · '+markets[market]
  $('language').title=label
  $('language').setAttribute('aria-label',label)
  for(const button of $('markets').children){
    button.setAttribute('aria-pressed',String(button.value===market))
  }
}
export function chooseMarket(code){
  if(!Object.hasOwn(markets,code)||market===code)return false
  market=code
  if(!kiosk)try{localStorage.setItem(key,market)}catch{}
  const url=new URL(location.href)
  if(url.searchParams.has('market')){
    url.searchParams.set('market',market)
    history.replaceState(history.state,'',url)
  }
  render()
  return true
}
export function bindPreferences(onMarketChange){
  for(const [code,label] of Object.entries(markets)){
    const button=document.createElement('button')
    button.type='button'
    button.value=code
    button.innerHTML=label+icon('check',17)
    button.onclick=()=>{
      if(chooseMarket(code))onMarketChange()
      $('languages').hidePopover()
      $('language').focus({preventScroll:true})
    }
    $('markets').append(button)
  }
  render()
}
