// Descriptive guidance is separate from records and actions returned by the portal.
export const titles={CS01:'Overall project progress',CS02:'Manufacturing progress',CS03:'Project milestones',
  CS04:'Estimated delivery date',CS05:'Delivery readiness',CS06:'Formal equipment delivery'}

const adminGuide=[
  'Review staff access against the Microsoft identity, role, assigned equipment and expiry.',
  'Check the customer, order and equipment before linking an Organization Owner.',
  'Review the initial password request. Confirm the recipient and designate an M04 project manager to issue it.',
  'Check customer permissions before handover and again after SAT and signed acceptance.',
  'Review emergency access separately and document the decision.'
]
export function sections({staff,platform,account,order:o,detail:d}){
  const admin=staff&&platform?.role==='M01'
  const list=[]
  const add=(id,title,icon,caption,lines=[],guide=[])=>list.push({id,title,icon,caption,lines,guide})
  const assigned=o?[o.organization+' · '+o.site,o.order_ref+' · '+o.equipment,o.audience]:[]
  const access=o?.access
  const phase=o?.phase==='pre'?'Before handover':'After handover'
  const updates=(o?.updates||[]).map(u=>titles[u.kind]+' · '+u.display)
  const review=(d?.cards||[]).filter(c=>c.options.some(a=>['submit','verify','approve','publish'].includes(a)))
  const queue=review.map(c=>titles[c.kind]+' · '+c.options.filter(a=>['submit','verify','approve','publish'].includes(a)).join(' / '))
  const activation=d?.activation||[]
  const tasks=staff?[...queue,...activation.filter(a=>!a.issue).map(a=>'Initial password · '+a.email)]:o?.invitation?['Review your invitation for '+o.equipment]:[]
  const alerts=staff?(d?.cards||[]).filter(c=>c.blocked||[c.reason,c.pending?.reason].some(x=>['progress decrease','major delay'].includes(x)))
    .map(c=>titles[c.kind]+' · '+(c.blocked?'Source unavailable':c.pending?.reason||c.reason)):updates
  const activity=staff?(d?.history||[]).slice(0,8).map(h=>titles[h.kind]+' · '+h.operation+' · '+new Date(h.created).toLocaleDateString('en-GB')):updates
  add('tasks','My Tasks','tasks','',tasks.length?tasks:['No pending actions in this scope.'],admin?adminGuide:[])
  list[0].pending=tasks.length
  add('alerts','Notifications','bell','',alerts.length?alerts:['No current alerts in this scope.'])
  add('recent','Activity','clock','',activity.length?activity:['No recent updates in this scope.'])
  if(staff){
    add('guide','Help & Guide','help','Using the staff workspace')
    if(o?.permissions?.includes(30)||admin&&(!platform.actions||platform.actions.includes(34)))
      add('documents','Manuals & Handover','folder','Review customer materials')
    if(admin||platform?.delegate)add('staff','Staff & Roles','users','Microsoft identities and role assignments',
      [platform.email,admin?'M01 includes MS08 staff administration.':'MS08 is limited to the delegated department.'],[adminGuide[0],adminGuide[4]])
    add('customers','Customers & Sites','building','Organizations, sites and ownership',
      o?[o.organization,o.site,o.audience]:['No customers assigned.'],admin?[adminGuide[1]]:[])
    add('orders','Orders & Equipment','box','Order scope and equipment IDs',o?assigned:['No orders assigned.'])
    if(admin||activation.length)add('activation','Equipment Accounts','key','Activation and initial passwords',
      activation.length?activation.map(a=>a.email+' · '+(a.issue?'Password issued':'Ready to issue')):['No contacts approved for issuance by you.'],
      admin?[adminGuide[2],'Only the approved issuer can issue or reissue a password in the portal.']:[])
    const can=i=>!o?.permissions||o.permissions.includes(i)
    if(can(55)){
      add('delivery','Project Delivery','truck','Milestones, readiness and handover',
        d?d.cards.map(c=>titles[c.kind]+' · '+(c.visible&&!c.hidden?c.visible.display:'No release')):['No orders assigned.'],admin?[adminGuide[3]]:[])
      add('reviews','Reviews & Releases','review','Pending actions and publication',queue.length?queue:['No release actions pending.'])
      if(can(40))add('history','Change History','history','Order changes and review decisions',activity.length?activity:['No changes to show.'])
    }
    add('account','My Account','account','Microsoft sign-in and current access',
      [platform?.email,admin?'M01 · Manufacturer Administrator':platform?.role||'Microsoft staff',o?.roles?.join(' · '),admin?'MS08 staff administration is included. Customer content requires an assignment.':null].filter(Boolean))
  }else{
    const permitted=i=>access?.rights.some(r=>Math.floor(r/5)===i)
    if(access)add('equipment','Equipment','box','Assigned equipment and site',[...assigned,phase])
    if(o)add('orders',o.invitation?'Equipment invitation':'Order Progress','truck',o.invitation?'Equipment invitation':'Progress, milestones and handover',
      [...assigned,...(o.invitation?tasks:updates.length?updates:['No published updates.'])])
    for(const [i,id,title,icon,caption] of [[6,'documents','Manuals & Handover','folder','Equipment manuals and acceptance'],[5,'training','Training','training','Training permissions'],[7,'support','Technical Support','support','Service permissions'],[8,'history','History','history','Record permissions']]){
      if(i===6?access?.rights.includes(30):permitted(i))add(id,title,icon,caption,[o.equipment+' · '+phase,'Permitted actions · '+['View','Download','Edit','Approve','Manage'].filter((_,j)=>access.rights.includes(i*5+j)).join(' · '),'This view shows your permissions only.'])
    }
    if(o?.management)add('organization','Organization','building','Sites, members and permissions',assigned)
    add('guide','Help & Guide','help','How to use this workspace')
    add('account','My Account','account','Passkey and current access',['Customer ID · '+account,access?.roles.join(' · '),!o?'No equipment assigned.':null].filter(Boolean))
  }
  return list
}
