const routes=['overview','ledger','review','audit','benchmarks','runs','forecast','assistant','tally']
let rate=80
function workspace(i){
 app.innerHTML='<div class=flex><h1>'+pages[i]+'</h1><em>Local workspace</em></div><div id=feature></div>'
 if(i===6)return forecast()
 if(i===5)return runs()
 if(i===7)return chat()
 if(i===8)return tally()
}
