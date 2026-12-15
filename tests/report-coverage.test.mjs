import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {selectPlanFiles} from '../functions/api/masterplan.js';
const ctx=vm.createContext({});for(const f of ['network','municipalities','masterplan'])vm.runInContext(fs.readFileSync(new URL('../report-'+f+'.js',import.meta.url),'utf8'),ctx);
test('do not discard chapters without an unambiguous whole volume',()=>{
 const docs=['架空市都市計画マスタープラン（PDF：30,900KB）','第１章 目的','第２章 施策','次第'].map((title,i)=>({title,url:'https://example.jp/'+i+'.pdf'}));
 assert.deepEqual(selectPlanFiles(docs),[docs[0]]);
 assert.equal(selectPlanFiles(docs.slice(1)).length,2);
 assert.equal(selectPlanFiles([...docs,{title:'追補',url:'x'}]).length,4);
});
test('infer a unique city and ward but not ambiguous cities',()=>{
 assert.equal(ctx.ReportMasterPlan.municipality('福岡市早良区梅林6-10-41').pref,'福岡県');
 assert.equal(ctx.ReportMasterPlan.municipality('府中市1-2-3'),null);
});
test('detail retry splits failed batches and never assigns another address',async()=>{
 const rows=Array.from({length:12},(_,i)=>({name:'N'+i,addr:'A'+i}));let calls=0;
 const result=await ctx.ReportNetwork.details(rows,async a=>{
  calls++;if(a.length>2)throw Error('timeout');
  return {found:true,items:a.map(x=>x===rows[6]?rows[4]:x)};
 });
 assert.equal(result[6],null);assert.equal(result[10],rows[10]);assert.equal(result.filter(Boolean).length,11);assert.equal(calls,9);
});
test('border probe groups towns, skips own ward and tolerates missing samples',async()=>{
 const codes=JSON.parse(fs.readFileSync(new URL('../report-city-codes.json',import.meta.url)));
 const hits=['40136','40137',null,'40136'];
 const out=await ctx.ReportNetwork.neighbors(33.55,130.35,2000,'福岡県','福岡市早良区',async url=>{
  if(url.startsWith('/'))return codes;
  const code=hits.shift();if(!code)throw Error('timeout');
  return {results:{muniCd:code,lv01Nm:'梅林三丁目'}};
 });
 assert.equal(out.length,1);assert.equal(out[0].city,'福岡市城南区');assert.equal([...out[0].towns].join(','),'梅林');
});
