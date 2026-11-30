import fs from 'node:fs';
import assert from 'node:assert/strict';
import vm from 'node:vm';
class Node {
  constructor(tag){this.tag=tag;this.children=[];this.style={};this.dataset={};this.value='';this.textContent='';}
  append(...nodes){for(const node of nodes){node.parent=this;this.children.push(node);}}
  add(node){this.append(node);}
  setAttribute(){}
  removeAttribute(){}
  setCustomValidity(value){this.customError=value;}
  querySelectorAll(selector){
    const pred=selector==='[data-key]'?n=>n.dataset.key!==undefined:n=>n.className===selector.slice(1);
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
getElementById('addInventory').onclick();
const row=getElementById('inventoryRows').children[0];
const input=(row,key)=>row.querySelectorAll('[data-key]').find(e=>e.dataset.key===key);
const age=input(row,'buildingAge');
for(const k of ['price','structure','yieldWhole'])assert.equal(input(row,k).required,true,k);
assert.equal(age.parent.hidden,true);assert.equal(age.disabled,true);assert.equal(age.required,false);
input(row,'type').value='中古';input(row,'type').onchange();
assert.equal(age.parent.hidden,false);assert.equal(age.disabled,false);assert.equal(age.required,true);
assert.deepEqual([age.min,age.max,age.step],['0','999','1']);
for(const [k,v] of Object.entries({price:'5000',structure:'木造',yieldWhole:'6',buildingAge:'0',prefecture:'福岡県',city:'久留米市'})){
 const e=input(row,k);e.value=v;e.oninput();
}
await getElementById('form').onsubmit({preventDefault(){}});
assert.equal(sent.at(-1).inventory[0].buildingAge,'0');
input(row,'type').value='新築';input(row,'type').onchange();
await getElementById('form').onsubmit({preventDefault(){}});
assert.equal('buildingAge' in sent.at(-1).inventory[0],false);
vm.runInContext("addInventory({type:'中古',count:1,prefecture:'福岡県',city:'福岡市',overview:''})",ctx);
const legacy=getElementById('inventoryRows').children[1];
assert.equal(input(legacy,'buildingAge').required,false);
input(legacy,'count').value='2';input(legacy,'count').oninput();
assert.equal(input(legacy,'buildingAge').required,true);
const view=scripts('matching.html').join('\n');
new vm.Script(view);
const start=view.indexOf('function inventoryBlock('),end=view.indexOf('function card(',start);
assert.ok(start>=0&&end>start);
const render=vm.runInContext(view.slice(start,end)+'\ninventoryBlock',ctx);
const getText=n=>n.textContent+' '+n.children.map(getText).join(' ');
const display=getText(render({inventory:[
 {type:'新築',count:1,prefecture:'福岡県',city:'久留米市',structure:'木造',buildingAge:'999',price:'5000',yieldWhole:'6'},
 {type:'中古',count:1,prefecture:'福岡県',city:'福岡市',structure:'RC造',buildingAge:'0'},
 {type:'中古',count:1,prefecture:'福岡県',city:'糸島市'}]}));
assert.match(display,/構造：木造/);assert.match(display,/構造：RC造/);
assert.match(display,/築年数：0年/);assert.doesNotMatch(display,/築年数：999年/);
assert.equal((display.match(/築年数/g)||[]).length,1);
console.log('PASS: new/used field controls and payload, zero used age, legacy carry-forward, conditional public display');
