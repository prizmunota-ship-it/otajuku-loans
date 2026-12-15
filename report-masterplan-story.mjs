// Compact, source-linked statements. No city-specific canned plans or invented projects.
import {reviewPlan} from './report-masterplan-review.mjs';
const action=/目指|めざ|推進|誘導|進め|図り|図る|努め|取り組|取組|強化します|確保します|形成します|構造とします|検討します/;
const outlook=/今後|将来|目標|見込み|予測|推計|懸念|可能性|おそれ|恐れ|構造とします/;
const exclude=/てほしい|て欲しい|してほしく|していただきたい|してもらいたい|希望します|望みます|という意見|という声|アンケート|回答者|委員会|国連|SDGs|広域都市計画|都市計画区域の|総合計画では|上位計画では|とは、|を以下に示|考え方を示|概念的に示|推進してきました|進めてきました|配置してきました|下記|参照。|と言われています/;
const themes=[
 {name:'人口・暮らし',now:/人口.*(?:減少|増加)|高齢化|空き家/,future:/生活利便|生活サービス|人口減少|空き家|居住誘導/},
 {name:'交通・移動',now:/交通|バス|鉄道|渋滞|移動/,future:/交通|バス|鉄道|渋滞|移動/},
 {name:'まちなか',now:/中心市街地|空き店舗|低未利用|商業/,future:/中心市街地|空き店舗|低未利用|商業/},
 {name:'防災',now:/浸水|土砂|災害|老朽/,future:/浸水|土砂|災害|耐震/}
];
export function concise(text){
 let t=text.normalize('NFKC').replace(/[\u0000-\u001f]/g,'').replace(/\s+/g,' ').trim();
 t=t.replace(/^.*?なんですか\?\s*/,'').replace(/^(?:[・●]|また、|さらに、|そのため、|このため、|一方で、|本市では、)/,'');
 // Strip only a numbered section heading, not a subject, qualification or figure.
 t=t.replace(/^\d+\s*(?:骨格的道路網|郊外部における生活利便性の維持|観光業)\s*/,'').replace(/^整備方針/,'');
 t=t.replace(/^\d+\s*[^。]{1,40}のまちづくり(?=主要な|都市機能)/,'');
 t=t.replace(/^その後約\d+年が経過し、/,'').replace(/後背圏/g,'周辺地域').replace(/([一-龠ァ-ヶ]{2,8}公園周辺)(?=市民)/,'$1：');
 t=t.replace(/(?:令和|平成)\s*\d+年\((20\d{2})年\)/g,'$1年');
 t=t.replace(/(用途地域|区域|市街地|住宅地|コミュニティ|シェアサイクル|ネットワーク)\s*\d{1,3}(?=[のに内ではがを、。])/g,'$1');
 t=t.replace(/における/g,'の').replace(/においては/g,'では').replace(/において/g,'で').replace(/することに伴い/g,'することで').replace(/することによって/g,'することで').replace(/に位置づけられている/g,'に位置づけた');
 t=t.replace(/(?:していきます|していくものとします)。$/,'する。').replace(/しています。$/,'している。').replace(/となっています。$/,'となっている。').replace(/を推進します。$/,'を進める。').replace(/を図ります。$/,'を図る。').replace(/を目指します。$/,'を目指す。').replace(/が懸念されます。$/,'が懸念される。').replace(/の可能性があります。$/,'可能性がある。');
 // A complete first policy clause can stand alone when the remainder only states its aim.
 const first=t.match(/^(.{15,75}(?:を図り|を進め))、.+を目指す。$/);
 if(first&&!guarded(t))t=first[1].replace(/図り$/,'図る').replace(/進め$/,'進める')+'。';
 // Separate an explicit present condition from its following forecast.
 t=t.replace(/^(.{15,80})続いており、今後.+(?:懸念される|見込まれる)。$/,'$1続いている。');
 // Do not cut sentences at a character count: conditions/negation must survive.
 return t;
}
const grams=t=>{const s=t.replace(/[\s、。・]/g,'');return new Set(Array.from({length:Math.max(0,s.length-2)},(_,i)=>s.slice(i,i+3)));};
export function overlaps(a,b){
 if(a===b||a.includes(b)||b.includes(a))return true;
 const x=grams(a),y=grams(b);return [...x].filter(v=>y.has(v)).length/Math.min(x.size,y.size)>.65;
}
const named=t=>{
 const tokens=t.match(/[一-龠ァ-ヶ]{2,10}駅|[一-龠ぁ-んァ-ヶ]{2,10}地域を含めた|[一-龠ァ-ヶ]{2,10}公園|[一-龠ァ-ヶ]{2,10}跡地|[一-龠ァ-ヶ]{2,10}地区(?=[でのは、・])/g)||[];
 return tokens.some(x=>! /既存公園|近隣公園|街区公園|地区公園|総合公園|国定公園|国立公園|鉄道駅|地下鉄駅|始発駅|主要駅|各駅|対象地区|当該地区|周辺地区|市街地区|商業地区|業務地区|住宅地区|工業地区|農用地区|拠点地区|田園集落地区|都市公園|運動公園/.test(x));
};
const guarded=t=>/場合|限り|除く|原則|ただし|一方|なければ|しない|ないよう|に応じ|を基本/.test(t);
// Conservative compression of explicit purpose clauses: preserve subject and purpose;
// the trailing administrative reference supplies no additional physical proposal.
function areaDisplay(t){
 const m=t.match(/^(.+?)ため、(?:令和|平成|20\d\d).+?(?:計画|方針)に基づき取組を推進している。$/);
 if(m&&!guarded(t))return m[1].replace(/させる$/,'させる')+'方針。';
 return t.replace(/、[^、。]{1,45}(?:関係機関と連携し|関係機関との連携を図り)、/,'、');
}
export function buildStory(pages,review=reviewPlan(pages)){
 const all=review.evidence.filter(x=>x.eligible).filter(x=>!exclude.test(x.text)&&!(x.ocr&&x.confidence<55)).map(x=>({...x,display:concise(x.text)}));
 const used=[];const fresh=x=>!used.some(y=>overlaps(x.text,y.text)||overlaps(x.display,y.display));
 const remember=x=>{if(x)used.push(x);return x;};
 const rank=x=>(/\d[\d,]*(?:年|万人|人|%|地域|か所)/.test(x.display)?6:0)+(named(x.display)?3:0)-(x.display.length/35)-(/siryou|sankou/.test(x.url)?8:0);
 const isFuture=x=>/(?:進めます|進める|推進します|推進しています|取組を推進|図ります|図る|目指します|目指す|めざします|検討します|誘導します|確保します|形成します|取り組みます|強化します|構造とします)[^。]{0,6}。$/.test(x.text)&&! /してきました|形成されています|進められています|推進体制|重要です/.test(x.text);
 const rows=[];
 for(const theme of themes){
  const ns=all.filter(x=>fresh(x)&&x.display.length<=85&&theme.now.test(x.text)&&!action.test(x.text)&&!outlook.test(x.display)&&/減少|増加|高齢|不足|低下|多く|少なく|渋滞|分断|減便|廃止|なっています|迎えました/.test(x.display));
  const fs=all.filter(x=>fresh(x)&&x.display.length<=90&&theme.future.test(x.text)&&isFuture(x)&&!(theme.name==='人口・暮らし'&&/バスは|鉄道は/.test(x.text)));
  let best=null;
  for(const n of ns)for(const f of fs){
   if(overlaps(n.text,f.text))continue;
   // Traffic baselines must connect to the same mode/problem, not an arbitrary service.
   const modes=['バス','鉄道','渋滞','歩行','自転車'];
   if(theme.name==='交通・移動'&&modes.some(w=>n.text.includes(w))&&!modes.some(w=>n.text.includes(w)&&f.text.includes(w)))continue;
   const shared=['人口減少','高齢','生活','バス','鉄道','渋滞','中心市街地','空き家'].filter(w=>n.text.includes(w)&&f.text.includes(w)).length;
   if(theme.name==='交通・移動'&&!/不足|減少|少なく|多くありません|低下|渋滞|分断|課題|減便|廃止/.test(n.text))continue;
   const score=rank(n)+rank(f)+shared*4;
   if(!best||score>best.score)best={n,f,score};
  }
  if(best){rows.push({topic:theme.name,headline:'',current:remember(best.n),future:remember(best.f)});}
  if(rows.length===2)break;
 }
 // A missing baseline is explicit; never fill it with a forecast or generic claim.
 if(!rows.length){const f=all.filter(x=>fresh(x)&&x.display.length<=90&&isFuture(x)).sort((a,b)=>rank(b)-rank(a))[0];if(f)rows.push({topic:'まちづくりの方針',current:null,future:remember(f),headline:''});}
 const specificity=x=>rank(x)+(named(x.text)?6:0)+(/により|に伴|ため|ことで|に応じ|によって|に伴い|に合わせ/.test(x.text)?5:0);
 const areas=all.filter(x=>fresh(x)&&isFuture(x)&&named(x.text)).map(x=>({...x,display:areaDisplay(x.display)})).filter(x=>x.display.length<=110).sort((a,b)=>specificity(b)-specificity(a));
 const selected=[];
 for(const x of areas){if(fresh(x)){selected.push(remember(x));if(selected.length===2)break;}}
 const targetCandidate=all.find(x=>/(?:本計画|目標年次|計画期間)/.test(x.text)&&/20[3-9]\d年/.test(x.text)&&(!/(?:上位|総合|広域)計画/.test(x.text)));
 let target=null;
 if(targetCandidate){
  const t=targetCandidate.display;
  const m=t.match(/(?:おおむね\d+年後の)?20[3-9]\d年(?:を見据えた|を目標年次|を目標年|まで)/);
  if(m)target={...targetCandidate,display:m[0].replace(/を見据えた$/,'を見据えた方針').replace(/を目標年次?$/,'が目標年次')};
 }
 const risks=[];
 const candidates=all.filter(x=>fresh(x)&&!action.test(x.text)&&!/向上しています|改善しています|解消しました/.test(x.text)&&x.display.length<=95
  &&/課題|懸念|おそれ|リスク|不足|減便|低下|衰退|撤退/.test(x.text)
  &&/災害|空き家|空家|減少|老朽|浸水|土砂|高齢化|公共交通|バス|商業施設/.test(x.text)).sort((a,b)=>specificity(b)-specificity(a));
 for(const x of candidates){
  if(fresh(x)&&(!risks.length||named(x.text)))risks.push(remember(x));
  if(risks.length===2)break;
 }
 const length=()=>[...rows.flatMap(r=>[r.current,r.future]),...selected,...risks,target].filter(Boolean).reduce((n,x)=>n+x.display.length,0);
 while(length()>600&&selected.length>1)selected.pop();
 while(length()>600&&rows.length>1)rows.pop();
 return {rows,areas:selected,target,risks};
}
