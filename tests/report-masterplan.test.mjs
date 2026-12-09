import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const html=fs.readFileSync(new URL('../report.html',import.meta.url),'utf8');
const script=fs.readFileSync(new URL('../report-masterplan.js',import.meta.url),'utf8');
function api(){const c={URL};vm.createContext(c);vm.runInContext(script,c);return c.ReportMasterPlan;}
test('prefecture and municipality identify the correct official source',()=>{
 const a=api();
 for(const address of ['福岡県福岡市中央区','福岡県北九州市八幡西区','福岡県久留米市国分町','大分県大分市山津町']){
  const p=a.match(address);assert.ok(p);assert.ok(a.render(address).includes(p.url));
 }
 for(const address of ['東京都東久留米市','福岡県糸島市福岡市ビル','大分市マンション'])assert.equal(a.match(address),null);
});
test('policy is never promoted to a committed project; unknown is not none',()=>{
 const a=api();const out=a.render('福岡県福岡市中央区');
 assert.match(out,/構想・方針/);assert.match(out,/実施決定済み/);assert.match(out,/実施決定は未確認/);
 const p=a.match('福岡県福岡市');
 p.projects.push({title:'草案',status:'draft',decisionDate:'2026-01-01',url:p.url});
 assert.ok(!a.render('福岡県福岡市').includes('草案'));
 p.projects.push({title:'未確認リンク',status:'implementation-approved',decisionDate:'2026-01-01',url:'javascript:alert(1)'});
 assert.ok(!a.render('福岡県福岡市').includes('未確認リンク'));
 assert.match(a.render('東京都新宿区'),/未登録/);
 assert.ok(!a.render('東京都新宿区').includes('href='));
});
test('default off, persisted selection, old histories reset off, report hook',()=>{
 const checkbox=html.match(/<input[^>]*id="opt_masterplan"[^>]*>/)[0];
 assert.ok(!checkbox.includes('checked'));
 assert.match(checkbox,/onchange="syncMasterPlanSection/);
 assert.match(html,/'opt_snow','opt_masterplan'\]\.reduce/);
 assert.match(html,/checked=!!\(e.opts&&e.opts.opt_masterplan\)/);
 assert.match(html,/innerHTML=h;\s+window\._lastTitle=g.title;\s+if\(typeof syncMasterPlanSection/);
});
