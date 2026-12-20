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
 assert.deepEqual(bounds('2024-02-18',2),['2024-02-01','2024-02-29'])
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
