import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import crypto from 'node:crypto';import {selectVerified} from '../report-masterplan-verified.mjs';
const pack=JSON.parse(fs.readFileSync(new URL('../data/masterplan-reviewed/01100.json',import.meta.url)));
const source={url:pack.sourceURL,title:pack.title};const hashes=Object.fromEntries(pack.documents.map(d=>[d.url,d.sha256]));
test('review is gated on official source URL, plan edition, and every source digest',()=>{
 assert.ok(selectVerified(pack,source,hashes));
 assert.equal(selectVerified(pack,{...source,url:'https://other.city.jp/plan'},hashes),null);
 assert.equal(selectVerified(pack,{...source,title:'revised plan'},hashes),null);
 assert.equal(selectVerified(pack,source,{}),null);
 const changed={...hashes,[pack.documents[1].url]:'changed'};assert.equal(selectVerified(pack,source,changed),null);
});
test('Sapporo reviewed brief preserves numerical outlooks, policy status and key areas',()=>{
 const s=selectVerified(pack,source,hashes);assert.equal(s.rows.length,2);assert.equal(s.areas.length,3);
 assert.ok(s.rows[0].current.display.includes('推計'));assert.ok(s.rows[1].current.display.includes('24.4％'));
 assert.ok(s.areas[0].display.includes('真駒内・篠路・清田'));assert.ok(s.statusText.includes('別途確認'));
 const items=[s.target,...s.rows.flatMap(r=>[r.current,r.future]),...s.areas,...s.risks];assert.ok(items.reduce((n,x)=>n+x.display.length,0)<600);
 assert.equal(new Set(items.map(x=>x.display)).size,items.length);
});
test('Itoshima reviewed brief keeps three station policies separate and source-bound',()=>{
 const p=JSON.parse(fs.readFileSync(new URL('../data/masterplan-reviewed/40230.json',import.meta.url)));
 const h=Object.fromEntries(p.documents.map(d=>[d.url,d.sha256]));const s=selectVerified(p,{url:p.sourceURL,title:p.title},h);
 assert.equal(p.documents.length,7);assert.equal(s.rows.length,2);assert.equal(s.areas.length,3);
 assert.ok(s.areas[0].display.includes('筑前前原駅'));assert.ok(s.areas[1].display.includes('波多江駅'));assert.ok(s.areas[2].display.includes('糸島高校前駅'));
 assert.ok(s.areas.every(x=>x.display.startsWith('【方針】')));
 delete h[p.documents[3].url];assert.equal(selectVerified(p,{url:p.sourceURL,title:p.title},h),null);
});
