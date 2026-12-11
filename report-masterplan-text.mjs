export function sentences(pages){
 const frequency=new Map();
 for(const p of pages)for(const line of new Set(p.text.split('\n').map(x=>x.normalize('NFKC').trim()).filter(Boolean)))frequency.set(line,(frequency.get(line)||0)+1);
 const out=[];
 for(const p of pages){
  const lines=p.text.normalize('NFKC').split('\n').map(x=>x.trim()).filter(x=>x&&!(/^[-–]\s*\d+\s*[-–]$/.test(x))&&!(x.length<45&&frequency.get(x)>Math.max(3,pages.length*.12)));
  let text=lines.join(' ').replace(/([\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}])\s+(?=[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}])/gu,'$1');
  for(let s of text.split(/(?<=[。！？])|[●■◆○]/)){
   s=s.replace(/^ら(?=[一-龠])/,'').replace(/\s+/g,' ').trim().replace(/^.*[>〉】]\s*/, '').replace(/^図\s*[\d-]+.*?目標年次(?=本計画)/,'');
   if(s.length<30||s.length>220||/\.{4,}|…{2,}|目次|無断転載|お問い合わせ|電話番号|国連|アジェンダ|国際目標|重複回答|国勢調査.*算出|第1章第2章|整理します|以下のとおり/.test(s))continue;
   if(!/[。！？]$/.test(s)||/^[)）、]/.test(s))continue;
   if(/(.{6,})\1/.test(s))continue;
   out.push({text:s,url:p.url,page:p.page,ocr:p.ocr,confidence:p.confidence});
  }
 }
 return out;
}
