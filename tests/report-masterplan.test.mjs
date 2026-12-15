import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const html=fs.readFileSync(new URL('../report.html',import.meta.url),'utf8');
const script=fs.readFileSync(new URL('../report-masterplan.js',import.meta.url),'utf8');
const registry=fs.readFileSync(new URL('../report-municipalities.js',import.meta.url),'utf8');
function api(){const c={URL};vm.createContext(c);vm.runInContext(registry,c);vm.runInContext(script,c);return c.ReportMasterPlan;}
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
 assert.match(a.render('東京都新宿区'),/自治体公式サイト内/);
 assert.match(a.render('東京都新宿区'),/直リンク・要約は未確認/);
});
test('default on, persisted selection, old histories reset off, report hook',()=>{
 const checkbox=html.match(/<input[^>]*id="opt_masterplan"[^>]*>/)[0];
 assert.ok(checkbox.includes('checked'));
 assert.match(checkbox,/onchange="syncMasterPlanSection/);
 assert.match(html,/'opt_snow','opt_masterplan'\]\.reduce/);
 assert.match(html,/checked=!!\(e.opts&&e.opts.opt_masterplan\)/);
 assert.match(html,/dataset\.masterplanAddress=locationPlan\?locationPlan\.pref\+locationPlan\.name:g\.title;\s+if\(typeof syncMasterPlanSection/);
});
test('nationwide coverage resolves municipality and scoped official search without street data',()=>{
 const a=api();
 const cases=[
 ['北海道札幌市中央区北1条','札幌市','www.city.sapporo.jp'],
 ['東京都府中市宮西町','府中市','www.city.fuchu.tokyo.jp'],
 ['広島県府中市府中町','府中市','www.city.fuchu.hiroshima.jp'],
 ['東京都港区芝公園','港区','www.city.minato.tokyo.jp'],
 ['神奈川県横浜市中区本町','横浜市','www.city.yokohama.lg.jp'],
 ['北海道余市郡余市町黒川町','余市町','www.town.yoichi.hokkaido.jp'],
 ['富山県中新川郡上市町法音寺','上市町','www.town.kamiichi.toyama.jp'],
 ['三重県四日市市諏訪町','四日市市','www.city.yokkaichi.lg.jp'],
 ['沖縄県那覇市泉崎','那覇市','www.city.naha.okinawa.jp']];
 for(const [addr,city,host] of cases){const m=a.municipality(addr);assert.equal(m.city,city);assert.equal(m.host,host);const q=new URL(a.searchUrl(m)).searchParams.get('q');assert.ok(q.includes('site:'+host));assert.ok(!q.includes(addr));}
});
test('all registry prefectures, cities and wards resolve; partial addresses do not guess',()=>{
 const c={};vm.createContext(c);vm.runInContext(registry,c);const a=api();
 assert.equal(new Set(c.ReportMunicipalities.map(r=>r[0])).size,47);
 for(const r of c.ReportMunicipalities){const m=a.municipality(r[0]+r[1]+'1丁目');assert.equal(m.city,r[2]);assert.equal(m.pref,r[0]);}
 assert.equal(a.municipality('府中市'),null);
 assert.equal(a.match('福岡県糸島市福岡市マンション'),null);
 assert.ok(!a.render('府中市').includes('google.com'));
});
test('negative information distinguishes official concerns, resident opinions and unknown',()=>{
 const a=api(),out=a.render('福岡県久留米市国分町');
 assert.match(out,/課題・注意点/);assert.match(out,/行政の課題認識/);assert.match(out,/住民意見・2026年/);
 for(const name of ['城島','田主丸','三潴','JR久留米駅','西鉄久留米駅'])assert.ok(out.includes(name));
 assert.match(out,/区域該当は未判定/);assert.match(out,/改定予定/);
 for(const addr of ['東京都港区','大分県大分市'])assert.match(a.render(addr),/問題がないことを意味しません/);
 a.match('福岡県久留米市').concerns.push({area:'捏造エリア',kind:'予測',text:'推測',url:'javascript:alert(1)'});
 assert.ok(!a.render('福岡県久留米市').includes('捏造エリア'));
});
test('source URL and offline QR survive print; page update is not plan revision',()=>{
 const a=api(); const p=a.match('福岡県北九州市');const out=a.render('福岡県北九州市');
 assert.match(out,/計画改定：2018年3月/);assert.match(out,/掲載ページ更新：2025年4月14日/);
 assert.match(out,/mp-source-print/);assert.match(out,/原資料URLのQRコード/);assert.ok(out.includes('>'+p.url+'</a>'));
 for(const addr of ['福岡県福岡市','福岡県久留米市','大分県大分市'])assert.match(a.render(addr),/viewBox=/);
 const unknown=a.render('東京都港区');assert.ok(!unknown.includes('原資料URLのQRコード'));
});
