import test from 'node:test'
import assert from 'node:assert/strict'
import { Readable } from 'node:stream'
import { createAssistant } from '../api/assistant.js'

const configured = { OPENAI_API_KEY: 'test-only', OPENAI_MODEL: 'test-model' }
const host = 'www.pvcirculator.com'
const origin = 'https://' + host
const question = { message: 'Where do I find the manuals?' }
const output = text => ({
  status: 'completed',
  output: [
    { type: 'reasoning', summary: [{ text: 'exclude me' }] },
    { type: 'message', role: 'assistant', content: [{ type: 'output_text', text }] }
  ]
})
async function call(handler, { method = 'POST', headers = {}, body = question, stream, url = '/api/assistant' } = {}) {
  const req = stream ? Readable.from(stream) : { body }
  Object.assign(req, {
    method, url,
    headers: { host, ...(method === 'POST' ? { origin } : {}), 'content-type': 'application/json',
      'x-vercel-forwarded-for': '192.0.2.4', ...headers }
  })
  const res = {
    headers: {},
    setHeader(k, v) { this.headers[k] = v },
    end(body) { this.data = JSON.parse(body) }
  }
  await handler(req, res)
  assert.match(res.headers['Cache-Control'], /no-store/)
  assert.equal(res.headers['Cross-Origin-Resource-Policy'], 'same-origin')
  assert.equal(res.headers['Set-Cookie'], undefined)
  return res
}

test('Assistant advertises configuration only, with no external probe', async () => {
  let calls = 0
  for (const env of [{}, { OPENAI_MODEL: 'a' }, { ...configured, OPENAI_MODEL: '  ' }, { OPENAI_API_KEY: 'a' }, configured]) {
    const handler = createAssistant(env, () => { calls++ })
    assert.deepEqual((await call(handler, { method: 'GET' })).data, { enabled: env === configured })
    if (env !== configured) assert.equal((await call(handler)).statusCode, 503)
  }
  assert.equal(calls, 0)
})

test('Only one question and fixed public instructions reach the model', async () => {
  const requests = []
  const handler = createAssistant(configured, async (url, options) => {
    requests.push({ url, options })
    return Response.json(output('Open Help.'))
  })
  const response = await call(handler, {
    headers: { cookie: 'account=test-secret', authorization: 'Bearer authentication',
      'content-type': 'application/json; charset=UTF-8' },
    stream: ['{"message":"   Where do I find ', 'the manuals?  "}']
  })
  assert.equal(response.statusCode, 200)
  assert.deepEqual(response.data, { answer: 'Open Help.' })
  assert.equal(requests.length, 1)
  const [{ url, options }] = requests
  assert.equal(url, 'https://api.openai.com/v1/responses')
  assert.equal(options.redirect, 'error')
  assert(options.signal instanceof AbortSignal)
  assert.deepEqual(options.headers, { 'Content-Type': 'application/json', Authorization: 'Bearer test-only' })
  const data = JSON.parse(options.body)
  assert.deepEqual(data, { instructions: data.instructions, input: question.message, store: false,
    model: configured.OPENAI_MODEL, max_output_tokens: 500 })
  assert.match(data.instructions, /browser simulation/)
  assert.doesNotMatch(options.body, /test-secret|authentication|192\.0\.2\.4|test-only/)
})

test('Assistant refuses non-site requests and unsupported methods', async () => {
  let calls = 0
  const handler = createAssistant(configured, () => { calls++ })
  for (const headers of [
    { origin: undefined }, { origin: 'null' }, { origin: 'https://example.org' }, { origin: 'http://' + host },
    { 'sec-fetch-site': 'cross-site' }, { origin: 'https://example.org', host: 'example.org' }
  ]) assert.equal((await call(handler, { headers })).statusCode, 403)
  assert.equal((await call(handler, { method: 'GET', headers: { origin: 'https://example.org' } })).statusCode, 403)
  assert.equal((await call(handler, { headers: { 'content-type': 'text/plain' } })).statusCode, 415)
  assert.equal((await call(handler, { method: 'PUT' })).statusCode, 405)
  assert.equal((await call(handler, { url: '/api/assistant?message=secret' })).statusCode, 403)
  assert.equal(calls, 0)
})

