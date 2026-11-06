import { createServer } from 'node:http'
import { createWebGateway } from './web-gateway.ts'
const required = (name:string) => {const value=process.env[name];if(!value)throw new Error(`Missing required configuration: ${name}`);return value}
const gateway=createWebGateway({origin:required('PUBLIC_API_ORIGIN'),appOrigin:required('APP_ORIGIN'),storageRoot:required('POSTUPISH_DATA_DIR'),client:{client_id:required('GOOGLE_CLIENT_ID'),client_secret:required('GOOGLE_CLIENT_SECRET')}})
await gateway.start()
const server=createServer((req,res)=>{void gateway.handle(req,res).catch(()=>{if(!res.headersSent)res.writeHead(500,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify({error:'Не удалось выполнить запрос. Повтори позже.'}))})})
server.listen(Number(process.env.PORT||8080),'0.0.0.0',()=>console.log('Postupish web API ready'))
const stop=()=>{gateway.stop();server.close(()=>process.exit(0));setTimeout(()=>process.exit(0),5000).unref()}
process.once('SIGTERM',stop);process.once('SIGINT',stop)
