const digest=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s)))).map(x=>x.toString(16).padStart(2,'0')).join('');
export async function onRequest({request,env}){
const json=(x,status=200)=>new Response(JSON.stringify(x),{status,headers:{'Content-Type':'application/json','Cache-Control':'no-store'}});
if(request.method!=='POST'||Date.now()>1795912406741)return json({ok:false},410);
if(await digest(request.headers.get('Authorization')?.replace(/^Bearer /,'')||'')!=='26923e15dad10fe75eca0f7c2addd9cf17514bcc9dc9ba0c032a40dd55e05023')return json({ok:false},403);
const raw=await request.text();if(await digest(raw)!=='350e10af542ffaa97055675ea42a037a355ba531e6a599d0211806309661708a')return json({ok:false},400);
const kv=env.ZAIKO_KV, members=(await kv.get('member:extras:v1','json'))||[];let cursor;
do{const p=await kv.list({prefix:'member:v1:',limit:1000,...(cursor?{cursor}:{})});for(const k of p.keys){const r=await kv.get(k.name,'json');if(r)members.push(r);}cursor=p.list_complete?null:p.cursor;}while(cursor);
const norm=s=>(s||'').split(/[（(\s　]/)[0]; const result=[];
for(const r of JSON.parse(raw).rows){
const matches=members.filter(m=>m.status!=='left'&&m.email&&r.aliases.some(a=>norm(m.nameKanji||m.name)===a));
const emails=[...new Set(matches.map(m=>m.email.trim().toLowerCase()))];if(emails.length>1)return json({ok:false,error:'ambiguous',name:r.name},409);
const id=emails.length?await digest(emails[0]):r.name==='太田'?await digest('prizmun.ota@gmail.com'):await digest('guest:'+r.event+':'+r.name);
const key='event-rsvp:v1:'+r.event+':'+id;const previous=await kv.get(key,'json');
if(new URL(request.url).searchParams.get('mode')==='verify'){result.push({event:r.event,member:!!emails.length,row:previous});continue;}
if(previous?.withdrawn)return json({ok:false,error:'withdrawn'},409);
const now=new Date().toISOString();const next={...previous,id,name:r.name,answers:{...previous?.answers,main:'yes'},comment:previous?.comment||'',createdAt:previous?.createdAt||now,updatedAt:now};await kv.put(key,JSON.stringify(next));result.push({event:r.event,member:!!emails.length,row:next});
}return json({ok:true,rows:result});}
