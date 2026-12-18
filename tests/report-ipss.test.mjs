import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {population,render} from '../report-masterplan-auto.mjs';
import {discover} from '../functions/api/masterplan.js';
const m={pref:'福岡県',city:'古賀市',host:'www.city.koga.fukuoka.jp'};
test('nationwide projection: municipal plans use the city, not a ward or a same-name town',()=>{
 const missing=ReportMunicipalities.filter(([pref,n,city])=>!population({pref,city}).includes('国勢調査'));
 assert.deepEqual(missing.map(r=>r[2]),['色丹村','留夜別村','留別村','紗那村','蘂取村']);
 assert.match(population({...m,name:'古賀市天神４−２−３１'}),/58,786人.*53,950人/);
 assert.match(population({pref:'福島県',city:'相馬市'}),/浜通り地域全体/);
 assert.match(population({pref:'北海道',city:'札幌市',name:'札幌市中央区'}),/1,745,608人/);
 assert.match(population({pref:'福岡県',city:'糸島市'}),/糸島市全体/);
});
test('portal discovery excludes unrelated downloads and both official sources get a QR',async()=>{
 const source=await discover({...m,city:'試験市',host:'example.jp'},async u=>new Response(u.endsWith('/')?'<h1>都市計画</h1><a href="/plan.pdf">試験市都市計画マスタープラン（全編）</a><a href="/other.pdf">別紙</a>':''));
 assert.equal(source.pdfs.length,1);
 const ctx={};vm.runInNewContext(fs.readFileSync('vendor/qrcode.js','utf8'),ctx);
 globalThis.window={qrcode:ctx.qrcode};
 const html=render({...m,city:'試験市'},{status:'ready',source,story:{rows:[],areas:[],risks:[]},failures:[]});
 assert.equal(html.match(/<svg/g).length,2);
 assert.ok(html.includes('https://www.ipss.go.jp/')&&html.includes('https://example.jp/'));
});

test('five-year changes use only projection periods, while the 30-year baseline is census',()=>{
 assert.match(population(m),/4,007人減.*2040〜2045年（953人減）/);
 for(const [pref,name,city] of ReportMunicipalities){
  assert.doesNotMatch(population({pref,name,city}),/NaN|Infinity|undefined/);
 }
});
test('regional evidence and two links survive all reviewed briefs',()=>{
 for(const id of ['40223','01100','40230','12100']){
  const pack=JSON.parse(fs.readFileSync('data/masterplan-reviewed/'+id+'.json','utf8'));
  const [pref,name,city]=ReportMunicipalities.find(r=>r[2]===({'40223':'古賀市','01100':'札幌市','40230':'糸島市','12100':'千葉市'})[id]);
  const html=render({pref,name,city},{status:'ready',source:{url:pack.sourceURL,title:pack.title},story:pack.story,failures:[]});
  assert.doesNotMatch(html,/市町村全体の方針|個別物件への該当|ポイント<\/b>/);
  assert.match(html,/地域別の方針と期待される変化/);
  assert.ok(html.includes(pack.story.risks[0].display));
  assert.equal(html.match(/class="mp-cite"/g).length,2);
  if(id==='40223')assert.match(html,/天神では戸建て.*67戸.*51戸.*2015〜2020年度.*商業|天神では戸建て.*67戸.*51戸.*2015〜2020年度.*撤退/);
 }
});

test('integrated city vision uses the linked current book, not an archive',async()=>{
 const source=await discover({...m,city:'試験市',host:'example.jp'},async u=>new Response(u.endsWith('/')?'<h1>都市ビジョン</h1>都市計画マスタープランを統合<a href="/vision.pdf"><img alt="【本編】都市ビジョン"></a><a href="/old.pdf">旧都市計画マスタープラン（全編）</a>':''));
 assert.deepEqual(source.pdfs.map(p=>p.url),['https://example.jp/vision.pdf']);
});

import {comparison} from '../report-masterplan-auto.mjs';
test('all prefectures compare the same 2020–2050 period',()=>{
 const prefs=new Set();
 for(const [pref,,city] of ReportMunicipalities){
  prefs.add(pref);
  const h=population({pref,city});
  if(h.includes('国勢調査'))assert.ok(h.includes('mp-rates')&&h.includes('全国と同じ')&&h.includes(pref+'と同じ'),city);
 }
 assert.equal(prefs.size,47);
 assert.match(population({pref:'北海道',city:'札幌市'}),/-17.0％.*-26.9％.*-11.5％.*全国と同じ増減率の場合より <b>＋6\.6％.*北海道と同じ増減率の場合より <b>＋21\.0％/);
 assert.match(population({pref:'福岡県',city:'糸島市'}),/-12.8％.*-11.0％.*全国と同じ増減率の場合より <b>＋7\.2％.*福岡県と同じ増減率の場合より <b>＋2\.0％/);
 assert.match(comparison('北海道','市',-20),/北海道と同じ増減率の場合より <b>＋9\.4％/);
 assert.match(comparison('北海道','市',-20),/全国と同じ増減率の場合より <b>−3.6％/);
 assert.match(comparison('東京都','区',1),/東京都と同じ増減率の場合より <b>−1.5％/);
 assert.match(comparison('北海道','市',-17.01),/全国と同じ増減率の場合より <b>0.0％/);
 assert.equal(comparison('北海道','市',-30).match(/mp-neutral/g).length,2);
 assert.match(population({pref:'福岡県',city:'北九州市',name:'北九州市小倉北区'}),/全国と同じ増減率の場合より <b>＋4.5％.*福岡県と同じ増減率の場合より <b>−0.6％/);
 assert.match(comparison('北海道','市',-30),/-17.0％.*-26.9％.*-30.0％/);
 assert.match(comparison('福岡県','市',0),/全国と同じ増減率の場合より <b>＋20\.5％/);
});

import '../report-masterplan.js';
import data from '../report-ipss.mjs';
test('current designated-city wards compare against the parent city',()=>{
 const wards=ReportMunicipalities.filter(([,n,c])=>c.endsWith('市')&&n.endsWith('区'));
 assert.equal(wards.length,171);
 assert.equal(new Set(wards.map(r=>r[2])).size,20);
 for(const [pref,name,city] of wards){
  const html=population(ReportMasterPlan.municipality(pref+name+'1-1'));
  assert.ok(html.includes('全国と同じ')&&html.includes(pref+'と同じ')&&html.includes(name+'の人口')&&html.includes('mp-ward')&&html.includes(city+'全体'),name);
  const future=data[pref+name]?.[6]??({'浜松市中央区':510751,'浜松市浜名区':134766})[name];
  assert.ok(html.includes(future.toLocaleString('ja-JP')+'人'),name);
 }
 assert.match(population(ReportMasterPlan.municipality('福岡県北九州市小倉北区城内1-1')),/北九州市全体 <b>-22.4％.*小倉北区 <b>-13.3％.*減少が緩やか/);
 assert.match(population(ReportMasterPlan.municipality('福岡市早良区梅林6-10-41')),/福岡市全体 <b>\+0.6％.*早良区 <b>-6.1％/);
 for(const address of ['東京都中央区銀座1','福岡県糸島市前原1'])assert.doesNotMatch(population(ReportMasterPlan.municipality(address)),/mp-ward/);
});
