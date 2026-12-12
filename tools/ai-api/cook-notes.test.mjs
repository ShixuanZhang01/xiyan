import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const ctx=vm.createContext({});
for(const file of ['cook-search.js','cook-notes.js']){
 vm.runInContext(readFileSync(new URL('../../'+file,import.meta.url),'utf8'),ctx,{filename:file});
}
const ingredientWords=text=>text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const catalog=[
 ['Protein','Prawns','shrimp','虾'],
 ['Protein','Eggs','egg','鸡蛋'],
 ['Protein','Salmon','三文鱼'],
 ['Vegetables','Carrots','胡萝卜'],
 ['Flavour','Spring onions','scallions','小葱'],
 ['Flavour','Olive oil','橄榄油'],
].map(([aisle,name,...aliases])=>({name,aisle,names:[name,...aliases].map(ingredientWords)}));
const match=ctx.CookNotes.createMatcher({catalog,ingredientWords,isPantry:name=>/^(?:salt|water|olive oil)$/i.test(name)});
const note=(id,ingredients,extra={})=>({id,title:'Recipe '+id,ingredients,energy:null,balance:null,steps:[],...extra});
const ids=matches=>Array.from(matches,entry=>entry.note.id);
const basket=['Prawns','Eggs'];

test('Chinese search terms and English catalogue aliases match the same two ingredients',()=>{
 for(const ingredients of [['虾仁','鸡蛋'],['shrimp','egg']]){
  const result=match([note('1',ingredients)],basket);
  assert.equal(result.length,1);
  assert.equal(result[0].have.length,2);
  assert.equal(result[0].need.length,0);
 }
});

test('a pantry staple or a seasoning alone does not qualify an unrelated note',()=>{
 const notes=[note('1',['Salmon','Olive oil']),note('2',['Carrots','Spring onions'])];
 assert.equal(match(notes,['Olive oil','Spring onions']).length,0);
 assert.equal(match(notes,['Eggs','Spring onions','Olive oil']).length,0);
 assert.equal(match(notes,[]).length,0);
});

test('prefer fuller ingredient coverage and report missing ingredients accurately',()=>{
 const notes=[note('extra',['Prawns','Eggs','Carrots']),note('partial',['Eggs']),note('full',basket)];
 const result=match(notes,basket);
 assert.equal(result[0].note.id,'full');
 assert.deepEqual([...result[0].have].sort(),['Eggs','Prawns']);
 assert.equal(result[0].need.length,0);
 const extra=result.find(entry=>entry.note.id==='extra');
 assert.deepEqual([...extra.need],['Carrots']);
 assert.deepEqual([...extra.have].sort(),['Eggs','Prawns']);
});

test('use recorded balance when ingredient coverage and energy match',()=>{
 const low=note('low',basket,{balance:{min:3,max:5},energy:[420,510]});
 const high=note('high',basket,{balance:{min:7,max:9},energy:[420,510]});
 for(const notes of [[low,high],[high,low]])assert.deepEqual(ids(match(notes,basket,0)),['high','low']);
});

test('changing the calorie target reorders otherwise equivalent notes',()=>{
 const light=note('light',basket,{energy:[320,400]});
 const hearty=note('hearty',basket,{energy:[640,730]});
 const notes=[hearty,light];
 assert.deepEqual(ids(match(notes,basket,360)),['light','hearty']);
 assert.deepEqual(ids(match(notes,basket,690)),['hearty','light']);
 assert.deepEqual(ids(match(notes,basket,0)),ids(match(notes,basket)));
});

test('matching leaves missing nutrition and directions unknown and preserves input',()=>{
 const notes=[note('1',['Prawns','Eggs']),note('2',['Salmon'])];
 const original=structuredClone(notes);
 const result=match(notes,basket,450);
 assert.deepEqual(ids(result),['1']);
 assert.equal(result[0].note.energy,null);
 assert.equal(result[0].note.balance,null);
 assert.equal(result[0].note.steps.length,0);
 assert.deepEqual(notes,original);
});
