import test, { type TestContext } from 'node:test'
import assert from 'node:assert/strict'
import { createServer, request } from 'node:http'
import { createCipheriv, randomBytes } from 'node:crypto'
import { mkdtemp, mkdir, writeFile, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createGmailService } from './gmail-service.ts'
import { trackingProviders } from '../src/components/product/tracking-providers.ts'

const previous = { messageId: 'previous', receivedAt: '2026-09-01T12:00:00Z', phase: 'waiting-round', source: 'gmail-hse', season: '2026/2027' }
const lastChecked = '2026-10-01T12:00:00Z'
const credentials = { refresh_token: 'fixture-refresh', access_token: 'fixture-access', expires: 0 }
const letter = { id: 'new', internalDate: String(Date.parse('2026-10-02T12:00:00Z')), payload: { mimeType: 'text/plain', headers: [
  { name: 'From', value: 'olymp@hse.ru' }, { name: 'Authentication-Results', value: 'mx.google.com; dmarc=pass header.from=hse.ru' }, { name: 'Subject', value: 'Высшая проба' },
], body: { data: Buffer.from('Вы зарегистрированы на Всероссийскую олимпиаду школьников «Высшая проба».').toString('base64url') } } }
const json = (value: unknown, status = 200) => new Response(JSON.stringify(value), { status, headers: { 'Content-Type': 'application/json' } })
async function fixture(t: TestContext, data: unknown = { connection: credentials, evidence: [previous], lastChecked }) {
  const root = await mkdtemp(join(tmpdir(), 'postupish-gmail-test-'))
  await mkdir(join(root, 'gmail'))
  await writeFile(join(root, 'gmail-client.json'), JSON.stringify({ web: { client_id: 'fixture-client', client_secret: 'fixture-secret' } }))
  const key = randomBytes(32), iv = randomBytes(12), cipher = createCipheriv('aes-256-gcm', key, iv)
  const ciphertext = Buffer.concat([cipher.update(JSON.stringify(data)), cipher.final()])
  await writeFile(join(root, 'gmail/key'), key)
  await writeFile(join(root, 'gmail/connection'), Buffer.concat([iv, cipher.getAuthTag(), ciphertext]))
  let service = createGmailService(root)
  await service.start(false)
  const server = createServer((req, res) => void service.handle(req, res, () => { res.statusCode = 404; res.end() }))
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve))
  const port = (server.address() as { port: number }).port
  t.after(async () => { service.stop(); await new Promise<void>(resolve => server.close(() => resolve())); await rm(root, { recursive: true, force: true }) })
  return { root, restart: async () => { service.stop(); service = createGmailService(root); await service.start(false) }, call: (path: string, method = 'GET', headers: Record<string, string> = {}) => new Promise<{ status: number; body: any; headers: any }>((resolve, reject) => {
    const req = request({ host: '127.0.0.1', port, path: `/api/gmail/${path}`, method, headers: { Host: '127.0.0.1:5173', ...headers } }, res => {
      let text = ''; res.on('data', chunk => { text += chunk }); res.on('end', () => resolve({ status: res.statusCode!, body: text ? JSON.parse(text) : null, headers: res.headers }))
    }); req.on('error', reject); req.end()
  }) }
}
function upstream(url: string) {
  if (url.includes('oauth2.googleapis.com/token')) return json({ access_token: 'fixture-new-access', expires_in: 3600 })
  if (url.includes('oauth2.googleapis.com/revoke')) return json({})
  if (url.includes('/messages/new?')) return json(letter)
  return json({ messages: new URL(url).searchParams.get('q')?.startsWith(trackingProviders[0].query) ? [{ id: 'new' }] : [] })
}
test('concurrent sync shares one scan and refresh, persists a complete snapshot without exposing tokens', async t => {
  const app = await fixture(t); let refreshes = 0, queries = 0
  t.mock.method(globalThis, 'fetch', async (input: string | URL) => {
    const url = String(input)
    if (url.includes('/token')) { refreshes++; await new Promise(resolve => setTimeout(resolve, 30)) }
    if (url.includes('/messages?')) { queries++; const q = new URL(url).searchParams.get('q')!; assert.match(q, /after:2026\/08\/01 before:2027\/08\/01/) }
    return upstream(url)
  })
  const calls = await Promise.all([app.call('sync', 'POST'), app.call('sync', 'POST')])
  assert.equal(refreshes, 1); assert.equal(queries, new Set(trackingProviders.map(provider => provider.query)).size)
  for (const result of calls) { assert.equal(result.status, 200); assert.equal(result.body.evidence[0].messageId, 'new') }
  await app.restart()
  const status = await app.call('status')
  assert.equal(status.body.connected, true); assert.equal(status.body.evidence[0].messageId, 'new')
  assert.equal(status.headers['cache-control'], 'no-store')
  assert.doesNotMatch(JSON.stringify(status.body), /fixture-(?:secret|refresh|access|new-access)/)
  assert.equal((await readFile(join(app.root, 'gmail/connection'))).includes(Buffer.from('fixture-refresh')), false)
})
test('a later provider failure preserves the whole previous snapshot across restart', async t => {
  const app = await fixture(t)
  t.mock.method(globalThis, 'fetch', async (input: string | URL) => {
    const url = String(input)
    return new URL(url).searchParams.get('q')?.startsWith(trackingProviders[1].query) ? json({}, 503) : upstream(url)
  })
  const result = await app.call('sync', 'POST')
  assert.equal(result.status, 502); assert.deepEqual(result.body.evidence, [previous]); assert.equal(result.body.lastChecked, lastChecked)
  await app.restart(); assert.deepEqual((await app.call('status')).body.evidence, [previous])
})
test('failed atomic save never advertises a successful new check', async t => {
  const app = await fixture(t)
  await mkdir(join(app.root, 'gmail/connection.tmp'))
  t.mock.method(globalThis, 'fetch', async (input: string | URL) => upstream(String(input)))
  const result = await app.call('sync', 'POST')
  assert.equal(result.status, 502); assert.equal(result.body.lastChecked, lastChecked); assert.deepEqual(result.body.evidence, [previous])
  assert.doesNotMatch(result.body.error, /postupish-gmail-test|EISDIR/)
  await app.restart(); assert.deepEqual((await app.call('status')).body.evidence, [previous])
})
test('disconnect waits for the active scan and a restart cannot resurrect revoked credentials', async t => {
  const app = await fixture(t)
  let release!: () => void, started!: () => void
  const gate = new Promise<void>(resolve => { release = resolve }), ready = new Promise<void>(resolve => { started = resolve })
  let blocked = false, revoked = 0
  t.mock.method(globalThis, 'fetch', async (input: string | URL) => {
    const url = String(input)
    if (url.includes('/messages?') && !blocked) { blocked = true; started(); await gate }
    if (url.includes('/revoke')) revoked++
    return upstream(url)
  })
  const scan = app.call('sync', 'POST'); await ready
  const disconnect = app.call('disconnect', 'POST'); release()
  await scan; assert.equal((await disconnect).status, 200); assert.equal(revoked, 1)
  await app.restart(); const status = await app.call('status')
  assert.equal(status.body.connected, false); assert.deepEqual(status.body.evidence, [])
  await assert.rejects(readFile(join(app.root, 'gmail/connection')), { code: 'ENOENT' })
})
test('cross-origin access, hostile Host, and OAuth callbacks without cookie/state are refused', async t => {
  const app = await fixture(t); let requests = 0
  t.mock.method(globalThis, 'fetch', async () => { requests++; return json({}) })
  for (const [path, method, headers] of [
    ['status', 'GET', { Origin: 'https://unrelated.example' }], ['connect', 'GET', { 'Sec-Fetch-Site': 'cross-site' }],
    ['disconnect', 'POST', { Origin: 'null' }], ['status', 'GET', { Host: 'unrelated.example' }],
    ['callback?state=invalid&code=invalid', 'GET', {}],
  ] as const) assert.equal((await app.call(path, method, headers)).status, 403)
  assert.equal((await app.call('disconnect', 'GET')).status, 404)
  assert.equal(requests, 0); assert.equal((await app.call('status')).body.connected, true)
})
test('malformed stored evidence is discarded without losing a valid connection', async t => {
  const app = await fixture(t, { connection: credentials, evidence: [null, {}, { ...previous, receivedAt: 'bad' }, previous], lastChecked })
  const status = await app.call('status'); assert.equal(status.body.connected, true); assert.deepEqual(status.body.evidence, [previous])
})
test('OAuth completion requires the issued cookie and connects only after Google confirms tokens', async t => {
  const app = await fixture(t, { connection: undefined, evidence: [], lastChecked: null })
  let exchanges = 0
  t.mock.method(globalThis, 'fetch', async (input: string | URL, options: RequestInit) => {
    const url = String(input)
    if (url.includes('/token')) {
      const form = options.body as URLSearchParams
      assert.equal(form.get('grant_type'), 'authorization_code')
      assert.equal(form.get('redirect_uri'), 'http://127.0.0.1:5173/api/gmail/callback')
      exchanges++; return json({ access_token: 'fixture-new-access', refresh_token: 'fixture-refresh', expires_in: 3600 })
    }
    return upstream(url)
  })
  const connect = await app.call('connect')
  assert.equal(connect.status, 302)
  const state = new URL(connect.headers.location).searchParams.get('state')!
  assert.match(connect.headers['set-cookie'][0], /HttpOnly; SameSite=Lax/)
  const cookie = connect.headers['set-cookie'][0].split(';')[0]
  const callback = await app.call(`callback?state=${state}&code=fixture-code`, 'GET', { Cookie: cookie, 'Sec-Fetch-Site': 'cross-site' })
  assert.equal(callback.status, 302); assert.equal(callback.headers.location, '/app?gmail=connected'); assert.equal(exchanges, 1)
  assert.equal((await app.call(`callback?state=${state}&code=fixture-code`, 'GET', { Cookie: cookie })).status, 403)
  for (let attempt = 0; attempt < 30 && (await app.call('status')).body.syncing; attempt++) await new Promise(resolve => setTimeout(resolve, 5))
  await app.restart(); assert.equal((await app.call('status')).body.connected, true)
})
test('failed Google revocation preserves the connection for a retry', async t => {
  const app = await fixture(t)
  t.mock.method(globalThis, 'fetch', async () => json({}, 503))
  assert.equal((await app.call('disconnect', 'POST')).status, 502)
  await app.restart(); const state = (await app.call('status')).body
  assert.equal(state.connected, true); assert.deepEqual(state.evidence, [previous])
})
