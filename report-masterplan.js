/* Official municipal sources reviewed 2026-12-09. No inferred project approvals. */
(function(root){
  'use strict';
  const plans=[
    {pref:'福岡県',city:'福岡市',edition:'2026年2月改定',
      url:'https://www.city.fukuoka.lg.jp/jutaku-toshi/toshikeikaku/machi/toshikeikaku-mp.html',
      evidence:'https://www.city.fukuoka.lg.jp/jutaku-toshi/toshikeikaku/machi/documents/04_fukuoka_city_toshikeikaku_mp_dai3syou.pdf',
      points:['都心と地域の拠点の機能を強化する方針。','公共交通を軸に、暮らしやすい生活圏を形成。','緑の保全と、水害・地震に強い都市づくり。'],projects:[]},
    {pref:'福岡県',city:'北九州市',edition:'2018年3月改定',
      url:'https://www.city.kitakyushu.lg.jp/contents/07900278.html',
      points:['街なか居住を重視したコンパクトなまちづくり。','既存の都市基盤を活用し、効率的に整備。','減災の考え方に沿って災害に強いまちを目指す。'],projects:[]},
    {pref:'福岡県',city:'久留米市',edition:'2020年3月改定版（見直し中）',
      url:'https://www.city.kurume.fukuoka.jp/1050kurashi/2070machi/3030toshi/2011-0913-1119-197.html',
      evidence:'https://www.city.kurume.fukuoka.jp/1050kurashi/2070machi/3030toshi/files/gaiyou-toshimasu.pdf',
      points:['まちなかと鉄道沿線への居住を推進。','中心拠点と地域の生活拠点を道路・公共交通で結ぶ。','地域特性を生かした土地利用と、安全な都市基盤づくり。'],projects:[]},
    {pref:'大分県',city:'大分市',edition:'2021年3月改定・目標2040年',
      url:'https://www.city.oita.oita.jp/o169/machizukuri/toshi/1299136410170.html',
      points:['複数の拠点をネットワークで結ぶ集約型の都市を目指す。','土地利用と都市施設の整備を一体的に調整。','市内9地区の特性に応じた地区別構想を設定。'],projects:[]}
  ];
  const checkedAt='2026-12-09';
  const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  function municipality(address){
    const a=String(address||'').replace(/[\s　]/g,'');
    const rows=root.ReportMunicipalities||[];
    const pref=[...new Set(rows.map(r=>r[0]))].find(p=>a.includes(p));
    if(!pref)return null;
    let tail=a.slice(a.indexOf(pref)+pref.length);
    const candidates=rows.filter(r=>r[0]===pref).sort((a,b)=>b[1].length-a[1].length);
    let r=candidates.find(r=>tail.startsWith(r[1]));
    // County names are absent from GSI's municipality labels. Match before removing
    // a county, so cities such as 郡山市 and towns such as 上市町 remain intact.
    if(!r&&tail.includes('郡')){tail=tail.slice(tail.indexOf('郡')+1);r=candidates.find(r=>tail.startsWith(r[1]));}
    return r?{pref:r[0],name:r[1],city:r[2],host:r[3]}:null;
  }
  function searchUrl(m){
    const query=(m.host?'site:'+m.host+' ':'')+m.pref+' '+m.city+' ("都市計画マスタープラン" OR "都市計画基本方針" OR "都市計画に関する基本的な方針")';
    return 'https://www.google.com/search?q='+encodeURIComponent(query);
  }
  function officialUrl(s){
    try{const u=new URL(s);return u.protocol==='https:'&&!u.username&&!u.password&&/\.(lg\.jp|(?:fukuoka|oita)\.jp)$/.test(u.hostname)&&u.hostname.startsWith('www.city.')?u.href:'';}catch(_){return '';}
  }
  function match(address){
    const m=municipality(address);
    if(m)return plans.find(p=>p.pref===m.pref&&p.city===m.city)||null;
    if(root.ReportMunicipalities)return null;
    const a=String(address||'').replace(/[\s　]/g,'');
    // Require prefecture + municipality, not a building name containing a city name.
    return plans.find(p=>a.includes(p.pref+p.city))||null;
  }
  function render(address){
    const p=match(address);
    const m=municipality(address);
    if(!p){
      if(!m)return '<div class="paper masterplan-paper"><h2>都市計画マスタープラン</h2><p>自治体を特定できませんでした。都道府県・市区町村を含む所在地をご確認ください。</p></div>';
      return `<div class="paper masterplan-paper"><h2>都市計画マスタープラン</h2>
        <div class="lead">${esc(m.pref+' '+m.city)}</div>
        <div class="bandttl">構想・方針</div><p>下のボタンから自治体の原資料をご確認ください。</p>
        <div class="bandttl">実施決定済みの事業</div><p>本物件周辺の実施決定は未確認です。</p>
        <p class="note">構想・方針は、個別事業の実施決定ではありません。</p>
        <a class="gbtn" href="${esc(searchUrl(m))}" target="_blank" rel="noopener noreferrer">${esc(m.city)}のマスタープランを探す ↗</a>
        <div class="note">Google検索${m.host?'（自治体公式サイト内）':''}。原資料の直リンク・要約は未確認です。</div>
      </div>`;
    }
    const projects=p.projects.filter(x=>x.status==='implementation-approved'&&x.decisionDate&&officialUrl(x.url));
    return `<div class="paper masterplan-paper"><h2>都市計画マスタープラン</h2>
      <div class="lead">${esc(p.city)}｜${esc(p.edition)}｜市全体の方針</div>
      <div class="bandttl">構想・方針</div><ul class="masterplan-points">${p.points.map(s=>'<li>'+esc(s)+'</li>').join('')}</ul>
      <div class="bandttl">実施決定済みの事業</div>
      ${projects.length?projects.map(x=>`<p>${esc(x.title)}（${esc(x.area)}）<br>${esc(x.decisionDate)} 実施決定 <a href="${esc(officialUrl(x.url))}" target="_blank" rel="noopener noreferrer">公式資料 ↗</a></p>`).join(''):'<p>本物件周辺の実施決定は未確認です。</p>'}
      <p class="note">構想・方針は、個別事業の実施決定ではありません。</p>
      <a class="gbtn" href="${esc(officialUrl(p.url))}" target="_blank" rel="noopener noreferrer">実際のマスタープランはこちら ↗</a>
      <div class="note">出典：${esc(p.city)} 都市計画マスタープラン｜資料確認 ${checkedAt}</div>
    </div>`;
  }
  root.ReportMasterPlan={municipality,searchUrl,match,render};
})(typeof window==='undefined'?globalThis:window);
