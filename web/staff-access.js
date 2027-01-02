import './locale.js'
import {bindLocale,chinese} from './locale.js'
import M from '../server/staff-matrix.json' with {type:'json'}
import sym0 from 'lucide/dist/esm/icons/user-plus.js'
import sym1 from 'lucide/dist/esm/icons/arrow-left.js'
import sym2 from 'lucide/dist/esm/icons/arrow-right.js'
import sym3 from 'lucide/dist/esm/icons/users.js'
import sym4 from 'lucide/dist/esm/icons/check.js'
import sym5 from 'lucide/dist/esm/icons/shield-check.js'
import sym6 from 'lucide/dist/esm/icons/lock-keyhole.js'
import sym7 from 'lucide/dist/esm/icons/folder-kanban.js'
import sym8 from 'lucide/dist/esm/icons/panels-top-left.js'
import sym9 from 'lucide/dist/esm/icons/settings-2.js'
import sym10 from 'lucide/dist/esm/icons/expand.js'
import sym11 from 'lucide/dist/esm/icons/clipboard-list.js'
import sym12 from 'lucide/dist/esm/icons/rotate-ccw.js'
import sym13 from 'lucide/dist/esm/icons/clock-3.js'
import sym14 from 'lucide/dist/esm/icons/pencil.js'
import sym15 from 'lucide/dist/esm/icons/plus.js'
import sym16 from 'lucide/dist/esm/icons/circle-check.js'
import sym17 from 'lucide/dist/esm/icons/info.js'
const icons={}
for(const [name,paths] of Object.entries({'user-plus':sym0,'arrow-left':sym1,'arrow-right':sym2,'users':sym3,'check':sym4,'shield-check':sym5,'lock-keyhole':sym6,'folder-kanban':sym7,'panels-top-left':sym8,'settings-2':sym9,'expand':sym10,'clipboard-list':sym11,'rotate-ccw':sym12,'clock-3':sym13,'pencil':sym14,'plus':sym15,'circle-check':sym16,'info':sym17})){
 icons[name]='<svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+paths.map(([tag,attrs])=>'<'+tag+' '+Object.entries(attrs).map(([k,v])=>k+'="'+v+'"').join(' ')+'/>').join('')+'</svg>'
}
const $=id=>document.getElementById(id), esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const staffStatus={Active:'有效',Scheduled:'已排程','Pending review':'待審核',Suspended:'已停權',Revoked:'已撤銷',Expired:'已到期'}
const staffText=text=>chinese()?(staffStatus[text]||(text==='Service'?'服務':text==='Standard'?'標準權限':text)):text
const departments=['Executive Management','Information Technology','Sales','Project Management','Mechanical Engineering','Automation Engineering','Quality Assurance','Installation & Commissioning','Training','After-sales Service','Finance & Contracts','Audit']
const roles=M.roles.map((x,i)=>'M'+String(i+1).padStart(2,'0')+' · '+x)
const special=M.special.map((x,i)=>'MS'+String(i+1).padStart(2,'0')+' · '+x)
const allow=[[0,1,2],[3,6],[],[0,2,3],[],[4,5],[],[4],[],[4,5],[6],[8]]
const features=['3D equipment','PLC monitor','Output','Recovery','Business case','Training','Documents','Service','History','Organizations','Equipment setup','Orders','FAT','SAT','Delivery release']
const ops=['View','Download','Edit','Approve','Manage']
const phases=['Before handover','After handover']
const types=['Primary role','Additional role','Project role']
const dateAt=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Taipei'}).format(new Date())
let team=null,actor,email,scopes=[],busy=false,confirming=null,allowWide=true
const blank=()=>({name:'',mail:'',principal:'',dept:team??'',r:'',type:'0',level:'',scope:'',phase:'0',start:dateAt(),end:'',why:'',deny:[],extra:[],delegate:false,team:''})
let D=blank(),step=0,items=[],id=-1,mode='form',full=false
const root=()=>team===null
async function api(action,body={}){
 const r=await fetch('/api/ces',{method:'POST',headers:{'Content-Type':'application/json'},
  body:JSON.stringify({...body,action}),cache:'no-store',signal:AbortSignal.timeout(15000)})
 const result=await r.json()
 if(!r.ok)throw Object.assign(Error(result.error),{status:r.status})
 return result
}
async function load(){
 const d=await api('portal-staff-list')
 if(actor&&actor!==d.actor)throw Object.assign(Error(),{status:401})
 ;({team,actor,email,items,scopes}=d)
}
function blocked(){
 items=[];scopes=[];D=blank()
 $('shell').replaceChildren()
 $('shell').textContent='Staff access unavailable. Please reopen My Overview and sign in again.'
}
const send=msg=>{
 if(parent!==window)parent.postMessage(msg,location.origin)
 else if(msg==='overview'||msg==='minimize')location.assign('/portal.html?staff&settings')
}
const btn=(act,txt,cls='',ico='')=>'<button type="button" data-action="'+act+'" class="'+cls+'">'+(ico?icons[ico]:'')+txt+'</button>'
const title=(ico,h,p)=>'<div class="title"><div class="tile">'+icons[ico]+'</div><div><h1>'+h+'</h1><p>'+p+'</p></div></div>'
const badge=(s,c='')=>'<span class="badge '+c+'">'+esc(staffText(s))+'</span>'
const hint=(s,c='',i='shield-check')=>'<div class="hint '+c+'">'+icons[i]+'<span>'+s+'</span></div>'
const field=(k,t,ph='',type='text')=>'<label class="field"><span>'+t+'</span><input id="'+k+'" name="'+k+'" value="'+esc(D[k])+'" type="'+type+'" placeholder="'+esc(ph)+'" maxlength="120" '+(type==='date'&&(id<0||k==='end')?'min="'+dateAt(0)+'"':'')+'></label>'
function select(k,label,arr,placeholder=''){
 return '<label class="field"><span>'+label+'</span><select id="'+k+'" name="'+k+'">'+(placeholder?'<option value="">'+placeholder+'</option>':'')+arr.map((x,i)=>x?'<option value="'+i+'" '+(D[k]===String(i)?'selected':'')+'>'+esc(x)+'</option>':'').join('')+'</select></label>'
}
const pair=(a,b)=>'<div class="pair">'+a+b+'</div>'
const row=(a,b)=>'<div class="row">'+a+b+'</div>'
const dl=xs=>'<dl>'+xs.map(([k,v])=>'<div><dt>'+esc(k)+'</dt><dd>'+esc(v||'—')+'</dd></div>').join('')+'</dl>'
const line='<div class="divider"></div>'
const anonymous=()=>D.name||'New staff member'
const matrix=()=>D.r===''?'':M[+D.phase+10][D.r]+M[12][D.r]
const enabled=()=>Array.from(matrix(),(v,i)=>v==='1'&&!D.deny.includes(i)?1:0)
const count=()=>enabled().reduce((a,b)=>a+b,0)
const specialList=()=>D.extra.map(i=>special[i])
const scoped=()=>!!D.scope
const scopeName=()=>!scoped()?'Staff only · No customer data':[D.company,D.site,D.order,D.equipment,D.audience].join(' · ')
const isAdmin=x=>x.r==='0'
const isSelf=x=>x.principal.toLowerCase()===actor||x.mail.toLowerCase()===email.toLowerCase()
const needsReview=isAdmin
const scheduled=x=>x.start>dateAt(0)
const delegated=x=>isAdmin(x)?'MS08 · Included with M01':x.delegate?'MS08 · '+departments[x.team]:'None'
const effect=()=>needsReview(D)?'Independent review':scheduled(D)?'Starts '+D.start:'Immediate activation'
const primaryLabel=()=>needsReview(D)?'Send for review':scheduled(D)?'Confirm & schedule':'Confirm & activate'
const currentAdmin=()=>!root()?hint('MS08 · '+esc(departments[team])+' only'):'<div class="adminline">'+icons['shield-check']+'<span><b>M01</b> includes MS08 staff administration</span></div>'
function outcome(){
 if(!D.r)return '<p>Select a role to see how it takes effect.</p>'
 if(needsReview(D))return hint(isSelf(D)?'You cannot approve changes to your own access. A different authorized reviewer must decide.':'Another M01 requires independent review. MS08 is included automatically when the role takes effect.','gold','lock-keyhole')
 return '<div class="outcome">'+icons['circle-check']+'<div><b>'+effect()+'</b><p>Standard access '+(scheduled(D)?'starts on the selected date':'takes effect when you confirm')+'. No further staff approval is required.</p></div></div>'
}
function separate(){
 if(!D.extra.length)return ''
 return '<div class="separate"><b>Separate review · '+D.extra.length+'</b><ul>'+specialList().map(s=>'<li>'+esc(s)+'</li>').join('')+'</ul><p>These permissions remain off. '+(D.extra.some(i=>[1,4,5].includes(i))?'Customer consent is also required for the applicable item.':'Each needs its own authorization.')+'</p></div>'
}
function side(){
 $('summary').innerHTML=currentAdmin()+(mode==='directory'?'<h2>Staff directory</h2>'+dl(['Active','Scheduled','Pending review','Suspended','Revoked','Expired'].map(state=>[staffText(state),String(items.filter(x=>x.status===state).length)])):
 '<h2>Assignment summary</h2>'+dl([['Staff',anonymous()],['Email',D.mail],['Department',departments[D.dept]],['Role',roles[D.r]],['Scope',scopeName()],['Ends',D.end],[staffText('Standard'),D.r!==''?count()+' actions':'—'],['Staff admin',delegated(D)]])+(mode==='success'?'<p class="result">'+badge(D.status,D.status==='Active'?'ok':'warn')+'</p>':outcome())+separate())
}
function delegation(){
 if(!root())return ''
 if(isAdmin(D))return '<div class="delegated">'+row('<b>MS08 · Staff administration</b>',badge('Included','ok'))+'<p>Built into M01. It starts with the role after independent review.</p></div>'
 if(isSelf(D))return hint('Changes to your own role require independent review.','gold')
 return '<div class="delegated"><label class="choice"><input id="delegate" type="checkbox" '+(D.delegate?'checked':'')+'><span><b>Delegate MS08 staff administration</b><small>Manage staff assignments within one department for this period. No authority to grant M01 or delegate MS08.</small></span></label>'+
 (D.delegate?select('team','Department to manage',departments,'Select department'):'')+'</div>'
}

