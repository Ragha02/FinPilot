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
