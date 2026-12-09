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

  const kurume=plans.find(p=>p.city==='久留米市');
  kurume.edition='2020年改定版・2027年7月改定予定';
  kurume.stats=[['5','地域別構想'],['2025年度','旧計画の期間末'],['2027年7月','改定予定']];
  kurume.areas=[
    ['JR久留米駅・西鉄久留米駅周辺','中心拠点の都市機能を強化。再開発や既存ストックを活用。','概要版 p.13'],
    ['荒木・大善寺・善導寺・宮ノ陣','生活サービスを集め、地域の暮らしを支える拠点を形成。','概要版 p.13'],
    ['田主丸・北野・城島・三潴の総合支所周辺','地域生活拠点として機能を維持・誘導。','概要版 p.13']
  ];
  kurume.diagram=['中心拠点','道路・公共交通','地域生活拠点'];
  kurume.revisionUrl='https://www.city.kurume.fukuoka.jp/1050kurashi/2070machi/3030toshi/2024-1213-1303-88.html';
  kurume.concerns=[
    {area:'市全体',kind:'行政の課題認識',text:'人口減少・少子高齢化の加速を背景に計画を改定中。',url:kurume.revisionUrl},
    {area:'城島',kind:'住民意見・2026年',text:'車なしの移動、空き家、水害への懸念。',url:'https://www.city.kurume.fukuoka.jp/1050kurashi/2070machi/3030toshi/files/joujima.pdf'},
    {area:'田主丸',kind:'住民意見・2026年',text:'公共交通の便数、古い空き家、浸水被害への指摘。',url:'https://www.city.kurume.fukuoka.jp/1050kurashi/2070machi/3030toshi/files/tanusimaru.pdf'},
    {area:'三潴',kind:'住民意見・2026年',text:'東西方向・西鉄沿線外の移動、空き家、水害への指摘。',url:'https://www.city.kurume.fukuoka.jp/1050kurashi/2070machi/3030toshi/files/mizuma.pdf'}
  ];
  const fukuoka=plans.find(p=>p.city==='福岡市');
  fukuoka.stats=[['3','基本理念'],['6','基本方向'],['2026年2月','改定']];
  fukuoka.areas=[['舞鶴公園・大濠公園地区','魅力・活力を生み出す拠点の形成。','第3章 p.19'],['九州大学箱崎キャンパス跡地','魅力・活力を生み出す拠点の形成。','第3章 p.19'],['博多港・福岡空港・博多駅','広域交通ネットワークとの連携を強化。','第3章 p.19']];
  fukuoka.diagram=['広域交通','都心・地域拠点','日常生活圏'];
  plans.find(p=>p.city==='大分市').stats=[['9','地区別構想'],['2030年','中間年次'],['2040年','目標年次']];
  function concernSection(p){
    const rows=(p&&p.concerns||[]).filter(x=>x.area&&x.kind&&x.text&&officialUrl(x.url));
    return '<section class="mp-cautions"><h3>課題・注意点</h3>'+ (rows.length?rows.map(x=>`<div class="mp-risk"><strong>${esc(x.area)}</strong><span>${esc(x.text)} <a href="${esc(officialUrl(x.url))}" target="_blank" rel="noopener noreferrer">${esc(x.kind)} ↗</a></span></div>`).join(''):'<p>地区別の課題は未確認です。問題がないことを意味しません。</p>')+'<small>地域全体の課題と、個々の物件への影響は分けて確認してください。</small></section>';
  }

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
        ${concernSection(null)}<div class="bandttl">実施決定済みの事業</div><p>本物件周辺の実施決定は未確認です。</p>
        <p class="note">構想・方針は、個別事業の実施決定ではありません。</p>
        <a class="gbtn" href="${esc(searchUrl(m))}" target="_blank" rel="noopener noreferrer">${esc(m.city)}のマスタープランを探す ↗</a>
        <div class="note">Google検索${m.host?'（自治体公式サイト内）':''}。原資料の直リンク・要約は未確認です。</div>
      </div>`;
    }
    const projects=p.projects.filter(x=>x.status==='implementation-approved'&&x.decisionDate&&officialUrl(x.url));
    return `<div class="paper masterplan-paper"><h2>都市計画マスタープラン</h2>
      <div class="lead">${esc(p.city)}｜${esc(p.edition)}</div>
      <div class="mp-scope">市全体の計画・課題の概要（調査半径外の地区を含む）。本物件の区域該当は未判定。</div>
      ${p.stats?`<div class="mp-stats">${p.stats.map(x=>`<div><b>${esc(x[0])}</b><span>${esc(x[1])}</span></div>`).join('')}</div>`:''}
      ${p.diagram?`<div class="mp-diagram" aria-label="都市づくりの関係図">${p.diagram.map(x=>`<b>${esc(x)}</b>`).join('<span>↔</span>')}</div>`:''}
      <section class="mp-policy"><h3>構想・方針${p.areas?'｜具体的なエリア':''}</h3>
      ${p.areas?p.areas.map(x=>`<div class="mp-area"><strong>${esc(x[0])}</strong><p>${esc(x[1])} <a href="${esc(officialUrl(p.evidence||p.url))}" target="_blank" rel="noopener noreferrer">${esc(x[2])} ↗</a></p></div>`).join(''):`<ul class="masterplan-points">${p.points.map(s=>'<li>'+esc(s)+'</li>').join('')}</ul>`}</section>
      ${concernSection(p)}
      <section class="mp-decisions"><h3>実施決定済みの事業</h3>
      ${projects.length?projects.map(x=>`<p>${esc(x.title)}（${esc(x.area)}） ${esc(x.decisionDate)} 実施決定 <a href="${esc(officialUrl(x.url))}" target="_blank" rel="noopener noreferrer">公式資料 ↗</a></p>`).join(''):'<p>本物件周辺の実施決定は未確認です。</p>'}</section>
      <div class="mp-source"><a class="gbtn" href="${esc(officialUrl(p.url))}" target="_blank" rel="noopener noreferrer">実際のマスタープランはこちら ↗</a>${p.revisionUrl?` <a href="${esc(officialUrl(p.revisionUrl))}" target="_blank" rel="noopener noreferrer">改定状況 ↗</a>`:''}</div>
      <div class="note">構想は事業決定ではありません。住民意見は行政の認定・将来予測とは区別しています。<br>出典：${esc(p.city)}の公式資料｜確認 ${checkedAt}</div>
    </div>`;
  }
  root.ReportMasterPlan={municipality,searchUrl,match,render};
})(typeof window==='undefined'?globalThis:window);
