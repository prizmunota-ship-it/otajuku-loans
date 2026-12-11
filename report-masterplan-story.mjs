// Evidence-constrained, topic-paired synthesis. Never predict prices or promote a policy to an approved project.
import {sentences} from './report-masterplan-auto.mjs';
const themes=[
 {name:'人口・暮らし',match:/人口|高齢|子育て|生活利便|居住|住宅|空き家/},
 {name:'拠点・まちなか',match:/都心|中心市街地|拠点|商業|再開発|市街地/},
 {name:'交通・移動',match:/交通|鉄道|バス|駅|徒歩|歩行|移動/},
 {name:'防災・環境',match:/災害|浸水|土砂|防災|老朽|耐震|脱炭素|緑地/},
 {name:'産業・交流',match:/産業|雇用|観光|交流|企業|物流/}
];
const action=/目指します|めざします|推進します|誘導します|進めます|図ります|努めます|位置付けます|取り組みます|強化します|確保します|形成します|構造とします|推進しています|取組を推進/;
const intent=/目指|めざ|推進|誘導|整備|強化|形成|維持|充実|促進|進め|図り|図る|方針|取り組|取組|努め|改善|確保/;
const current=/現状|課題|減少|増加|高齢化|不足|低下|老朽|空き家|集中|進んで|なっています|となって/;
const exclude=/アンケート|回答者|委員会|国連|SDGs|広域都市計画|都市計画区域の|総合計画では|上位計画では|とは、|を以下に示|考え方を示|概念的に示|配置してきました|形成しています/;
export function concise(text,max=145){
 // Only remove introductions/boilerplate; retain conditions, negation, figures and named places.
 let t=text.replace(/^.*?なんですか\?\s*/, '').replace(/^(?:本市では、|本市においては、|また、|さらに、|このため、|そのため、)/,'').replace(/ことを目指します。$/,'ことを目指す。').replace(/取り組んでいきます。$/,'取り組む。').replace(/推進していきます。$/,'推進する。');
 t=t.replace(/(区域|市街地|住宅地|コミュニティ|シェアサイクル)\s+\d{1,3}(?=\s|[のに内で])/g,'$1').replace(/における/g,'の').replace(/することに伴い/g,'することで').replace(/することによって/g,'することで').replace(/に位置づけられている/g,'に位置づけた').replace(/していきます。$/,'する。').replace(/しています。$/,'している。').replace(/を図ります。$/,'を図る。').replace(/を推進します。$/,'を進める。').replace(/としています。$/,'としている。').replace(/が懸念されます。$/,'が懸念される。').replace(/の可能性があります。$/,'の可能性がある。');
 if(t.length<=max)return t;
 // Do not truncate into a different assertion: retain the complete source when long.
 return t;
}
function headline(now,future){
 const t=(future?.text||'');
 const parts=[];
 const basis=(now?.text||'')+t;const demographic=['人口減少','高齢化'].filter(x=>basis.includes(x));if(demographic.length)parts.push(demographic.join('・')+'への対応');
 if(/居住.*(?:誘導|集約)|住宅.*(?:誘導|集約)/.test(t))parts.push('住まいを生活拠点へ誘導');
 if(/生活サービス|生活利便/.test(t)&&/誘導|充実|確保/.test(t))parts.push('生活サービスを維持・充実');
 if(/交通/.test(t)&&/改善|強化|充実|確保/.test(t))parts.push('移動しやすさを改善');
 if(/拠点/.test(t)&&/機能強化|機能.*向上|魅力向上/.test(t))parts.push('拠点の機能・魅力を高める');
 if(/災害|防災/.test(t)&&/軽減|強化|安全/.test(t))parts.push('災害に強いまちへ');
 return [...new Set(parts)].slice(0,2).join(' → ');
}
export function buildStory(pages){
 const all=sentences(pages).filter(x=>!exclude.test(x.text)&&!(x.ocr&&x.confidence<55));
 const evidence=x=>x?{...x,display:concise(x.text)}:null;
 const seen=new Set();const score=(x,future)=> (future?action.test(x.text):current.test(x.text))? (x.text.length<=125?8:x.text.length<=160?3:0)+(/\d/.test(x.text)?1:0)+(future&&/方針|目指|推進|誘導/.test(x.text)?3:0):0;
 const pick=(xs,f)=>xs.filter(x=>!seen.has(x.text)&&score(x,f)>0&&(f||(!intent.test(x.text)&&!action.test(x.text)&&!/今後|将来|目指|目標/.test(x.text)))).sort((a,b)=>score(b,f)-score(a,f))[0];
 const rows=[];
 for(const theme of themes){
  const xs=all.filter(x=>theme.match.test(x.text));const future=pick(xs,true);if(future)seen.add(future.text);const now=pick(xs.filter(x=>!future||!/(?:駅|地区|真駒内)/.test(x.text)||[...x.text.matchAll(/[一-龠ァ-ヶ]{2,8}(?:駅|地区)|真駒内/g)].some(z=>future.text.includes(z[0]))),false);if(now)seen.add(now.text);
  if(now||future)rows.push({topic:theme.name,headline:headline(now,future),current:evidence(now),future:evidence(future)});
 }
 const paired=rows.sort((a,b)=>Number(!!b.current&&!!b.future)-Number(!!a.current&&!!a.future)).slice(0,3);
 const named=x=>[...x.matchAll(/([一-龠ァ-ヶ]{2,10}(?:駅|地区|跡地)|大通|創世|金山|真駒内)/g)].map(y=>y[0]).filter(y=>! /^(?:鉄道駅|地下鉄駅|地下鉄始発駅|対象地区|当該地区|想定.*地区|居住.*地区|中心地区|市街地区|産業地区|住宅地区|周辺地区|同地区|重点地区|工業地区)$/.test(y));
 const areas=all.filter(x=>action.test(x.text)&&named(x.text).length).sort((a,b)=>named(b.text).length-named(a.text).length||a.text.length-b.text.length).filter((x,i,a)=>a.findIndex(y=>y.text===x.text)===i).slice(0,3).map(evidence);
 const target=all.find(x=>/目標年(?:次)?(?:は|を|として|を設定|度)|計画期間は/.test(x.text)&&/(?:20[3-9]\d|令和\s*\d{1,2}\s*年)/.test(x.text));
 const risks=all.filter(x=>!action.test(x.text)&&!/向上しています/.test(x.text)&&/課題|懸念|おそれ|リスク/.test(x.text)&&/災害|空き家|減少|老朽|浸水|土砂/.test(x.text)&&!seen.has(x.text)).slice(0,1).map(evidence);
 return {rows:paired,areas,target:evidence(target),risks};
}
