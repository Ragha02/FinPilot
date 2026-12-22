const routes=['overview','ledger','review','audit','benchmarks','runs','forecast','assistant','tally']
let rate=80
function workspace(i){
 app.innerHTML='<div class=flex><h1>'+pages[i]+'</h1><em>Local workspace</em></div><div id=feature></div>'
 if(i===6)return forecast()
 if(i===5)return runs()
 if(i===7)return chat()
 if(i===8)return tally()
}
function forecast(){
 const {path,spending,cash,open,late}=analyse(rows,today(),rate)
 $('feature').innerHTML=`<div class=grid><section><div class=flex><h2>Projected cash · 30 days</h2><em id=tip2></em></div><big id=end></big><svg class=plot id=projection viewBox="-8 -10 616 225" preserveAspectRatio="none" role=img aria-label="Projected balance"></svg><div class="flex hint">${[0,10,20,30].map(i=>nice(path[i].day)).join(' · ')}</div></section><section><h2>Collection scenario</h2><p>What share of invoices due in the next 30 days will arrive on time?</p><big id=rate></big><input aria-label="Collection rate" type=range value="${rate}" oninput="rate=+this.value;project()"><div class="line flex">Opening cash <b>${money(cash)}</b></div><div class="line flex">Trailing 30-day costs <b>${money(spending)}</b></div></section></div><section><h2>How the projection works</h2><p>Each day subtracts one thirtieth of approved expenses from the last 30 days. Unpaid invoice balances are weighted by your collection rate on their future due dates. Overdue invoices, invoices due today and new sales are excluded.</p><div id=low></div></section>`
 project()
}
function project(){
 const {path}=analyse(rows,today(),rate),v=path.map(p=>p.value),lo=Math.min(0,...v),hi=Math.max(0,...v),y=n=>190-175*(n-lo)/(hi-lo||1)
 $('rate').textContent=rate+'%';$('end').textContent=money(v[30]);$('low').textContent=rows.length?'Lowest projected balance '+money(Math.min(...v))+' on '+nice(path[v.indexOf(Math.min(...v))].day):'Add and approve transactions to populate your forecast.'
 const line=v.map((n,i)=>(i?'L':'M')+i*20+' '+y(n)).join(' ')
 $('projection').innerHTML=`<defs><linearGradient id=g2 x2="0" y2="1"><stop stop-color="#17b99b" stop-opacity=".36"/><stop offset="1" stop-color="#17b99b" stop-opacity="0"/></linearGradient></defs><path d="M0 ${y(0)}H600" stroke="#c3ced8" stroke-dasharray="5 4"/><path d="${line}L600 206H0Z" fill="url(#g2)"/><path d="${line}" fill="none" stroke="#098b76" stroke-width="3"/><circle id=cursor r="5" fill="#145551"/>`
 const show=i=>{$('tip2').textContent=nice(path[i].day)+' · '+money(v[i]);$('cursor').setAttribute('cx',i*20);$('cursor').setAttribute('cy',y(v[i]))}
 show(30);$('projection').onpointermove=e=>{let b=e.currentTarget.getBoundingClientRect();show(Math.max(0,Math.min(30,Math.round((e.clientX-b.left)/b.width*30))))}
}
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
const conversation=[]
let asking=false
function chat(){
 $('feature').innerHTML=`<section><div class=flex><h2>Ask FinPilot</h2><em>Groq · GPT-OSS 20B</em></div><p>Questions, recent replies and ledger totals go to Groq. Individual ledger rows stay local. Read-only access.</p><div class=flex>${['What is my cash balance?','How much is overdue?','Explain the forecast'].map(s=>`<button class=chip onclick="document.getElementById('question').value=this.textContent">${s}</button>`).join('')}</div><div id=messages></div><form id=askForm class=space><textarea required maxlength=600 id=question rows=3 aria-label="Ledger question" placeholder="Ask about cash, receivables, expenses or GST differences"></textarea><div class=flex><button type=button onclick="conversation.length=0;chat()">Clear chat</button><button class=primary id=ask>Ask FinPilot →</button></div></form><div class=hint id=quota role=status></div></section>`
 displayChat()
 $('askForm').onsubmit=async e=>{
 e.preventDefault()
 const q=$('question').value.trim()
 if(asking||!q)return
 conversation.push({role:'user',content:q});asking=true;$('question').value='';displayChat()
 try{
 const resp=await call('ask',{messages:conversation.filter(m=>!m.error).slice(-5).map(({role,content})=>({role,content:content.slice(0,1200)}))})
 conversation.push({role:'assistant',content:resp.answer})
 if($('quota'))$('quota').textContent=resp.limits.requests+' requests left today · '+resp.limits.tokens+' tokens remaining this minute'
 }catch(e){conversation.push({role:'assistant',content:e.message,error:true})}
 finally{asking=false;displayChat()}
 }
}
function displayChat(){
 if(!$('messages'))return
 $('messages').innerHTML=conversation.map(m=>'<div class="thread '+(m.role==='user'?'mine':m.error?'error':'')+'">'+esc(m.content)+'</div>').join('')
 $('ask').disabled=asking;$('ask').textContent=asking?'Thinking…':'Ask FinPilot →'
}
let sourcePdf,scanImage
function intake(){
 sourcePdf=null;scanImage=null
 openBox('Scan a sales invoice',`<p>Choose a PDF or an image up to 12 MB. Preview one page before sending it to Groq. Only customer invoices belong in receivables.</p><input id=upload type=file accept=".pdf,image/jpeg,image/png,image/webp" class=wide><div id=sheet class=space></div><canvas id=paper style="width:100%;max-height:310px;object-fit:contain" hidden></canvas><div class=hint id=scanStatus role=status></div><div id=acts class="flex space"></div>`)
 $('upload').onchange=async e=>{
 const file=e.target.files[0]
 if(!file)return
 $('err').textContent='';$('acts').innerHTML='';$('sheet').innerHTML='';$('paper').hidden=true
 if(file.size>12*1024*1024){$('err').textContent='File exceeds 12 MB.';return}
 try{
 $('scanStatus').textContent='Preparing preview…'
 if(file.type==='application/pdf'||file.name.toLowerCase().endsWith('.pdf')){
 const pdf=await import('/vendor/pdf.min.mjs')
 pdf.GlobalWorkerOptions.workerSrc='/vendor/pdf.worker.min.mjs'
 sourcePdf=await pdf.getDocument({data:await file.arrayBuffer(),isEvalSupported:false,useSystemFonts:true}).promise
 if(sourcePdf.numPages>1)$('sheet').innerHTML='<label>Page<select onchange="renderPage(+this.value)">'+Array.from({length:Math.min(sourcePdf.numPages,100)},(_,i)=>'<option>'+(i+1)+'</option>').join('')+'</select></label>'
 await renderPage(1)
 }else{
 const img=await createImageBitmap(file),s=Math.min(1,1600/Math.max(img.width,img.height))
 const paper=$('paper');paper.width=img.width*s;paper.height=img.height*s;const ctx=paper.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,paper.width,paper.height);ctx.drawImage(img,0,0,paper.width,paper.height);img.close();readyPage()
 }
 }catch(e){$('scanStatus').textContent='Cannot open file. Use an unlocked PDF, PNG, WebP or JPEG.'}
 }
}
async function renderPage(n){
 $('acts').innerHTML=''
 const page=await sourcePdf.getPage(n),v=page.getViewport({scale:1}),vp=page.getViewport({scale:1600/Math.max(v.width,v.height)})
 const paper=$('paper');paper.width=vp.width;paper.height=vp.height
 await page.render({canvasContext:paper.getContext('2d'),viewport:vp}).promise
 readyPage()
}
function readyPage(){
 $('paper').hidden=false;scanImage=$('paper').toDataURL('image/jpeg',.86)
 $('scanStatus').textContent='Qwen 3.8 27B · Only this page will be sent. Confirm every field before saving.'
 $('acts').innerHTML='<button onclick="localText()">Local OCR</button><button class=primary onclick="extract()">Extract with Groq</button>'
}
async function localText(){
 $('scanStatus').textContent='Reading locally…'
 let worker
 try{
 if(!window.Tesseract)await new Promise((resolve,reject)=>{const s=document.createElement('script');s.src='/vendor/tesseract.min.js';s.onload=resolve;s.onerror=reject;document.head.append(s)})
 worker=await Tesseract.createWorker('eng',1,{workerPath:location.origin+'/vendor/worker.min.js',langPath:location.origin+'/vendor',corePath:location.origin+'/vendor'})
 const {data}=await worker.recognize(scanImage)
 $('scanStatus').innerHTML='<textarea rows=6 aria-label="Local OCR output" readonly>'+esc(data.text)+'</textarea>'
 }catch{$('scanStatus').textContent='Local OCR failed. Try a clearer image.'}finally{await worker?.terminate()}
}
async function extract(){
 const status=$('scanStatus')
 status.textContent='Reading invoice…';$('acts').innerHTML=''
 try{
 const {invoice:r,limits}=await call('scan',{image:scanImage})
 if(!modal.open||status!==$('scanStatus'))return
 modal.close();entry()
 const f=$('form').elements;f.kind.value='Invoice';typeChange('Invoice')
 f.ref.value=r.reference||'';f.party.value=r.customer||'';f.day.value=r.dueDate||'';f.amount.value=r.total??'';f.tax.value=r.gst??''
 $('form').insertAdjacentHTML('afterbegin','<p>Extracted from '+esc(r.supplier||'unknown supplier')+' · '+esc(r.invoiceDate||'date missing')+'. Check the billed customer and due date. '+limits.requests+' vision requests remaining.</p><details><summary>Compare original</summary><img alt="Invoice preview" class=wide src="'+scanImage+'"></details>')
 }catch(e){if(status===$('scanStatus')){readyPage();$('err').textContent=e.message}}
}
function tally(){
 const eligible=approved().filter(x=>x.kind!=='Invoice')
 $('feature').innerHTML=`<div class=grid><section><div class=flex><h2>Read from TallyPrime</h2><button id=checkTally>Check connection</button></div><p role=status id=tallyState>Connection unchecked</p><details><summary>Connection setup</summary><p>Open a test company in TallyPrime. Under F1 → Settings → Advanced Configuration, enable HTTP Server on port 9000. If Tally is on another computer, export Day Book XML and choose the file below.</p><a href="https://help.tallysolutions.com/xml-integration/" target="_blank" rel="noopener">Tally integration guide ↗</a></details><p>Load simple Receipt and Payment vouchers from the active company on 127.0.0.1:9000. No writes are made to Tally.</p><label>Company name<input id=company maxlength=140 placeholder="Active company by default"></label><div class=fields><label>From<input id=from type=date value="${today()}"></label><label>To<input id=to type=date value="${today()}"></label></div><button id=pull class="primary space">Read Day Book</button><div class=line><label>Or open a Day Book XML export<input id=xmlFile type=file accept=".xml"></label></div></section>
 <section><h2>Export approved cash entries</h2><p>Map parties to existing Tally ledger names. Only two-ledger vouchers are supported. Check references before importing to prevent duplicate postings.</p><label>Bank or cash ledger<input id=bankName value="Cash"></label><div class=clip>${eligible.map(r=>`<label><input type=checkbox style="display:inline;width:auto" value="${r.id}" class=pick> ${esc(r.ref)} · ${money(r.amount)}<input id="name-${r.id}" value="${esc(r.party)}"></label>`).join('')||'No approved receipts or expenses yet.'}</div><button id=exportXml class=space ${eligible.length?"":"disabled"}>Download voucher XML</button></section></div><div id=xmlStatus role=status class=space></div>`
 $('checkTally').onclick=async e=>{
 const el=$('tallyState'),btn=e.currentTarget
 btn.disabled=true;el.textContent='Checking local port…'
 try{const {reachable}=await call('tally',{check:true});el.textContent=reachable?'Port open. Read Day Book to verify the XML response.':'Port unavailable. Use XML import or open connection setup.'}
 catch(err){el.textContent=err.message}finally{btn.disabled=false}
 }
 $('pull').onclick=async e=>{
 const el=$('xmlStatus'),state=$('tallyState'),btn=e.currentTarget
 btn.disabled=true;el.textContent='Reading…'
 try{
 const {xml}=await call('tally',{from:$('from').value,to:$('to').value,company:$('company').value})
 if(el!==$('xmlStatus'))return
 state.textContent=previewTally(xml)?'Day Book XML received · '+new Date().toLocaleTimeString():'Invalid report'
 }catch(e){el.textContent=e.message;state.textContent='Day Book unavailable'}finally{btn.disabled=false}
 }
 $('xmlFile').onchange=async e=>{const f=e.target.files[0];if(!f)return;if(f.size>5000000){$('xmlStatus').textContent='Maximum 5 MB';return}const b=await f.arrayBuffer();previewTally(new TextDecoder(new Uint8Array(b)[0]===255?'utf-16le':'utf-8').decode(b))}
 $('exportXml').onclick=()=>{
 const selected=[...document.querySelectorAll('.pick:checked')].map(c=>({...eligible.find(x=>x.id===c.value),party:$('name-'+c.value).value.trim()})),bank=$('bankName').value.trim()
 if(!bank||!selected.length||selected.some(x=>!x.party||x.party.toLowerCase()===bank.toLowerCase())){$('xmlStatus').textContent='Select at least one entry and use distinct bank and counterparty ledgers.';return}
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([voucherXml(selected,bank)],{type:'application/xml'}));a.download='FinPilot-vouchers.xml';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1500)
 }
}
function voucherXml(entries,bank){
 const leg=(name,n)=>`<ALLLEDGERENTRIES.LIST><LEDGERNAME>${esc(name)}</LEDGERNAME><ISDEEMEDPOSITIVE>${n<0?'Yes':'No'}</ISDEEMEDPOSITIVE><AMOUNT>${(n/100).toFixed(2)}</AMOUNT></ALLLEDGERENTRIES.LIST>`
 return '<ENVELOPE><HEADER><TALLYREQUEST>Import Data</TALLYREQUEST></HEADER><BODY><IMPORTDATA><REQUESTDESC><REPORTNAME>Vouchers</REPORTNAME></REQUESTDESC><REQUESTDATA>'+entries.map(r=>{
 const type=r.kind==='Receipt'?'Receipt':'Payment',n=type==='Receipt'?r.amount:-r.amount
 return `<TALLYMESSAGE><VOUCHER VCHTYPE="${type}" ACTION="Create"><DATE>${r.day.replaceAll('-','')}</DATE><VOUCHERTYPENAME>${type}</VOUCHERTYPENAME><VOUCHERNUMBER>${esc(r.ref)}</VOUCHERNUMBER><PARTYLEDGERNAME>${esc(r.party)}</PARTYLEDGERNAME><NARRATION>FinPilot ${esc(r.ref)}</NARRATION>${leg(r.party,n)}${leg(bank,-n)}</VOUCHER></TALLYMESSAGE>`
 }).join('')+'</REQUESTDATA></IMPORTDATA></BODY></ENVELOPE>'
}
function previewTally(xml){
 const el=$('xmlStatus')
 if(/<!(DOCTYPE|ENTITY)/i.test(xml)){el.textContent='External XML declarations are unsupported.';return false}
 const doc=new DOMParser().parseFromString(xml.replace(/&#4;/g,''),'application/xml')
 if(!doc.querySelector('ENVELOPE,VOUCHER')||doc.querySelector('parsererror,LINEERROR')){el.textContent='Unsupported XML or Tally error. Check the active company and export format.';return}
 const get=(n,k)=>n.getElementsByTagName(k)[0]?.textContent.trim()||''
 const list=[...doc.getElementsByTagName('VOUCHER')],valid=[]
 const seen=new Set(rows.map(r=>r.ref))
 for(const v of list){
 const t=get(v,'VOUCHERTYPENAME')||v.getAttribute('VCHTYPE'),ref=get(v,'VOUCHERNUMBER').toUpperCase(),d=get(v,'DATE')
 if(!['Receipt','Payment'].includes(t)||!ref||seen.has(ref)||!/^\d{8}$/.test(d)||['ISCANCELLED','ISOPTIONAL'].some(k=>get(v,k)==='Yes'))continue
 const day=d.slice(0,4)+'-'+d.slice(4,6)+'-'+d.slice(6)
 if(!Number.isFinite(Date.parse(day))||new Date(day).toISOString().slice(0,10)!==day||day>today()||ref.length>60)continue
 const legs=[...v.children].filter(n=>['ALLLEDGERENTRIES.LIST','LEDGERENTRIES.LIST'].includes(n.tagName))
 if(legs.length!==2)continue
 if(legs.some(l=>!/^[-]?\d{1,10}(?:\.\d{1,2})?$/.test(get(l,'AMOUNT'))||!get(l,'LEDGERNAME')))continue
 const amounts=legs.map(n=>Math.round(Number(get(n,'AMOUNT'))*100))
 if(!amounts[0]||amounts[0]+amounts[1]!==0)continue
 const party=get(legs[amounts.findIndex(n=>t==='Receipt'?n>0:n<0)],'LEDGERNAME')
 if(!party||party.length>90||get(legs[0],'LEDGERNAME').toLowerCase()===get(legs[1],'LEDGERNAME').toLowerCase())continue
 valid.push({ref,day:d.slice(0,4)+'-'+d.slice(4,6)+'-'+d.slice(6),party,amount:Math.abs(amounts[0])/100,kind:t==='Receipt'?'Receipt':'Expense'})
 seen.add(ref)
 }
 el.innerHTML=`<section><h2>${valid.length} eligible · ${list.length-valid.length} skipped</h2><p>Duplicate, complex, cancelled, optional or unsupported vouchers are skipped. Only import payments that represent expenses.</p><div class=clip>${valid.map((r,i)=>`<div><label><input style="width:auto;display:inline" type=checkbox class=tv value="${i}"> ${esc(r.ref)} · ${r.day} · ${esc(r.party)} · ${r.kind} · ${money(r.amount*100)}</label></div>`).join('')}</div><button id=queueXml class="space primary">Review selection</button></section>`
 $('queueXml').onclick=()=>{
 const chosen=[...el.querySelectorAll('.tv:checked')].map(c=>valid[c.value])
 if(!chosen.length||chosen.length>75){openBox('Choose vouchers','Select 1–75 entries.');return}
 openBox('Submit '+chosen.length+' entries?', '<p>These vouchers will enter the local review queue. No balances change before approval.</p><button id=sendXml class=primary>Submit for review</button>')
 $('sendXml').onclick=()=>save({rows:chosen})
 }
 return true
}
