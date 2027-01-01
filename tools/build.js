import {brotliCompress,constants,gzipSync,gunzipSync} from 'node:zlib'
import {promisify} from 'node:util'
import {packLine} from './pack-line.js'
import {createHash} from 'node:crypto'
import {splitSurfaces} from './split-surfaces.js'
import { build } from 'esbuild'
import { cp, mkdir, rm, readFile, writeFile } from 'node:fs/promises'
await rm('dist',{recursive:true,force:true})
await mkdir('dist')
await cp('web/static','dist',{recursive:true})
// The HTML and APIs stay uncached. Every immutable URL is derived from
// the final bytes, including the URLs of its own dependencies.
async function asset(name,bytes){
  bytes??=await readFile('dist/'+name)
  const hash=createHash('sha256').update(bytes).digest('hex').slice(0,16)
  const file='v-'+hash+'-'+name
  await writeFile('dist/'+file,bytes)
  return '/'+file
}
const [rendered,fine,box,boxFine,motion]=splitSurfaces(await readFile('web/static/components.gz'))
const packed=packLine(JSON.parse(gunzipSync(await readFile('web/static/line.gz'))))
const line=await asset('line.gz',gzipSync(packed,{level:9}))
// Serve Brotli through the browser's native streaming decoder. Keep a gzip
// variant for plain static mirrors without the Content-Encoding rule.
async function model(name,bytes){
  const br=await promisify(brotliCompress)(gunzipSync(bytes),{
    params:{[constants.BROTLI_PARAM_QUALITY]:10,[constants.BROTLI_PARAM_LGWIN]:24}
  })
  return {br:await asset(name+'.bin',br),gz:await asset(name+'.gz',bytes)}
}
const [motionIndices,overview,processDetail]=await Promise.all([
  model('motion',motion),
  Promise.all([model('rendered',rendered),model('junction',box)]),
  Promise.all([model('components',fine),model('junction-detail',boxFine)])
])
const parts={}
for(const key of ['shell','hinges','joint'])parts[key]=await asset('mobile-v5-'+key+'.gz')
const bundle={bundle:true,minify:true,format:'esm',target:'es2022',legalComments:'eof'}
await build({...bundle,entryPoints:['web/componentWorker.js'],outfile:'dist/decoder.js'})
await build({...bundle,entryPoints:['web/mobile/show.js'],outfile:'dist/mobile.js',define:{
  __MOBILE_DC__:JSON.stringify(await asset('mobile-dc10.gz')),
  __MOBILE_PARTS__:JSON.stringify(parts)
}})
await build({...bundle,entryPoints:['web/showroom.js','web/app.css','web/portal.js','web/portal.css','web/staff-access.js','web/staff-access.css'],
  outdir:'dist',external:['*.woff2','/v-*'],define:{
    __DECODER__:JSON.stringify(await asset('decoder.js')),
    __LINE__:JSON.stringify(line),
    __MOTION__:JSON.stringify(motionIndices),
    __RENDERED__:JSON.stringify(overview),
    __FINE__:JSON.stringify(processDetail),
    __MOBILE_JS__:JSON.stringify(await asset('mobile.js')),
    __MOBILE_PARTS__:JSON.stringify(parts)
  }})
const font=await asset('Manrope.woff2')
const css=(await readFile('dist/app.css','utf8')).replaceAll('/Manrope.woff2',font)
let html=(await readFile('web/index.html','utf8')).replace('/line.gz',line)
  .replace('/Manrope.woff2',font).replace('/app.css',await asset('app.css',css))
for(const file of ['brand.svg','wordmark.svg'])html=html.replaceAll('/'+file,await asset(file))
html=html.replace('src="/showroom.js"','src="'+await asset('showroom.js')+'"')
await writeFile('dist/index.html',html)
await build({entryPoints:['web/calculator/calculator.tsx'],jsx:'automatic',bundle:true,minify:true,format:'esm',outfile:'dist/calculator.js',target:'es2022',legalComments:'eof'})
await build({stdin:{contents:'@import "./base.css"; @import "./calculator.css"; @import "./showroom.css";',loader:'css',resolveDir:'web/calculator'},bundle:true,minify:true,outfile:'dist/calculator.css',target:'es2022',external:['*.woff2']})
