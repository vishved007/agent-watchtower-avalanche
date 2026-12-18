// All monetary values are bigint base units. No configuration accepts an RPC URL.
export const NETWORKS=Object.freeze({
usdc:Object.freeze({"id": 43114, "name": "Avalanche C-Chain", "asset": "USDC", "url": "https://api.avax.network/ext/bc/C/rpc", "token": "0xb97ef9ef8734c71904d8002f8b6bc66dd9c48a6e"}),
usdt:Object.freeze({"id": 43114, "name": "Avalanche C-Chain", "asset": "USDt", "url": "https://api.avax.network/ext/bc/C/rpc", "token": "0x9702230a8ea53601f5cd2dc00fdbc13d4df4a8c7"})
})
export const MAX = (1n << 256n) - 1n
export const DEMO = Object.freeze({ owner:'0x'+'1'.repeat(40), spender:'0x'+'2'.repeat(40),
  gas:'0.001', reserve:'100', cap:'50' })
const assert = (ok,msg='Invalid response. No assessment.') => { if (!ok) throw Error(msg) }
export function address(value) {
  assert(typeof value==='string' && value.length===42 && /^0x[a-fA-F0-9]{40}$/.test(value) &&
    !/^0x0+$/.test(value), 'Use one nonzero 0x public address per field.')
  return value.toLowerCase()
}
export function units(value,places) {
  assert(typeof value==='string' && value.length<=80 && /^(0|[1-9]\d*)(\.\d+)?$/.test(value),
    'Expected a nonnegative decimal.')
  const [major,minor=''] = value.split('.')
  assert(minor.length<=places, 'Too many fractional digits.')
  const v=BigInt(major+minor.padEnd(places,'0'))
  assert(v<=MAX, 'Out of range.')
  return v
}
export function showUnits(v,places) {
  const s=v.toString().padStart(places+1,'0')
  const frac=s.slice(-places).replace(/0+$/,'')
  return s.slice(0,-places)+(frac?'.'+frac:'')
}
export function config(name,raw) {
  assert(typeof name==='string' && Object.hasOwn(NETWORKS,name),'Unsupported network.')
  assert(raw && Object.keys(raw).length===5 && Object.keys(DEMO).every(k=>Object.hasOwn(raw,k)),
    'Unexpected configuration field.')
  return Object.freeze({net:NETWORKS[name],owner:address(raw.owner),spender:address(raw.spender),
    gas:units(raw.gas,18),reserve:units(raw.reserve,6),cap:units(raw.cap,6)})
}
const hex=n=>'0x'+n.toString(16)
const word=n=>n.toString(16).padStart(64,'0')
const quantity=s=>{
  assert(typeof s==='string' && /^0x(?:0|[1-9a-f][0-9a-f]{0,63})$/i.test(s))
  return BigInt(s)
}
const decode=s=>{
  assert(typeof s==='string' && /^0x[0-9a-f]{64}$/i.test(s))
  return BigInt(s)
}
const codes=c=>({
  balance:'0x70a08231'+word(BigInt(c.owner)),
  allowed:'0xdd62ed3e'+word(BigInt(c.owner))+word(BigInt(c.spender)),
  decimals:'0x313ce567'
})
export function decision(c,v) {
  for (const x of [v.gas,v.balance,v.allowed]) assert(typeof x==='bigint' && x>=0n && x<=MAX)
  const alerts=[]
  if (v.gas<c.gas) alerts.push('AVAX below reserve')
  if (v.balance<c.reserve) alerts.push(c.net.asset+' below reserve')
  if (v.allowed===MAX) alerts.push('Maximum approval for this spender')
  else if (v.allowed>c.cap) alerts.push('Allowance exceeds cap')
  return alerts
}
// Take just the three reads from WDK or a plain client. The provider never forwards caller data.
export function scopedProvider(c,block,query) {
  const selectors=codes(c)
  return Object.freeze({request:async({method,params=[]})=>{
    if (method==='eth_chainId' && params.length===0) return hex(c.net.id)
    if (method==='eth_getBalance' && params.length===2 && address(params[0])===c.owner) {
      const r=await query(method,[c.owner,block])
      quantity(r)
      return r
    }
    if (method==='eth_call' && params.length===2) {
      const tx=params[0]
      assert(typeof tx==='object' && tx && Object.keys(tx).every(k=>k==='to' || k==='data'))
      const data=tx.data?.toLowerCase()
      assert(address(tx.to)===c.net.token && [selectors.balance,selectors.allowed].includes(data),
        'Call outside read scope.')
      const r=await query(method,[{to:c.net.token,data},block])
      decode(r)
      return r
    }
    throw Error('Method outside read scope.')
  }})
}
export async function plainReader(c,provider) {
  const sel=codes(c)
  const call=data=>provider.request({method:'eth_call',params:[{to:c.net.token,data},'latest']})
  const gas=quantity(await provider.request({method:'eth_getBalance',params:[c.owner,'latest']}))
  return {gas,balance:decode(await call(sel.balance)),allowed:decode(await call(sel.allowed))}
}
function publicTransport(net) {
  assert(Object.values(NETWORKS).includes(net))
  let id=0
  return async (method,params)=>{
    assert(['eth_chainId','eth_getBlockByNumber','eth_getBalance','eth_call'].includes(method))
    const packet={jsonrpc:'2.0',id:++id,method,params}
    const r=await fetch(net.url,{method:'POST',headers:{'content-type':'application/json'},
      credentials:'omit',redirect:'error',cache:'no-store',referrerPolicy:'no-referrer',
      body:JSON.stringify(packet),signal:AbortSignal.timeout(16000)})
    assert(r.ok,'Public RPC unavailable.')
    const json=await r.json()
    assert(json && json.jsonrpc==='2.0' && json.id===packet.id && !json.error && json.result!=null)
    return json.result
  }
}
export async function inspect(c,reader=plainReader,query=publicTransport(c.net),now=()=>Date.now()) {
  assert(quantity(await query('eth_chainId',[]))===BigInt(c.net.id),'Wrong chain.')
  const head=await query('eth_getBlockByNumber',['latest',false])
  assert(head && typeof head.hash==='string' && /^0x[0-9a-f]{64}$/i.test(head.hash))
  const height=quantity(head.number), timestamp=quantity(head.timestamp)
  const checkTime=()=>{
    const age=BigInt(Math.floor(now()/1000))-timestamp
    assert(age>=-30n && age<=180n,'Stale block or clock skew.')
  }
  checkTime()
  const places=await query('eth_call',[{to:c.net.token,data:codes(c).decimals},head.number])
  assert(decode(places)===6n,'Unexpected token decimals.')
  const values=await reader(c,scopedProvider(c,head.number,query))
  const last=await query('eth_getBlockByNumber',[head.number,false])
  assert(last && last.hash===head.hash && last.number===head.number && last.timestamp===head.timestamp,
    'Block changed during read.')
  checkTime()
  return {height,hash:head.hash,timestamp,...values,alerts:decision(c,values)}
}
// Deterministic, synthetic responses. The only inputs are the local thresholds, network and addresses.
export function fixture(c,which='risk',now=Date.now()) {
  const h={hash:'0x'+'a'.repeat(64),number:'0x1234',timestamp:hex(Math.floor(now/1000))}
  const sel=codes(c)
  return async (method,params)=>{
    if(which==='error') throw Error('Simulated outage.')
    if(method==='eth_chainId') return hex(c.net.id)
    if(method==='eth_getBlockByNumber') return {...h}
    if(method==='eth_getBalance') return hex(units(which==='risk'?'0.0004':'0.03',18))
    if(method==='eth_call'){
      const data=params[0].data
      if(data===sel.decimals) return '0x'+word(6n)
      if(data===sel.balance) return '0x'+word(units(which==='risk'?'42.50':'250',6))
      if(data===sel.allowed) return '0x'+word(which==='risk'?MAX:which==='over'?units('50.000001',6):0n)
    }
    throw Error('No fixture match.')
  }
}
