import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
const events = JSON.parse(fs.readFileSync(new URL('../events.json', import.meta.url)));
const source = fs.readFileSync(new URL('../functions/api/event-attendance.js', import.meta.url), 'utf8').replace("import schedule from '../../events.json';", 'const schedule = '+JSON.stringify(events)+';');
const {createHandler} = await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
const eventId='2026-09-26-hibaru';
class MemoryKV {
  data=new Map();
  async get(key,type){const value=this.data.get(key);return value===undefined?null:type==='json'?JSON.parse(value):value;}
  async put(key,value){this.data.set(key,value);}
  async list({prefix,cursor}){const all=[...this.data.keys()].filter(k=>k.startsWith(prefix)).sort();const start=+(cursor||0);return {keys:all.slice(start,start+1).map(name=>({name})),list_complete:start+1>=all.length,cursor:String(start+1)};}
}
function setup({member=true,date='2026-09-13T00:00:00Z',fail=false}={}) {
  const kv=new MemoryKV();
  const handler=createHandler(async()=>{if(fail)throw new Error('member_unavailable');return new Response(member?'_member("ok")':'_member("ng")');},()=>new Date(date));
  const send=async(body,opts={})=>{const response=await handler({request:new Request('https://otajuku-loans.pages.dev/api/event-attendance',{method:'POST',headers:{'Content-Type':'application/json',...(opts.headers||{})},body:JSON.stringify({eventId,email:'member@example.test',action:'read',...body})}),env:opts.noKV?{}:{ZAIKO_KV:kv}});return {status:response.status,...await response.json()};};
  return {kv,send};
}
const reply={action:'save',name:'確認 メンバー',comment:'よろしくお願いします',answers:{viewing:'yes',dinner:'no'}};
test('multiple simultaneous members persist independently; own update is not a duplicate',async()=>{
 const {send}=setup();await Promise.all([send(reply),send({...reply,name:'別のメンバー',email:'other@example.test'})]);
 let r=await send({});assert.equal(r.replies.length,2);assert.equal(r.totals.viewing.yes,2);assert.equal(r.totals.dinner.no,2);
 assert.equal((await send({...reply,answers:{viewing:'no',dinner:'yes'}})).ok,true);
 r=await send({});assert.equal(r.replies.length,2);assert.equal(r.totals.viewing.yes,1);assert.equal(r.totals.dinner.yes,1);
 assert.equal(JSON.stringify(r).includes('@'),false);assert.equal(r.mine.name,reply.name);
});
test('no maybe, incomplete sections, unknown sections or oversized name',async()=>{
 const {send,kv}=setup();
 for(const invalid of [{answers:{viewing:'maybe',dinner:'no'}},{answers:{viewing:'yes'}},{answers:{viewing:'yes',dinner:'no',other:'yes'}},{name:'a'.repeat(61)}])assert.equal((await send({...reply,...invalid})).status,400);
 assert.equal(kv.data.size,0);
});
test('server denies missing/non-member identity, wrong origin, unknown event and closed event',async()=>{
 assert.equal((await setup().send({...reply,email:''})).status,401);
 assert.equal((await setup({member:false}).send(reply)).status,403);
 assert.equal((await setup().send(reply,{headers:{Origin:'https://other.example'}})).status,403);
 assert.equal((await setup().send({...reply,eventId:'invented'})).status,404);
 assert.equal((await setup({date:'2026-09-26T11:00:00Z'}).send(reply)).status,409);
});
test('membership and storage errors never report success',async()=>{
 assert.equal((await setup({fail:true}).send(reply)).status,503);
 assert.equal((await setup().send(reply,{noKV:true})).status,503);
 const {send,kv}=setup();kv.put=async()=>{throw new Error('write failed');};assert.equal((await send(reply)).ok,false);
});
test('clearing a reply does not erase another member response',async()=>{
 const {send}=setup();await send(reply);await send({...reply,email:'other@example.test',name:'別のメンバー'});
 await send({action:'clear'});const r=await send({});assert.equal(r.mine,null);assert.equal(r.replies.length,1);
});
test('imported festival reply is recognized as mine; edits and withdrawal never duplicate it',async()=>{
 const {send,kv}=setup();const festival='2026-10-22-festival';
 const id=createHash('sha256').update('member@example.test').digest('hex');
 await kv.put('event-rsvp:v1:'+festival+':'+id,JSON.stringify({id,name:'移行前の名前',answers:{main:'yes'},comment:'以前のコメント',updatedAt:'2026-09-12T00:00:00Z'}));
 let r=await send({eventId:festival});assert.equal(r.mine.comment,'以前のコメント');assert.equal(r.totals.main.yes,1);
 await send({eventId:festival,action:'save',email:' MEMBER@EXAMPLE.TEST ',name:'変更後のフルネーム',answers:{main:'no'},comment:'変更しました'});
 r=await send({eventId:festival});assert.equal(r.replies.length,1);assert.equal(r.totals.main.yes,0);assert.equal(r.totals.main.no,1);assert.equal(r.mine.name,'変更後のフルネーム');
 assert.equal(JSON.stringify(r).includes('@'),false);
 await send({eventId:festival,action:'clear'});r=await send({eventId:festival});assert.equal(r.replies.length,0);
});
test('clear persists even if a replica has not seen the preceding write',async()=>{
 const {send,kv}=setup();await send(reply);
 const original=kv.get.bind(kv);kv.get=async()=>null;
 await send({action:'clear'});kv.get=original;
 assert.equal((await send({})).replies.length,0);
});
test('events without attendance reject read, save and clear, and store nothing',async()=>{
 const {send,kv}=setup();const empower='2026-09-15-event';
 for(const body of [{eventId:empower},{eventId:empower,...reply,answers:{main:'yes'}},{eventId:empower,action:'clear'}]) assert.equal((await send(body)).status,409);
 assert.equal(kv.data.size,0);
});
test('回答は追加された順で新しい人が上。編集しても位置は動かず、移行済みは名前順にならぶ',async()=>{
 const kv=new MemoryKV();let clock='2026-09-10T00:00:00Z';
 const handler=createHandler(async()=>new Response('_member("ok")'),()=>new Date(clock));
 const post=async body=>(await handler({request:new Request('https://otajuku-loans.pages.dev/api/event-attendance',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({eventId,email:'member@example.test',action:'read',...body})}),env:{ZAIKO_KV:kv}})).json();
 const names=async()=>(await post({})).replies.map(row=>row.name);
 await post({...reply,email:'first@example.test',name:'あ 先に回答'});
 clock='2026-09-11T00:00:00Z';await post({...reply,email:'second@example.test',name:'ん あとで回答'});
 assert.deepEqual(await names(),['ん あとで回答','あ 先に回答']);
 clock='2026-09-12T00:00:00Z';
 await post({...reply,email:'first@example.test',name:'あ 先に回答',answers:{viewing:'no',dinner:'yes'}});
 assert.deepEqual(await names(),['ん あとで回答','あ 先に回答']);
 // 取消してから再回答した人は、新しく追加された扱いで先頭に戻る。
 await post({email:'first@example.test',action:'clear'});
 clock='2026-09-13T00:00:00Z';await post({...reply,email:'first@example.test',name:'あ 先に回答'});
 assert.deepEqual(await names(),['あ 先に回答','ん あとで回答']);
 // createdAt を持たない移行済みの回答は updatedAt で代用し、一括移行で同時刻なら名前順。
 const imported=new MemoryKV();const festival='2026-10-22-festival';
 for(const name of ['ん 移行B','あ 移行A']) await imported.put('event-rsvp:v1:'+festival+':'+createHash('sha256').update(name).digest('hex'),JSON.stringify({id:createHash('sha256').update(name).digest('hex'),name,answers:{main:'yes'},comment:'',updatedAt:'2026-09-13T22:56:30.455Z'}));
 const read=await (await handler({request:new Request('https://otajuku-loans.pages.dev/api/event-attendance',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({eventId:festival,email:'member@example.test',action:'read'})}),env:{ZAIKO_KV:imported}})).json();
 assert.deepEqual(read.replies.map(row=>row.name),['あ 移行A','ん 移行B']);
});
test('event data is unique with separate viewing/dinner and complete existing schedule',()=>{
 const all=events.flatMap(m=>m.events);assert.equal(new Set(all.map(e=>e.id)).size,all.length);
 assert.equal(all.filter(e=>e.id===eventId).length,1);assert.equal(all.find(e=>e.id===eventId).sessions.length,2);
 assert.equal(all.find(e=>e.id==='2026-10-22-festival').fee,'8,000円（税込） ※飲食含む');
 assert.equal(all.find(e=>e.id==='2026-10-22-festival').attendanceUrl,undefined);
 assert.ok(all.every(e=>e.endAt && !e.chousei && (e.attendance===false ? !e.sessions : e.sessions.length)));
 // エンパワータイムは東京のリアル開催だけ出欠を取る。オンライン回はZoom入室リンクのみ。
 const empower=all.filter(e=>e.title.includes('エンパワータイム'));
 assert.ok(empower.length>=7);
 for(const e of empower) assert.equal(e.attendance===false, e.location!=='東京', e.id);
 assert.ok(empower.filter(e=>e.type==='オンライン').every(e=>e.meet || e.zoom));
 assert.equal(all.find(e=>e.id==='2026-11-12-event').sessions.length,1);
});

