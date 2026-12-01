import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {webcrypto} from 'node:crypto';
const base=new URL('../',import.meta.url);
const member=fs.readFileSync(new URL('functions/api/member-check.js',base),'utf8');
const memberURL='data:text/javascript;base64,'+Buffer.from(member).toString('base64');
const src=fs.readFileSync(new URL('functions/api/jigyo-plans.js',base),'utf8').replace("'./member-check.js'",JSON.stringify(memberURL));
const {createHandler}=await import('data:text/javascript;base64,'+Buffer.from(src).toString('base64'));
const A='aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',B='bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
const map=new Map();const kv={get:async k=>map.get(k)?.data||null,put:async(k,v,o)=>map.set(k,{data:JSON.parse(v),metadata:o.metadata}),list:async({prefix})=>({keys:[...map].filter(([k])=>k.startsWith(prefix)).map(([name,v])=>({name,metadata:v.metadata})),list_complete:true})};
const fetcher=async(url,o)=>String(url).includes('/auth/v1/user')?new Response(JSON.stringify({id:o.headers.Authorization==='Bearer A'?A:B,email:'member@test.com'})):new Response('_memberCheck("ok")');
const handler=createHandler(fetcher);
const req=(token,method='GET',body,query='')=>({env:{ZAIKO_KV:kv},request:new Request('https://test.com/api/jigyo-plans'+query,{method,headers:{...(token?{Authorization:'Bearer '+token}:{}),'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{})})});
const data={pname:'テスト物件',rents:[],price_all:5000};
const record=()=>({planId:webcrypto.randomUUID(),revision:webcrypto.randomUUID(),title:'事業計画',data});
test('requires verified token; rejects nonmember and failed verification',async()=>{
 assert.equal((await handler(req(null))).status,401);
 assert.equal((await createHandler(async()=>new Response('',{status:401}))(req('A'))).status,401);
 const deny=createHandler(async(u,o)=>String(u).includes('/auth/v1/user')?fetcher(u,o):new Response('_memberCheck("ng")'));
 assert.equal((await deny(req('A'))).status,403);
 const fail=createHandler(async(u,o)=>String(u).includes('/auth/v1/user')?fetcher(u,o):new Response('invalid'));
 assert.equal((await fail(req('A'))).status,503);
});
test('two devices see edits; immutable prior and concurrent revisions survive; another user cannot read',async()=>{
 const first=record();assert.equal((await handler(req('A','POST',first))).status,201);
 assert.deepEqual((await (await handler(req('A','GET',null,'?revision='+first.revision))).json()).data,data);
 const second={...first,parent:first.revision,revision:webcrypto.randomUUID(),data:{...data,price_all:6000}};
 const third={...second,revision:webcrypto.randomUUID(),data:{...data,price_all:7000}};
 await Promise.all([handler(req('A','POST',second)),handler(req('A','POST',third))]);
 const list=await (await handler(req('A'))).json();assert.equal(list.items.filter(i=>i.planId===first.planId).length,3);
 assert.equal((await (await handler(req('A','GET',null,'?revision='+first.revision))).json()).data.price_all,5000);
 assert.equal((await handler(req('B','GET',null,'?revision='+first.revision))).status,404);
 assert.equal((await (await handler(req('B'))).json()).items.length,0);
 assert.equal((await handler(req('B','POST',{...second,revision:webcrypto.randomUUID()}))).status,409);
 assert.equal((await handler(req('A','POST',first))).status,200);
 assert.equal((await handler(req('A','POST',{...first,data:{...data,price_all:1}}))).status,409);
});
test('validates payload and same origin',async()=>{
 assert.equal((await handler(req('A','POST',{...record(),data:[]}))).status,400);
 const r=req('A');r.request.headers.set('Origin','https://evil.test');assert.equal((await handler(r)).status,403);
});
function browser(shared){
 const elements={};const node=()=>({hidden:false,value:'',textContent:'',innerHTML:'',dataset:{},querySelectorAll:()=>[],showModal(){},close(){}});
 const get=id=>elements[id]??=node();
 const store=new Map([['otajuku_email','member@test.com'],['jigyo_keikaku_v2',JSON.stringify(data)],['jigyo_hist_v1',JSON.stringify([{t:'旧計画',ts:1,d:data}])]]);
 let current=structuredClone(data);
 const ctx={document:{getElementById:get,createElement:node,body:{append(){}},head:{append(){}}},localStorage:{getItem:k=>store.get(k)||null,setItem:(k,v)=>store.set(k,v)},crypto:webcrypto,TextEncoder,AbortSignal,console,confirm:()=>true,location:{origin:'https://test.com'},fetch:async(url,options)=>shared({env:{ZAIKO_KV:kv},request:new Request('https://test.com'+url,options)})};
 ctx.window={jigyoBridge:{read:()=>structuredClone(current),write:d=>current=structuredClone(d),history:()=>JSON.parse(store.get('jigyo_hist_v1'))},supabase:{createClient:()=>({auth:{getSession:async()=>({data:{session:{access_token:'A',user:{email:'member@test.com'}}}})}})}};
 vm.createContext(ctx);vm.runInContext(fs.readFileSync(new URL('jigyo-sync.js',base),'utf8'),ctx);
 return {ctx,elements,store,get,current:()=>current};
}
const settle=()=>new Promise(r=>setTimeout(r,30));
test('legacy migration is repeatable without deleting local data, and independent browser opens saved plan',async()=>{
 const a=browser(handler),b=browser(handler);const old=[...a.store];
 a.ctx.window.openJigyoSync();await settle();
 await a.get('jc-migrate').onclick();const n=map.size;await a.get('jc-migrate').onclick();assert.equal(map.size,n);
 for(const [k,v] of old)assert.equal(a.store.get(k),v);
 const list=await (await handler(req('A'))).json();const item=list.items.find(i=>i.title==='旧計画');
 b.ctx.window.openJigyoSync();await settle();b.get('jc-list').onclick({target:{dataset:{open:item.revision}}});await settle();
 assert.equal(b.current().price_all,5000);assert.equal(JSON.parse(b.store.get('jigyo_preserved_v1')).length,1);
 b.get('jc-title').value='スマホ編集';await b.get('jc-save').onclick();
 const list2=await (await handler(req('A'))).json();assert.ok(list2.items.some(i=>i.title==='スマホ編集'));
});
test('offline save reports failure and retains local data',async()=>{
 const a=browser(async()=>{throw Error('offline')});a.ctx.window.openJigyoSync();await settle();const old=[...a.store];await a.get('jc-save').onclick();assert.match(a.get('jc-status').textContent,/offline/);assert.deepEqual([...a.store],old);
});
