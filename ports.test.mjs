import test from 'node:test'
import a from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {NETWORKS,DEMO,config,inspect,fixture,decision,MAX,units,showUnits,scopedProvider} from './core.mjs'
const arc=NETWORKS.usdc.id===5042002, c=config('usdc',DEMO)
const simulated=(cfg=c,kind='risk')=>inspect(cfg,undefined,fixture(cfg,kind))
test('public IDs and exact config only',()=>{
 for(const bad of ['',DEMO.owner+'\n','0x'+'1'.repeat(64),'0x'+'0'.repeat(40)])a.throws(()=>config('usdc',{...DEMO,owner:bad}))
 a.throws(()=>config('usdc',{...DEMO,url:'test'}))
 a.throws(()=>config('constructor',DEMO))
})
test('decimal arithmetic',()=>{
 a.equal(units('0.000001',6),1n);a.equal(units(showUnits(MAX,6),6),MAX)
 for(const s of ['1e4','-1','0.0000001'])a.throws(()=>units(s,6))
})
for(const k of Object.keys(NETWORKS))test(k+' four scenarios',async()=>{
 const cfg=config(k,DEMO)
 const v=await simulated(cfg);a.equal(v.allowed,MAX);a.equal(v.alerts.length,arc?2:3)
 a.deepEqual((await simulated(cfg,'clear')).alerts,[])
 a.deepEqual((await simulated(cfg,'over')).alerts,['Allowance exceeds cap'])
 await a.rejects(()=>simulated(cfg,'error'))
})
test('boundary and accounting',()=>{
 const gas=arc?c.reserve*10n**12n+c.gas:c.gas
 const value={gas,balance:arc?gas/10n**12n:c.reserve,allowed:c.cap}
 a.deepEqual(decision(c,value),[])
 a.equal(decision(c,{...value,gas:gas-1n,balance:arc?(gas-1n)/10n**12n:c.reserve,allowed:c.cap+1n}).length,2)
 if(arc)a.throws(()=>decision(c,{...value,balance:1n}))
 else a.equal(decision(c,{...value,balance:c.reserve-1n}).length,1)
})
test('wrong network halts',async()=>{
 let n=0;await a.rejects(()=>inspect(c,undefined,async()=>{n++;return '0x1'}));a.equal(n,1)
})
test('stale and future',async()=>{
 const now=Date.now()
 for(const delta of [-181000,31000])await a.rejects(()=>inspect(c,undefined,fixture(c,'risk',now+delta),()=>now))
})
test('reject malformed ABI and wrong decimals',async()=>{
 const f=fixture(c)
 for(const bad of ['0x1','0x'+'0'.repeat(64)])await a.rejects(()=>inspect(c,undefined,(m,p)=>m==='eth_call'?bad:f(m,p)))
})
test('reorg',async()=>{
 const f=fixture(c)
 await a.rejects(()=>inspect(c,undefined,async(m,p)=>{
  let v=await f(m,p);if(m==='eth_getBlockByNumber'&&p[0]!=='latest')v.hash='0x'+'c'.repeat(64);return v
 }),/changed/)
})
test('reject arbitrary writes and approval',async()=>{
 let n=0;const g=scopedProvider(c,'0x1',async()=>n++)
 for(const method of ['personal_sign','eth_sendTransaction','eth_sendRawTransaction','eth_accounts'])await a.rejects(()=>g.request({method}))
 await a.rejects(()=>g.request({method:'eth_call',params:[{to:c.net.token,data:'0x095ea7b3'},'latest']}));a.equal(n,0)
})
test('RPC constraints',async t=>{
 const f=fixture(c),s=[]
 t.mock.method(globalThis,'fetch',async(url,opt)=>{
  a.equal(url,c.net.url);a.equal(opt.credentials,'omit');a.equal(opt.redirect,'error')
  const {id,params,method}=JSON.parse(opt.body)
  if(method==='eth_call'||method==='eth_getBalance')a.equal(params[1],'0x1234')
  s.push(method);return {ok:true,json:async()=>({jsonrpc:'2.0',id,result:await f(method,params)})}
 })
 await inspect(c)
 a.deepEqual(s,['eth_chainId','eth_getBlockByNumber','eth_call','eth_getBalance','eth_call','eth_call','eth_getBlockByNumber'])
})
test('invalid RPC envelope',async t=>{
 t.mock.method(globalThis,'fetch',async()=>({ok:true,json:async()=>({id:2,jsonrpc:'2.0',result:'0x1'})}))
 await a.rejects(()=>inspect(c),/Invalid response/)
})
test('CSP hash and fixed endpoint',()=>{
 const html=readFileSync(new URL('web/index.html',import.meta.url),'utf8')
 const hash=createHash('sha256').update(html.split('<script>')[1].split('</script>')[0]).digest('base64')
 a.ok(html.includes("sha256-"+hash));a.ok(html.includes('connect-src '+c.net.url+';'))
 a.doesNotMatch(html,/window\.ethereum|eth_send|eth_sign|localStorage|privateKey|innerHTML/)
})
