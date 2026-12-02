import fs from 'node:fs';
import assert from 'node:assert/strict';
import vm from 'node:vm';
class Node {
  constructor(tag){this.tag=tag;this.children=[];this.style={};this.dataset={};this.value='';this.textContent='';this.validity={valid:true};this.handlers={};}
  append(...nodes){for(const node of nodes){if(typeof node==='string'){this.textContent+=node;continue;}node.parent=this;this.children.push(node);}}
  add(node){this.append(node);}
  replaceChildren(...nodes){this.children=[];this.append(...nodes);}
  get options(){return this.children;}
  addEventListener(name,fn){this.handlers[name]=fn;}
  setAttribute(name,value){this[name]=value;}
  querySelector(selector){return this.querySelectorAll(selector)[0];}
  removeAttribute(){}
  setCustomValidity(value){this.customError=value;}
  querySelectorAll(selector){
    const pred=selector==='[data-key=exteriorPhoto]'?n=>n.dataset.key==='exteriorPhoto':selector==='select'?n=>n.tag==='select':selector==='[data-key]'?n=>n.dataset.key!==undefined:n=>n.className===selector.slice(1);
    return this.children.flatMap(n=>[...(pred(n)?[n]:[]),...n.querySelectorAll(selector)]);
  }
}
const scripts=name=>[...fs.readFileSync(new URL('../'+name,import.meta.url),'utf8').matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1]);
const ids=new Map();
const getElementById=id=>{if(!ids.has(id))ids.set(id,new Node('id'));return ids.get(id);};
const document={getElementById,createElement:type=>new Node(type),
 querySelectorAll(selector){if(selector==='[name=services]:checked')return [{value:'売買'}];return getElementById('inventoryRows').querySelectorAll(selector);}};
const sent=[];
const ctx=vm.createContext({document,Option:class extends Node{constructor(label,value){super('option');this.textContent=label;this.value=value;}},
 URLSearchParams,location:{hash:'',search:''},localStorage:{getItem:()=>null},
 window:{supabase:{createClient:()=>({auth:{getSession:async()=>({data:{session:{access_token:'mock'}}})}})}},
 fetch:async(_url,opts)=>{sent.push(JSON.parse(opts.body));return {ok:true,json:async()=>({status:'pending'})};}});
for(const script of scripts('partner-register.html'))vm.runInContext(script.replace(/;init\(\);\s*$/,';'),ctx);
vm.runInContext('addInventory()',ctx);
const row=getElementById('inventoryRows').children[0];
const byLabel=(n,label)=>n.children.flatMap(child=>[...(child['aria-label']===label?[child]:[]),...byLabel(child,label)]);
const byType=(n,tag)=>n.children.flatMap(child=>[...(child.tag===tag?[child]:[]),...byType(child,tag)]);
const input=(row,key)=>row.querySelectorAll('[data-key]').find(e=>e.dataset.key===key);
const [era]=byLabel(row,'暦'),[year]=byLabel(row,'年'),[month]=byLabel(row,'月');
const [type,pref]=byType(row,'select');
const [city,price,other,spec,rate]=byType(row,'input');
const [structure]=byLabel(row,'構造'),[floors]=byLabel(row,'階数'),[units]=byLabel(row,'総戸数'),[parking]=byLabel(row,'駐車台数');
type.value='中古';pref.value='福岡県';city.value='久留米市';price.value='5000';structure.value='木造';floors.value='2';units.value='6';parking.value='0';structure.handlers.change();rate.value='６.８５';year.value='2000';month.value='5';
row.syncInventory();
assert.equal(year.required,true);
let draft=row.inventoryDraft();
assert.equal(draft.structure,'木造・2階建・総戸数6戸・駐車場0台');assert.equal(draft.builtMonth,'2000-05');assert.equal(draft.count,1);
assert.deepEqual([draft.yieldWhole,draft.yieldDecimal],['6','85']);
type.value='新築';row.syncInventory();assert.equal(year.disabled,true);assert.equal(row.inventoryDraft().builtMonth,undefined);
const [status]=byLabel(row,'新築の状況'),[endY]=byLabel(row,'竣工年'),[endM]=byLabel(row,'竣工月');
assert.equal(status.required,true);status.value='after_purchase';row.syncInventory();
assert.equal(endY.disabled,true);
assert.equal(row.inventoryDraft().completionStatus,'after_purchase');assert.equal(row.inventoryDraft().completionMonth,undefined);
status.value='scheduled';status.onchange();endY.value='2029';endM.value='6';row.syncInventory();
assert.equal(row.inventoryDraft().completionMonth,'2029-06');

