import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const html = readFileSync(new URL('../loans.html', import.meta.url), 'utf8');
const script = html.match(/<script>\s*(var DATA = \[\];[\s\S]*?)<\/script>/)[1];
const elements = new Map();
const get = (id) => {
  if (!elements.has(id)) elements.set(id, {style: {}, addEventListener() {}});
  return elements.get(id);
};
const ctx = vm.createContext({
  document: {getElementById: get, querySelectorAll: () => []},
  window: {addEventListener() {}},
  localStorage: {getItem: () => null}
});
vm.runInContext(script, ctx);
const bank = ctx.DATA.find((row) => row.名称 === '豊和銀行');
const listing = get('cardContainer').innerHTML;
assert.equal((listing.match(/<summary>必要書類<\/summary>/g) || []).length, 1);
const card = ctx.renderCard(bank, ctx.DATA.indexOf(bank));
assert.match(card, /<details class="bank-docs"><summary>必要書類<\/summary>/);
assert.match(card, /口座開設時.*西新出張所.*融資契約時.*西福岡税務署.*その3の3.*西福岡県税事務所.*糸島市役所/);
assert.match(card, /送金明細などの追加の裏付け資料は求められなかった/);
assert.match(card, /写真付き報告書のみで足りたとのこと/);
assert.doesNotMatch(card, /株式会社プライズムン|388,352|74,400,000/);
ctx.curQ = '豊和銀行';
ctx.render();
assert.match(get('cardContainer').innerHTML, /<summary>必要書類<\/summary>/);
assert.equal(get('countLabel').textContent, '1件');
console.log('豊和銀行 required-documents disclosure and filtered list verified');
