import {PGlite} from '@electric-sql/pglite'
import {randomBytes,randomUUID as uuid,createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {administer,verifyGrants} from '../tools/portal-admin.js'
import {createHandler} from '../api/ces.js'

export const host='www.pvcirculator.com'
export const origin='https://'+host
export const hash=x=>createHash('sha256').update(x).digest('hex')
const secret=()=>randomBytes(32).toString('base64url')
export async function fixtures(clock=null,firstScope={}){
  const db=new PGlite(),tenant=uuid(),client=uuid()
  const env={VERCEL:'1',VERCEL_ENV:'production',VERCEL_GIT_COMMIT_REF:'main',PVC_ENTRA_TENANT_ID:tenant,
    PVC_ENTRA_CLIENT_ID:client,PVC_ENTRA_CLIENT_SECRET:secret(),CES_SALES_KEY:secret()}
  await db.exec('CREATE ROLE web_app;'+['schema','portal','customer-roles','equipment-access','staff-access','staff-directory'].map(f=>readFileSync(new URL('../server/'+f+'.sql',import.meta.url),'utf8')).join('\n')+
    'GRANT SELECT,INSERT ON pv_ces_customers TO web_app; GRANT UPDATE (saved,counter) ON pv_ces_customers TO web_app; GRANT SELECT,INSERT,DELETE ON pv_ces_sessions TO web_app;')
  await verifyGrants(db)
  // Use the same least-privilege role as the website for HTTP requests.
  async function asApp(fn){
    return db.transaction(async tx=>{
      await tx.query('SET LOCAL ROLE web_app')
      if(!clock)return fn(tx)
      return fn({query:async(sql,args)=>{
        const result=await tx.query(sql,args)
        if(sql.includes('clock_timestamp() AS instant'))result.rows[0].instant=clock()
        return result
      }})
    })
  }
  const app={transaction:asApp,query:(...args)=>asApp(tx=>tx.query(...args))}
  const handler=createHandler(env,()=>app)
  async function http(body,cookie='',extra={}){
    const headers={'content-type':'application/json',host,origin,cookie,...extra}
    const res={headers:{},setHeader(k,v){this.headers[k]=v},end(s){this.data=JSON.parse(s)}}
    await handler({url:'/api/ces',method:'POST',headers,body},res)
    return res
  }
  const act=(operation,b)=>db.transaction(tx=>administer(tx,{operation,authority:'TEST-APPROVAL',...b},'isolated test'))
  const expires=new Date(Date.now()+3600000).toISOString()
  async function makeScope({organization='Organization A',equipment='PVC-22-TW-001',site='West',order='SO-2027-001',audience='Operations',machine,planned='2027-06-30',committed=false}={}){
    const row={organization,site,order,equipment,audience}
    machine??=await act('open',{...row,planned,committed})
    const scope=await act('audience',{machine,audience})
    const control=(op,b)=>act(op,{...row,scope,...b})
    const org=uuid()
    let owner
    const grant=async(customer,active=true)=>{
      owner??=customer
      const reader=await control('reader',{customer,expires,verified:true,email:customer+'@test.example',org,owner})
      // Existing order scenarios use a member accepted for both phases.
      if(active&&customer!==owner){
        const assignment={state:'active',pre:{roles:['R03']},post:{roles:['R03']}}
        const {rows:[actor]}=await db.query('SELECT id FROM pv_portal_readers WHERE scope=$1 AND customer=$2',[scope,owner])
        await db.query('INSERT INTO pv_role_event VALUES ($1,1,$2,$3,$4,now())',[reader,actor.id,'fixture',JSON.stringify(assignment)])
      }
      return reader
    }
    const revoke=(table,target)=>control('revoke',{table,target})
    const source=(kind,facts)=>control('source',{kind,facts,evidence:uuid()})
    return {...row,scope,machine,org,grant,revoke,source,control}
  }
  const A=await makeScope(firstScope)
  const B=await makeScope({organization:'Organization B',order:'SO-B',site:'East',equipment:'PVC-22-TW-002'})
  const C=await makeScope({equipment:'PVC-22-TW-003'})
  const D=await makeScope({machine:A.machine,audience:'Owners'})
  async function employee(target,rights,roles,principal=uuid()){
    const value=secret()
    const id=await target.control('staff',{principal,roles,rights,tenant,expires})
    await db.query('INSERT INTO pv_portal_sessions(digest,tenant,client_id,principal,expires) VALUES ($1,$2,$3,$4,$5)',[hash(value),tenant,client,principal,expires])
    return {cookie:'__Host-pvc-employee='+value,id,principal}
  }
  async function reader(target){
    const value=secret(),customer=uuid()
    await db.query('INSERT INTO pv_ces_customers(id,credential,public_key,counter) VALUES ($1,$2,$3,0)',[customer,secret(),Buffer.from('test')])
    await db.query('INSERT INTO pv_ces_sessions(digest,customer,expires) VALUES ($1,$2,$3)',[hash(value),customer,expires])
    const id=target?await target.grant(customer):null
    return {id,customer,cookie:'__Host-pvc-session='+value}
  }
  const pm=await employee(A,['report','publish','withdraw','verify','approve','MS04','MS07'],['M04','M08'])
  const qa=await employee(A,['verify','approve','MS07','MS04'],['M07'])
  const manager=await employee(A,['approve','MS07','MS04'],['M02'])
  const buyer=await reader(A),outsider=await reader(B)
  return {db,app,http,A,B,C,D,pm,qa,manager,buyer,outsider,reader,employee,env,makeScope,act}
}
