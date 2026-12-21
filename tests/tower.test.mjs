import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'

const source=readFileSync(new URL('../src/tower.js',import.meta.url),'utf8')
const day=(d,n)=>new Date(Date.parse(d)+86400000*n).toISOString().slice(0,10)
const first=d=>d.slice(0,8)+'01'
const last=d=>day(first(day(first(d),31)),-1)
const {bounds,groups}=new Function('day','first','last','today','start','end',
 source.slice(source.indexOf('function bounds('),source.indexOf('function mount('))+';return {bounds,groups}'
)(day,first,last,'2026-12-20','2026-11-28','2026-12-02')
test('overview week starts Monday and quarters stop at the production date',()=>{
 assert.deepEqual(bounds('2026-12-20',1),['2026-12-14','2026-12-20'])
 assert.deepEqual(bounds('2026-05-12',5),['2026-04-01','2026-06-30'])
 assert.deepEqual(bounds('2026-12-20',5),['2026-10-01','2026-12-20'])
 assert.deepEqual(bounds('2026-12-20',3),['2026-01-01','2026-12-20'])
 assert.deepEqual(bounds('2024-02-18',2),['2024-02-01','2024-02-18'])
 assert.deepEqual(bounds('2026-12-19',2),['2026-12-01','2026-12-19'])
 assert.deepEqual(bounds('2026-11-19',2),['2026-11-01','2026-11-19'])
 assert.deepEqual(bounds('2026-12-01',2),['2026-12-01','2026-12-01'])
 assert.deepEqual(bounds('2026-12-20',4),['2026-11-28','2026-12-02'])
})
test('month boundaries retain every selected day exactly once',()=>{
 const ds=['2025-12-31','2026-01-01','2026-01-02']
 assert.deepEqual(groups(ds,d=>d.slice(0,7)),[[ds[0]],ds.slice(1)])
})
test('install icons match the manifest and launch within the GitHub Pages folder',()=>{
 const url=new URL('../docs/manifest.webmanifest',import.meta.url)
 const manifest=JSON.parse(readFileSync(url))
 assert.equal(manifest.display,'standalone')
 assert.equal(new URL(manifest.start_url,url).href,new URL('./#overview',url).href)
 for(const icon of manifest.icons){
  const png=readFileSync(new URL(icon.src,url))
  assert.equal(icon.sizes,png.readUInt32BE(16)+'x'+png.readUInt32BE(20))
 }
})
const {staffing,stValues,mean,oqcRate,lossNumber}=new Function('sum','finite','ratio',
 source.slice(source.indexOf(' const lossNumber='),source.indexOf(' function mount('))+';return {staffing,stValues,mean,oqcRate,lossNumber}'
)(xs=>xs.reduce((a,x)=>a+x,0),Number.isFinite,(n,d)=>d?100*n/d:null)
test('headcount prefers full-day structure and counts all remaining contracts as long-term temporary',()=>{
 const rows=[{type:'CT',working:10,off:2}]
 assert.deepEqual(staffing({rows}),[12,0,0,0])
 const structure=['Chính thức','TVĐH','Thời vụ ngắn hạn','Hướng nghiệp (sinh viên)','TV'].map((type,i)=>({type,active:i+1}))
 assert.deepEqual(staffing({rows,structure}),[1,7,3,4])
})
test('ST follows team rotation and uses independent All efficiency',()=>{
 const shifts=[{team:'C',eff_st:53},{team:'Ca A',eff_st:62}]
 assert.deepEqual(stValues(shifts,{eff_st:60}),[62,53,60])
 assert.deepEqual(stValues([{team:'Auto',eff_st:55}],null),[null,null,undefined])
 assert.equal(mean([60,0,null]),30)
})
test('OQC uses aggregate counts and rejects incomplete buckets',()=>{
 assert.equal(oqcRate([{ng:1,output:10},{ng:1,output:90}]),2)
 assert.equal(oqcRate([{ng:1,output:10},null]),null)
})

test('loss labels round signed amounts without negative zero',()=>{
 assert.deepEqual([15.49,15.5,-15.5,-.1,0].map(lossNumber),['15','16','-16','0','0'])
})

const lossSteps=new Function(source.slice(source.indexOf(' function lossSteps('),source.indexOf(' const staffLabels='))+';return lossSteps')()
test('waterfall splits saving once and includes only nonzero optional changes',()=>{
 const loss={opening:800,issued:400,saving:300,adjust:0,current:900}
 const split={rework:120,vendor:100,unplan:80}
 const chart=lossSteps(loss,split)
 assert.deepEqual(chart.labels,['Đầu kỳ','Phát sinh','QC Rework','Vendor Support','Unplan Samsung','Cuối kỳ'])
 assert.deepEqual(chart.values,[[0,800],[800,1200],[1200,1080],[1080,980],[980,900],[0,900]])
 const changed=lossSteps({...loss,adjust:-3,offset:2,current:895},split)
 assert.deepEqual(changed.values.slice(-3),[[900,898],[898,895],[0,895]])
 assert.deepEqual(lossSteps(loss,{...split,unplan:79}).labels,['Đầu kỳ','Phát sinh','Saving','Cuối kỳ'])
})

test('waterfall omits unreported categories and preserves the closing balance',()=>{
 const result=lossSteps({opening:10,issued:3,saving:5,current:8},{claim:3.25,positive:1.75})
 assert.deepEqual(result.labels,['Đầu kỳ','Phát sinh','Claim Fee','Dùng tồn dương','Cuối kỳ'])
 assert.deepEqual(result.values.slice(-2),[[9.75,8],[0,8]])
})
