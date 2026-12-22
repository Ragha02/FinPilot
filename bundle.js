import fs from 'node:fs'
const read=f=>fs.readFileSync(f,'utf8')
const icons=Object.fromEntries('layout-dashboard wallet list-checks history flask-conical arrow-up-right arrow-down-left plus upload download circle-check x refresh-cw chart-no-axes-combined landmark receipt-text scan-line message-circle workflow'.split(' ').map(n=>[n,read('node_modules/lucide-static/icons/'+n+'.svg')]))
import {createHash} from 'node:crypto'
export function bundle(){
const source='const icons='+JSON.stringify(icons)+';\n'+read('triage.js').replaceAll('export ','')+';\n'+['data','engine','finance','features','actions','app'].map(n=>read('ui/'+n+'.js').replace('export {analyse}','')).join('\n;\n')
return {source,version:createHash('sha256').update(source).digest('hex').slice(0,12)}
}