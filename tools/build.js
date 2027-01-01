import { build } from 'esbuild'
import { cp, mkdir, rm, copyFile } from 'node:fs/promises'
await rm('dist',{recursive:true,force:true})
await mkdir('dist')
await cp('web/static','dist',{recursive:true})
await copyFile('web/index.html','dist/index.html')
await build({entryPoints:['web/showroom.js','web/app.css','web/portal.js','web/portal.css','web/staff-access.js','web/staff-access.css'],bundle:true,minify:true,format:'esm',outdir:'dist',target:'es2022',external:['*.woff2','/mobile.js'],legalComments:'eof'})
await build({entryPoints:['web/mobile/show.js'],bundle:true,minify:true,format:'esm',outfile:'dist/mobile.js',target:'es2022',legalComments:'eof'})
await build({entryPoints:['web/calculator/calculator.tsx'],jsx:'automatic',bundle:true,minify:true,format:'esm',outfile:'dist/calculator.js',target:'es2022',legalComments:'eof'})
await build({stdin:{contents:'@import "./base.css"; @import "./calculator.css"; @import "./showroom.css";',loader:'css',resolveDir:'web/calculator'},bundle:true,minify:true,outfile:'dist/calculator.css',target:'es2022',external:['*.woff2']})
