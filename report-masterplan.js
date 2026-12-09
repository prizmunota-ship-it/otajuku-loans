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
  function officialUrl(s){
    try{const u=new URL(s);return u.protocol==='https:'&&!u.username&&!u.password&&/\.(lg\.jp|(?:fukuoka|oita)\.jp)$/.test(u.hostname)&&u.hostname.startsWith('www.city.')?u.href:'';}catch(_){return '';}
  }
  function match(address){
    const a=String(address||'').replace(/[\s　]/g,'');
    // Require prefecture + municipality, not a building name containing a city name.
    return plans.find(p=>a.includes(p.pref+p.city))||null;
  }
  function render(address){
    const p=match(address);
    if(!p)return '<div class="paper masterplan-paper"><h2>都市計画マスタープラン</h2><p>この自治体の公式資料・要点は未登録です。</p></div>';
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
  root.ReportMasterPlan={match,render};
})(typeof window==='undefined'?globalThis:window);
