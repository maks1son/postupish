import type { Plugin } from 'vite'
import { createGmailService } from './gmail-service.ts'

export function gmailPlugin(): Plugin {
  return { name: 'local-gmail-sync', apply: 'serve', async configureServer(server) {
    const gmail = createGmailService(process.env.POSTUPISH_DATA_DIR)
    await gmail.start()
    server.httpServer?.once('close', () => gmail.stop())
    server.middlewares.use((req, res, next) => { void gmail.handle(req, res, next) })
  } }
}
