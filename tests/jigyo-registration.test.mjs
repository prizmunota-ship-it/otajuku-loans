import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const html=fs.readFileSync(new URL('../jigyo.html',import.meta.url),'utf8');
const scripts=[...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)].filter(m=>!m[1].includes('src='));
for(const m of scripts) new vm.Script(m[2]);
const main=scripts.find(m=>m[2].includes('const blank ='))[2].split('/* ============ 初期化 ============ */')[0];
function ctx(){ const c={localStorage:{getItem:()=>null,setItem:()=>{}},console};vm.createContext(c);vm.runInContext(main,c);vm.runInContext('renderInput=()=>{}',c);return c; }
const run=(c,s)=>vm.runInContext(s,c);
test('new plan auto, 50m price 45m loan gives 830000; cash and empty and overrides',()=>{
 const c=ctx(); assert.equal(run(c,'S.reg_auto'),true);
 assert.equal(run(c,'calc().registration.total'),0);
 assert.equal(run(c,"S.price_all=5000;S.loan=4500;calc().iten+calc().teito+calc().shihoshoshi"),830000);
 assert.equal(run(c,'S.loan=0;calc().registration.total'),650000);
 assert.equal(run(c,'S.reg_fee=220000;S.reg_budget_rate=1.2;calc().registration.total'),820000);
 assert.equal(run(c,'S.reg_fee=0;calc().registration.total'),600000);
});
test('old plans preserve totals including explicit zero; all restore routes use migration',()=>{
 const c=ctx();assert.equal(run(c,"S=restorePlan({iten:200000,teito:30000,shihoshoshi:10000,price_all:5000});calc().iten+calc().teito+calc().shihoshoshi"),240000);
 assert.equal(run(c,'S.reg_auto'),false);
 assert.equal(run(c,'S=restorePlan({iten:0,price_all:5000});calc().iten'),0);
 assert.match(html,/restorePlan\(e.d\)/);assert.match(html,/restorePlan\(data\)/);assert.match(html,/restorePlan\(o\)/);
});
test('manual automatic toggles restore old amounts, new manual inherits estimate, saved settings survive',()=>{
 const c=ctx();assert.equal(run(c,"S=restorePlan({iten:123456,teito:100,shihoshoshi:200,price_all:5000});toggleRegistration(true);calc().iten"),500000);
 assert.equal(run(c,'toggleRegistration(false);calc().iten+calc().teito+calc().shihoshoshi'),123756);
 assert.equal(run(c,"S=JSON.parse(JSON.stringify(blank));S.price_all=5000;toggleRegistration(false);calc().iten"),650000);
 assert.equal(run(c,'S.reg_auto'),false);
 assert.equal(run(c,'S=restorePlan({reg_auto:true,reg_fee:90000,reg_budget_rate:0.5,price_all:5000});calc().registration.total'),340000);
});
