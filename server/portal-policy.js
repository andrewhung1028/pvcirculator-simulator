import {requireThat as guard, uuid} from './portal-auth.js'

export const outcomes=['CS01','CS02','CS03','CS04','CS05','CS06']
export const milestones={
  'ST01.06':'Project schedule confirmed','ST03.01':'Manufacturing scheduled',
  'ST05.02':'FAT date confirmed','ST06.06':'Equipment shipped','ST08.01':'Delivery preparation started'
}
export const validDay=d=>typeof d==='string' && /^20\d\d-\d\d-\d\d$/.test(d) &&
  Number.isFinite(Date.parse(d)) && new Date(d).toISOString().slice(0,10)===d
export const reference=s=>typeof s==='string' && s.length<=150 && !!s.trim() && !/[\x00-\x1f]/.test(s)
const day=86400000, progress=k=>k==='CS01'||k==='CS02'
const scale=1000000, complete=100*scale
const threshold={CS01:2*scale, CS02:5*scale}
const invalid=ok=>guard(ok,400,'invalid_report')
export function percent(s) {
  invalid(typeof s==='string' && /^(?:0|[1-9]\d?|100)(?:\.\d{1,6})?$/.test(s))
  const [whole,decimal='']=s.split('.')
  const n=Number(whole)*scale+Number(decimal.padEnd(6,'0'))
  invalid(n<=complete)
  return n
}
export function renderValue(k,x){
  if(progress(k)||k==='CS05')return (x.n===complete?'100.00':Math.min(99.99,Math.round(x.n/10000)/100).toFixed(2))+'%'
  if(k==='CS04')return (x.committed?'Committed':'Estimated')+' · '+x.date
  return k==='CS03'?milestones[x.event]:'Delivery accepted'
}
export function validateSource(k,f){
  invalid(f && typeof f==='object' && !Array.isArray(f))
  if(k==='CS03')return invalid(Object.hasOwn(milestones,f.event) && typeof f.event==='string' && f.effective===true)
  if(k==='MS07')return invalid(validDay(f.date) && f.authorized===true)
  if(k==='CS05'){
    invalid(Array.isArray(f.gates) && f.gates.length>0 && new Set(f.gates).size===f.gates.length &&
       f.gates.every(g=>typeof g==='string' && /^G0[1-8]$/.test(g)))
    if(!f.gates.includes('G08'))return
    invalid(f.gates.length===8)
  }else invalid(k==='CS06')
  invalid(['sat','ms04','s035','p21','g08'].every(field=>reference(f[field])) && f.switched===true)
}
export function trigger(k,x,base,now){
  if(!x)return 'awaiting source'
  if(progress(k)||k==='CS05'){
    if(x.rollback || x.n<base?.n)return 'progress decrease'
    if(x.n===base?.n)return 'unchanged'
    if(x.n===complete)return '100% complete'
    if(k==='CS05')return 'new readiness gate'
    if(!base)return x.n?'initial review':'awaiting source'
    if(!base.at)return 'missing readback'
    if(x.n-base.n>=threshold[k])return 'threshold reached'
    return Date.parse(now)-Date.parse(base.at)>=7*day?'weekly review':'accumulating'
  }
  if(k==='CS04'){
    if(x.major || x.late>=7 || (x.binding && x.late>0))return 'major delay'
    return x.date===base?.date && x.committed===base.committed?'unchanged':'delivery revision'
  }
  if(k==='CS03')return x.event===base?.event?'unchanged':'milestone effective'
  return base?'unchanged':'delivery confirmed'
}
export const urgent=t=>t==='progress decrease'||t==='major delay'
export const eligible=t=>!['unchanged','missing readback','accumulating','awaiting source'].includes(t)
export const level=(kind,x)=>kind==='CS03'?1:kind==='CS04'?(x.committed||x.binding?4:3):kind==='CS06'?4:2
export const special=k=>k==='CS06'?'MS04':'MS07'
export function compare(k,state,now){
  const x=state.draft, base=state.visible
  return {reason:trigger(k,x,base,now), next:progress(k)&&base?.at?new Date(Date.parse(base.at)+7*day).toISOString():null,
    delta:progress(k)&&base&&x?(x.n-base.n)/scale:null}
}
function sourceFor(sources,id,k){
  const src=sources.find(s=>s.id===id && s.kind===k)
  guard(uuid(id)&&src,403,'source_required')
  validateSource(k,src.facts)
  return src.facts
}
function candidate(k,b,s,sources,order){
  const base=s.visible || s.previous, prior=s.draft||s.pending||base
  if(progress(k)){
    const n=percent(b.value)
    invalid(n!==prior?.n || (!s.visible&&!s.pending&&!s.draft))
    return {n,rollback:!!s.recheck || !!s.pending?.rollback || !!s.draft?.rollback || n<prior?.n || n<base?.n}
  }
  if(k==='CS04'){
    invalid(validDay(b.date) && typeof b.committed==='boolean' && typeof b.major==='boolean')
    const original=base?.date||order.planned
    const binding=!!(base?.committed||order.committed)
    const late=original?(Date.parse(b.date)-Date.parse(original))/day:0
    const x={date:b.date,committed:b.committed,late,binding,major:b.major}
    if(b.committed||binding){
      const proof=sourceFor(sources,b.source,'MS07')
      invalid(proof.date===b.date && proof.committed===b.committed)
      x.source=b.source
    }
    return x
  }
  const f=sourceFor(sources,b.source,k)
  if(k==='CS03')return {source:b.source,event:f.event}
  if(k==='CS05'){
    const priorGates=s.visible?.gates||s.previous?.gates||[]
    invalid((f.gates.length===priorGates.length+1 || (s.previous&&!s.visible&&f.gates.length===priorGates.length)) &&
       priorGates.every(g=>f.gates.includes(g)))
    return {source:b.source,gates:f.gates,n:f.gates.length*complete/8}
  }
  return {source:b.source}
}
const otherPerson=(p,actor)=>!p.authors.includes(actor.principal) && actor.principal!==p.verifier
const has=(actor,r)=>actor.rights.includes(r)
export function choices(kind,s,actor,now){
  const p=s.pending, d=s.draft, options=[]
  if(has(actor,'report')){
    if(progress(kind)||kind==='CS04'||(!p&&!d))options.push('record')
    if(d&&!p&&eligible(compare(kind,s,now).reason))options.push('submit')
    if(d)options.push('discard')
  }
  if(p){
    const independent=otherPerson(p,actor)
    if(p.stage==='verify'&&has(actor,'verify')&&independent)options.push('verify')
    if(p.stage==='approve'&&has(actor,'approve')&&independent&&(p.level!==4||has(actor,special(kind))))options.push('approve')
    if(p.stage==='release'&&has(actor,'publish'))options.push('publish')
    if(has(actor,'withdraw')||options.includes('verify')||options.includes('approve'))options.push('return')
  }
  if(s.visible&&has(actor,'withdraw'))options.push('withdraw')
  return options
}
export function transition(kind,state,b,actor,active,sources,order,now){
  const s=structuredClone(state),p=s.pending,d=s.draft,op=b.operation
  guard(choices(kind,s,actor,now).includes(op))
  invalid(reference(b.evidence))
  const involved=op==='submit'?d:p
  if(['submit','verify','approve','publish'].includes(op)){
    guard(involved.grants.every(id=>active.some(g=>g.id===id)),403,'assignment_changed')
    if(involved.source)guard(sources.some(src=>src.id===involved.source),403,'source_required')
  }
  if(op==='record'){
    const x=candidate(kind,b,s,sources,order)
    const batch=progress(kind)?d:null
    s.draft={...x,display:renderValue(kind,x),level:level(kind,x),count:(batch?.count||0)+1,
      authors:[...new Set([...(batch?.authors||[]),actor.principal])],
      grants:[...new Set([...(batch?.grants||[]),actor.id])],evidence:b.evidence}
    invalid(trigger(kind,s.draft,s.visible,now)!=='unchanged'||progress(kind))
    // A new drop invalidates an older, higher pending snapshot without overwriting it.
    if((x.rollback||kind==='CS04')&&p)delete s.pending
  }
  if(op==='discard'){
    if(d.rollback)s.recheck=true
    delete s.draft
  }
  if(op==='submit'){
    const reason=compare(kind,s,now).reason
    if(urgent(reason))invalid(reference(b.cause)&&reference(b.actionPlan))
    s.pending={...d,authors:[...new Set([...d.authors,actor.principal])],grants:[...new Set([...d.grants,actor.id])],
      reason,submitted:now,stage:d.level===1?'release':'verify',submission:b.evidence}
    if(urgent(reason))Object.assign(s.pending,{cause:b.cause,actionPlan:b.actionPlan})
    delete s.draft
  }
  if(op==='verify'){
    p.verifier=actor.principal
    p.grants.push(actor.id)
    p.verification=b.evidence
    p.stage=p.level>2?'approve':'release'
  }
  if(op==='approve'){
    p.approver=actor.principal
    p.grants.push(actor.id)
    p.approval=b.evidence
    p.stage='release'
  }
  if(op==='return'){
    if(p.rollback)s.recheck=true
    delete s.pending
  }
  if(op==='publish'){
    s.visible={...p,at:now}
    delete s.recheck
    delete s.pending
    delete s.previous
  }
  if(op==='withdraw'){
    s.previous=s.visible
    delete s.visible
    delete s.pending
    delete s.draft
  }
  return s
}
