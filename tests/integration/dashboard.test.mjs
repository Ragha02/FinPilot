import {graph} from '../../src/agents/graph.js'
import {analyse} from '../../src/lib/finance.js'
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
const base={status:'Approved',party:'A & Co',day:'2026-11-01'}
const records=[{...base,ref:'I1',kind:'Invoice',amount:100000,tax:1800,reported:1600},{...base,ref:'R1',kind:'Receipt',amount:75000,against:'I1'},{...base,ref:'P1',kind:'Expense',amount:3000},{...base,ref:'I2',day:'2026-11-23',kind:'Invoice',amount:50000}]
const date='2026-11-20'
const result=await graph.invoke({records,date})
assert.equal(result.steps.length,5)
assert.equal(result.open[0].amount,25000)
assert.equal(result.steps.find(s=>s.agent==='GST').findings.length,1)
assert.equal(result.steps.find(s=>s.agent==='Collections').findings.length,1)
assert.equal(analyse(records,date).path[30].value,109000)
const b=await chromium.launch({channel:'chrome'})
try{
 const p=await b.newPage({viewport:{width:390,height:844}})
 const failures=[]
 p.on('pageerror',e=>failures.push(e.message))
 await p.goto('http://localhost:3000/#tally')
 await p.waitForSelector('#xmlFile')
 const xml=await p.evaluate(r=>voucherXml(r,'Cash'),records.slice(1,3))
 assert(xml.includes('A &amp; Co'))
 await p.locator('#xmlFile').setInputFiles({name:'file.xml',mimeType:'application/xml',buffer:Buffer.from(xml)})
 await p.getByText('2 eligible · 0 skipped').waitFor({timeout:5000})
 assert.match(await p.locator('#xmlStatus').innerText(),/₹750/)
 for(const name of ['Forecast','Agent runs','Assistant','Overview','TallyPrime']){
 await p.getByRole('button',{name,exact:true}).click()
 await p.waitForSelector('#app h1')
 const w=await p.evaluate(()=>document.documentElement.scrollWidth)
 assert(w<=390,name+' width '+w)
 }
 assert.deepEqual(failures,[])
 console.log('PASS: graph, partial settlement, GST, projection, XML and mobile')
}finally{await b.close()}
