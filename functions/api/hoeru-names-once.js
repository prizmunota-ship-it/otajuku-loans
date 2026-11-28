const digest = async s => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))).map(x=>x.toString(16).padStart(2,'0')).join('');
export async function onRequest({request,env}) {
 const json=(x,status=200)=>new Response(JSON.stringify(x),{status,headers:{'Content-Type':'application/json','Cache-Control':'no-store'}});
 if(request.method!=='POST'||Date.now()>1795912415425) return json({ok:false},410);
 const token=request.headers.get('Authorization')?.replace(/^Bearer /,'')||'';
 if(await digest(token)!=='26effb464f37be85de27cc9e205e1cc9b409e014d0c99320c681dbf4497585a0') return json({ok:false},403);
 const raw=await request.text();
 if(await digest(raw)!=='8918f800ca72624f431f8af7cdc12492b7166643f54a4bf76672e4ec5ee11299') return json({ok:false},400);
 const {rows}=JSON.parse(raw), result=[];
 for(const row of rows){
 const key='event-rsvp:v1:'+row.event+':'+row.id;
 const previous=await env.ZAIKO_KV.get(key,'json');
 if(new URL(request.url).searchParams.get('mode')==='verify'){result.push(previous);continue;}
 const now=new Date().toISOString();
 const next={...previous,id:row.id,name:row.name,answers:{...previous?.answers,main:'yes'},comment:previous?.comment||'',createdAt:previous?.createdAt||now,updatedAt:now};
 if(previous?.withdrawn) return json({ok:false,error:'withdrawn_needs_review'},409);
 await env.ZAIKO_KV.put(key,JSON.stringify(next)); result.push(next);
 }
 return json({ok:true,rows:result});
}
