import type { Plugin } from 'vite'
import { randomBytes, createCipheriv, createDecipheriv } from 'node:crypto'
import { mkdir, readFile, writeFile, unlink } from 'node:fs/promises'
import { resolve } from 'node:path'
import type { GmailMessage } from './hse-mail'
import { recognizeOlympiadMail, type OlympiadEvidence } from './olympiad-mail'
import { trackingProviders } from '../src/components/product/tracking-providers'

type Client = { client_id: string; client_secret: string }
type Connection = { refresh_token: string; access_token: string; expires: number }
const base = '/api/gmail'
const origins = new Set(['http://127.0.0.1:5173', 'http://localhost:5173'])
export function gmailPlugin(): Plugin {
  const folder = resolve('.local/gmail')
  let connection: Connection | undefined
  let evidence: OlympiadEvidence[] = []
  let lastChecked: string | null = null
  let error: string | null = null
  let syncing: Promise<void> | undefined
  let timer: ReturnType<typeof setInterval> | undefined
  const states = new Map<string, { origin: string; until: number }>()
  async function client(): Promise<Client | null> {
    try {
      const raw = JSON.parse(await readFile(resolve('.local/gmail-client.json'), 'utf8'))
      const value = raw.web
      return value && typeof value.client_id === 'string' && typeof value.client_secret === 'string' ? { client_id: value.client_id, client_secret: value.client_secret } : null
    } catch { return null }
  }
  async function encryptionKey() {
    await mkdir(folder, { recursive: true, mode: 0o700 })
    try { return await readFile(resolve(folder, 'key')) } catch (e) {
      if ((e as NodeJS.ErrnoException).code !== 'ENOENT') throw e
      const key = randomBytes(32); await writeFile(resolve(folder, 'key'), key, { mode: 0o600, flag: 'wx' }); return key
    }
  }
  async function persist() {
    const key = await encryptionKey(); const iv = randomBytes(12); const cipher = createCipheriv('aes-256-gcm', key, iv)
    const encrypted = Buffer.concat([cipher.update(JSON.stringify({ connection, evidence, lastChecked })), cipher.final()])
    await writeFile(resolve(folder, 'connection'), Buffer.concat([iv, cipher.getAuthTag(), encrypted]), { mode: 0o600 })
  }
  async function restore() {
    try {
      const bytes = await readFile(resolve(folder, 'connection')); const key = await encryptionKey()
      const decipher = createDecipheriv('aes-256-gcm', key, bytes.subarray(0, 12)); decipher.setAuthTag(bytes.subarray(12, 28))
      const data = JSON.parse(Buffer.concat([decipher.update(bytes.subarray(28)), decipher.final()]).toString())
      connection = data.connection; evidence = data.evidence || []; lastChecked = data.lastChecked || null
    } catch { /* Missing or unreadable connection stays disconnected. */ }
  }
  async function token() {
    if (!connection) throw new Error('Подключи Gmail заново.')
    if (connection.expires > Date.now() + 60000) return connection.access_token
    const config = await client(); if (!config) throw new Error('Не настроен OAuth-клиент Google.')
    const response = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', body: new URLSearchParams({ ...config, grant_type: 'refresh_token', refresh_token: connection.refresh_token }), signal: AbortSignal.timeout(20000) })
    const data = await response.json()
    if (!response.ok || !data.access_token) throw new Error('Google отклонил подключение. Отключи Gmail и подключи снова.')
    connection.access_token = data.access_token; connection.expires = Date.now() + Number(data.expires_in || 3600) * 1000
    return connection.access_token
  }
  async function api(path: string) {
    const response = await fetch(`https://gmail.googleapis.com/gmail/v1/users/me/${path}`, { headers: { Authorization: `Bearer ${await token()}` }, signal: AbortSignal.timeout(20000) })
    if (!response.ok) throw new Error('Не удалось проверить Gmail. Повторим позже.')
    return response.json()
  }
  async function scan() {
    if (syncing) return syncing
    syncing = (async () => {
      try {
        const found = new Map<string, OlympiadEvidence>()
        for (const provider of trackingProviders) {
          let page: string | undefined
          for (let batch = 0; batch < 5; batch++) {
            const params = new URLSearchParams({ q: `${provider.query} after:2026/08/01 -in:spam -in:trash`, maxResults: '100', ...(page ? { pageToken: page } : {}) })
            const list = await api(`messages?${params}`)
            const messages = (list.messages || []) as { id: string }[]
            for (let offset = 0; offset < messages.length; offset += 8) {
              const events = await Promise.all(messages.slice(offset, offset + 8).map(async message => {
                const full = await api(`messages/${encodeURIComponent(message.id)}?format=full`) as GmailMessage
                return recognizeOlympiadMail(full, '2026/2027', provider.id)
              }))
              for (const event of events) if (event) found.set(`${provider.id}:${event.messageId}`, event)
            }
            page = list.nextPageToken; if (!page) break
          }
          if (page) throw new Error(`Слишком много писем: ${provider.name}. Проверка не завершена, предыдущие подтверждения сохранены.`)
        }
        evidence = [...found.values()].sort((a, b) => a.receivedAt.localeCompare(b.receivedAt)); lastChecked = new Date().toISOString(); error = null; await persist()
      } catch (e) { error = e instanceof Error ? e.message : 'Ошибка проверки Gmail.' }
      finally { syncing = undefined }
    })()
    return syncing
  }
  return { name: 'local-gmail-sync', apply: 'serve', async configureServer(server) {
    await restore()
    if (connection) void scan()
    timer = setInterval(() => { if (connection) void scan() }, 5 * 60000); timer.unref()
    server.httpServer?.once('close', () => { if (timer) clearInterval(timer) })
    server.middlewares.use(async (req, res, next) => {
      if (!req.url?.startsWith(`${base}/`)) return next()
      const json = (status: number, data: unknown) => { res.statusCode = status; res.setHeader('Content-Type', 'application/json; charset=utf-8'); res.setHeader('Cache-Control', 'no-store'); res.end(JSON.stringify(data)) }
      const origin = `http://${req.headers.host}`
      if (!origins.has(origin)) return json(403, { error: 'Недопустимый адрес.' })
      const url = new URL(req.url, origin)
      // Reject cross-origin requests (including cross-origin top-level navigation to connect).
      if (url.pathname !== `${base}/callback` && ((req.headers.origin && req.headers.origin !== origin) || (req.headers['sec-fetch-site'] && !['same-origin', 'none'].includes(String(req.headers['sec-fetch-site']))))) return json(403, { error: 'Запрос должен исходить с сайта.' })
      try {
        if (url.pathname === `${base}/status` && req.method === 'GET') return json(200, { configured: !!await client(), connected: !!connection, lastChecked, error, evidence, providers: trackingProviders.map(p => ({ id: p.id, name: p.name, confirmations: evidence.filter(e => (e.opportunityId || (e.source === 'gmail-hse' ? 'hse' : '')) === p.id).length })), syncing: !!syncing })
        if (url.pathname === `${base}/connect` && req.method === 'GET') {
          const config = await client(); if (!config) return json(503, { error: 'Нужен .local/gmail-client.json. Инструкция: GMAIL_SETUP.md' })
          const state = randomBytes(32).toString('hex'); const now = Date.now(); for (const [key, value] of states) if (value.until < now) states.delete(key)
          states.set(state, { origin, until: now + 10 * 60000 })
          res.setHeader('Set-Cookie', `postupish_gmail_state=${state}; HttpOnly; SameSite=Lax; Path=${base}; Max-Age=600`)
          const params = new URLSearchParams({ client_id: config.client_id, redirect_uri: `${origin}${base}/callback`, response_type: 'code', scope: 'https://www.googleapis.com/auth/gmail.readonly', access_type: 'offline', prompt: 'consent', state })
          res.writeHead(302, { Location: `https://accounts.google.com/o/oauth2/v2/auth?${params}` }); return res.end()
        }
        if (url.pathname === `${base}/callback` && req.method === 'GET') {
          const state = url.searchParams.get('state') || ''; const saved = states.get(state); states.delete(state)
          const cookie = req.headers.cookie?.split(';').map(v => v.trim()).find(v => v.startsWith('postupish_gmail_state='))?.split('=')[1]
          if (!saved || saved.until < Date.now() || saved.origin !== origin || cookie !== state) return json(403, { error: 'Подключение устарело. Начни заново с сайта.' })
          res.setHeader('Set-Cookie', `postupish_gmail_state=; HttpOnly; SameSite=Lax; Path=${base}; Max-Age=0`)
          const config = await client(); const code = url.searchParams.get('code')
          if (!config || !code) { res.writeHead(302, { Location: '/app?gmail=cancelled' }); return res.end() }
          const response = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', body: new URLSearchParams({ ...config, code, redirect_uri: `${origin}${base}/callback`, grant_type: 'authorization_code' }), signal: AbortSignal.timeout(20000) })
          const data = await response.json()
          if (!response.ok || !data.refresh_token || !data.access_token) return json(502, { error: 'Google не выдал постоянный доступ. Повтори подключение.' })
          connection = { refresh_token: data.refresh_token, access_token: data.access_token, expires: Date.now() + Number(data.expires_in || 3600) * 1000 }; evidence = []; lastChecked = null; error = null; await persist(); void scan()
          res.writeHead(302, { Location: '/app?gmail=connected' }); return res.end()
        }
        if (url.pathname === `${base}/sync` && req.method === 'POST') { if (!connection) return json(409, { error: 'Gmail не подключён.' }); await scan(); return json(error ? 502 : 200, { lastChecked, evidence, error }) }
        if (url.pathname === `${base}/disconnect` && req.method === 'POST') {
          if (syncing) await syncing
          if (connection) {
            const response = await fetch('https://oauth2.googleapis.com/revoke', { method: 'POST', body: new URLSearchParams({ token: connection.refresh_token }), signal: AbortSignal.timeout(20000) })
            if (!response.ok) return json(502, { error: 'Google не подтвердил отзыв доступа. Повтори отключение.' })
          }
          connection = undefined; evidence = []; lastChecked = null; error = null; await unlink(resolve(folder, 'connection')).catch(() => {}); return json(200, { disconnected: true })
        }
        return json(404, { error: 'Неизвестный запрос.' })
      } catch { return json(500, { error: 'Не удалось выполнить запрос. Проверь настройки подключения.' }) }
    })
  } }
}
