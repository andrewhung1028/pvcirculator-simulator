import matrix from '../server/customer-matrix.json' with {type:'json'}

const roleName=id=>matrix.pre[id][0]
const phaseName=p=>p==='pre'?'Pre-delivery':'Post-delivery'
const actions=['View','Download','Edit','Approve','Manage']
const features=['3D equipment','PLC monitor','Production output','Material recovery','Business case','Training','Equipment documents','Technical support','History']
const items=['Investment & costs','Operating budgets','Material revenue','Profit & ROI','Cost settings','Price & quotations','Contracts & attachments','Payment records','Financial reports','Contract changes','FAT sign-off','SAT sign-off','Formal handover']
const verbs={deactivate:'Deactivate across sites',invite:'Invite',accept:'Accept invitation',assign:'Edit roles',admin:'Organization Administrator',special:'Special permissions',suspend:'Suspend access',resume:'Restore access',revoke:'Revoke access',withdraw:'Withdraw invitation'}
const roles=ids=>ids.map(roleName).join(' · ')
const specialLabel=key=>items[Object.keys(matrix.special).indexOf(key.slice(0,-2))]+' · '+actions[key.at(-1)]
const check=(name,value,text,on)=>'<label><input type="checkbox" name="'+name+'" value="'+value+'" '+(on?'checked':'')+'> '+text+'</label>'
const when=iso=>iso?new Date(iso).toLocaleString('en-GB'):''
const local=iso=>iso?new Date(Date.parse(iso)-new Date(iso).getTimezoneOffset()*60000).toISOString().slice(0,16):''
const btn=(operation,m)=>'<button type="button" data-op="'+operation+'" data-id="'+m.reader+'" class="'+
  (['suspend','withdraw','revoke','deactivate'].includes(operation)?'danger':'')+'">'+(operation==='admin'?(m.admin?'Remove ':'Assign '):'')+verbs[operation]+'</button>'
