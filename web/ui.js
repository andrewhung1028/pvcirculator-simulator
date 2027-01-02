import Specs from 'lucide/dist/esm/icons/clipboard-list.js'
import Columns from 'lucide/dist/esm/icons/columns-2.js'
import Globe from 'lucide/dist/esm/icons/globe.js'
import Gauge from 'lucide/dist/esm/icons/gauge.js'
import Weight from 'lucide/dist/esm/icons/weight.js'
import Chart from 'lucide/dist/esm/icons/chart-no-axes-combined.js'
import CalendarClock from 'lucide/dist/esm/icons/calendar-clock.js'
import LogOut from 'lucide/dist/esm/icons/log-out.js'
import User from 'lucide/dist/esm/icons/circle-user-round.js'
import Calculator from 'lucide/dist/esm/icons/calculator.js'
import Box from 'lucide/dist/esm/icons/box.js'
import Ruler from 'lucide/dist/esm/icons/ruler.js'
import Layers from 'lucide/dist/esm/icons/layers.js'
import Truck from 'lucide/dist/esm/icons/truck.js'
import UsersRound from 'lucide/dist/esm/icons/users-round.js'
import CircleHelp from 'lucide/dist/esm/icons/circle-question-mark.js'
import Menu from 'lucide/dist/esm/icons/menu.js'
import Maximize from 'lucide/dist/esm/icons/maximize.js'
import Plus from 'lucide/dist/esm/icons/plus.js'
import Minus from 'lucide/dist/esm/icons/minus.js'
import Scan from 'lucide/dist/esm/icons/scan.js'
import Orbit from 'lucide/dist/esm/icons/orbit.js'
import Square from 'lucide/dist/esm/icons/square.js'
import PanelTop from 'lucide/dist/esm/icons/panel-top.js'
import Eye from 'lucide/dist/esm/icons/eye.js'
import CalendarDays from 'lucide/dist/esm/icons/calendar-days.js'
import ArrowUpRight from 'lucide/dist/esm/icons/arrow-up-right.js'
import Cpu from 'lucide/dist/esm/icons/cpu.js'
import Step from 'lucide/dist/esm/icons/step-forward.js'
import Play from 'lucide/dist/esm/icons/play.js'
import RotateCcw from 'lucide/dist/esm/icons/rotate-ccw.js'
import X from 'lucide/dist/esm/icons/x.js'
import Mouse from 'lucide/dist/esm/icons/mouse.js'
import Pause from 'lucide/dist/esm/icons/pause.js'
import ChevronRight from 'lucide/dist/esm/icons/chevron-right.js'
import ChevronLeft from 'lucide/dist/esm/icons/chevron-left.js'
import Check from 'lucide/dist/esm/icons/check.js'
import PenLine from 'lucide/dist/esm/icons/pen-line.js'
import Trash2 from 'lucide/dist/esm/icons/trash-2.js'
import Share2 from 'lucide/dist/esm/icons/share-2.js'
import Lock from 'lucide/dist/esm/icons/lock.js'
import Video from 'lucide/dist/esm/icons/video.js'
import EyeOff from 'lucide/dist/esm/icons/eye-off.js'
import MessageSquare from 'lucide/dist/esm/icons/message-square.js'
import ArrowRight from 'lucide/dist/esm/icons/arrow-right.js'
import Copy from 'lucide/dist/esm/icons/copy.js'
import ArrowLeft from 'lucide/dist/esm/icons/arrow-left.js'
import Settings2 from 'lucide/dist/esm/icons/settings-2.js'
import MapPin from 'lucide/dist/esm/icons/map-pin.js'
import Worktasks from 'lucide/dist/esm/icons/list-checks.js'
import Workbell from 'lucide/dist/esm/icons/bell.js'
import Workclock from 'lucide/dist/esm/icons/clock-3.js'
import Workbuilding from 'lucide/dist/esm/icons/building-2.js'
import Workkey from 'lucide/dist/esm/icons/key-round.js'
import Workreview from 'lucide/dist/esm/icons/clipboard-check.js'
import Workhistory from 'lucide/dist/esm/icons/history.js'
import Worktraining from 'lucide/dist/esm/icons/graduation-cap.js'
import Worksupport from 'lucide/dist/esm/icons/headset.js'
import Workfolder from 'lucide/dist/esm/icons/folder.js'
import Workrestore from 'lucide/dist/esm/icons/panel-right-open.js'
import Workdown from 'lucide/dist/esm/icons/chevron-down.js'
import Workshield from 'lucide/dist/esm/icons/shield-check.js'
const icons={signout:LogOut,specs:Specs,tasks:Worktasks,bell:Workbell,clock:Workclock,building:Workbuilding,key:Workkey,review:Workreview,history:Workhistory,training:Worktraining,support:Worksupport,folder:Workfolder,restore:Workrestore,down:Workdown,shield:Workshield,compare:Columns,globe:Globe,gauge:Gauge,weight:Weight,earnings:Chart,payback:CalendarClock,account:User,calculator:Calculator,box:Box,ruler:Ruler,layers:Layers,truck:Truck,users:UsersRound,help:CircleHelp,menu:Menu,
  full:Maximize,plus:Plus,minus:Minus,fit:Scan,orbit:Orbit,top:Square,front:PanelTop,inside:Eye,calendar:CalendarDays,
  arrow:ArrowUpRight,plc:Cpu,step:Step,play:Play,reset:RotateCcw,close:X,mouse:Mouse,pause:Pause,next:ChevronRight,
  prev:ChevronLeft,check:Check,pen:PenLine,clear:Trash2,share:Share2,lock:Lock,video:Video,outside:EyeOff,
  message:MessageSquare,right:ArrowRight,copy:Copy,left:ArrowLeft,config:Settings2,location:MapPin}
