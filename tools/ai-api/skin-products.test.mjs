import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const src = readFileSync(new URL('../../skin-products.js', import.meta.url), 'utf8');
function setup(fetch) {
  const ctx = vm.createContext({URL, setTimeout, clearTimeout, AbortController, fetch});
  vm.runInContext(src, ctx);
  return ctx.SkinProducts;
}
const product = {name:'Test serum', ingredients:'Aqua, Niacinamide, Glycerin', complete:true};
const lit = {state:'ok', papers:[{pmid:'12345678', title:'Topical niacinamide and skin barrier', year:2025, abstract:'A review.'}]};
const today = '2026-12-13';

test('A group shot keeps front labels separate and never infers the missing formulas',()=>{
  const api=setup();
  const items=api.candidates({products:[
    {name:'First',location:'left',ingredients:'Not visible',complete:true},
    {name:'Second #1',type:'serum',location:'middle',ingredients:['Niacinamide 5%'],complete:false},
    {name:'Third',location:'right',ingredients:'Aqua, Glycerin',complete:true,panelMatched:true}
  ]});
  assert.deepEqual(items.map(x=>x.name).join('|'),'First|Second #1|Third');
  assert.equal(api.label(items[0]),null);
  assert.equal(items[0].complete,false);
  assert.equal(items[1].ingredients,'Niacinamide 5%');
  assert.equal(items[1].complete,false);
  assert.equal(api.label(items[2]).complete,true);
  assert.doesNotMatch(JSON.stringify(items[2]),/Niacinamide/);
});

test('Unassigned full panels and mismatches do not give a complete label for the selected item',()=>{
  const api=setup();
  const items=api.candidates({products:[product,{name:'Other box'}]});
  assert.equal(api.label(items[0]),null);
  assert.equal(api.candidates({mismatch:true,products:[product]}).length,0);
  assert.equal(api.candidates({products:[{...product,panelMatched:false}]})[0].complete,false);
  assert.equal(api.candidates({products:[{},null,{location:'left'}]}).length,0);
});

test('Recognise legacy single answers and ingredient lists. Long answers remain partial',()=>{
  const api=setup();
  assert.equal(api.candidates(product)[0].complete,true);
  assert.equal(api.candidates([{ingredients:'Aqua'}],true)[0].name,'未命名产品');
  assert.equal(api.candidates({...product,ingredients:'A'.repeat(2500)})[0].complete,false);
  assert.equal(api.candidates({products:Array(12).fill({name:'item'})}).length,8);
});

test('Extra photo request names only the chosen item, and preserves user corrections as data',()=>{
  const api=setup();
  const input='Ingredient list\nAqua, niacinamide';
  const prompt=api.readPrompt(input,true,'Box 2');
  assert.match(prompt,/mismatch/);
  assert.deepEqual(JSON.parse(prompt.split('Data ').at(-1)),{chosen:'Box 2',input});
  assert.doesNotMatch(prompt,/If several products are present/);
});

test('Front label percentages can be cited as printed without admitting unrelated ingredient names',()=>{
  const api=setup();
  const raw={decision:'unknown',daily:'unknown',review:false,why:'Partial',personal:'Unknown',overlap:'Unknown',usage:'Read the panel',evidence:'Missing',
    ingredients:[{name:'Niacinamide 5%',effect:'On label'},{name:'Niacin',effect:'Absent'},{name:'Niacinamide 10%',effect:'Wrong concentration'}]};
  const result=api.assessment(raw,{...product,ingredients:'Niacinamide 5%',complete:false},'home',lit);
  assert.equal(result.ingredients.length,1);
  assert.equal(result.ingredients[0].name,'Niacinamide 5%');
});


test('A product name is insufficient. Incomplete or overlong labels cannot be marked complete', () => {
  const api = setup();
  assert.equal(api.label({name:'Box'}),null);
  assert.equal(api.label({...product,ingredients:'unknown'}),null);
  assert.equal(api.label({...product,ingredients:'a'.repeat(2401)}).complete,false);
  assert.equal(api.label({...product,complete:'true'}).complete,false);
});

test('Shelf keeps precautions but drops unrelated data including product photos', () => {
  const api = setup();
  const owned = api.shelf({p123456:{...product, notes:'Sensitivity', hold:true, photo:'image'},
    bad:product,p000000:{name:'Bad'}});
  assert.deepEqual(Object.keys(owned),['p123456']);
  assert.equal(owned.p123456.photo,undefined);
  assert.equal(owned.p123456.notes,'Sensitivity');
  assert.ok(owned.p123456.hold);
  const prompt = api.prompt('plan',null,owned,{today},lit,'',false);
  assert.match(prompt,/Sensitivity/);
  assert.match(prompt,/hold:true/);
});

