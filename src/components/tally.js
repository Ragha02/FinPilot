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
