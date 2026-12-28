import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const read=name=>readFileSync('web/'+name,'utf8')
test('public homepage is indexable and shares only the canonical showroom',()=>{
  const page=read('index.html')
  assert.doesNotMatch(page,/noindex|nofollow/i)
  assert.match(page,/<link rel="canonical" href="https:\/\/www\.pvcirculator\.com\/">/)
  assert.match(page,/<meta property="og:image" content="https:\/\/www\.pvcirculator\.com\/showroom.jpg">/)
  assert.ok(readFileSync('web/static/showroom.jpg').length>10000)
  assert.match(read('static/robots.txt'),/Allow: \/\n/)
  assert.match(read('static/sitemap.xml'),/<loc>https:\/\/www\.pvcirculator\.com\/<\/loc>/)
})
