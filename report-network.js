/* Bounded requests, including body download. Hidden tabs are never treated as cancellation. */
(function(root){
  async function boundedFetch(url,options={},timeoutMs=20000){
    const controller=new AbortController();
    const deadline=Date.now()+timeoutMs;
    const upstream=options.signal;
    let timer;
    const abort=()=>controller.abort();
    const check=()=>{if(Date.now()>=deadline)abort();};
    if(upstream){if(upstream.aborted)abort();else upstream.addEventListener('abort',abort,{once:true});}
    root.document?.addEventListener('visibilitychange',check);
    root.addEventListener?.('pageshow',check);
    timer=setTimeout(abort,timeoutMs);
    try{
      const response=await root.fetch(url,{...options,signal:controller.signal});
      const body=await response.arrayBuffer();
      return new Response(body,{status:response.status,statusText:response.statusText,headers:response.headers});
    }finally{
      clearTimeout(timer);
      upstream?.removeEventListener('abort',abort);
      root.document?.removeEventListener('visibilitychange',check);
      root.removeEventListener?.('pageshow',check);
    }
  }
  // A timed-out batch must not discard successful buildings in other batches.
  async function details(rows,request,progress=()=>{}){
    const result=Array(rows.length).fill(null);
    const jobs=[];
    for(let i=0;i<rows.length;i+=5)jobs.push(rows.slice(i,i+5).map((_,j)=>i+j));
    async function run(ids,retry){
      let data;
      try{data=await request(ids.map(i=>rows[i]));}catch{}
      const missing=[];
      ids.forEach((id,j)=>{
        const item=data?.found&&data.items?.[j];
        if(item&&item.name===rows[id].name&&item.addr===rows[id].addr)result[id]=item;
        else missing.push(id);
      });
      progress(result.filter(Boolean).length);
      if(retry)for(let i=0;i<missing.length;i+=2)await run(missing.slice(i,i+2),false);
    }
    async function drain(){while(jobs.length)await run(jobs.shift(),true);}
    await Promise.all([drain(),drain(),drain()]);
    return result;
  }
  // GSI municipality codes from https://maps.gsi.go.jp/js/muni.js, 2026-12-15.
  // Sample only points inside the radius. Listing distances are checked again after geocoding.
  async function neighbors(lat,lon,radius,pref,city,get=async url=>(await boundedFetch(url,{},4500)).json()){
    const codes=await get('/report-city-codes.json');
    const step=radius*.78/111320;
    const points=await Promise.all([[0,1],[0,-1],[1,0],[-1,0]].map(async([dy,dx])=>{
      const y=lat+step*dy,x=lon+step*dx/Math.cos(lat*Math.PI/180);
      try{return (await get('https://mreversegeocoder.gsi.go.jp/reverse-geocoder/LonLatToAddress?lat='+y.toFixed(5)+'&lon='+x.toFixed(5))).results;}catch{return null;}
    }));
    const areas=new Map();
    for(const a of points){
      if(!a?.muniCd)continue;
      const pair=codes[String(a.muniCd).padStart(5,'0')];
      if(!pair||(pair[0]===pref&&pair[1]===city))continue;
      const [p,c]=pair;
      if(!areas.has(p+c))areas.set(p+c,{pref:p,city:c,towns:new Set()});
      const town=(a.lv01Nm||'').replace(/[一二三四五六七八九十0-9０-９]+丁目.*$/,'');
      if(town)areas.get(p+c).towns.add(town);
    }
    return Array.from(areas.values());
  }
  root.ReportNetwork={fetch:boundedFetch,details,neighbors};
})(globalThis);
