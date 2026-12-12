import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const ctx=vm.createContext({});
vm.runInContext(readFileSync(new URL('../../daily-tools.js',import.meta.url),'utf8'),ctx);
const {comparisons,parse,tidy}=ctx.DailyTools;

test('compares checks to previous calendar dates, never treating gaps as controls',()=>{
 const days=Array.from({length:12},(_,i)=>({f:{n:1,milk:i%2},sp:i%2===0?2:0}));
 const data=comparisons(days);
 assert.deepEqual(Array.from(data,x=>x.lag),[1,2,3]);
 assert.equal(data[0].mean,2);
 assert.equal(data[0].baseline,0);
 assert.equal(data[1].baseline,2);
 assert.equal(comparisons(days.map((x,i)=>i%2?x:{...x,f:{n:0}})).length,0);
 assert.equal(comparisons(days.slice(0,6)).length,0);
 assert.equal(comparisons(days.map(x=>({...x,sp:null}))).length,0);
});
test('quick log accepts explicit doses only and ignores invalid sleep duration',()=>{
 const api={parseSupp:()=>({items:[{k:'x',n:1,u:'mg',gu:true},{k:'b',n:1,neg:true},{k:'c',n:1,df:'last'},{k:'a',n:10,u:'mg'}]}),known:()=>true,supName:k=>k,doseTxt:v=>v.n+' '+v.u};
 const rows=parse({meal:'Eggs',skincare:'SPF',lastNightHours:26,supplements:'test'},api);
 assert.deepEqual(Array.from(rows,x=>x.kind),['meal','care','supplement']);
 assert.equal(rows[2].text,'10 mg');
 assert.equal(parse({lastNightHours:7.5},api)[0].hours,7.5);
});
test('skin feedback keeps complete sentences or marks a shortened phrase',()=>{
 assert.equal(tidy('Cheeks look calm. A slight difference here.',24),'Cheeks look calm.');
 assert.equal(tidy('Changes are slight',15),'Changes are…');
 assert.equal(tidy('没有明显变化。试着记录每天的变化。',10),'没有明显变化。');
});
