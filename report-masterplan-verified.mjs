// Source-bound editorial reviews use the same data contract for any municipality.
// Never apply a review after the official source changes, or to another plan.
export function selectVerified(pack,source,hashes){
 if(!pack||pack.sourceURL!==source.url||pack.title!==source.title||!pack.documents?.length)return null;
 if(!pack.documents.every(d=>hashes[d.url]===d.sha256))return null;
 const s=pack.story;if(!Array.isArray(s?.rows)||!Array.isArray(s.areas)||!Array.isArray(s.risks))return null;
 const all=[s.target,...s.rows.flatMap(r=>[r.current,r.future]),...s.areas,...s.risks].filter(Boolean);
 if(!all.every(x=>typeof x.display==='string'&&x.display.length<=160&&x.page>0&&pack.documents.some(d=>d.url===x.url)))return null;
 return s;
}
export async function fetchVerified(source,hashes){
 return selectVerified(await fetchReviewPack(source),source,hashes);
}
export async function fetchReviewPack(source){
 try{
  const r=await fetch('/data/masterplan-reviewed/index.json',{cache:'no-cache'});if(!r.ok)return null;
  const index=await r.json(),path=index[source.url];if(!/^\/data\/masterplan-reviewed\/[\w-]+\.json$/.test(path||''))return null;
  const p=await fetch(path,{cache:'no-cache'});if(!p.ok)return null;
  const pack=await p.json();
  if(pack.title!==source.title||pack.sourceURL!==source.url)return null;
  if(source.pdfs&&(source.pdfs.length!==pack.documents?.length||!source.pdfs.every(d=>pack.documents.some(p=>p.url===d.url))))return null;
  return pack;
 }catch{return null;}
}
export async function fingerprint(bytes){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');}
