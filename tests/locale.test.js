import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {zh} from '../web/copy-zh.js'

test('language popover keeps English and adds Traditional Chinese',()=>{
  const page=readFileSync('web/index.html','utf8')
  assert.match(page,/id="language"/)
  assert.match(page,/popovertarget="languages"/)
  assert.match(page,/<option value="en" lang="en">English<\/option>/)
  assert.match(page,/<option value="zh-Hant" lang="zh-Hant">中文<\/option>/)
})

test('Chinese copy keeps model names, Coming soon and pending verification',()=>{
  for(const name of ['2.2 Premium','3.0 Premium','3.0 Standard','3.0 Economic','2.0 Mobile','Coming soon']){
    assert.equal(zh[name],undefined)
  }
  assert.equal(zh['Pending verification'],'待驗證')
  assert.equal(zh['Organization Owner'],'組織擁有者')
  assert.equal(zh['3D tour'],'3D 導覽')
  assert.match(zh['Blank cells indicate specifications awaiting confirmation.']||zh['Figures exclude PLUS. Blank cells indicate specifications awaiting confirmation.'],/待確認/)
})

test('existing calculator Chinese locale stays zh-TW',()=>{
  const source=readFileSync('web/calculator/calculator.tsx','utf8')
  assert.match(source,/zh-TW/)
  assert.match(source,/showroomLocale/)
  assert.match(source,/query==='en-US'\|\|query==='en'/)
})

test('Chinese locale keeps delivery updates, station help and storage fallback stable',()=>{
  assert.match(readFileSync('web/customer.js','utf8'),/dialog\.dataset\.title!=='US delivery updates'/)
  assert.match(readFileSync('web/ui.js','utf8'),/dialog\.dataset\.title=title/)
  assert.match(readFileSync('web/support-assistant.js','utf8'),/data-question/)
  assert.match(readFileSync('web/support-assistant.js','utf8'),/工站/)
  assert.match(readFileSync('web/locale.js','utf8'),/if\(!saved\|\|url\.searchParams\.has\('lang'\)/)
})
