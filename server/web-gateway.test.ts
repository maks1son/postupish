import test, { type TestContext } from 'node:test'
import assert from 'node:assert/strict'
import { createServer, request } from 'node:http'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createWebGateway } from './web-gateway.ts'
const origin='https://api.example.test', appOrigin='https://shchmirv.gitverse.site'
async function fixture(t:TestContext) {
 const root=await mkdtemp(join(tmpdir(),'postupish-web-test-'))
 const gateway=createWebGateway({origin,appOrigin,storageRoot:root,client:{client_id:'fixture',client_secret:'fixture-secret'}})
 await gateway.start()
 const server=createServer((req,res)=>void gateway.handle(req,res).catch(()=>{res.statusCode=500;res.end()}))
 await new Promise<void>(resolve=>server.listen(0,'127.0.0.1',resolve))
 t.after(async()=>{gateway.stop();await new Promise<void>(resolve=>server.close(()=>resolve()));await rm(root,{recursive:true,force:true})})
 const port=(server.address() as {port:number}).port
 const call=(path:string,method='GET',headers:Record<string,string>={})=>new Promise<{status:number;text:string;headers:any}>((resolve,reject)=>{const req=request({host:'127.0.0.1',port,path,method,headers:{Host:'api.example.test',...headers}},res=>{let text='';res.on('data',chunk=>text+=chunk);res.on('end',()=>resolve({status:res.statusCode!,text,headers:res.headers}))});req.on('error',reject);req.end()})
 return {call}
}
test('public status never returns another visitor connection, cookies cannot replace cross-site bearer auth',async t=>{
 const {call}=await fixture(t)
 t.mock.method(globalThis,'fetch',async(input:string|URL)=>new Response(JSON.stringify(String(input).includes('/token')?{access_token:'access',refresh_token:'refresh',expires_in:3600}:{messages:[]}),{status:200}))
 const a=await call('/api/gmail/connect?nonce='+'a'.repeat(64)),b=await call('/api/gmail/connect?nonce='+'b'.repeat(64))
 assert.equal(a.status,302);assert.equal(b.status,302)
 const cookiesA=a.headers['set-cookie'].map((s:string)=>s.split(';')[0]).join('; ')
 const cookiesB=b.headers['set-cookie'].map((s:string)=>s.split(';')[0]).join('; ')
 const state=new URL(a.headers.location).searchParams.get('state')
 const done=await call('/api/gmail/callback?state='+state+'&code=fixture','GET',{Cookie:cookiesA})
 assert.equal(done.status,200);assert.match(done.text,/postupish:gmail-connected/);assert.match(done.text,/https:\/\/shchmirv.gitverse.site/)
 assert.equal(done.headers['cache-control'],'no-store');assert.doesNotMatch(done.text,/fixture-secret|refresh_token|access_token/)
 const token=cookiesA.match(/__Secure-postupish_session=([a-f0-9]+)/)![1]
 const own=await call('/api/gmail/status','GET',{Origin:appOrigin,Authorization:'Bearer '+token})
 assert.equal(JSON.parse(own.text).connected,true);assert.equal(own.headers['access-control-allow-origin'],appOrigin)
 assert.equal(JSON.parse((await call('/api/gmail/status','GET',{Cookie:cookiesB})).text).connected,false)
 assert.equal(JSON.parse((await call('/api/gmail/status')).text).connected,false)
 assert.equal((await call('/api/gmail/status','GET',{Origin:appOrigin,Cookie:cookiesA})).status,401)
 assert.equal((await call('/api/gmail/status','GET',{Origin:'https://evil.example',Authorization:'Bearer '+token})).status,403)
 assert.equal((await call('/api/gmail/disconnect','POST',{Origin:appOrigin,Authorization:'Bearer '+token})).status,200)
 assert.equal(JSON.parse((await call('/api/gmail/status','GET',{Origin:appOrigin,Authorization:'Bearer '+token})).text).connected,false)
})
test('public endpoints enforce host, session and configured CORS origin',async t=>{
 const {call}=await fixture(t)
 assert.equal((await call('/api/gmail/sync','POST')).status,401)
 assert.equal((await call('/api/gmail/status','GET',{Host:'evil.example'})).status,403)
 assert.equal((await call('/api/gmail/status','OPTIONS',{Origin:'https://evil.example'})).status,403)
 assert.equal((await call('/api/gmail/status','OPTIONS',{Origin:appOrigin})).status,204)
 assert.equal((await call('/api/gmail/connect')).status,400)
 assert.equal((await call('/.local/gmail/connection')).status,404)
})
test('abandoned OAuth attempts have a bounded connection rate',async t=>{
 const {call}=await fixture(t)
 for(let i=0;i<5;i++)assert.equal((await call('/api/gmail/connect?nonce='+'a'.repeat(64))).status,302)
 assert.equal((await call('/api/gmail/connect?nonce='+'a'.repeat(64))).status,429)
})
test('Railway health probe can check readiness but cannot bypass Gmail host validation',async t=>{
 const {call}=await fixture(t)
 const probe={Host:'healthcheck.railway.app'}
 const response=await call('/healthz','GET',probe)
 assert.equal(response.status,200);assert.deepEqual(JSON.parse(response.text),{ok:true})
 assert.equal((await call('/api/gmail/status','GET',probe)).status,403)
 assert.equal((await call('/api/gmail/connect?nonce='+'a'.repeat(64),'GET',probe)).status,403)
 assert.equal((await call('/healthz','GET',{...probe,Origin:'https://evil.example'})).status,403)
 assert.equal((await call('/healthz','POST',probe)).status,403)
 assert.equal((await call('/healthz','GET',{Host:'evil.example'})).status,403)
})
test('cancelled OAuth stays disconnected and does not redirect to an absent API-domain app',async t=>{
 const {call}=await fixture(t)
 const start=await call('/api/gmail/connect?nonce='+'c'.repeat(64))
 const cookies=start.headers['set-cookie'].map((s:string)=>s.split(';')[0]).join('; ')
 const state=new URL(start.headers.location).searchParams.get('state')
 const cancelled=await call('/api/gmail/callback?state='+state+'&error=access_denied','GET',{Cookie:cookies})
 assert.equal(cancelled.status,200);assert.match(cancelled.text,/Подключение отменено/)
 assert.equal(cancelled.headers.location,undefined);assert.doesNotMatch(cancelled.text,/postupish:gmail-connected/)
 assert.equal(JSON.parse((await call('/api/gmail/status','GET',{Cookie:cookies})).text).connected,false)
 assert.equal((await call('/api/gmail/callback?state='+state+'&code=fixture','GET',{Cookie:cookies})).status,403)
})