test('name autofill uses only the verified email, paginates and omits personal profile fields',async()=>{
 const {kv,send}=setup();
 await kv.put('member:v1:a',JSON.stringify({email:'other@example.test',name:'別の会員',phone:'private'}));
 await kv.put('member:v1:b',JSON.stringify({email:'member@example.test',name:'退会した方',status:'left'}));
 await kv.put('member:v1:c',JSON.stringify({email:' MEMBER@EXAMPLE.TEST ',name:'登録 太郎（トウロク タロウ）　45歳',status:'active',phone:'private',address:'private'}));
 const r=await send({});assert.equal(r.memberName,'登録 太郎');assert.equal(r.mine,null);
 assert.equal(JSON.stringify(r).includes('private'),false);assert.equal(JSON.stringify(r).includes('other@example'),false);
 await send(reply);const saved=await send({});assert.equal(saved.mine.name,reply.name);assert.equal(saved.memberName,'登録 太郎');
});
test('name autofill supports separate nameKanji and approved extras, without leaking another name',async()=>{
 const {kv,send}=setup();
 await kv.put('member:v1:a',JSON.stringify({email:'member@example.test',nameKanji:'登録 花子',name:'登録 花子（カナ） 30歳'}));
 assert.equal((await send({})).memberName,'登録 花子');
 await kv.put('member:extras:v1',JSON.stringify([{email:'member@example.test',name:'太田 圭一'}]));
 assert.equal((await send({})).memberName,'太田 圭一');
 assert.equal((await send({email:'unknown@example.test'})).memberName,'');
 const denied=setup({member:false});
 denied.kv.get=async()=>{throw new Error('Must not read roster before membership verification');};
 assert.equal((await denied.send({})).status,403);
});
test('optional roster failure does not prevent reading existing attendance',async()=>{
 const {kv,send}=setup();await send(reply);
 const get=kv.get.bind(kv);kv.get=async(key,type)=>{if(key==='member:extras:v1')throw new Error('profile unavailable');return get(key,type);};
 const r=await send({});assert.equal(r.status,200);assert.equal(r.memberName,'');assert.equal(r.mine.name,reply.name);
});

 test('Tokyo recording remains open through Nov 17 while live sessions close at start',async()=>{
 const eventId='2026-11-12-event';
 const body={eventId,action:'save',name:'確認',answers:{seminar:'no',party:'no',recording:'yes'}};
 const after=setup({date:'2026-11-13T00:00:00+09:00'});
 assert.equal((await after.send(body)).ok,true);
 assert.equal((await after.send({...body,answers:{...body.answers,seminar:'yes'}})).status,409);
 assert.equal((await after.send({...body,answers:{...body.answers,party:'yes'}})).status,409);
 assert.equal((await setup({date:'2026-11-17T23:59:59+09:00'}).send(body)).ok,true);
 assert.equal((await setup({date:'2026-11-18T00:00:00+09:00'}).send(body)).status,409);
 const early=setup({date:'2026-11-11T00:00:00+09:00'});
 assert.equal((await early.send({...body,answers:{seminar:'yes',party:'yes',recording:'no'}})).ok,true);
 after.kv.data=early.kv.data;
 assert.equal((await after.send({...body,answers:{seminar:'yes',party:'yes',recording:'no'}})).ok,true);
 assert.equal((await after.send({eventId,action:'clear'})).status,409);
 });

