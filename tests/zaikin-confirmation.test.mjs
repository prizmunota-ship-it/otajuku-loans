import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const html=fs.readFileSync(new URL('../zaikin/index.html',import.meta.url),'utf8');
for(const m of html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)) if(m[1].trim())new vm.Script(m[1]);
const start=html.indexOf('  function amountConfirmed('), end=html.indexOf('  function pDetailBlock(');
const ctx={ASSETS:{completeMonths:9},esc:x=>x,yen:x=>String(x),deriveDetail:()=>[]};vm.createContext(ctx);vm.runInContext(html.slice(start,end),ctx);
const row={l:'家賃',t:'in',v:Array(12).fill(100),confirmedValues:{10:{amount:100,period:'2026-11'}}};
assert.equal(ctx.amountConfirmed(row,10,9),true);
assert.equal(ctx.amountConfirmed(row,9,9),false);
assert.equal(ctx.amountConfirmed(row,8,9),true);
row.v[10]=101;assert.equal(ctx.amountConfirmed(row,10,9),false);row.v[10]=100;
const output=ctx.pDetailTable({detail:[row,{l:'電気代',t:'out',v:Array(12).fill(50)},{l:'差引収支',t:'net',v:Array(12).fill(50)}]});
assert.match(output,/<td class="confirmed">100<\/td>/);
assert.match(output,/<td class="fut">50<\/td>/);
assert.match(output,/薄字：未確定/);
ctx.ASSETS.monthlyBook=[{l:'物件',v:Array(12).fill(50)}];assert.match(ctx.monthlyBookHtml(),/<td class="fut ">50/);
console.log('PASS: syntax, verified cell, unknown cell, changed amount, month boundary, incomplete total');

const checkOrder=(types,expected,render)=>{
 const rows=types.map(([t,l],i)=>({t,l,v:Array(12).fill(i+1)}));
 const original=JSON.stringify(rows);
 const labels=[...render(rows).matchAll(/<td class="it">([^<]+)</g)].map(m=>m[1]);
 assert.deepEqual(labels,expected);
 assert.equal(JSON.stringify(rows),original);
};
checkOrder([['out','費用'],['net','差引収支'],['in','家賃'],['total','支出合計'],['total','収入合計'],['in','売電']],
 ['家賃','売電','収入合計','費用','支出合計','差引収支'],detail=>ctx.pDetailTable({detail}));
checkOrder([[undefined,'旧物件'],['other','返済'],['income','会費'],['total','総収支合計'],['prop','物件'],['income','返戻金']],
 ['会費','返戻金','返済','旧物件','物件','総収支合計'],rows=>{ctx.ASSETS.monthlyBook=rows;return ctx.monthlyBookHtml();});
console.log('PASS: stable display order, unchanged source rows');

ctx.ASSETS.asof='令和8年12月末現在';
const loan={detail:[{l:'元本',t:'out',v:Array(12).fill(0),o:0}],repaymentSchedule:{schedule:[
 {date:'2026-12-25',principal:0,interest:281750,payment:281750},
 {date:'2027-01-25',principal:0,interest:281750,payment:281750},
 {date:'2026-11-25',interest:281750,payment:281750}
]}};
const table=ctx.pDetailTable(loan);
assert.equal((table.match(/>0<\/td>/g)||[]).length,2);
assert.match(table,/<td class="fut">0<\/td><td class="yr">0<\/td>/);
