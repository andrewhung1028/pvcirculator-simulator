const esc=s=>String(s).replace(/[<>&"']/g,c=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&#39;'}[c]))

export const stages=[
  {id:'confirmed',title:'Order confirmed'},
  {id:'manufacturing',title:'Manufacturing'},
  {id:'delivery',title:'Delivery'},
  {id:'acceptance',title:'Installation & SAT'},
  {id:'handover',title:'Handover'}
]

const manufacturingMilestones=new Set(['Manufacturing scheduled','FAT date confirmed'])
const deliveryMilestones=new Set(['Equipment shipped','Delivery preparation started'])

const value=(order,kind)=>order?.updates?.find(item=>item.kind===kind)?.display

export function journey(order){
  const milestone=value(order,'CS03')
  const post=order?.phase==='post'
  let current='confirmed'
  if(value(order,'CS01')||value(order,'CS02')||manufacturingMilestones.has(milestone))current='manufacturing'
  if(value(order,'CS04')||value(order,'CS05')||deliveryMilestones.has(milestone))current='delivery'
  if(value(order,'CS06'))current='acceptance'
  if(post)current='handover'
  const index=stages.findIndex(stage=>stage.id===current)
  return {
    current,
    title:stages[index].title,
    index,
    post,
    milestone,
    progress:value(order,'CS01')||value(order,'CS02')||'',
    progressLabel:value(order,'CS01')?'Order progress':'Manufacturing progress',
    delivery:value(order,'CS04')||'',
    readiness:value(order,'CS05')||'',
    accepted:value(order,'CS06')||''
  }
}

export function journeyList(order){
  const {index,post}=journey(order)
  return '<ol class="ch-journey" aria-label="Order journey">'+stages.map((stage,i)=>{
    const state=post||i<index?'done':i===index?'current':'upcoming'
    return '<li class="'+state+'"'+(state==='current'?' aria-current="step"':'')+'><span>'+esc(stage.title)+'</span></li>'
  }).join('')+'</ol>'
}

export function nextActions(order,can=()=>false){
  const {current}=journey(order)
  const items=[]
  if(current==='confirmed'){
    items.push('Confirm the site and equipment ID match this order.')
    items.push('Verified manufacturing updates appear here after your project manager publishes them.')
  }else if(current==='manufacturing'){
    items.push('Track published manufacturing progress and milestones.')
  }else if(current==='delivery'){
    items.push('Check the published delivery date and delivery readiness.')
    items.push('Prepare the site for installation with your project manager.')
  }else if(current==='acceptance'){
    items.push('Review site acceptance and signed handover status.')
  }else{
    items.push('Use manuals and PLC Monitor simulation for training on this equipment.')
  }
  if(can('documents'))items.push(current==='handover'||current==='acceptance'
    ?'Open Manuals & Handover for released documents and acceptance records.'
    :'Open Manuals & Handover when documents are released for this equipment.')
  if(can('organization')&&current==='confirmed')items.push('Invite the people who need access to this equipment.')
  items.push('Use Support if you need help with this order or equipment.')
  return items
}