export const $=id=>document.getElementById(id)
export const all=sel=>Array.from(document.querySelectorAll(sel))
export const esc=s=>String(s).replace(/[<>&"']/g,c=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&#39;'}[c]))
export const icon=(name,size=19)=>'<svg width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="'+(['play','pause'].includes(name)?'currentColor':'none')+'" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+icons[name].map(([tag,props])=>'<'+tag+' '+Object.entries(props).map(([k,v])=>k+'="'+v+'"').join(' ')+'/>').join('')+'</svg>'
all('[data-ico]').forEach(i=>i.outerHTML=icon(i.dataset.ico))
// Keep each tool's preferred split independent, including across viewport changes.
export function bindDivider(id,minWidth){
  const divider=$(id+'-divider')
  let preferred=25
  function width(percent){
    const min=innerWidth>=1024?Math.max(20,100*minWidth/innerWidth):20
    preferred=Math.max(20,Math.min(45,percent))
    const size=Math.max(min,preferred)
    $('exhibit').style.setProperty('--'+id+'-width',size+'vw')
    divider.setAttribute('aria-valuenow',Math.round(size))
    divider.setAttribute('aria-valuemin',Math.round(min))
  }
  divider.onpointerdown=e=>divider.setPointerCapture(e.pointerId)
  divider.onpointermove=e=>{
    if(divider.hasPointerCapture(e.pointerId))width(100*(1-e.clientX/innerWidth))
  }
  divider.ondblclick=()=>width(25)
  divider.onkeydown=e=>{
    const size=Number(divider.getAttribute('aria-valuenow'))
    const next={ArrowLeft:size+1,ArrowRight:size-1,Home:25}[e.key]
    if(next!==undefined){e.preventDefault();width(next)}
  }
  addEventListener('resize',()=>width(preferred))
  width(preferred)
}
export const dialog=document.querySelector('dialog')
export function show(title,html){
  dialog.dataset.title=title
  $('dialogtitle').textContent=title
  $('body').innerHTML=html
  $('feedback').hidden=true
  if(!dialog.open)dialog.showModal()
  dialog.scrollTop=0
}
let timer
export function notify(message){
  const el=$(dialog.open?'feedback':'message')
  for(const id of ['feedback','message'])$(id).hidden=true
  el.textContent=message;el.hidden=false
  clearTimeout(timer);timer=setTimeout(()=>el.hidden=true,4500)
}
export async function copy(text){
  try{await navigator.clipboard.writeText(text);notify('Link copied.')}
  catch{window.prompt('Copy this link',text)}
}
$('close').onclick=()=>dialog.close()
dialog.onclose=()=>{$('body').replaceChildren()}
dialog.onclick=e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect()
  if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close()}}
export const fragment=new URLSearchParams(location.hash.slice(1))
if(location.hash)history.replaceState(null,'',location.pathname)
if(fragment.has('desk'))sessionStorage.setItem('desk',fragment.get('desk'))
export async function api(action,values={}){
  const key=sessionStorage.getItem('desk')
  const response=await fetch('/api/ces',{method:'POST',headers:{'Content-Type':'application/json',...(key?{Authorization:'Bearer '+key}:{})},
    body:JSON.stringify({...values,action}),signal:AbortSignal.timeout(12000)})
  const info=await response.json()
  if(!response.ok)throw Object.assign(Error(info.error),{status:response.status})
  return info
}
export function submit(form,handler){
  const node=$(form)
  node.onsubmit=async e=>{
    e.preventDefault()
    const submitter=e.submitter
    if(submitter)submitter.disabled=true
    try{await handler(Object.fromEntries(new FormData(node)))}
    catch(error){notify(error.status===400?'Check the form fields and try again.':error.status===404?'Tour unavailable. Check the room code.':'Unable to save. Check your connection and try again.')}
    finally{if(submitter)submitter.disabled=false}
  }
}

// The local production sales desk and the public showroom share the same database.
export const visitorOrigin=location.origin==='http://127.0.0.1:4271'
  ? 'https://www.pvcirculator.com' : location.origin
