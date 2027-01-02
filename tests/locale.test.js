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

test('staff console and staff portal offer English and Traditional Chinese',()=>{
  const staff=readFileSync('web/static/staff.html','utf8')
  const portal=readFileSync('web/static/portal.html','utf8')
  assert.match(staff,/id="locale"/)
  assert.match(staff,/<option value="en" lang="en">English<\/option>/)
  assert.match(staff,/<option value="zh-Hant" lang="zh-Hant">中文<\/option>/)
  assert.match(readFileSync('web/staff-access.js','utf8'),/bindLocale\(\$\('locale'\)\)/)
  assert.match(portal,/id="staff-locale"/)
  assert.match(readFileSync('web/portal.js','utf8'),/if\(staff\)\{\s*\$\('staff-locale'\)\.hidden=false/)
  assert.equal(zh['Staff directory'],'同仁名冊')
  assert.equal(zh['Post a verified update'],'張貼已核對的更新')
  assert.equal(zh['Sales desk'],'業務台')
  assert.equal(zh['Manage staff & roles'],'管理同仁與角色')
  assert.equal(zh['Standard'],undefined)
  assert.equal(zh['Active'],'進行中')
  assert.equal(zh['Service'],'維修側')
})

test('Chinese locale keeps delivery updates, station help and storage fallback stable',()=>{
  assert.match(readFileSync('web/customer.js','utf8'),/dialog\.dataset\.title!=='US delivery updates'/)
  assert.match(readFileSync('web/ui.js','utf8'),/dialog\.dataset\.title=title/)
  assert.match(readFileSync('web/support-assistant.js','utf8'),/data-question/)
  assert.match(readFileSync('web/support-assistant.js','utf8'),/工站/)
  assert.match(readFileSync('web/locale.js','utf8'),/if\(!saved\|\|url\.searchParams\.has\('lang'\)/)
})