function identity(){
 return title('user-plus','Add staff member','Use an existing Microsoft 365 work account.')+
 '<div class="fields">'+field('name','Full name','Enter full name')+field('mail','Microsoft 365 work email','Work email','email')+
 field('principal','Microsoft Entra Object ID','xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx')+
 '<p>In Microsoft Entra, open Users → select this employee → Overview. Verify the email and copy the Object ID. The Object ID determines who can sign in.</p>'+
 (root()?select('dept','Department',departments,'Select department'):'')+'</div>'+currentAdmin()
}
function scopeSelect(){
 if(!root()||!scopes.length)return hint('Staff only · No customer data. '+(root()?'No order scopes are available.':'Only M01 can assign an order.'))
 return '<label class="field"><span>Order and equipment</span><select name="scope" id="scope"><option value="">Staff only · No customer data</option>'+
 scopes.map(s=>'<option value="'+esc(s.id)+'" '+(D.scope===s.id?'selected':'')+'>'+esc([s.organization,s.site,s.order_ref,s.equipment,s.audience].join(' · '))+'</option>').join('')+'</select></label>'
}
function assignment(){
 const available=roles.map((r,i)=>!root()&&!i?null:r)
 return title('folder-kanban','Assign a role',esc(anonymous())+' · '+esc(departments[D.dept]))+
 '<div class="fields assigned">'+select('r','Staff role',available,'Select role')+select('type','Assignment type',types)+scopeSelect()+
 (scoped()?'<p>'+esc(scopeName())+' · '+phases[D.phase]+'</p>':select('phase','Permission template',phases))+
 pair(field('start','Start date','','date'),field('end','End date','','date'))+'<p>Dates include the end date in Taipei time.</p>'+field('why','Reason for assignment','Describe the work this person will do')+'</div>'+
 (D.r!==''&&+D.r!==M.dept[D.dept]?hint('The role differs from the department recommendation. Explain the exception in the reason.','gold','info'):'')+
 (isAdmin(D)?outcome():'')+(D.r==='3'?hint('Initial password issuance requires separate M01 review and an approved M04 assignment.'):'')
}
function table(start,end){
 return '<table><thead><tr><th>Function</th>'+ops.map((a,i)=>'<th title="'+a+'"><span class="short">'+(i===1?'DL':i===3?'Appr.':i===4?'Mgr.':a)+'</span><span class="long">'+a+'</span></th>').join('')+'</tr></thead><tbody>'+
 features.slice(start,end).map((name,i)=>'<tr><td>'+staffText(name)+'</td>'+ops.map((op,j)=>{
 const n=(start+i)*5+j,v=matrix()[n],t=staffText(name)+' · '+op
 const cell=v==='1'?'<input type="checkbox" data-right="'+n+'" aria-label="'+t+'" '+(!D.deny.includes(n)?'checked':'')+'>':v==='2'?'<span class="lock" title="Separate approval required" aria-label="Separate approval required">'+icons['lock-keyhole']+'</span>':'<span title="'+(v==='-'?'Not applicable':'Unavailable for this role')+'">—</span>'
 return '<td>'+cell+'</td>'}).join('')+'</tr>').join('')+'</tbody></table>'
}
function permissions(){
 const eligible=root()?allow[D.r]:[]
 return title('settings-2','Set permissions',esc(roles[D.r])+' · '+phases[D.phase])+
 delegation()+row('<h2>Standard actions</h2>',badge(count()+' selected').replace('<span ','<span id="total" '))+
 '<p>Clear any checked action to restrict the role. Locks require separate approval. Dashes are unavailable.</p><p class="short">DL = Download · Appr. = Approve · Mgr. = Manage</p>'+
 table(0,9)+'<details id="general"><summary>Orders &amp; delivery · 6 functions</summary>'+table(9,15)+'</details>'+
 row(btn('reduce','View only','line'),btn('restore','Restore role defaults','text','rotate-ccw'))+
 hint('Manage covers settings only. Approval excludes buyer signatures. Machine control is never included.')+line+
 '<h2>Special permissions</h2><p>Selections record a request only. Separate approval is required. No special access is granted here.</p>'+
 (eligible.length?eligible.map(i=>'<label class="choice"><input type="checkbox" data-special="'+i+'" '+(D.extra.includes(i)?'checked':'')+'><span><b>'+esc(special[i])+'</b><small>'+(['Verify the buyer and order.','Requires customer nomination and separate review.','Verify the equipment and order.','Manufacturer release only.','Customer consent and a read-only time window required.','Customer-approved work order required.','Manufacturer contracts and payments only.','Independent approval required. No self-elevation.','Read-only for the approved audit period.'][i])+'</small></span></label>').join(''):'<p>No standing special permissions for this role.</p>')+
 '<p>MS10 emergency access follows a separate incident process.</p>'
}
function review(){
 const flags=enabled()
 const lines=features.map((n,i)=>[n,ops.filter((a,j)=>flags[i*5+j]).join(', ')]).filter(r=>r[1])
 return title('clipboard-list','Confirm assignment',needsReview(D)?'Review the details before requesting independent approval.':'Check the role, scope and effective dates.')+
 outcome()+row('<h2>'+esc(anonymous())+'</h2>',badge('Review'))+
 dl([['Microsoft 365',D.mail],['Object ID',D.principal],['Department',departments[D.dept]],['Role',roles[D.r]],['Type',types[D.type]],['Scope',scopeName()],['Template',phases[D.phase]],['Dates',D.start+' – '+D.end],['Staff admin',delegated(D)],['Reason',D.why]])+separate()+
 '<details><summary>'+count()+' standard actions · '+D.deny.length+' removed</summary>'+(lines.length?dl(lines):'<p>No standard actions selected.</p>')+'</details>'+
 (!scoped()?'<p>No customer data is included. Role permissions apply only within an assigned scope.</p>':'')+
 hint('Confirming replaces the current assignment when approved. The employee must sign in again. No email will be sent.','','info')
}
function directory(){
 return title('users','Staff directory','Managed assignments · Your own access is excluded.')+
 row(badge(items.length+' records'),btn('new','Add staff','primary','user-plus'))+line+
 (items.length?items.map((x,i)=>{
 const working=['Active','Scheduled','Expired'].includes(x.status)
 const status=badge(x.status,x.status==='Active'?'ok':x.status==='Revoked'?'off':'warn')
 const actions=(x.pending?btn('review-'+i,'View request','line')+btn('withdraw-'+i,'Withdraw','text'):
 btn('edit-'+i,working?'Edit access':'Review to restore','line','pencil'))+
 (working?btn('suspend-'+i,'Suspend','line'):'')+
 (working||x.status==='Suspended'?btn('revoke-'+i,'Revoke','danger'):'')
 return '<div class="box record">'+row('<b>'+esc(x.name)+'</b>',status)+'<p>'+esc(x.mail)+'</p><p>'+esc(roles[x.r])+'</p>'+
 '<p>'+esc([x.company,x.site,x.order,x.equipment,x.audience].filter(Boolean).join(' · ')||'No customer data')+' · '+esc(x.start)+' – '+esc(x.end)+'</p>'+
 (working&&x.delegate?'<p>'+esc(delegated(x))+'</p>':'')+
 (x.extra?.length&&working?'<p>Separate review · Inactive</p>':'')+
 (x.pending&&x.status!=='Pending review'?'<p class="pending">Change pending review · '+esc(roles[x.pending.r])+'. Current access is unchanged.</p>':'')+
 (confirming?.id===i?'<div class="btns">'+btn('cancel','Cancel','line')+btn('apply-'+i,'Confirm '+confirming.op,'danger')+'</div>':'<div class="btns">'+actions+'</div>')+'</div>'
 }).join(''):'<p>No other managed staff yet. Select Add staff to get started.</p>')
}
function success(){
 const pending=D.status==='Pending review'
 const future=D.status==='Scheduled'
 return title(pending?'clock-3':'circle-check',pending?'Awaiting independent review':future?'Access scheduled':'Access activated',pending?'No new access has taken effect.':future?'Standard access will start on '+esc(D.start)+'.':'Standard access is active.')+
 '<div class="box">'+row('<b>'+esc(anonymous())+'</b>',badge(D.status,pending||future?'warn':'ok'))+
 dl([['Role',roles[D.r]],['Scope',scopeName()],['Dates',D.start+' – '+D.end],[staffText('Standard'),count()+' actions'],['Staff admin',delegated(D)],['Set by',email]])+'</div>'+
 (pending?outcome():'')+separate()+
 hint('No invitation was sent. Staff sign in with Microsoft.','','info')+line+btn('directory','Staff directory','line','users')
}

