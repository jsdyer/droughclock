import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {stats,fold,matches,months,csv} from '../web/model.mjs';
test('a run can cross year end, break at gaps, or end in D0',()=>{
 assert.deepEqual(months('2020-11','2021-02'),['2020-11','2020-12','2021-01','2021-02']);
 assert.deepEqual(stats(['1','2','1','0'],1,2),{now:3,end:2,best:3,hits:1,visits:1});
 assert.equal(stats(['1','2','1','0'],1,3).now,0);
 assert.equal(stats(['3','3','?','4','4'],2,2).end,4);
 assert.equal(stats(['?'],2,0).now,null);
 assert.equal(stats(['.','0','1','2','3','4'],3,5).now,2)
});
test('same-month denominator excludes unavailable records',()=>{
 const x=Array(37).fill('0');x[12]='?';x[24]='.';x[36]='2';
 assert.deepEqual(stats(x,1,36),{best:1,end:36,now:1,visits:3,hits:1})
});
test('search includes folded names and communities beyond presets',()=>{
 const data=JSON.parse(readFileSync('web/data/samples.json'));
 const points=data.places.map(p=>({label:fold(p[1]+' '+p[2])}));
 assert.equal(matches(points,'quebec QC')[0].label,'quebec qc');
 assert.equal(matches(points,'Moncton')[0].label,'moncton nb')
});
test('observed Kamloops and Kelowna runs through November 2026',()=>{
 const s=JSON.parse(readFileSync('web/data/samples.json'));
 const keys=months('2002-11','2026-11');
 for(const [id,expected,end] of [[5989045,18,'2026-11'],[5990579,23,'2024-07']]){
  const i=s.places.findIndex(p=>p[0]===id);const v=keys.map(m=>s.series[m]?.values[i]||'?');
  const result=stats(v,1,keys.length-1);
  assert.equal(result.best,expected);assert.equal(keys[result.end],end)
 }
});
test('CSV escapes delimiters, quotes and formula text',()=>{
 assert.equal(csv([['a"b','C, D','=X']]),'"a""b","C, D","\'=X"\r\n')
});
