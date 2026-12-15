// Same dataset and coordinates, independent of browser CORS and cache.
export async function onRequestGet({request}){
  const params=new URL(request.url).searchParams;
  const lat=Number(params.get('lat')),lon=Number(params.get('lon'));
  if(!(lat>=20&&lat<=46&&lon>=122&&lon<=154))return new Response(null,{status:400});
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),13000);
  try{
    const r=await fetch('https://www.j-shis.bosai.go.jp/map/api/pshm/Y2023/AVR/TTL_MTTL/meshinfo.geojson?position='+lon+','+lat+'&epsg=4612',{signal:controller.signal,redirect:'error'});
    if(r.ok){
      const data=await r.json();
      if(data.features?.[0]?.properties?.T30_I60_PS!=null)
        return Response.json(data,{headers:{'Cache-Control':'private, max-age=3600'}});
    }
  }catch{}finally{clearTimeout(timer);}
  return new Response(null,{status:502,headers:{'Cache-Control':'no-store'}});
}
