function analyse(records,date,rate=80,only=null,prior=null){
 const active=records.filter(r=>r.status!=='Rejected'),book=active.filter(r=>r.status==='Approved')
 const bills=book.filter(r=>r.kind==='Invoice'),expenses=book.filter(r=>r.kind==='Expense'),receipts=book.filter(r=>r.kind==='Receipt')
 const sum=a=>a.reduce((s,r)=>s+r.amount,0),cash=sum(receipts)-sum(expenses)
 const add=n=>new Date(Date.parse(date)+86400000*n).toISOString().slice(0,10)
 const money=n=>'₹'+(n/100).toLocaleString('en-IN',{maximumFractionDigits:2})
 const steps=[]
 function step(agent,input,work){
 if(only&&only!==agent)return
 const start=Date.now()
 const findings=work()
 steps.push({agent,input,ms:Date.now()-start,findings})
 }
 const seen=new Map(),due=new Map(bills.map(r=>[r.ref,{...r}]))
 step('Invoice',active.length,()=>active.flatMap(r=>{
 const key=JSON.stringify([r.kind,r.party.toLowerCase(),r.amount,r.day])
 const prev=seen.get(key);seen.set(key,r.ref)
 return prev?[{ref:r.ref,note:'Same party, date and amount as '+prev+'. Verify duplicate.'}]:[]
 }))
 const gst=active.filter(r=>r.tax!=null&&r.reported!=null&&r.tax!==r.reported)
 step('GST',active.length,()=>active.flatMap(r=>gst.includes(r)?[{ref:r.ref,note:'Tax differs by '+money(Math.abs(r.tax-r.reported))}]:r.tax!=null&&r.reported==null?[{ref:r.ref,note:'Reported GST missing. Check against source.'}]:[]))
 step('Reconciliation',receipts.length,()=>receipts.flatMap(r=>{
 const target=due.get(r.against)
 if(!target||target.party.toLowerCase()!==r.party.toLowerCase()){
 const candidates=bills.filter(b=>b.party.toLowerCase()===r.party.toLowerCase()&&b.amount===r.amount)
 return [{ref:r.ref,note:candidates.length===1?'Possible match '+candidates[0].ref+'. Verify reference.':'No verified invoice match.'}]}
 target.amount-=r.amount
 return []
 }).concat([...due.values()].filter(r=>r.amount<0).map(r=>({ref:r.ref,note:'Excess receipt '+money(-r.amount)}))))
 const open=prior??[...due.values()].filter(r=>r.amount>0),late=open.filter(r=>r.day<date)
 step('Collections',open.length,()=>late.map(r=>({ref:r.ref,note:'Draft • Hello '+r.party+', please confirm the payment date for '+money(r.amount)+' outstanding on '+r.ref+'.'})))
 const spending=sum(expenses.filter(r=>r.day>=add(-29)&&r.day<=date))
 const path=Array.from({length:31},(_,i)=>({day:add(i),value:cash+Math.round(sum(open.filter(r=>r.day>date&&r.day<=add(i)))*rate/100)-Math.round(i*spending/30)}))
 const trough=path.reduce((a,b)=>a.value<b.value?a:b)
 step('Controller',book.length,()=>[{ref:'30 days',note:'Projected close '+money(path[30].value)+'. Minimum '+money(trough.value)+' on '+trough.day+'. '+(trough.value<0?'Review funding gap.':'') }])
 return {steps,open,late,gst,spending,path,cash,receipts,expenses,book,active}
}
export {analyse}
