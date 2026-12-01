import {createHandler as memberHandler} from './member-check.js';
const AUTH='https://xhbgmnousqkoiqaruprr.supabase.co';
const KEY='sb_publishable_ZhUJDpEF1nCnMYunq27dzg_vcdmjPlc';
const json=(body,status=200)=>new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
const uuid=s=>typeof s==='string'&&/^[a-f0-9-]{36}$/i.test(s);
export function createHandler(fetcher=fetch){return async({request,env})=>{
 if(!['GET','POST'].includes(request.method))return json({error:'method'},405);
 const url=new URL(request.url),origin=request.headers.get('Origin');
 if(origin&&origin!==url.origin)return json({error:'origin'},403);
 const token=request.headers.get('Authorization');
 if(!token?.startsWith('Bearer '))return json({error:'共有保存にログインしてください'},401);
 try{
  const auth=await fetcher(AUTH+'/auth/v1/user',{headers:{apikey:KEY,Authorization:token},signal:AbortSignal.timeout(15000)});
  if(!auth.ok)return json({error:'もう一度ログインしてください'},401);
  const user=await auth.json();
  if(!uuid(user.id)||!user.email)return json({error:'認証を確認できません'},401);
  const membership=await memberHandler(fetcher)({request:new Request(url.origin+'/api/member-check',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:user.email})})});
  if(!membership.ok)return json({error:'会員確認に接続できません。時間をおいてお試しください'},503);
  if((await membership.json()).result!=='ok')return json({error:'会員登録を確認できません'},403);
  const kv=env.ZAIKO_KV;if(!kv)return json({error:'保存先に接続できません'},503);
  const prefix='jigyo:revisions:v1:'+user.id+':';
  if(request.method==='GET'){
   const id=url.searchParams.get('revision');
   if(id){if(!uuid(id))return json({error:'id'},400);const record=await kv.get(prefix+id,'json');return record?json(record):json({error:'見つかりません'},404);}
   let keys=[],cursor;do{const page=await kv.list({prefix,cursor});keys.push(...page.keys);cursor=page.list_complete?undefined:page.cursor;}while(cursor);
   return json({email:user.email,items:keys.map(k=>k.metadata).filter(Boolean).sort((a,b)=>b.at.localeCompare(a.at)||b.revision.localeCompare(a.revision))});
  }
  if(!request.headers.get('Content-Type')?.startsWith('application/json'))return json({error:'形式が不正です'},415);
  const raw=await request.text();if(raw.length>200000)return json({error:'データが大きすぎます'},413);
  let b;try{b=JSON.parse(raw);}catch{return json({error:'形式が不正です'},400);}
  if(!uuid(b.planId)||!uuid(b.revision)||typeof b.title!=='string'||!b.title.trim()||b.title.length>120||!b.data||typeof b.data!=='object'||Array.isArray(b.data)||!Array.isArray(b.data.rents)||b.data.rents.length>200|| (b.parent!=null&&!uuid(b.parent)))return json({error:'計画書の形式を確認してください'},400);
  // Every save is immutable: concurrent edits never erase another device's work.
  const existing=await kv.get(prefix+b.revision,'json');
  if(existing){if(existing.planId!==b.planId||JSON.stringify(existing.data)!==JSON.stringify(b.data)||existing.title!==b.title)return json({error:'保存番号が重複しました。再度保存してください'},409);return json(existing);}
  if(b.parent){const parent=await kv.get(prefix+b.parent,'json');if(!parent||parent.planId!==b.planId)return json({error:'元の計画書を再読込してください'},409);}
  const record={planId:b.planId,revision:b.revision,parent:b.parent||null,title:b.title.trim(),at:new Date().toISOString(),data:b.data};
  const {data,...metadata}=record;
  await kv.put(prefix+b.revision,JSON.stringify(record),{metadata});
  return json(record,201);
 }catch{return json({error:'通信に失敗しました。端末のデータは残っています'},503);}
};}
export const onRequest=createHandler();
