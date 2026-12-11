// First pass: inventory the complete downloaded source before selecting a one-page brief.
// This is an auditable rule-based review, not a claim of human/LLM comprehension.
import {sentences} from './report-masterplan-text.mjs';
const request=/してほしい|して欲しい|していただきたい|してもらいたい|希望します|望みます|という意見|という声/;
export function reviewPlan(pages){
 const inventory=pages.map(p=>{
  const lead=p.text.normalize('NFKC').slice(0,500).replace(/\s+/g,'');
  const title=p.documentTitle||'';
  const appendix=/資料編|参考資料|策定経緯|市民意見|市民アンケート|パブリックコメント/.test(title)||/^(?:資料編|参考資料|策定経緯|市民意見|市民アンケート|パブリックコメント)/.test(lead);
  const opinion=/市民の意識|市民意識調査|市民意見|アンケート結果|パブリックコメント/.test(lead);
  const priority=/重点|将来都市構造|全体構想|将来像|基本理念|基本目標/.test(lead);
  return {...p,role:appendix?'reference':opinion?'opinion':priority?'strategy':'body',heading:lead.slice(0,100)};
 });
 const byPage=new Map(inventory.map(p=>[p.url+'#'+p.page,p]));
 const evidence=sentences(inventory).map(s=>{
  const p=byPage.get(s.url+'#'+s.page);
  const categories=[];
  if(/現状|人口|減少|増加|高齢|不足|空き家|減便|廃止/.test(s.text))categories.push('conditions');
  if(/目指|方針|推進|誘導|進め|図る|図ります|取り組|確保/.test(s.text))categories.push('policy');
  if(/駅|地区|地域|公園|空港|都心|跡地/.test(s.text))categories.push('area');
  if(/\d[\d,.]*(?:万人|人|%|年|ha)/.test(s.text))categories.push('figures');
  if(/課題|懸念|リスク|おそれ/.test(s.text))categories.push('risk');
  return {...s,role:p.role,categories,eligible:!['reference','opinion'].includes(p.role)&&!request.test(s.text)&&!(s.ocr&&s.confidence<55)};
 });
 return {pageCount:inventory.length,readablePages:inventory.filter(p=>p.text.replace(/\s/g,'').length>50).length,
  documents:[...new Set(inventory.map(p=>p.url))],inventory:inventory.map(({url,page,role,heading})=>({url,page,role,heading})),evidence};
}
