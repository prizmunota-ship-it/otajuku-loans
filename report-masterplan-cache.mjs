// Public source text only. Isolated DB: never modifies member/report data stores.
let dbPromise;
export function openCache(){
 if(!globalThis.indexedDB)return Promise.resolve(null);
 return dbPromise||=new Promise(resolve=>{const r=indexedDB.open('otajuku-masterplan-public-v1',1);r.onupgradeneeded=()=>r.result.createObjectStore('entries');r.onsuccess=()=>resolve(r.result);r.onerror=()=>resolve(null);});
}
export async function cacheGet(key){const db=await openCache();if(!db)return null;return new Promise(resolve=>{try{const r=db.transaction('entries').objectStore('entries').get(key);r.onsuccess=()=>resolve(r.result??null);r.onerror=()=>resolve(null);}catch{resolve(null);}});}
export async function cachePut(key,value){const db=await openCache();if(!db)return false;return new Promise(resolve=>{try{const tx=db.transaction('entries','readwrite');tx.objectStore('entries').put(value,key);tx.oncomplete=()=>resolve(true);tx.onerror=()=>resolve(false);tx.onabort=()=>resolve(false);}catch{resolve(false);}});}
export const pageCacheKey=(digest,page)=>`page:v2:${digest}:${page}`;
export const storyCacheKey=(source,hashes,version='v11')=>'story:'+version+':'+JSON.stringify([source.url,source.title,Object.entries(hashes).sort()]);