assert.equal(vm.runInContext("encodeMonth('heisei','31','5')",ctx),'');
assert.equal(vm.runInContext("encodeMonth('reiwa','1','5')",ctx),'2019-05');
assert.equal(vm.runInContext("ageFromMonth('2000-05',new Date('2026-04-30T15:00:00Z'))",ctx),'26');
assert.equal(vm.runInContext("ageFromMonth('2030-05',new Date('2026-04-30T15:00:00Z'))",ctx),'');
vm.runInContext("addInventory({type:'中古',count:3,prefecture:'福岡県',city:'福岡市',structure:'RC造',floors:'4',units:'8',parking:'0',yieldWhole:'6',price:'5000',overview:'',buildingAge:'20'})",ctx);
const legacy=getElementById('inventoryRows').children[1], d=legacy.inventoryDraft();
assert.deepEqual([d.count,d.structure,d.floors,d.units,d.parking,d.buildingAge],[3,'RC造','4','8','0','20']);
assert.ok(!scripts('partner-register.html').join().includes('人物・車のナンバー'));
const view=scripts('matching.html').join('\n');
new vm.Script(view);
const start=view.indexOf('function currentMonth('),end=view.indexOf('function card(',start);
assert.ok(start>=0&&end>start);
const render=vm.runInContext(view.slice(start,end)+'\ninventoryBlock',ctx);
const getText=n=>n.textContent+' '+n.children.map(getText).join(' ');
const display=getText(render({inventory:[
 {type:'新築',count:1,prefecture:'福岡県',city:'久留米市',structure:'木造',buildingAge:'999',price:'5000',yieldWhole:'6'},
 {type:'中古',count:1,prefecture:'福岡県',city:'福岡市',structure:'RC造',buildingAge:'0'},
 {type:'中古',count:1,prefecture:'福岡県',city:'糸島市'}]}));
assert.match(display,/竣工時期：未登録/);assert.match(display,/スペック：木造/);assert.match(display,/スペック：RC造/);
assert.match(display,/築年数：0年/);assert.doesNotMatch(display,/築年数：999年/);
assert.equal((display.match(/築年数/g)||[]).length,1);
console.log('PASS: new/used field controls and payload, zero used age, legacy carry-forward, conditional public display');

const cp=vm.runInContext('completionText',ctx);
assert.match(cp({type:'新築',completionStatus:'scheduled',completionMonth:'2029-06'}),/2029年6月竣工予定/);
assert.match(cp({type:'新築',completionStatus:'complete',completionMonth:'2026-06'}),/2026年6月竣工済み/);
assert.match(cp({type:'新築',completionStatus:'after_purchase',constructionMonths:'8'}),/購入後に着工.*8か月/);
assert.match(cp({type:'新築',completionStatus:'after_purchase'}),/時期未定/);

assert.doesNotMatch(scripts('partner-register.html').join(''),/間取り（任意）/);
const planSelect=byType(row,'select').find(el=>el.children.some(o=>o.value==='複数の間取り'));
const note=byType(row,'textarea').find(el=>el.placeholder==='例：1LDKが6戸、2LDKが4戸');
assert.ok(planSelect&&note);
planSelect.value='複数の間取り';note.value='1LDKが6戸、2LDKが4戸';row.syncInventory();
assert.equal(note.disabled,false);assert.equal(row.inventoryDraft().layoutNote,note.value);
assert.match(getText(render({inventory:[{type:'中古',count:1,prefecture:'福岡県',city:'福岡市',layout:planSelect.value,layoutNote:note.value}]})),/間取り：1LDKが6戸、2LDKが4戸/);
planSelect.value='1LDK';row.syncInventory();assert.equal(note.disabled,true);assert.equal(row.inventoryDraft().layoutNote,undefined);