function render(keep=false){
 const scroll=$('panel').scrollTop
 const editing=id>=0
 $('nav').innerHTML=btn('overview',parent===window?'My Setting':'My Overview','text','arrow-left')+'<div class="flex">'+(mode==='directory'?'':btn('directory','Directory ('+items.length+')','text','users'))+btn('full',full?'Split view':'Wider view','text',full?'panels-top-left':'expand')+'</div>'
 $('nav').querySelector('[data-action=full]').hidden=parent===window||!allowWide
 $('steps').hidden=mode!=='form'
 $('steps').style.display=mode==='form'?'flex':'none'
 $('steps').innerHTML=['Staff','Role','Permissions','Confirm'].map((n,i)=>'<button type="button" data-action="step-'+i+'" class="step '+(step===i?'sel':i<step?'done':'')+'" '+(i>=step||editing&&i===0?'disabled':'')+'><i>'+(i<step?icons.check:i+1)+'</i>'+n+'</button>').join('')
 $('panel').innerHTML=mode==='directory'?directory():mode==='success'?success():mode==='request'?review():[identity,assignment,permissions,review][step]()
 $('foot').innerHTML='<div id="error" role="alert"></div>'+(mode==='form'?btn('directory','Cancel','text')+'<div class="btns">'+(step&&!(editing&&step===1)?btn('back','Back','line'):'')+btn('next',['Continue','Set permissions','Review',primaryLabel()][step]+icons['arrow-right'],'primary')+'</div>':mode==='success'?btn('new','Add another','primary','plus'):mode==='request'?btn('directory','Back','line')+(items[id].canApprove?btn('approve','Approve M01','primary'):'Independent review required'):btn('refresh','Refresh','line'))
 $('panel').scrollTop=keep?scroll:0
 side()
}
function error(text,key){
 $('error').textContent=text
 if(key)$(key)?.focus()
 return false
}
const exists=()=>items.some((x,i)=>i!==id&&(x.mail.toLowerCase()===D.mail.toLowerCase()||x.principal===D.principal.toLowerCase()))
function validate(){
 if(step===0){
  if(!D.name)return error('Enter the full name.','name')
  if(!/^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/.test(D.mail)||!$('mail').validity.valid)return error('Enter a valid Microsoft 365 work email.','mail')
  if(!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(D.principal))return error('Enter the Microsoft Entra Object ID.','principal')
  D.principal=D.principal.toLowerCase()
  if(isSelf(D))return error('You cannot change your own access.','principal')
  if(exists())return error('This identity already has an assignment. Open Directory to edit it.','mail')
  if(D.dept==='')return error('Select the department.','dept')
 }
 if(step===2&&D.delegate&&D.team==='')return error('Choose a department for MS08.','team')
 if(step===1){
  if(D.r==='')return error('Select a role.','r')
  if(scoped()&&!scopes.some(s=>s.id===D.scope&&s.phase===D.phase))return error('Reselect a current order or choose staff only.','scope')
  if(!D.start||id<0&&D.start<dateAt())return error('Choose a start date of today or later.','start')
  if(!D.end||D.end<D.start||D.end<dateAt())return error('Enter an end date on or after the start date.','end')
  if(!D.why)return error('Add a reason for this assignment.','why')
 }
 return true
}
function resetAccess(){
 D.deny=[];D.extra=[];D.delegate=false;D.team=''
}
function resetScope(){
 D.level='';D.scope=''
 for(const k of ['company','site','order','equipment','audience','task'])delete D[k]
}
$('form').addEventListener('input',e=>{
 const k=e.target.name
 if(!k)return
 D[k]=e.target.value.trim()
 $('error').textContent=''
 side()
})
$('form').addEventListener('change',e=>{
 const el=e.target,k=el.name
 if(k)D[k]=el.value.trim()
 if(k==='dept'){D.r=D.dept===''?'':String(M.dept[D.dept]);resetScope();resetAccess();side()}
 if(k==='r'||k==='scope'||k==='phase'){
  if(k==='r'){resetScope();resetAccess()}
  if(k==='phase')resetAccess()
  if(k==='scope'){
   const s=scopes.find(s=>s.id===D.scope)
   resetScope()
   if(s){
    if(s.phase!==D.phase)resetAccess()
    Object.assign(D,{level:'4',scope:s.id,company:s.organization,site:s.site,order:s.order_ref,equipment:s.equipment,audience:s.audience,phase:s.phase})
   }
  }
  render(true);$(k).focus({preventScroll:true})
 }
 if(el.id==='delegate'){D.delegate=el.checked;D.team=D.delegate?D.dept:'';render(true);$('delegate').focus({preventScroll:true});return}
 if(el.hasAttribute('data-right')){
  const n=+el.dataset.right
  if(el.checked){
    D.deny=D.deny.filter(i=>i!==n)
    if(n%5>0&&n%5<4&&matrix()[n-n%5]==='1')D.deny=D.deny.filter(i=>i!==n-n%5)
  }else{
    D.deny.push(n)
    if(n%5===0)for(const i of [n+1,n+2,n+3])if(matrix()[i]==='1'&&!D.deny.includes(i))D.deny.push(i)
  }
  document.querySelectorAll('[data-right]').forEach(x=>x.checked=!D.deny.includes(+x.dataset.right))
  $('total').textContent=count()+' selected';side()
 }
 if(el.hasAttribute('data-special')){
  const n=+el.dataset.special
  D.extra=el.checked?[...D.extra,n]:D.extra.filter(i=>i!==n)
  side()
 }
})
function restart(){
 D=blank();step=0;id=-1;mode='form'
}
async function save(op,record){
 busy=true
 $('shell').inert=true
 let saved=false
 try{
  if(op!=='refresh'){
   await api('portal-staff-change',{op,principal:record.principal,revision:record.revision||0,data:op==='assign'?record:undefined})
   saved=true
  }
  await load()
  restart()
  mode='directory'
  if(op==='assign'||op==='approve'){
   id=items.findIndex(x=>x.principal===record.principal)
   const x=items[id]
   if(x){
    D=x.pending?{...x.pending,status:'Pending review'}:x
    mode='success'
   }
  }
  render()
 }catch(e){
  if(e.status===401)return blocked()
  if(e.status===403)return error('This assignment is protected or outside your authority.')
  if(e.status===400)return error('Check the identity, dates, scope and permissions.')
  if(e.status===409||saved){
   try{await load();restart();mode='directory';render()}catch{return blocked()}
   return error(saved?'Saved. Check the refreshed directory.':'The record or scope changed. Review the directory before retrying.')
  }
  error('Could not verify the result. Refresh Directory before retrying.')
 }finally{busy=false;$('shell').inert=false}
}
document.addEventListener('click',e=>{
 const a=e.target.closest('[data-action]')?.dataset.action
 if(!a||busy)return
 const [op,num]=a.split('-')
 if(op==='overview')return send('overview')
 if(op==='full')return send(full?'shrink':'expand')
 if(['suspend','revoke','withdraw'].includes(op)){
  confirming={id:+num,op};render(true);return
 }
 if(op==='apply'&&confirming?.id===+num){
  const action=confirming.op
  confirming=null
  return save(action,items[+num])
 }
 confirming=null
 if(op==='approve'&&mode==='request'&&items[id].canApprove)return save(op,items[id])
 if(op==='next'){
  if(!validate())return
  if(step===3)return save('assign',D)
  if(step===0&&D.r===''){
   D.r=String(M.dept[D.dept])
   if(!root()&&isAdmin(D))D.r=''
  }
  step++
 }
 if(op==='step'||op==='back')step=op==='back'?step-1:+num
 if(op==='directory'||op==='refresh')return save('refresh')
 if(op==='new')restart()
 if(op==='edit'||op==='review'){
  id=+num
  const x=items[id]
  D=structuredClone(x.pending?{...x.pending,principal:x.principal}:x)
  delete D.pending
  step=x.pending?3:1
  mode=x.pending?'request':'form'
  if(!x.pending&&D.scope&&!scopes.some(s=>s.id===D.scope&&s.phase===D.phase)){
   resetScope()
   render()
   return error('The previous scope is unavailable or has changed. Select a current assignment.')
  }
 }

 if(op==='restore'||op==='reduce'){
  D.deny=op==='restore'?[]:Array.from(matrix(),(v,i)=>v==='1'&&i%5!==0?i:-1).filter(i=>i>=0)
  const opened=$('general').open
  render(true);$('general').open=opened;return
 }
 render()
})