test('Invalid, oversized and private messages do not reach the model', async () => {
  let calls = 0
  const attempt = data => call(createAssistant(configured, () => { calls++ }), data)
  for (const body of [null, {}, [], { message: null }, { message: 5 }, { message: '  ' },
    { message: 'a'.repeat(1001) }, { ...question, history: [] }, { ...question, order: '123' }, '{', 'null']) {
    assert.equal((await attempt({ body })).statusCode, 400)
  }
  for (const message of ['name@example.test', 'SO-2027-001', 'pvc-30-us-001', 'Order +1 (213) 555-0100']) {
    assert.deepEqual((await attempt({ body: { message } })).data, { error: 'private_input' })
  }
  for (const data of [{ headers: { 'content-length': '8200' } }, { stream: ['a'.repeat(4000), 'b'.repeat(5000)] },
    { body: '一'.repeat(3000) }]) assert.equal((await attempt(data)).statusCode, 413)
  assert.equal(calls, 0)
})

test('Per-instance throttle respects platform addresses and expires', async t => {
  t.mock.timers.enable({ apis: ['Date'], now: 100000 })
  let count = 0
  const handler = createAssistant(configured, () => {
    count++
    return Response.json(output('Hello'))
  })
  for (let i = 0; i < 8; i++) assert.equal((await call(handler)).statusCode, 200)
  const limited = await call(handler, { headers: { 'x-forwarded-for': '192.0.2.17' } })
  assert.equal(limited.statusCode, 429)
  assert.equal(limited.headers['Retry-After'], '60')
  assert.equal((await call(handler, { headers: { 'x-vercel-forwarded-for': '192.0.2.17' } })).statusCode, 200)
  t.mock.timers.tick(60000)
  assert.equal((await call(handler)).statusCode, 200)
  assert.equal(count, 10)
})

test('Errors, timeouts and incomplete model replies return a generic fallback signal', async () => {
  for (const mock of [
    () => { throw new DOMException('test-secret', 'TimeoutError') },
    () => Response.json({ error: 'test-secret' }, { status: 401 }),
    () => new Response('test-secret'),
    () => Response.json({ ...output('test-secret'), status: 'incomplete' }),
    () => Response.json(output(' ')),
    () => Response.json({ status: 'completed', output: [] })
  ]) {
    const response = await call(createAssistant(configured, mock))
    assert.equal(response.statusCode, 502)
    assert.deepEqual(response.data, { error: 'assistant_unavailable' })
  }
})

test('Site knowledge answers bilingual navigation questions locally without model credentials or visitor context', async ()=>{
  const examples=(await import('./support-questions.json',{with:{type:'json'}})).default
  let network=0
  const assistant=createAssistant({...configured,PV_SUPPORT_AI:'knowledge'},()=>{network++;throw Error('unexpected external request')})
  assert.deepEqual((await call(assistant,{method:'GET'})).data,{enabled:true,mode:'knowledge'})
  for(const [i,{key,q}] of examples.entries()){
    const r=await call(assistant,{body:{message:q},headers:{cookie:'private=do-not-use','x-vercel-forwarded-for':'192.0.2.'+(i+1)}})
    assert.equal(r.statusCode,200)
    assert.equal(r.data.key,key,q)
    assert.equal(/\p{Script=Han}/u.test(r.data.answer),/\p{Script=Han}/u.test(q),q)
    assert.doesNotMatch(r.data.answer,/do-not-use|example\.test/)
    if(key==='unknown')assert.equal(r.data.action,'live')
  }
  const onlySite=createAssistant({PV_SUPPORT_AI:'knowledge'},()=>{network++})
  assert.equal((await call(onlySite,{body:{message:'Where can I find my parts list?'}})).data.book,'bom')
  assert.equal((await call(onlySite,{body:{message:'Check SO-2027-001'}})).statusCode,400)
  assert.equal(network,0)
})
