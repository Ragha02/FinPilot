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