test('Only recent records and current review summaries reach the AI. No face photos or stale results', () => {
  const api = setup();
  const days = {
    '2026-12-14':{care:[{text:'future'}]},
    '2025-12-11':{care:[{text:'ancient'}]},
    '2026-12-12':{care:[{p:'am',text:'cream'}],skin:{irr:'轻',note:'dry',ph:{am:'face-id'},reviews:{
      am:{stamp:'new',summary:'current findings'},pm:{stamp:'old',summary:'obsolete',t:5}}}}
  };
  const context = api.history({today,days,from:'2026-11-16',rx:{set:false},groups:()=>new Map([['am',{stamp:'new'}],['pm',{stamp:'new'}]])});
  assert.equal(context.checks[0].photoSummaryAI,'current findings');
  assert.equal(context.checks[0].irritation,'mild');
  assert.equal(context.logs[0].text,'cream');
  assert.doesNotMatch(JSON.stringify(context),/future|ancient|obsolete|face-id/);
});

test('Europe PMC only receives ingredient vocabulary. Duplicate, retracted and unrelated papers are removed', async () => {
  const calls=[];
  const paper=lit.papers[0];
  const api = setup(async (url,options) => {
    calls.push([url,options]);
    return {ok:true,json:async()=>({resultList:{result:[paper,paper,
      {...paper,pmid:'2',title:'Retracted topical niacinamide'},
      {...paper,pmid:'3',title:'An unrelated trial'},
      {...paper,pmid:'4',year:2011}]}})};
  });
  const result = await api.literature([{...product,notes:'private',ingredients:product.ingredients+', secret'}],today,x=>x);
  assert.equal(result.state,'ok');
  assert.equal(result.papers.length,1);
  assert.match(calls[0][0].searchParams.get('query'),/niacinamide/i);
  assert.doesNotMatch(calls[0][0].href,/serum|private|secret/i);
  assert.equal(calls[0][1].credentials,'omit');
  await api.literature([product],today,x=>x);
  assert.equal(calls.length,1);
  assert.equal((await api.literature([{ingredients:'water'}],today,x=>x)).state,'noTerm');
  assert.equal(calls.length,1);
  assert.equal((await setup(async()=>{throw Error()}).literature([product],today,x=>x)).state,'offline');
});

test('Product advice checks the mode, exact ingredient name, source IDs, and complete output', () => {
  const api = setup();
  const assessment = {decision:'sample',daily:'sometimes',why:'Reason',personal:'Recent observation',overlap:'Similar',usage:'Check label',
    review:false,evidence:'Limited',refs:['test','R1','R3','__proto__'],ingredients:[
      {name:'Niacinamide',effect:'Study limitations',kind:'benefit',refs:['R1','R4']},
      {name:'Niacin',effect:'Wrong ingredient'},{name:'Aspirin',effect:'Absent'}]};
  const check = (v,mode='shop')=>api.assessment(v,product,mode,lit);
  const out = check(assessment);
  assert.deepEqual([...out.refs],['test','R1']);
  assert.equal(out.ingredients.length,1);
  assert.deepEqual([...out.ingredients[0].refs],['R1']);
  assert.equal(check(assessment,'home'),null);
  assert.equal(check({...assessment,why:''}),null);
  assert.equal(check({...assessment,usage:'https://unverified.example'}),null);
  assert.equal(check({...assessment,ingredients:[]}),null);
});

test('A plan must account for each owned ID and cannot schedule partial or held products', () => {
  const api=setup();
  const owned = {p123456:product,p234567:{...product,hold:true},p345678:{...product,complete:false}};
  const [a,b,c] = Object.keys(owned).map(id=>({id,use:'Reason'}));
  const check=(am,pm,hold)=>api.planResult({summary:'Explanation',am,pm,hold,refs:['order']},owned,lit);
  assert.ok(check([a],[a],[b,c]));
  assert.equal(check([a,b],[],[c]),null);
  assert.equal(check([],[c],[a,b]),null);
  assert.equal(check([a],[],[b]),null);
  assert.equal(check([a,a],[],[b,c]),null);
  assert.equal(check([a],[],[a,b,c]),null);
  assert.equal(check([{id:'p999999',use:'Invalid'}],[],[a,b,c]),null);
});