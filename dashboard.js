const $=x=>document.getElementById(x)
let epoch=0, timer=null, expires=null, active=false
const fields=['chain','mode','owner','spender','gas','reserve','cap']
function display(values,notes,tone,detail) {
  for (const [i,k] of ['eth','asset','approved'].entries()) $(k).textContent=values?.[i]??'—'
  $('result').dataset.tone=tone
  $('status').textContent=tone==='risk'?notes.length+' alerts':tone==='ok'?'Within limits':tone==='error'?'Unknown':tone==='pending'?'Reading…':'Ready'
  $('notes').replaceChildren()
  for (const note of notes) {
    const li=document.createElement('li')
    li.textContent=note
    $('notes').append(li)
  }
  $('detail').textContent=detail
}
function stop() {
  epoch++
  clearTimeout(timer);clearTimeout(expires)
  active=false
  $('run').disabled=false
  $('watch').textContent='Watch every 2 min'
}
function reset(){
  stop()
  const live=$('mode').value==='live'
  $('addresses').hidden=!live
  $('watch').hidden=!live
  $('run').textContent=live?'Read public RPC':'Run simulation'
  const net=NETWORKS[$('chain').value]
  $('token').textContent=net.asset+' balance'
  $('source').textContent=live?'Public RPC · '+net.name:'Offline sample · '+net.name
  $('contract').textContent=net.token
  $('endpoint').textContent=net.url
  display(null,['Run a check to update the figures.'],'idle','No current observation')
}
async function scan() {
  const id=++epoch
  clearTimeout(timer);clearTimeout(expires)
  const mode=$('mode').value, live=mode==='live'
  $('run').disabled=true
  display(null,['Reading the selected network and token.'],'pending',live?'Public RPC':'Simulated responses')
  let c
  try {
    c=config($('chain').value,{owner:live?$('owner').value:DEMO.owner,spender:live?$('spender').value:DEMO.spender,
      gas:$('gas').value,reserve:$('reserve').value,cap:$('cap').value})
    const v=await inspect(c,plainReader,live?undefined:fixture(c,mode))
    if (epoch!==id) return
    const labels=[showUnits(v.gas,18),showUnits(v.balance,6),v.allowed===MAX?'Maximum':showUnits(v.allowed,6)]
    const label=live?'Block '+v.height+' · '+new Date(Number(v.timestamp)*1000).toISOString():'Simulated block · No external request'
    display(labels,v.alerts.length?v.alerts:['These three checks are within your limits.'],v.alerts.length?'risk':'ok',label)
    if(live) expires=setTimeout(()=>{
      if(id===epoch) display(null,['Last block is too old. Run another check.'],'error','Expired observation')
    },Math.max(1,Number(v.timestamp)*1000+181000-Date.now()))
    if(active) timer=setTimeout(()=>{if(id===epoch&&!document.hidden)scan()},120000)
  } catch {
    if (id!==epoch) return
    stop()
    display(null,[c?(live?'The public read failed validation. Check the network, browser access and time.':'Simulated RPC outage. No balances were inferred.'):'Check both public addresses and the three decimal limits.'],'error','No current observation · Watch stopped')
  } finally { if(id===epoch) $('run').disabled=false }
}
for (const field of fields) $(field).addEventListener('input',reset)
for(const k of ['owner','spender']) {
  $(k).addEventListener('paste',e=>{
    const s=e.clipboardData?.getData('text')??''
    try { address(s) } catch { e.preventDefault();reset();display(null,['Paste a single public address.'],'error','Nothing sent.') }
  })
  $(k).addEventListener('input',()=>{
    if($(k).value.length>42 || !/^(0?|0x[0-9a-fA-F]*)$/.test($(k).value)) $(k).value=''
  })
}
$('run').addEventListener('click',()=>{stop();scan()})
$('watch').addEventListener('click',()=>{
  if (active) return reset()
  if ($('mode').value!=='live') return
  active=true
  $('watch').textContent='Stop watching'
  scan()
})
$('clear').addEventListener('click',()=>{
  $('owner').value=$('spender').value=''
  $('mode').value='risk'
  for(const k of ['gas','reserve','cap']) $(k).value=DEMO[k]
  reset();scan()
})
function expireIfHidden(){if(document.hidden && $('mode').value==='live') reset()}
document.addEventListener('visibilitychange',expireIfHidden)
window.addEventListener('pagehide',()=>{stop();$('owner').value=$('spender').value='';reset()})
reset()
scan()
