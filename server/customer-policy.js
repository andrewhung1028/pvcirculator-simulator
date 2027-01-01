import matrix from './customer-matrix.json' with {type:'json'}
import {requireThat as check} from './portal-auth.js'

// Workbook v13. Each group is View, Download, Edit, Approve, Manage. A dash is inapplicable.
export const names=Object.fromEntries(Object.entries(matrix.pre).map(([k,[name]])=>[k,name]))
const invalid=ok=>check(ok,400,'invalid_assignment')
const strings=(values,legal)=>{
  invalid(Array.isArray(values)&&values.length<=legal.length&&new Set(values).size===values.length&&values.every(x=>legal.includes(x)))
  return values
}
export function general(roles,phase,deny=[]){
  invalid(['pre','post'].includes(phase))
  strings(roles,Object.keys(names))
  const defaults=roles.map(r=>matrix[phase][r][1])
  const rights=[]
  for(let i=0;i<45;i++){
    if(!defaults.some(s=>s[i]==='1')||deny.includes(i))continue
    if(i%5&&!rights.includes(i-i%5))continue
    rights.push(i)
  }
  return rights
}
export function specialOptions(phase){
  return Object.entries(matrix.special).flatMap(([code,[when,actions]])=>{
    if(phase==='pre'?when==='交機後':when==='交機前'||when==='交機時')return []
    return [...actions].flatMap((flag,i)=>flag==='-'?[]:[code+'.'+i])
  })
}
function validateSpecial(items,phase,owner){
  strings(items,specialOptions(phase))
  const has=prefix=>owner||items.some(i=>i.startsWith(prefix)&&i.endsWith('.0'))
  for(const key of items)invalid(key.endsWith('.0')||has(key.slice(0,-1)))
  invalid(!items.includes('S03.1.3')||has('S01.'))
  invalid(!items.includes('S03.2.3')||has('S02.'))
}
const planned=(m,p)=>m.assignment?.[p]?.roles||[]
const equipment=m=>['pre','post'].some(p=>planned(m,p).includes('R02'))
export function rank(m){
  if(m.status!=='active')return 0
  if(m.owner)return 3
  if(m.assignment?.admin)return 2
  return planned(m,m.phase).includes('R02')?1:0
}
export function permission(m,phase=m.phase,now=Date.now()){
  if(m.status!=='active'||phase==='hold'||phase!==m.phase)return null
  const a=m.assignment||{},plan=a[phase]
  const roles=[...(m.owner?['OWN']:[]),...(a.admin?['R01']:[]),...planned(m,phase)]
  if(!roles.length)return null
  const extra=a.special?.[phase]
  const explicit=extra&&extra.generation===(a.generation||0)&&Date.parse(extra.until)>now?extra.items:[]
  const grants=[...new Set([...(m.owner?specialOptions(phase).filter(x=>x.endsWith('.0')):[]),...explicit])]
  // Management persists at handover. Operational access needs a confirmed plan.
  const rights=general(roles.filter(r=>r!=='R01'||plan),phase,plan?.deny)
  if(grants.some(s=>s.startsWith('S01.')&&s.endsWith('.0'))&&!rights.includes(20))rights.push(20)
  return {roles,rights,special:grants}
}
export function operations(me,target){
  const level=rank(me),self=me.reader===target.reader
  if(me.scope!==target.scope||me.phase==='hold')return []
  if(self&&!me.owner)return me.status==='invited'?['accept']:[]
  if(!level)return []
  const a=target.assignment||{},status=target.status
  if(target.owner)return self?['special','admin']:[]
  if(level<3&&a.admin)return []
  if(level===1&&equipment(target))return []
  if(['eligible','expired','revoked','withdrawn'].includes(status))return ['invite']
  if(status==='invited')return ['withdraw','invite']
  if(status==='suspended')return ['resume','revoke']
  if(status!=='active')return []
  return ['assign','suspend','revoke',...(me.owner?['special','admin']:[])]
}
export function transitionMember(me,target,b,now=Date.now()){
  const op=b.operation
  check(operations(me,target).includes(op))
  check(Number.isInteger(b.revision)&&target.revision===b.revision,409,'stale_version')
  const a=structuredClone(target.assignment||{state:'active'})
  const validUntil=value=>typeof value==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(value)&&
    Date.parse(value)>now&&Date.parse(value)<=new Date(target.expires).getTime()
  if(op==='invite'||op==='assign'){
    invalid(b.phase===me.phase||(me.phase==='pre'&&b.phase==='post'&&op==='assign'))
    const roles=strings(b.roles,Object.keys(names).slice(rank(me)===1?3:2))
    const lead=b.admin===true
    if(lead)check(op==='invite'&&me.owner&&!b.until&&!roles.length)
    invalid(roles.length>0||lead||op==='assign'&&a.admin)
    const deny=strings(b.deny||[],Array.from({length:45},(_,i)=>i).filter(i=>i<20||i>=25))
    if(op==='invite'){
      // A fresh invitation never restores previous authority or special rights.
      return {state:'invited',admin:lead,generation:(a.generation||0)+1,[b.phase]:{roles,deny},until:expiry(roles)}
    }
    a[b.phase]={roles,deny}
    a.until=expiry([...(a.pre?.roles||[]),...(a.post?.roles||[])])
    function expiry(list){
      if(!b.until){invalid(!list.some(r=>['R11','R12'].includes(r)));return null}
      invalid(validUntil(b.until))
      return b.until
    }
  }else if(op==='admin'){
    invalid(typeof b.enabled==='boolean'&&b.enabled!==!!a.admin)
    if(b.enabled)invalid(!a.until&&!['pre','post'].some(p=>planned(target,p).some(r=>['R11','R12'].includes(r))))
    a.admin=b.enabled
  }else if(op==='special'){
    invalid(b.phase===me.phase||me.phase==='pre'&&b.phase==='post')
    validateSpecial(b.items,b.phase,target.owner)
    a.special??={}
    if(!b.items.length)delete a.special[b.phase]
    else{
      invalid(validUntil(b.until)&&(!a.until||Date.parse(b.until)<=Date.parse(a.until)))
      invalid(typeof b.reference==='string'&&b.reference.trim().length>=3&&b.reference.length<=120)
      a.special[b.phase]={items:b.items,until:b.until,reference:b.reference.trim(),generation:a.generation||0}
    }
  }else if(op==='accept'){
    check(planned(target,me.phase).length>0||a.admin&&a[me.phase])
    a.state='active'
  }else if(op==='suspend'||op==='resume')a.state=op==='suspend'?'suspended':'active'
  else if(op==='withdraw'||op==='revoke'){
    // Keep the Owner's decisions in immutable history. Re-invitation cannot revive them.
    return {generation:(a.generation||0)+1,state:op==='withdraw'?'withdrawn':'revoked'}
  }else check(false)
  return a
}
