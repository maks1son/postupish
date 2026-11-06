import { createServer } from 'node:http'
import { readFile, realpath, stat } from 'node:fs/promises'
import { resolve, extname, sep } from 'node:path'
import { createGmailService } from './gmail-service.ts'

const port = Number(process.env.PORT || 5173)
const root = await realpath(process.env.POSTUPISH_STATIC_DIR || 'dist')
const gmail = createGmailService(process.env.POSTUPISH_DATA_DIR)
const mime: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.avif': 'image/avif', '.woff': 'font/woff', '.woff2': 'font/woff2', '.ico': 'image/x-icon', '.pdf': 'application/pdf' }
const server = createServer((req, res) => {
  const sendError = (status: number) => { res.writeHead(status, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(status === 404 ? 'Not found' : 'Request rejected') }
  if (![ `127.0.0.1:${port}`, `localhost:${port}` ].includes(req.headers.host || '')) return sendError(403)
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('Referrer-Policy', 'same-origin')
  const serve = async () => {
    if (!['GET', 'HEAD'].includes(req.method || '')) return sendError(405)
    try {
      const path = decodeURIComponent(new URL(req.url || '/', `http://127.0.0.1:${port}`).pathname)
      if (path.includes('\0') || path.includes('\\') || path.split('/').some(part => part.startsWith('.'))) return sendError(404)
      const candidate = resolve(root, '.' + (path === '/' || path === '/app' || path === '/app/' ? '/index.html' : path))
      const file = await realpath(candidate)
      if (!file.startsWith(root + sep) || !(await stat(file)).isFile()) return sendError(404)
      const type = mime[extname(file)]
      if (!type) return sendError(404)
      const contents = await readFile(file)
      res.writeHead(200, { 'Content-Type': type, 'Content-Length': contents.length, 'Cache-Control': path.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache' })
      res.end(req.method === 'HEAD' ? undefined : contents)
    } catch { sendError(404) }
  }
  void gmail.handle(req, res, () => { void serve() }).catch(() => { if (!res.headersSent) sendError(500); else res.end() })
})
// Bind before restoring: a failed startup must never start another mail scanner.
await new Promise<void>((resolve, reject) => { server.once('error', reject); server.listen(port, '127.0.0.1', resolve) })
await gmail.start(process.env.POSTUPISH_PROBE !== '1')
console.log(`Postupish local service listening on 127.0.0.1:${port}`)
const shutdown = () => { gmail.stop(); server.close(() => process.exit(0)); setTimeout(() => process.exit(0), 3000).unref() }
process.once('SIGTERM', shutdown); process.once('SIGINT', shutdown)
