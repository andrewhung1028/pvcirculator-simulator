import { build } from 'esbuild'
import { cp, mkdir, rm, copyFile } from 'node:fs/promises'
await rm('dist',{recursive:true,force:true})
await mkdir('dist')
await cp('web/static','dist',{recursive:true})
await copyFile('web/index.html','dist/index.html')
await build({entryPoints:['web/showroom.js','web/app.css'], bundle:true,minify:true,format:'esm',outdir:'dist',target:'es2022',external:['*.woff2'],legalComments:'eof'})
