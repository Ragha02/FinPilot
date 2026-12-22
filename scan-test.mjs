import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const b=await chromium.launch({channel:'chrome'})
try{
const p=await b.newPage()
p.on('pageerror',e=>console.log(e.message.slice(0,120)))
const fixture=await b.newPage()
await fixture.setContent('<body style="font:24px Arial;padding:40px"><h2>Test Supplies Ltd</h2>Tax Invoice No: TEST-482<br>Invoice Date: 01 December 2026<br>Due Date: 31 December 2026<br>Bill To: Example Retail Ltd<hr>Test parts: INR 10,000<br>CGST: 900<br>SGST: 900<hr>Grand Total: INR 11,800</body>')
const pdf=await fixture.pdf({format:'A5'}),image=await fixture.screenshot()
await p.goto('http://localhost:3000')
await p.getByText('Scan invoice').click()
const upload=(name,mimeType,buffer)=>p.locator('#upload').setInputFiles({name,mimeType,buffer})
await upload('test.png','image/png',image)
await p.getByText('Local OCR').click()
await p.locator('#scanStatus textarea').waitFor({timeout:16000});console.log('Local OCR:',(await p.locator('#scanStatus textarea').inputValue()).includes('482'))
await upload('test.pdf','application/pdf',pdf)
await p.waitForFunction(()=>document.querySelector('#paper').height>1000)
await p.getByText('Extract with Groq').click()
await p.locator('#form,#err:not(:empty)').first().waitFor({timeout:53000})
console.log(await p.locator('#err').innerText())
console.log(await p.locator('#form input').evaluateAll(a=>a.map(x=>x.value)))
assert.equal(await p.locator('[name=amount]').inputValue(),'11800')
}finally{await b.close()}
