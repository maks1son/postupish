import { createHash, randomBytes } from 'node:crypto'
import { mkdir, readdir, readFile, writeFile, rm, rename } from 'node:fs/promises'
import { resolve } from 'node:path'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { createGmailService } from './gmail-service.ts'

type Configuration = { origin: string; appOrigin: string; storageRoot: string; client: { client_id: string; client_secret: string }; maxSessions?: number }
type Session = { expires: number; nonce: string; service: ReturnType<typeof createGmailService> }
const cookieName = '__Secure-postupish_session'
const hash = (token: string) => createHash('sha256').update(token).digest('hex')
const cookie = (req: IncomingMessage) => req.headers.cookie?.split(';').map(s => s.trim()).find(s => s.startsWith(cookieName + '='))?.slice(cookieName.length + 1)
export function createWebGateway(config: Configuration) {
  for (const value of [config.origin, config.appOrigin]) if (new URL(value).origin !== value || !value.startsWith('https://')) throw new Error('Public origins must be exact HTTPS origins')
  const sessions = new Map<string, Session>()
  const root = resolve(config.storageRoot, 'web-sessions')
  const attempts = new Map<string, { count:number; until:number }>()
  async function saveMeta(id:string, expires:number, nonce:string) {
    const file=resolve(root,id,'session.json');await writeFile(file+'.tmp',JSON.stringify({expires,nonce}),{mode:0o600});await rename(file+'.tmp',file)
  }
  let cleanup: ReturnType<typeof setInterval> | undefined
  const send = (res: ServerResponse, status: number, data: unknown) => { res.writeHead(status, { 'Content-Type':'application/json; charset=utf-8', 'Cache-Control':'no-store' }); res.end(JSON.stringify(data)) }
  function open(id: string, expires: number, nonce: string): Session {
    const folder = resolve(root, id)
    const service = createGmailService(folder, { origin: config.origin, client: config.client, cancelled(res) {
      res.writeHead(200, { 'Content-Type':'text/html; charset=utf-8', 'Cache-Control':'no-store', 'Content-Security-Policy':"default-src 'none'; frame-ancestors 'none'" })
      res.end('<!doctype html><meta charset="utf-8"><title>Подключение отменено</title><p>Gmail не подключён. Закрой это окно и вернись на сайт.</p>')
    }, async connected(req, res) {
      const token = cookie(req)
      if (!token || hash(token) !== id || expires <= Date.now()) return send(res, 403, { error:'Сессия истекла. Начни подключение заново.' })
      const session=sessions.get(id);if(!session)return send(res,401,{error:'Сессия истекла.'})
      const extended=Date.now()+30*86400000;await saveMeta(id,extended,nonce);session.expires=extended
      const scriptNonce = randomBytes(16).toString('hex')
      // The token never appears in a URL or a log. Only the initiating site's window can receive it.
      const payload = JSON.stringify({ type:'postupish:gmail-connected', nonce, token }).replace(/</g, '\\u003c')
      res.writeHead(200, { 'Content-Type':'text/html; charset=utf-8', 'Cache-Control':'no-store', 'Referrer-Policy':'no-referrer', 'Content-Security-Policy':`default-src 'none'; script-src 'nonce-${scriptNonce}'; frame-ancestors 'none'` })
      res.end(`<!doctype html><meta charset="utf-8"><title>Gmail подключён</title><p>Gmail подключён. Это окно можно закрыть.</p><script nonce="${scriptNonce}">if(window.opener){window.opener.postMessage(${payload},${JSON.stringify(config.appOrigin)});window.close()}</script>`)
    } })
    return { expires, nonce, service }
  }
  async function expire() {
    for (const [ip, attempt] of attempts) if(attempt.until<=Date.now())attempts.delete(ip)
    for (const [id, entry] of sessions) if (entry.expires <= Date.now()) {
      entry.service.stop(); sessions.delete(id)
      // Stop access immediately. Data cleanup waits until in-flight requests have settled on next startup.
    }
  }
  return {
    async start() {
      await mkdir(root, { recursive:true, mode:0o700 })
      for (const id of await readdir(root)) {
        if (!/^[a-f0-9]{64}$/.test(id)) continue
        try {
          const meta = JSON.parse(await readFile(resolve(root,id,'session.json'),'utf8'))
          if (!Number.isFinite(meta.expires) || meta.expires <= Date.now() || !/^[a-f0-9]{64}$/.test(meta.nonce)) { await rm(resolve(root,id),{recursive:true,force:true}); continue }
          const entry = open(id,meta.expires,meta.nonce); sessions.set(id,entry); await entry.service.start()
        } catch { /* Corrupt sessions remain inaccessible; never substitute another user's state. */ }
      }
      cleanup=setInterval(()=>void expire(),60000);cleanup.unref()
    },
    stop() { if(cleanup)clearInterval(cleanup); for(const session of sessions.values())session.service.stop() },
    async handle(req: IncomingMessage, res: ServerResponse) {
      res.setHeader('Cache-Control','no-store'); res.setHeader('X-Content-Type-Options','nosniff'); res.setHeader('Referrer-Policy','no-referrer')
      // Railway probes a dedicated host. Exempt only this non-personal readiness response,
      // never Gmail routes, OAuth callbacks, or browser-origin requests.
      if (req.method === 'GET' && req.url === '/healthz' && req.headers.host === 'healthcheck.railway.app' && !req.headers.origin) return send(res,200,{ok:true})
      if (req.headers.host !== new URL(config.origin).host) return send(res,403,{error:'Недопустимый адрес.'})
      const origin = req.headers.origin
      if (origin && origin !== config.appOrigin && origin !== config.origin) return send(res,403,{error:'Недопустимый источник запроса.'})
      if (origin) { res.setHeader('Access-Control-Allow-Origin',origin);res.setHeader('Vary','Origin') }
      if(req.method==='OPTIONS') {res.setHeader('Access-Control-Allow-Methods','GET, POST, OPTIONS');res.setHeader('Access-Control-Allow-Headers','Authorization, Content-Type');res.writeHead(204);res.end();return}
      const url=new URL(req.url || '/',config.origin)
      if(url.pathname==='/healthz')return send(res,200,{ok:true})
      if (!url.pathname.startsWith('/api/gmail/')) return send(res,404,{error:'Не найдено.'})
      let token = req.headers.authorization?.match(/^Bearer ([a-f0-9]{64})$/)?.[1] || cookie(req)
      let id = token && /^[a-f0-9]{64}$/.test(token) ? hash(token) : undefined
      let entry = id ? sessions.get(id) : undefined
      if (entry && entry.expires<=Date.now()) { entry.service.stop();sessions.delete(id!);entry=undefined }
      if(url.pathname==='/api/gmail/connect' && req.method==='GET') {
        const nonce=url.searchParams.get('nonce') || ''
        if (!/^[a-f0-9]{64}$/.test(nonce))return send(res,400,{error:'Открой подключение с сайта.'})
        await expire()
        const ip=req.socket.remoteAddress || 'unknown';const attempt=attempts.get(ip) || {count:0,until:Date.now()+600000}
        if(attempt.count>=5)return send(res,429,{error:'Слишком много попыток подключения. Повтори через 10 минут.'})
        attempt.count++;attempts.set(ip,attempt)
        if(sessions.size >= (config.maxSessions || 100))return send(res,503,{error:'Сервис занят. Попробуй позже.'})
        // Every new OAuth flow gets an independent workspace; existing sessions are never reassigned.
        token=randomBytes(32).toString('hex');id=hash(token)
        const expires=Date.now()+600000
        await mkdir(resolve(root,id),{recursive:true,mode:0o700})
        await saveMeta(id,expires,nonce)
        entry=open(id,expires,nonce);sessions.set(id,entry);await entry.service.start()
        // Keep both the gateway session and the OAuth state cookie set by the inner service.
        const setHeader = res.setHeader.bind(res)
        res.setHeader = ((name: string, value: string | number | readonly string[]) => {
          if(name.toLowerCase()==='set-cookie')return setHeader(name,[`${cookieName}=${token}; HttpOnly; Secure; SameSite=Lax; Path=/api/gmail; Max-Age=2592000`,...(Array.isArray(value)?value:[String(value)])])
          return setHeader(name,value)
        }) as typeof res.setHeader
      }
      if(!entry) {
        if(url.pathname==='/api/gmail/status' && req.method==='GET')return send(res,200,{configured:true,connected:false,lastChecked:null,error:null,evidence:[],syncing:false})
        return send(res,401,{error:'Подключи Gmail на этом устройстве.'})
      }
      // Cross-origin calls are authenticated by the bearer token, not by ambient cookies.
      if(origin===config.appOrigin && origin!==config.origin && !req.headers.authorization)return send(res,401,{error:'Требуется сессия.'})
      if(url.pathname==='/api/gmail/disconnect' && req.method==='POST')res.once('finish',()=>{
        if(res.statusCode===200){entry!.service.stop();sessions.delete(id!);void rm(resolve(root,id!),{recursive:true,force:true}).catch(()=>{/* Access is revoked; expired data is cleaned up at startup. */})}
      })
      // The gateway already checked CORS + authentication; the inner service sees its own origin.
      if(origin===config.appOrigin)req.headers.origin=config.origin
      if(url.pathname!=='/api/gmail/callback')req.headers['sec-fetch-site']='same-origin'
      await entry.service.handle(req,res,()=>send(res,404,{error:'Не найдено.'}))
    },
  }
}