$('form').onsubmit=e=>{e.preventDefault();document.querySelector('[data-action=next]')?.click()}
window.addEventListener('message',e=>{
 if(e.origin!==location.origin||e.source!==parent||parent===window)return
 const draft=e.data?.draft
 if(draft&&draft.actor===actor&&draft.team===team&&mode==='form'&&!busy){
  const i=items.findIndex(x=>x.principal===draft.data.principal)
  if(draft.editing&&(i<0||items[i].revision!==draft.data.revision))return error('Staff access changed. Reopen Directory.')
  if(draft.data.scope&&!scopes.some(x=>x.id===draft.data.scope&&x.phase===draft.data.phase&&x.equipment===draft.data.equipment&&x.organization===draft.data.company&&x.site===draft.data.site&&x.order_ref===draft.data.order&&x.audience===draft.data.audience))return error('Order changed. Please review the assignment again.')
  D=draft.data;step=draft.step;id=draft.editing?i:-1;render()
  return
 }
 if(typeof e.data?.full!=='boolean')return
 allowWide=e.data.allowWide!==false
 full=e.data.full
 document.body.classList.toggle('full',full)
 const toggle=$('nav').querySelector('[data-action=full]');if(toggle)toggle.hidden=!allowWide
 if(toggle)toggle.innerHTML=icons[full?'panels-top-left':'expand']+(full?'Split view':'Wider view')
})
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&e.target.tagName!=='SELECT'){if(full)send('shrink');else send('minimize')}
})
// Keep an unfinished form in this tab only while the parent rechecks the session.
window.staffDraft=()=>actor&&mode==='form'&&!busy?structuredClone({actor,team,data:D,editing:id>=0,step}):null
bindLocale($('locale'))
load().then(()=>{D=blank();render();send('ready')}).catch(blocked)
