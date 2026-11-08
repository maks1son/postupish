import type { IncomingMessage, ServerResponse } from 'node:http'
import { randomBytes, createCipheriv, createDecipheriv } from 'node:crypto'
import { mkdir, readFile, writeFile, unlink, rename } from 'node:fs/promises'
import { resolve } from 'node:path'
import type { GmailMessage } from './hse-mail'
import { recognizeOlympiadMail, type OlympiadEvidence } from './olympiad-mail.ts'
import { TRACKING_SEASON, isTrackingEvidence, providerForEvidence, trackingProviders } from '../src/components/product/tracking-providers.ts'

type Client = { client_id: string; client_secret: string }
type Connection = { refresh_token: string; access_token: string; expires: number }
const base = '/api/gmail'
const origins = new Set(['http://127.0.0.1:5173', 'http://localhost:5173'])
type ServiceOptions = { origin?: string; client?: Client; connected?: (req: IncomingMessage, res: ServerResponse) => void | Promise<void>; cancelled?: (res: ServerResponse) => void }
export function createGmailService(storageRoot = resolve('.local'), options: ServiceOptions = {}) {
  const folder = resolve(storageRoot, 'gmail')
  let connection: Connection | undefined
  let evidence: OlympiadEvidence[] = []
  let lastChecked: string | null = null
  let error: string | null = null
  let syncing: Promise<void> | undefined
  let changingConnection = false
  let timer: ReturnType<typeof setInterval> | undefined
  const states = new Map<string, { origin: string; until: number }>()
  async function client(): Promise<Client | null> {
    if (options.client) return options.client
    try {
      const raw = JSON.parse(await readFile(resolve(storageRoot, 'gmail-client.json'), 'utf8'))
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
  async function persist(nextConnection = connection, nextEvidence = evidence, nextChecked = lastChecked) {
    const key = await encryptionKey(); const iv = randomBytes(12); const cipher = createCipheriv('aes-256-gcm', key, iv)
    const encrypted = Buffer.concat([cipher.update(JSON.stringify({ connection: nextConnection, evidence: nextEvidence, lastChecked: nextChecked })), cipher.final()])
    const temporary = resolve(folder, 'connection.tmp')
    await writeFile(temporary, Buffer.concat([iv, cipher.getAuthTag(), encrypted]), { mode: 0o600 })
    await rename(temporary, resolve(folder, 'connection'))
  }
  async function restore() {
    try {
      const bytes = await readFile(resolve(folder, 'connection')); const key = await encryptionKey()
      const decipher = createDecipheriv('aes-256-gcm', key, bytes.subarray(0, 12)); decipher.setAuthTag(bytes.subarray(12, 28))
      const data = JSON.parse(Buffer.concat([decipher.update(bytes.subarray(28)), decipher.final()]).toString())
      const stored = data.connection
      if (!stored || typeof stored.refresh_token !== 'string' || !stored.refresh_token || typeof stored.access_token !== 'string' || !Number.isFinite(stored.expires)) throw new Error('Invalid connection')
      connection = stored
      evidence = Array.isArray(data.evidence) ? data.evidence.filter(isTrackingEvidence) : []
      lastChecked = typeof data.lastChecked === 'string' && Number.isFinite(Date.parse(data.lastChecked)) ? data.lastChecked : null
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code !== 'ENOENT') error = 'Не удалось прочитать сохранённое подключение. Подключи Gmail заново.'
    }
  }
  let refreshing: Promise<string> | undefined
  async function refreshToken() {
    if (!connection) throw new Error('Подключи Gmail заново.')
    if (connection.expires > Date.now() + 60000) return connection.access_token
    const config = await client(); if (!config) throw new Error('Не настроен OAuth-клиент Google.')
    const response = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', body: new URLSearchParams({ ...config, grant_type: 'refresh_token', refresh_token: connection.refresh_token }), signal: AbortSignal.timeout(20000) })
    const data = await response.json()
    if (!response.ok || !data.access_token) throw new Error('Google отклонил подключение. Отключи Gmail и подключи снова.')
    connection.access_token = data.access_token; connection.expires = Date.now() + Number(data.expires_in || 3600) * 1000
    return connection.access_token
  }
  async function token() {
    if (refreshing) return refreshing
    refreshing = refreshToken()
    try { return await refreshing } finally { refreshing = undefined }
  }
  async function api(path: string) {
    const response = await fetch(`https://gmail.googleapis.com/gmail/v1/users/me/${path}`, { headers: { Authorization: `Bearer ${await token()}` }, signal: AbortSignal.timeout(20000) })
    if (!response.ok) throw new Error('Не удалось проверить Gmail. Повторим позже.')
    return response.json()
  }
  async function scan() {
    if (changingConnection || !connection) return
    if (syncing) return syncing
    syncing = (async () => {
      try {
        const found = new Map<string, OlympiadEvidence>()
        const queries = new Set(trackingProviders.map(provider => provider.query))
        for (const query of queries) {
          let page: string | undefined
          for (let batch = 0; batch < 5; batch++) {
            const params = new URLSearchParams({ q: `${query} after:${TRACKING_SEASON.slice(0, 4)}/08/01 before:${TRACKING_SEASON.slice(5)}/08/01 -in:spam -in:trash`, maxResults: '100', ...(page ? { pageToken: page } : {}) })
            const list = await api(`messages?${params}`)
            const messages = (list.messages || []) as { id: string }[]
            for (let offset = 0; offset < messages.length; offset += 8) {
              const events = await Promise.all(messages.slice(offset, offset + 8).map(async message => {
                const full = await api(`messages/${encodeURIComponent(message.id)}?format=full`) as GmailMessage
                return recognizeOlympiadMail(full, TRACKING_SEASON)
              }))
              for (const event of events) if (event) found.set(`${event.opportunityId}:${event.messageId}`, event)
            }
            page = list.nextPageToken; if (!page) break
          }
          if (page) throw new Error(`Слишком много писем по одному источнику. Проверка не завершена, предыдущие подтверждения сохранены.`)
        }
        const nextEvidence = [...found.values()].sort((a, b) => a.receivedAt.localeCompare(b.receivedAt))
        const checked = new Date().toISOString()
        try { await persist(connection, nextEvidence, checked) }
        catch { throw new Error('Не удалось сохранить проверку. Предыдущие подтверждения сохранены; повторим позже.') }
        evidence = nextEvidence; lastChecked = checked; error = null
      } catch (e) { error = e instanceof Error ? e.message : 'Ошибка проверки Gmail.' }
      finally { syncing = undefined }
    })()
    return syncing
  }
  return { async start(autoSync = true) {
    await restore()
    if (autoSync && connection) void scan()
    if (autoSync) timer = setInterval(() => { if (connection) void scan() }, 5 * 60000); timer?.unref()
  }, stop() { if (timer) clearInterval(timer) },
  async handle(req: IncomingMessage, res: ServerResponse, next: () => void) {
      if (!req.url?.startsWith(`${base}/`)) return next()
      const json = (status: number, data: unknown) => { res.statusCode = status; res.setHeader('Content-Type', 'application/json; charset=utf-8'); res.setHeader('Cache-Control', 'no-store'); res.end(JSON.stringify(data)) }
      const origin = options.origin || `http://${req.headers.host}`
      if (options.origin ? req.headers.host !== new URL(options.origin).host : !origins.has(origin)) return json(403, { error: 'Недопустимый адрес.' })
      const url = new URL(req.url, origin)
      // Reject cross-origin requests (including cross-origin top-level navigation to connect).
      if (url.pathname !== `${base}/callback` && ((req.headers.origin && req.headers.origin !== origin) || (req.headers['sec-fetch-site'] && !['same-origin', 'none'].includes(String(req.headers['sec-fetch-site']))))) return json(403, { error: 'Запрос должен исходить с сайта.' })
      try {
        if (url.pathname === `${base}/status` && req.method === 'GET') return json(200, { configured: !!await client(), connected: !!connection, lastChecked, error, evidence, providers: trackingProviders.map(p => ({ id: p.id, name: p.name, confirmations: evidence.filter(e => providerForEvidence(e)?.id === p.id).length })), syncing: !!syncing })
        if (url.pathname === `${base}/connect` && req.method === 'GET') {
          const config = await client(); if (!config) return json(503, { error: 'Нужен .local/gmail-client.json. Инструкция: GMAIL_SETUP.md' })
          const state = randomBytes(32).toString('hex'); const now = Date.now(); for (const [key, value] of states) if (value.until < now) states.delete(key)
          states.set(state, { origin, until: now + 10 * 60000 })
          res.setHeader('Set-Cookie', `postupish_gmail_state=${state}; HttpOnly; SameSite=Lax; Path=${base}; Max-Age=600${options.origin ? '; Secure' : ''}`)
          const params = new URLSearchParams({ client_id: config.client_id, redirect_uri: `${origin}${base}/callback`, response_type: 'code', scope: 'https://www.googleapis.com/auth/gmail.readonly', access_type: 'offline', prompt: 'consent', state })
          res.writeHead(302, { Location: `https://accounts.google.com/o/oauth2/v2/auth?${params}` }); return res.end()
        }
        if (url.pathname === `${base}/callback` && req.method === 'GET') {
          const state = url.searchParams.get('state') || ''; const saved = states.get(state); states.delete(state)
          const cookie = req.headers.cookie?.split(';').map(v => v.trim()).find(v => v.startsWith('postupish_gmail_state='))?.split('=')[1]
          if (!saved || saved.until < Date.now() || saved.origin !== origin || cookie !== state) return json(403, { error: 'Подключение устарело. Начни заново с сайта.' })
          res.setHeader('Set-Cookie', `postupish_gmail_state=; HttpOnly; SameSite=Lax; Path=${base}; Max-Age=0${options.origin ? '; Secure' : ''}`)
          const config = await client(); const code = url.searchParams.get('code')
          if (!config || !code) {
            if (options.cancelled) return options.cancelled(res)
            res.writeHead(302, { Location: '/app?gmail=cancelled' }); return res.end()
          }
          if (changingConnection) return json(409, { error: 'Подключение уже обновляется. Повтори позже.' })
          changingConnection = true
          try {
          if (syncing) await syncing
          const response = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', body: new URLSearchParams({ ...config, code, redirect_uri: `${origin}${base}/callback`, grant_type: 'authorization_code' }), signal: AbortSignal.timeout(20000) })
          const data = await response.json()
          if (!response.ok || !data.refresh_token || !data.access_token) return json(502, { error: 'Google не выдал постоянный доступ. Повтори подключение.' })
          const nextConnection = { refresh_token: data.refresh_token, access_token: data.access_token, expires: Date.now() + Number(data.expires_in || 3600) * 1000 }
          await persist(nextConnection, [], null)
          connection = nextConnection; evidence = []; lastChecked = null; error = null
          if (options.connected) return await options.connected(req, res)
          res.writeHead(302, { Location: '/app?gmail=connected' }); return res.end()
          } finally { changingConnection = false; if (connection) void scan() }
        }
        if (url.pathname === `${base}/sync` && req.method === 'POST') { if (!connection || changingConnection) return json(409, { error: 'Подключение Gmail недоступно или обновляется.' }); await scan(); return json(error ? 502 : 200, { lastChecked, evidence, error }) }
        if (url.pathname === `${base}/disconnect` && req.method === 'POST') {
          if (changingConnection) return json(409, { error: 'Подключение уже обновляется.' })
          changingConnection = true
          try {
          if (syncing) await syncing
          if (connection) {
            const response = await fetch('https://oauth2.googleapis.com/revoke', { method: 'POST', body: new URLSearchParams({ token: connection.refresh_token }), signal: AbortSignal.timeout(20000) })
            if (!response.ok) return json(502, { error: 'Google не подтвердил отзыв доступа. Повтори отключение.' })
          }
          await unlink(resolve(folder, 'connection')).catch(e => { if (e.code !== 'ENOENT') throw e })
          connection = undefined; evidence = []; lastChecked = null; error = null; return json(200, { disconnected: true })
          } finally { changingConnection = false }
        }
        return json(404, { error: 'Неизвестный запрос.' })
      } catch { return json(500, { error: 'Не удалось выполнить запрос. Проверь настройки подключения.' }) }
  } }
}
