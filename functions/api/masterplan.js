// No paid search/AI API. Retrieve only the municipality's registered official host.
import '../../report-municipalities.js';
const rows=globalThis.ReportMunicipalities;
const seeds={
 '千葉県千葉市':'https://www.city.chiba.jp/toshi/seisaku/chiba-machi-vision.html',
 '福岡県糸島市':'https://www.city.itoshima.lg.jp/s021/020/010/020/020/toshi-plan.html',
 '福岡県古賀市':'https://www.city.koga.fukuoka.jp/cityhall/work/toshikeikaku/044.php',
 '大阪府大阪市':'https://www.city.osaka.lg.jp/toshikeikaku/page/0000611512.html',
 '北海道札幌市':'https://www.city.sapporo.jp/s360/11546.html',
 '福岡県北九州市':'https://www.city.kitakyushu.lg.jp/contents/07900278.html',
 '福岡県福岡市':'https://www.city.fukuoka.lg.jp/jutaku-toshi/toshikeikaku/machi/toshikeikaku-mp.html',
 '福岡県久留米市':'https://www.city.kurume.fukuoka.jp/1050kurashi/2070machi/3030toshi/2011-0913-1119-197.html',
 '大分県大分市':'https://www.city.oita.oita.jp/o169/machizukuri/toshi/1299136410170.html'
};
export function safeURL(value,host,base){
 try{const u=new URL(value,base);return u.protocol==='https:'&&u.hostname===host&&!u.port&&!u.username&&!u.password?u.href.split('#')[0]:null;}catch{return null;}
}
export function plain(s){return String(s).replace(/<(script|style|nav|header|footer)\b[^>]*>[\s\S]*?<\/\1>/gi,'').replace(/<[^>]+>/g,' ').replace(/&nbsp;|&#160;/g,' ').replace(/&amp;/g,'&').replace(/&quot;/g,'"').replace(/&#(\d+);/g,(_,n)=>String.fromCharCode(+n)).replace(/\s+/g,' ').trim();}
export function links(html,base,host){return [...html.matchAll(/<a\b[^>]*href\s*=\s*["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi)].map(m=>{
 let title=plain(m[2]);
 if(/^[（(]?PDF[\s：:0-9.,MBKmbk）)]+$/.test(title)){
  const start=Math.max(html.lastIndexOf('<p',m.index),html.lastIndexOf('<li',m.index),html.lastIndexOf('<td',m.index),html.lastIndexOf('<dd',m.index));
  if(start>=0)title=plain(html.slice(start,m.index)).slice(-100)+' '+title;
 }
 return {url:safeURL(m[1].replace(/&amp;/g,'&').replace(/^http:\/\//,'https://'),host,base),title};}).filter(x=>x.url);}
// Follow an official root's permanent move only to the same municipality's LG domain.
export async function canonicalMunicipality(m,fetcher=fetch){
 try{const r=await fetcher('https://'+m.host+'/',{redirect:'manual',signal:AbortSignal.timeout(12000)});
  if([301,308].includes(r.status)){const u=new URL(r.headers.get('location'),'https://'+m.host);const old=m.host.replace(/^www\d*\./,'').split('.');const next=u.hostname.replace(/^www\d*\./,'').split('.');
   if(u.protocol==='https:'&&!u.port&&next[0]===old[0]&&next[1]===old[1]&&u.hostname.endsWith('.lg.jp'))return {...m,host:u.hostname};}
 }catch{}return m;
}

const regional=/都市計画区域.*(?:整備.*開発.*保全|マスタープラン)/;
const plan=/都市計画.{0,8}(?:マスタープラン|基本方針)|(?:都市|都市づくり|まちづくり)マスタープラン|都市計画に関する基本的な方針/;
export function priority(x){let s=0;const t=x.title+' '+x.url;
 if(plan.test(t))s+=100;
 if(regional.test(t))s+=80;
 // Match plan path segments, not the letters inside municipal names (itoshimashi).
 if(/(?:^|[\s/_.-])(?:master.?plan|toshimas(?:u)?|toshi[-_]?plan|toshikeikaku[^/]*mp|toshi[^/]*master)(?:[\s/_.-]|$)/i.test(t))s+=55;
 if(/toshi.?k[ei]+kaku.*(?:gaiyo|koso)|machi.*(?:keikaku|kekaku).*index/i.test(x.url))s+=10;
 if(/都市計画/.test(x.title))s+=20;
 if(/まちづくり|都市づくり|都市整備|基本方針|基本構想/.test(x.title))s+=25;
 if(/サイトマップ/.test(x.title))s+=30;
 if(/都市づくり|総合調整/.test(x.title))s+=30;
 if(/組織|業務|個別施設|許可|証明|確認|縦覧|契約|募集/.test(x.title))s-=30;
 if(/(?:\/|^)index\.html?$|\/$/.test(x.url)&&/都市|まちづくり/.test(x.title))s+=20;
 if(/手続|申請|制限|審議会|議事|新着情報|ご意見|要望/.test(x.title))s-=20;
 if(/都市計画|都市づくり|まちづくり|都市整備|計画・|計画一覧/.test(t))s+=15;
 if(/市政|行政|政策|sitemap|サイトマップ/.test(t))s+=5;
 if(/市政情報|市の政策|各種計画|都市政策|総合計画/.test(x.title))s+=35;
 if(/区のまちづくり|都市景観|都市計画税|申請書|届出|様式/.test(x.title))s-=40;
 if(/素案|原案|案について|パブリック|議事|委員会|審議会|策定過程|募集|旧計画|前計画/.test(t))s-=200;
 return s;
}
export async function retrieve(url,host,{pdf=false,fetcher=fetch}={}){
 let current=safeURL(url,host);if(!current)throw new Error('official_host_required');
 for(let n=0;n<4;n++){
  const r=await fetcher(current,{redirect:'manual',signal:AbortSignal.timeout(12000),headers:{'User-Agent':'OtajukuPlanReader/1.0','Accept':pdf?'application/pdf':'text/html,application/xml,text/plain'}});
  if(r.status>=300&&r.status<400){current=safeURL(r.headers.get('location'),host,current);if(!current)throw new Error('external_redirect');continue;}
  if(!r.ok)throw new Error('source_http_'+r.status);
  const max=pdf?48*1024*1024:4*1024*1024;
  if(+(r.headers.get('content-length')||0)>max)throw new Error('source_too_large');
  const reader=r.body.getReader();const chunks=[];let size=0;
  while(true){const {value,done}=await reader.read();if(done)break;size+=value.length;if(size>max){await reader.cancel();throw new Error('source_too_large');}chunks.push(value);}
  const bytes=new Uint8Array(size);let at=0;for(const c of chunks){bytes.set(c,at);at+=c.length;}
  if(pdf){if(new TextDecoder().decode(bytes.slice(0,5))!=='%PDF-')throw new Error('not_pdf');return bytes;}
  const type=r.headers.get('content-type')||'';
  if(/application\/pdf/.test(type))throw new Error('not_html');
  const encoding=/charset=["']?([\w-]+)/i.exec(type)?.[1]||'utf-8';
  return {url:current,html:new TextDecoder(encoding).decode(bytes)};
 }
 throw new Error('redirect_limit');
}
// Robots exclusion applies to discovery and PDF retrieval; no access-denial bypass.
export function blocked(path,robots){
 let applicable=false;const denied=[];
 for(const raw of robots.split(/\r?\n/)){const l=raw.replace(/#.*/,'').trim();const a=/^user-agent:\s*(.*)/i.exec(l);if(a){applicable=a[1].trim()==='*';continue;}
  const d=/^disallow:\s*(.+)/i.exec(l);if(applicable&&d){const pattern=d[1].trim().replace(/[.+?^{}()|[\]\\]/g,'\\$&').replace(/\*/g,'.*');try{if(new RegExp('^'+pattern).test(path))denied.push(pattern);}catch{}}}
 return denied.length>0;
}
// Keep the original split PDFs when there is no clear full-volume link.
export function selectPlanFiles(files){
 const uniq=[...new Map(files.map(x=>[x.url.split('#')[0],x])).values()];
 const title=x=>x.title.normalize('NFKC').replace(/\s/g,'');
 const main=uniq.filter(x=>!(/^(?:第\d+回)?(?:議事録|会議録|次第|議事次第|配布資料|審議会資料)|(?:^|_)(?:shidai|sidai|dai\d+kai_shiryou)\.pdf/i.test(title(x))||/_(?:shidai|sidai|dai\d+kai_shiryou)\.pdf$/i.test(x.url)));
 const all=main.filter(x=>/^(?:[^()]*?)(?:都市計画マスタープラン|都市計画基本方針)(?:\((?:本編|全体版|一括版)\))?(?:\(PDF[^)]*\))?$/.test(title(x))&&!/案|概要|資料編|地域別|^第|参考/.test(title(x)));
 const chapters=main.filter(x=>/^第[0-9一二三四五六七八九十]+章/.test(title(x)));
 if(all.length===1&&chapters.length>=2&&!main.some(x=>/追補|正誤|変更箇所|別冊.+(?:構想|方針|計画)/.test(title(x))))return all;
 return main.length?main:uniq;
}
export async function discover(m,fetcher=fetch,startURL=null){
 const rawFetch=fetcher;let requests=0;
 fetcher=(...args)=>{if(++requests>45)throw new Error('discovery_budget');return rawFetch(...args);};
 m=await canonicalMunicipality(m,fetcher);const root='https://'+m.host;let robots='';
 try{robots=(await retrieve(root+'/robots.txt',m.host,{fetcher})).html;}catch(e){if(/source_http_(401|403|429)/.test(e.message))throw e;}
 const read=async u=>{if(blocked(new URL(u).pathname,robots))throw new Error('robots_disallowed');return retrieve(u,m.host,{fetcher});};
 const queue=[];const seen=new Set();const candidates=[];
 if(startURL){const url=safeURL(startURL,m.host);if(!url)throw new Error('official_host_required');
  if(blocked(new URL(url).pathname,robots))throw new Error('robots_disallowed');
  if(/\.pdf(?:\?|$)/i.test(url))return {url,title:m.city+' 都市計画マスタープラン（指定資料）',text:'',pdfs:[{url,title:'指定した公式PDF'}],omitted:false,municipality:m,checkedAt:new Date().toISOString().slice(0,10),method:'official-document-extract'};
  queue.push({url,title:'都市計画マスタープラン',score:300});}
 if(seeds[m.pref+m.city])queue.push({url:seeds[m.pref+m.city],title:'都市計画マスタープラン',score:200});
 queue.push({url:root+'/',title:'',score:1});
 // XML sitemaps permit discovery even if the homepage does not link directly to plans.
 const maps=[...robots.matchAll(/^sitemap:\s*(\S+)/gim)].map(x=>safeURL(x[1],m.host)).filter(Boolean);
 if(!maps.length)maps.push(root+'/sitemap.xml');
 const mapQueue=maps.slice(0,2),mapSeen=new Set();
 while(mapQueue.length&&mapSeen.size<6){const u=mapQueue.shift();if(mapSeen.has(u))continue;mapSeen.add(u);
  try{const {html}=await read(u);const index=/<sitemapindex\b/i.test(html);
   for(const x of html.matchAll(/<loc>\s*([^<]+)<\/loc>/g)){const url=safeURL(x[1].replace(/&amp;/g,'&').replace(/^http:\/\//,'https://'),m.host);
    if(!url)continue;if(index){mapQueue.push(url);continue;}const score=priority({url,title:''});if(score>=15)queue.push({url,title:'',score});
   }
  }catch{}
 }
 let reads=0;
 while(queue.length&&reads<40){
  queue.sort((a,b)=>b.score-a.score);const item=queue.shift();if(seen.has(item.url)||/\.(?:pdf|docx?|xlsx?|pptx?|zip|jpe?g|png)(?:\?|$)/i.test(item.url))continue;seen.add(item.url);reads++;
  let page;try{page=await read(item.url);}catch{continue;}
  if(page.url!==item.url&&seen.has(page.url))continue;seen.add(page.url);
  const titles=[...page.html.matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1>/gi)].map(x=>plain(x[1])).filter(Boolean);
  const title=titles.find(x=>plan.test(x)||regional.test(x))||titles[0]||plain(/<title>([\s\S]*?)<\/title>/i.exec(page.html)?.[1]||'');
  const all=links(page.html,page.url,m.host);
  // Integrated plans sometimes link the current book from its cover and archive previous plans below.
  if(/都市計画マスタープラン/.test(plain(page.html))&&/統合|一体化/.test(plain(page.html))){
   const covers=links(page.html.replace(/<img\b[^>]*alt="([^"]+)"[^>]*>/gi,' $1 '),page.url,m.host)
    .filter(x=>/【本編】/.test(x.title)&&title.length>=4&&x.title.includes(title)&&/\.pdf$/i.test(x.url)&&!blocked(new URL(x.url).pathname,robots));
   if(covers.length===1){
    candidates.push({url:page.url,title,planKind:'municipal',text:covers[0].title,pdfs:covers});
    if(page.url===seeds[m.pref+m.city])break;
   }
  }
  // An urban planning portal may host several unrelated plans. Select only an unambiguous full plan.
  if(!plan.test(title)&&!regional.test(title)&&!/旧版|過去|審議会|素案|策定経過/.test(title)){
   const plans=all.filter(x=>plan.test(x.title)&&!regional.test(x.title)&&/全編|全体版|全文|一括/.test(x.title)&&/\.pdf(?:\?|$)/i.test(x.url)
    &&!/(?:旧|概要|案）|案\)|素案|原案|改定案|改訂案|地域別|資料編|意見|議案|策定案|計画案)/.test(x.title)&&!blocked(new URL(x.url).pathname,robots));
   if(plans.length===1){
    candidates.push({url:page.url,title:m.city+'都市計画マスタープラン',planKind:'municipal',text:plans[0].title,pdfs:plans});
    if(page.url===seeds[m.pref+m.city])break;
   }
  }
  if((plan.test(title)||regional.test(title))&&!/策定経過|策定過程|検討委員|審議会/.test(title)&&!(m.city.endsWith('市')&&/区プラン|区まちづくり|地区別/.test(title))&&priority({title,url:page.url})>50){
   const body=(/<main\b[^>]*>([\s\S]*?)<\/main>/i.exec(page.html)||/<!--\s*本文[^>]*-->([\s\S]*?)<!--/i.exec(page.html))?.[1]||page.html;
   const pdfs=links(body,page.url,m.host).filter(x=>(/\.pdf(?:\?|$)/i.test(x.url)||/PDF|ＰＤＦ/.test(x.title))&&!blocked(new URL(x.url).pathname,robots)&&! /議事|議案|委員|名簿|要綱|意見|パブリック|素案|原案|新旧対照|アンケート|旧計画|前計画|旧版/.test(x.title));
   if(pdfs.length)candidates.push({url:page.url,title,planKind:regional.test(title)?'regional':'municipal',text:plain(body),pdfs:[...new Map(pdfs.map(x=>[x.url,x])).values()]});
  }
  for(const x of all){const score=priority(x);if(score>0&&!seen.has(x.url))queue.push({...x,score});}
  // Read linked newer editions before selecting; stop after a small candidate neighbourhood.
  if(candidates.some(x=>x.planKind==='municipal')&&reads>=Math.min(40,seen.has(root+'/')?10:12))break;
 }
 if(!candidates.length)throw new Error('plan_not_found');
 const edition=t=>Math.max(0,...[...t.matchAll(/20\d{2}|令和\s*([元\d]+)\s*年|平成\s*([元\d]+)\s*年/g)].map(x=>x[1]?2018+(x[1]==='元'?1:+x[1]):x[2]?1988+(x[2]==='元'?1:+x[2]):+x[0]));
 candidates.sort((a,b)=>Number(a.planKind==='regional')-Number(b.planKind==='regional')||edition(b.title)-edition(a.title)||b.pdfs.length-a.pdfs.length);
 const p=candidates[0];
 // Prefer original chapters to a duplicated overview; retain all source links for transparency.
 const full=p.pdfs.filter(x=>! /概要|gaiyou|summary/i.test(x.title+' '+x.url));
 let selected=full.length?full:p.pdfs;
 selected=selectPlanFiles(selected);
 const complete=selected.filter(x=>/（本編）|本編一括|全体版|全文|一括版/.test(x.title));
 if(complete.length===1)selected=complete;
 // Do not read the same full text twice when chapter downloads are also available.
 if(selected.length>4){const chapters=selected.filter(x=>! /全文|一括|本編前編|本編後編|全編/.test(x.title));if(chapters.length>=3)selected=chapters;}
 if(selected.some(x=>/地域別構想.*(?:全て|一括|全地域)/.test(x.title))){const chapters=selected.filter(x=>/^第[0-9一二三四五六七八九十]+/.test(x.title)||/表紙|参考|資料編/.test(x.title));if(chapters.length>=4)selected=chapters;}
 return {...p,pdfs:selected.slice(0,40),omitted:selected.length>40,municipality:m,checkedAt:new Date().toISOString().slice(0,10),method:'official-document-extract'};
}
export async function onRequest({request,env}){
 const u=new URL(request.url),pref=u.searchParams.get('pref'),city=u.searchParams.get('city');
 const row=rows.find(r=>r[0]===pref&&r[2]===city&&r[3]);
 const json=(x,status=200)=>Response.json(x,{status,headers:{'Cache-Control':status===200?'public,max-age=86400':'no-store'}});
 if(request.method!=='GET')return json({error:'method'},405);
 if(!row)return json({error:'unknown_municipality'},400);
 let m={pref:row[0],city:row[2],host:row[3]};
 const hostKey='mp-host:'+row[3];const knownHost=await env?.ZAIKO_KV?.get(hostKey);
 if(knownHost)m.host=knownHost;else{m=await canonicalMunicipality(m);await env?.ZAIKO_KV?.put(hostKey,m.host,{expirationTtl:86400});}
 try{
  const document=u.searchParams.get('document');
  if(document){
   if(!safeURL(document,m.host))return json({error:'invalid_document'},400);
   let robots='';try{robots=(await retrieve('https://'+m.host+'/robots.txt',m.host)).html;}catch(e){if(/source_http_(401|403|429)/.test(e.message))throw e;}
   if(blocked(new URL(document).pathname,robots))return json({error:'robots_disallowed'},403);
   const bytes=await retrieve(document,m.host,{pdf:true});
   return new Response(bytes,{headers:{'Content-Type':'application/pdf','Cache-Control':'public,max-age=86400','X-Content-Type-Options':'nosniff'}});
  }
  const start=u.searchParams.get('source');
  if(start&&!safeURL(start,m.host))return json({error:'official_host_required'},400);
  const key='masterplan:v8:'+pref+city+(start?':'+start:'');
  const cached=await env?.ZAIKO_KV?.get(key,'json');if(cached)return json(cached);
  const result=await discover(m,fetch,start);
  await env?.ZAIKO_KV?.put(key,JSON.stringify(result),{expirationTtl:86400});
  return json(result);
 }catch(e){return json({error:e.message},502);}
}
