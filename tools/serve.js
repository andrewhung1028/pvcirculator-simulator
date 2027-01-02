import {createServer} from 'node:http'
import {createReadStream, statSync, readFileSync, writeFileSync, mkdirSync, readdirSync, rmSync} from 'node:fs'
import {randomBytes} from 'node:crypto'
import {extname} from 'node:path'
import {handle} from '../server/http.js'
import {connect,check} from './r740.js'

const sandbox = process.argv.includes('--sandbox')
const port=Number(process.env.PORT || (sandbox ? 4272 : 4271))
const host='127.0.0.1:'+port
const origin='http://'+host
const fail=(status,message)=>{throw Object.assign(Error(message),{status})}
const db=await (async()=>{
  if(sandbox){
    const {PGlite}=await import('@electric-sql/pglite')
    const memory=new PGlite()
    await memory.exec(readFileSync('server/schema.sql','utf8'))
    await memory.exec(readFileSync('server/panels.sql','utf8'))
    await memory.exec("CREATE ROLE web_app;"+readFileSync('server/portal.sql','utf8')+readFileSync('server/customer-roles.sql','utf8')+readFileSync('server/equipment-access.sql','utf8')+readFileSync('server/staff-access.sql','utf8')+readFileSync('server/staff-directory.sql','utf8')+readFileSync('server/live-support.sql','utf8'))
    const fixtures=[
      {id:'demo-1',manufacturer:'Example',model:'Demo 350',rated_watts:350,length_mm:1630,width_mm:990,estimated_weight_kg:19},
      {id:'demo-2',manufacturer:'Example',model:'Demo 400',rated_watts:400,length_mm:1750,width_mm:1050,estimated_weight_kg:21.25}
    ]
    await memory.query("INSERT INTO pv_ces_panel_models SELECT m->>'id',m FROM jsonb_array_elements($1) m",[JSON.stringify(fixtures)])
    return memory
  }
  const pool=await connect()
  try {await check(pool);return pool} catch {await pool.end();throw Error('r740_unavailable')}
})()
const files = new Set(readdirSync('dist'))
const types={'.mp4':'video/mp4','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.woff2':'font/woff2',
  '.html':'text/html; charset=utf-8','.bin':'application/octet-stream','.gz':'application/gzip','.txt':'text/plain','.xml':'application/xml','.webp':'image/webp','.jpg':'image/jpeg','.png':'image/png'}
const token = randomBytes(32).toString('base64url')
const sessionFile='scratch/desk-'+port
mkdirSync('scratch',{recursive:true,mode:0o700})
const budget=new Map()
function limit(group, max) {
  const t=Date.now()
  let counter=budget.get(group)
  if(!counter || t>=counter.reset) {counter={n:0,reset:t+60000};budget.set(group,counter)}
  if(++counter.n>max)fail(429,'rate_limited')
}
const service=createServer(async(req,res)=>{
  const json=(data,status=200)=>{res.writeHead(status,{'Content-Type':'application/json'});res.end(JSON.stringify(data))}
  try{
    res.setHeader('Content-Security-Policy',"default-src 'none'; script-src 'self' 'sha256-sgKH1heUQJy3TZVSTChK1H6Ss2d6JpE1SEhUiWofwh0='; style-src 'self' 'unsafe-inline'; connect-src 'self'; img-src 'self' data: https://www.pvcirconomy.com; media-src 'self' https://www.pvcirconomy.com; font-src 'self'; object-src 'none'; frame-src 'self'; frame-ancestors 'self'; base-uri 'none'; form-action 'none'")
    res.setHeader('Referrer-Policy','no-referrer')
    res.setHeader('Cache-Control','private, no-store')
    res.setHeader('X-Content-Type-Options','nosniff')
    const local='localhost:'+port
    const expected=sandbox&&req.headers.host===local?local:host
    if(req.headers.host!==expected)fail(403,'host')
    const path=req.url.split('?')[0]
    if(path==='/api/ces'){
      if(req.method!=='POST'||req.headers.origin!=='http://'+expected||req.headers['content-type']!=='application/json')fail(403,'origin')
      const chunks=[]
      let n=0
      for await (const buf of req){n+=buf.length;if(n>32768)fail(413,'too_large');chunks.push(buf)}
      let body
      try {body=JSON.parse(Buffer.concat(chunks).toString())} catch {fail(400,'invalid_json')}
      const staff=req.headers.authorization==='Bearer '+token ? 'local-sales' : null
      const action=body?.action
      if(action==='market')return json({country:null})
      if(action==='event')limit('analytics',600)
      else if(!['join','push'].includes(action))limit('form',120)
      else limit('sync',2400)
      return json(await handle(db,body,{staff,sandbox,origin:req.headers.origin,cookie:req.headers.cookie,setCookie:value=>res.setHeader('Set-Cookie',value)}))
    }
    const file=path==='/'?'index.html':path.slice(1)
    const mime=types[extname(file)]
    if(!['GET','HEAD'].includes(req.method)||!files.has(file)||!mime)fail(404,'not_found')
    if(/^v-[0-9a-f]{16}-/.test(file))res.setHeader('Cache-Control','public, max-age=31536000, immutable')
    if(/^v-[0-9a-f]{16}-(components|rendered|motion|junction|junction-detail)\.bin$/.test(file))res.setHeader('Content-Encoding','br')
    if(mime==='video/mp4'){
      // Stream bounded byte ranges so video seeking works like the public CDN.
      const {size}=statSync('dist/'+file)
      const range=/^bytes=(\d+)-(\d*)$/.exec(req.headers.range||'')
      const start=range?Number(range[1]):0
      const end=range?.[2]?Math.min(Number(range[2]),size-1):size-1
      if(start>end){
        res.writeHead(416,{'Content-Range':'bytes */'+size})
        return res.end()
      }
      res.writeHead(range?206:200,{'Content-Type':mime,'Content-Length':end-start+1,'Accept-Ranges':'bytes',
        ...(range?{'Content-Range':`bytes ${start}-${end}/${size}`}:{})})
      if(req.method==='HEAD')return res.end()
      return createReadStream('dist/'+file,{start,end}).on('error',()=>res.destroy()).pipe(res)
    }
    const data=readFileSync('dist/'+file)
    res.writeHead(200,{'Content-Type':mime,'Content-Length':data.length})
    res.end(req.method==='GET'?data:undefined)
  }catch(e){
    json({error:e.status?e.message:'unavailable'},e.status||503)
  }
})
service.listen(port,'127.0.0.1',()=>{
  writeFileSync(sessionFile,token,{mode:0o600})
  console.log(sandbox?'In-memory test only':'R740 · live forms',origin)
})
function stop(){
  rmSync(sessionFile,{force:true})
  service.close(async()=>{await (sandbox?db.close():db.end());process.exit()})
}
process.on('SIGTERM',stop)
process.on('SIGINT',stop)