test('seminar choice excludes duplicate purchase and keeps dinner independent',async()=>{
 const {send}=setup({date:'2026-10-30T01:00:00Z'});
 const base={action:'save',eventId:'2026-11-12-event',name:'確認',comment:''};
 assert.equal((await send({...base,answers:{seminar:'yes',recording:'yes',party:'yes'}})).status,400);
 for(const answers of [{seminar:'yes',recording:'no',party:'no'},{seminar:'no',recording:'yes',party:'yes'},{seminar:'no',recording:'no',party:'yes'}]) {
  assert.equal((await send({...base,answers})).ok,true);
  assert.deepEqual((await send({eventId:base.eventId})).mine.answers,answers);
 }
});
test('recording-only remains available after live seminar deadline',async()=>{
 const {send}=setup({date:'2026-11-13T01:00:00Z'});
 const base={action:'save',eventId:'2026-11-12-event',name:'確認',comment:''};
 assert.equal((await send({...base,answers:{seminar:'no',recording:'yes',party:'no'}})).ok,true);
 assert.equal((await send({...base,answers:{seminar:'yes',recording:'no',party:'no'}})).status,409);
});

test('year-end party closed: preserve replies and reject save and clear', async()=>{
 const {send,kv}=setup({date:'2026-12-06T00:00:00Z'});
 const eventId='2026-12-10-event';
 const id=createHash('sha256').update('member@example.test').digest('hex');
 await kv.put('event-rsvp:v1:'+eventId+':'+id,JSON.stringify({id,name:'既存参加者',answers:{main:'yes'},comment:'',updatedAt:'2026-12-01T00:00:00Z'}));
 const before=await send({eventId}); assert.equal(before.closed,true); assert.equal(before.replies.length,1);
 assert.equal((await send({eventId,action:'save',name:'既存参加者',answers:{main:'no'}})).status,409);
 assert.equal((await send({eventId,action:'clear'})).status,409);
 const after=await send({eventId}); assert.deepEqual(after.replies,before.replies);
});
