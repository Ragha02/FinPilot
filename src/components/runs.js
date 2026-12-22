async function call(path,payload){
 const res=await fetch('/api/'+path,payload?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)}:{cache:'no-store'})
 const obj=await res.json().catch(()=>({error:'Server error'}))
 if(!res.ok)throw Error(obj.error||'Request failed')
 return obj
}
let historyRuns=[]
async function runs(start=false){
 const el=$('feature')
 el.innerHTML=`<section><div class=flex><div><h2>LangGraph · Finance review</h2><small>Read-only analysis of ${rows.length} ledger entries</small></div><button class=primary id=runAgents onclick="runs(true)" ${start?'disabled':''}>${start?'Running…':'Run all checks'}</button></div><p>Invoice, GST and reconciliation run together. Collections uses the matched balances. The controller combines all four results.</p><div id=runstate></div></section><div id=traces></div>`
 try{
 if(start)await call('runs',{})
 const data=await call('runs')
 if(el!==$('feature'))return
 historyRuns=data.runs
 $('runstate').innerHTML=historyRuns.length?'<select class=wide aria-label="Execution history" onchange="trace(+this.value)">'+historyRuns.map((r,i)=>'<option value="'+i+'">'+new Date(r.stamp).toLocaleString()+' · '+r.id.slice(0,8)+'</option>').join('')+'</select>':'No runs yet.'
 if(historyRuns.length)trace(0)
 }catch(e){el.querySelector('#runstate').textContent=e.message}
 finally{el.querySelector('#runAgents').disabled=false;el.querySelector('#runAgents').textContent='Run all checks'}
}
function trace(i){
 $('traces').innerHTML=historyRuns[i].steps.map(s=>`<section><div class=flex><h2>${s.agent}</h2><em>Stage ${s.stage} · ${s.ms} ms</em></div><small>${s.input} inputs · ${s.count} outputs</small>${s.findings.map(f=>'<div class=trace><b>'+esc(f.ref)+'</b> · '+esc(f.note)+'</div>').join('')}${s.count>50?'<p>First 50 shown.</p>':''}</section>`).join('')
}
