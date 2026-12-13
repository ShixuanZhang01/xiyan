import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';

function load(name,globals={}) {
  const ctx=vm.createContext(globals);
  vm.runInContext(readFileSync(new URL('../../'+name+'.js',import.meta.url),'utf8'),ctx);
  return ctx;
}

test('Photo references include both meal and skin logs without unsafe IDs and duplicates',()=>{
  const {MealPhotos} = load('meal-photos');
  const days = {yesterday:{skin:{ph:{am:'face'}}, meals:[{}, {photos:['x','x','../outside','y','z','ignored']} ]},today:{meals:[{photos:['x','a']}]}};
  assert.deepEqual([...MealPhotos.refs(days)],['face','x','y','z','a']);
});

test('Meal storage failure rolls back already written files', async () => {
  const {MealPhotos} = load('meal-photos');
  const removed=[];
  const store={ok:()=>true,put:async f=>{if(f===2)throw Error('quota');return 'img'+f},del:async id=>removed.push(id)};
  await assert.rejects(MealPhotos.attach([1,2,3],store),/quota/);
  assert.deepEqual(removed,['img1']);
  assert.deepEqual([...await MealPhotos.attach([1,3],store)],['img1','img3']);
  await assert.rejects(MealPhotos.attach([3],{ok:()=>false}),/unavailable/);
});

test('Restoring photos replaces portable IDs and keeps records with missing files',async()=>{
  const {MealPhotos} = load('meal-photos');
  const day={meals:[{photos:['a','b']},{photos:['b'],text:'lunch'},{text:'tea'}]};
  await MealPhotos.restore(day,async id=>id==='a'?'local-photo':null);
  assert.deepEqual([...day.meals[0].photos],['local-photo']);
  assert.deepEqual(day.meals[1],{text:'lunch'});
  assert.equal(day.meals[2].text,'tea');
});

test('Meal and packaging photo previews only release their own object URLs',()=>{
  const revoked=[];
  const {MealPhotos} = load('meal-photos',{URL:{createObjectURL:f=>'blob:'+f,revokeObjectURL:u=>revoked.push(u)},
    document:{createElement:()=>({dataset:{}})}});
  const tray=()=>({replaceChildren(){},append(){}});
  const a=tray(),b=tray();
  MealPhotos.preview(a,['plate']);MealPhotos.preview(b,['label']);MealPhotos.preview(a,['plate']);
  assert.equal(revoked.length,0);
  MealPhotos.preview(a,[]);
  assert.deepEqual(revoked,['blob:plate']);
  assert.equal(a.hidden,true);
  assert.equal(b.hidden,false);
});

test('Standard exercises have distinct poses. Local aliases agree, unknown input cannot inject markup',()=>{
  const {ExerciseIcons:icons}=load('exercise-icons');
  const builtins=['sq','bp','row','rdl','plank','ss','ohp','pull','ht','dbug'];
  const poses = builtins.map(id=>icons.icon(id,'',String));
  assert.equal(new Set(poses).size,builtins.length);
  assert.ok(poses.every(p=>p.includes('<svg')&&!p.includes('data-move')));
  assert.equal(icons.icon('x','深蹲',String),poses[0]);
  assert.equal(icons.icon('x','Bench Press',String),poses[1]);
  assert.notEqual(icons.icon('x','上斜卧推',String),poses[1]);
  assert.equal(icons.icon('x','坐姿划船',String),icons.icon('seatedrow','',String));
  assert.notEqual(icons.icon('x','坐姿划船',String),poses[2]);
  assert.notEqual(icons.icon('x','腿弯举',String),icons.icon('curl','',String));
  assert.equal(icons.valid('constructor'),false);
  assert.equal(icons.valid('<script>'),false);
  assert.doesNotMatch(icons.icon('x','<script>',encodeURIComponent),/<script>/);
});

test('AI sees only deduplicated visible unknown names. Only whitelisted pose IDs persist',async()=>{
  const calls=[],values=new Map(),timers=[],toggle={};
  const nodes=['db hammer curl','db hammer curl','unmatched','hidden'].map(move=>({dataset:{move},getClientRects:()=>move==='hidden'?[]:[1]}));
  const {ExerciseIcons:icons}=load('exercise-icons',{navigator:{onLine:true},
    document:{getElementById:()=>toggle,querySelectorAll:()=>nodes},
    setTimeout:fn=>timers.push(fn),clearTimeout(){}});
  icons.install({aiNow:()=>({p:'test'}),LS:{get:k=>values.get(k),set:(k,v)=>values.set(k,v)},
    aiJSON:async prompt=>{calls.push(prompt);return {icons:['curl','<bad>']}}});
  icons.icon('x','db hammer curl',String);
  await timers.pop()();
  assert.equal(calls.length,1);
  assert.ok(calls[0].endsWith('["db hammer curl","unmatched"]'));
  assert.equal(values.get('movement-icons').length,1);
  assert.equal(nodes[0].innerHTML,nodes[1].innerHTML);
  assert.equal(nodes[2].innerHTML,undefined);
  assert.equal(icons.icon('x','DB Hammer Curl',String),icons.icon('curl','',String));
  toggle.checked=false;toggle.onchange();
  await timers.pop()();
  assert.equal(calls.length,1);
});