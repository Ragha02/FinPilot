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