function accessInfo(order){
  const {rights,special}=order.access
  const rows=features.map((name,i)=>{
    const labels=actions.filter((_,j)=>rights.includes(i*5+j))
    return labels.length?'<tr><th>'+name+'</th><td>'+labels.join(' · ')+'</td></tr>':''
  }).join('')
  return '<details><summary>My permissions</summary><p class="muted">Role permissions for this equipment. Availability depends on the service. Approve does not include formal sign-off.</p>'+
    (rows?'<table><tbody>'+rows+'</tbody></table>':'<p>Management access only</p>')+
    '<h3>Separate permissions</h3><p>'+(special.map(specialLabel).join(' · ')||'None')+'</p></details>'
}
export function teamPanel(order,team,esc){
  const {invitation,phase}=order
  if(invitation)return '<section class="panel"><h2>Equipment invitation</h2><p>'+roles(invitation.roles)+'</p><p>Accept to see published updates for this equipment.</p>'+btn('accept',invitation)+'</section>'
  const top='<section class="panel"><div class="bar"><h2>'+roles(order.access.roles)+'</h2><span class="tag">'+phaseName(phase)+'</span></div></section>'+accessInfo(order)
  if(!team)return top
  const members=team.members.map(m=>{
    const ids=[...(m.owner?['OWN']:[]),...(m.admin?['R01']:[]),...(m[phase]?.roles||[])]
    return '<div class="teamline"><div><strong>'+esc(m.email)+(m.self?' · You':'')+'</strong><p>'+
      (roles(ids)||'No current role')+'</p><small>'+esc(m.status)+' · Approval ends '+when(m.until||m.expires)+'</small></div>'+
      '<div class="actions">'+m.operations.map(op=>btn(op,m)).join('')+'</div></div>'
  }).join('')
  const history=team.history.map(h=>'<tr><td>'+when(h.recorded)+'</td><td>'+esc(team.members.find(m=>m.reader===h.reader)?.email||'Former member')+'</td><td>'+
    esc(h.operation)+' · v'+h.revision+'</td></tr>').join('')
  return top+'<details id="team"><summary>Members & permissions ('+team.members.length+')</summary>'+
   '<p>Manage this equipment and audience. Only verified contacts appear. Invitations are delivered in the portal.</p>'+
   members+'<div id="role-editor"></div><details><summary>Access history</summary>'+(history?
     '<div class="scroll"><table><thead><tr><th>Time</th><th>Member</th><th>Action</th></tr></thead><tbody>'+history+'</tbody></table></div>':'<p>No changes yet</p>')+'</details></details>'
}
function roleFields(m,p,level,invite){
  const entry=m[p]||{}
  const lead=level===3&&invite?check('lead','1','Organization Administrator · select alone',!!m.admin):''
  const options=lead+Object.keys(matrix.pre).slice(level===1?3:2).map(role=>check('roles',role,roleName(role),entry.roles?.includes(role))).join('')
  return '<p>Select one or more roles. Finance, contracts and sign-off require the Owner’s separate approval.</p>'+
    '<div class="roleoptions">'+options+'</div><details><summary>Restrict role defaults</summary><p>Checked actions are denied across all assigned roles. Denying View blocks the whole row.</p>'+
    features.map((label,i)=>i===4?'':'<div class="teamline"><strong>'+label+'</strong><div class="actions">'+actions.map((action,j)=>{
      const index=i*5+j
      return matrix[p].OWN[1][index]==='-'?'':check('deny',index,action,entry.deny?.includes(index))
    }).join('')+'</div></div>').join('')+'</details>'
}
function specialFields(grant,p,esc){
  return '<p>Owner only. Select View before other actions. Financial and contract approvals also need the corresponding data access. SAT and handover permissions apply at handover only.</p>'+
    Object.entries(matrix.special).map(([code,[stage,mask]],i)=>{
      if(p==='pre'?stage==='交機後':['交機前','交機時'].includes(stage))return ''
      return '<div class="teamline"><strong>'+code+' · '+items[i]+'</strong><div class="actions">'+actions.map((action,j)=>{
        const key=code+'.'+j
        return mask[j]==='-'?'':check('items',key,action,grant?.items.includes(key))
      }).join('')+'</div></div>'
    }).join('')+'<label>Authorization reference<input name="reference" maxlength="120" value="'+esc(grant?.reference)+'"></label>'
}
export function bindTeam(view,order,team,esc,send){
  const panel=view.querySelector('#role-editor')
  view.querySelectorAll('[data-op]').forEach(button=>button.onclick=()=>{
    const operation=button.dataset.op
    const m=order.invitation||team.members.find(row=>row.reader===button.dataset.id)
    function commit(fields={}){
      const description=operation==='admin'?button.textContent:verbs[operation]
      const impact={revoke:'Remove access and planned roles for this equipment. A new invitation will not restore special rights.',
        suspend:'Access stops until restored or expired.',invite:'The member must accept this invitation in the portal.',
        admin:'Applies to the verified memberships listed below. No special permissions are added.',
        deactivate:'Remove access and pending invitations for all listed equipment.'}
      const sites=m[operation+'Sites']
      if(!confirm([description+'?',m.email,order.organization+' · '+order.site,order.equipment+' · '+order.audience,
        fields.phase&&phaseName(fields.phase),fields.admin?'Organization Administrator':fields.roles&&roles(fields.roles),fields.deny?.length?fields.deny.length+' restricted actions':'',
        fields.items?.map(specialLabel).join(', '),fields.items?.length===0?'Remove separate permissions for this phase.':'',
        when(fields.until),impact[operation],...(sites||[]).map(x=>x.site+' · '+x.equipment+' · '+x.audience)].filter(Boolean).join('\n')))return
      send({operation,reader:m.reader,revision:m.revision,current:order.phase,sites,...fields})
    }
    if(!['assign','invite','special'].includes(operation))return commit(operation==='admin'?{enabled:!m.admin}:{})
    function render(p){
      const special=operation==='special',grant=m[p+'Special']
      panel.innerHTML='<form class="teamform"><h3>'+verbs[operation]+' · '+esc(m.email)+'</h3>'+
        (order.phase==='pre'&&operation!=='invite'?'<label>Applies to<select name="phase"><option value="pre">Pre-delivery</option><option value="post">Post-delivery plan</option></select></label>':'')+
        (p!==order.phase?'<p class="alert">Inactive until SAT and signed handover. The member expiry applies to both phases.</p>':'')+
        (special?specialFields(grant,p,esc):roleFields(m,p,team.management,operation==='invite'))+
        '<label>'+(special?'Expires · required for grants':'Member expiry · required for contractors and consultants')+
        '<input type="datetime-local" name="until" max="'+local(m.expires)+'" value="'+local(special?grant?.until:m.until)+'"></label>'+
        '<div class="actions"><button type="submit" class="primary">Review changes</button><button type="button">Cancel</button></div></form>'
      const form=panel.querySelector('form')
      if(form.elements.phase){
        form.elements.phase.value=p
        form.elements.phase.onchange=e=>render(e.target.value)
      }
      form.querySelector('button[type=button]').onclick=()=>panel.replaceChildren()
      form.onsubmit=e=>{
        e.preventDefault()
        const data=new FormData(form),until=data.get('until')?new Date(data.get('until')).toISOString():null
        commit({phase:p,until,...(special?{items:data.getAll('items'),reference:data.get('reference')}:
          {admin:data.has('lead'),roles:data.getAll('roles'),deny:data.getAll('deny').map(Number)})})
      }
      panel.scrollIntoView({block:'start'})
    }
    render(order.phase)
  })
}
