import {NETWORKS,DEMO,inspect,config,fixture,showUnits,MAX} from './core.mjs'
async function main(){
 const [mode='risk',name='usdc',...args]=process.argv.slice(2)
 if(!['risk','over','clear','error','public'].includes(mode)||!Object.hasOwn(NETWORKS,name))throw Error()
 const net=NETWORKS[name],live=mode==='public'
 if(args.length!==0&&(!live||args.length!==5))throw Error()
 const [owner,spender,gas,reserve,cap]=args.length?args:[net.token,net.token,DEMO.gas,DEMO.reserve,DEMO.cap]
 const c=config(name,{owner,spender,gas,reserve,cap})
 const v=await inspect(c,undefined,live?undefined:fixture(c,mode))
 console.log(JSON.stringify({source:live?'Public RPC read':'Synthetic example',...net,owner:c.owner,spender:c.spender,
 limits:{gas,reserve,cap},block:v.height.toString(),hash:v.hash,blockUTC:new Date(Number(v.timestamp)*1000).toISOString(),
 nativeAmount:showUnits(v.gas,18),tokenAmount:showUnits(v.balance,6),
 allowance:v.allowed===MAX?'maximum':showUnits(v.allowed,6),alerts:v.alerts},null,2))
}
main().catch(e=>{console.error('UNKNOWN. No assessment.',/^(Stale|Wrong chain|Block changed|Public RPC|Unexpected token|Native and token)/.test(e.message)?e.message:'Verify public inputs and RPC.');process.exitCode=2})
