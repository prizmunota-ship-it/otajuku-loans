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
