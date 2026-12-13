import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const read=file=>readFileSync(new URL('../../'+file,import.meta.url),'utf8');
const html=read('index.html');
function block(start,end){
 const a=html.indexOf(start),b=html.indexOf(end,a);
 assert.ok(a>=0&&b>a,start);
 return html.slice(a,b);
}

function editor(){
 const input={value:'',focus(){}};
 const ctx=vm.createContext({
  input, S:{days:{},set:{},busy:{},ms:[],slot:null,pho:null},
  $:s=>s==='#meal'?input:s==='#fs-today'?{scrollIntoView(){}}:null,
  guessSlot:()=>'午餐',xyText:en=>en,labFromDraft:()=>null,
  render(){},mealSaved(){},save:k=>ctx.writes.push(k),writes:[],
  mealDraftChanged:()=>{ctx.S.pho=null},
  toast:(msg,undo)=>{ctx.message=msg;ctx.undo=undo},
  day:k=>ctx.S.days[k]??={meals:[]},peek:k=>ctx.S.days[k]
 });
 const run=code=>vm.runInContext(code,ctx);
 run(read('meal-rhythm.js'));
 run(block('const pad=n=>','let TODAY=ymd').replace(/const hm=.*;/,"const hm=()=>'15:41';")+
  "let TODAY='2026-12-13',mealPhotoContext=[],mealPhotoDraft='',mealWriting=false,labelPhotos=[],mealDraftEdit=0;const keepMealPhotos=async()=>['p123'],releaseMealPhotos=()=>{};"+
  block('let MQ=null,mealCompose','function mqState()')+
  'const actions={'+block('addmeal:async()=>','labparse:')+block('delmeal:(b,v)','aimeal:')+'};');
 return {run,ctx,input};
}

test('Browsing history is read-only, newest first and skips empty days',()=>{
 const {run,ctx}=editor();
 ctx.S.days['2026-11-25']={meals:[{text:'rice'}]};
 ctx.S.days['2026-11-26']={meals:[]};
 ctx.S.days['2026-12-04']={meals:[{text:'eggs'}]};
 assert.deepEqual(Array.from(run('mealLogDays()')),['2026-12-13','2026-12-12','2026-12-04','2026-11-25']);
 assert.equal(run("setMealDay('2026-11-30')"),true);
 assert.equal(run("setMealDay('2026-11-31')"),false);
 assert.equal(run("setMealDay('2026-12-14')"),false);
 assert.equal(run('mealKey()'),'2026-11-30');
 assert.equal(Object.keys(ctx.S.days).length,3);
 assert.deepEqual(ctx.writes,[]);
});

test('A past meal retains a photo estimate but does not inherit the current time',async()=>{
 const {run,ctx,input}=editor();
 input.value='two drumsticks';
 await run("mealDraftTime=hm();S.slot='午餐';mealPhotoContext=['photo'];S.pho={by:'ai',source:'photo'};setMealDay('2026-12-12');actions.addmeal()");
 const meal=ctx.S.days['2026-12-12'].meals[0];
 assert.equal(meal.text,'two drumsticks');
 assert.equal(meal.pho.source,'photo');
 assert.deepEqual(Array.from(meal.photos),['p123']);
 assert.equal(meal.slot,'正餐');
 assert.equal(meal.t,'');
 assert.equal(ctx.S.days['2026-12-13'],undefined);
 run("actions.delmeal(null,S.days[mealKey()].meals[0].id);setMealDay(TODAY)");
 assert.equal(ctx.S.days['2026-12-12'].meals.length,0);
 ctx.undo();
 assert.equal(ctx.S.days['2026-12-12'].meals[0],meal);
 assert.deepEqual(ctx.writes,Array(3).fill('2026-12-12'));
});

test('A late dinner can be entered for yesterday, not in the future today',()=>{
 const {run,ctx,input}=editor();
 input.value='pasta';
 run("mealDraftTime='19:05';mealTimeManual=true;actions.addmeal()");
 assert.deepEqual(ctx.writes,[]);
 assert.equal(input.value,'pasta');
 run("setMealDay('2026-12-12');actions.addmeal()");
 const meal=ctx.S.days['2026-12-12'].meals[0];
 assert.equal(meal.slot,'晚餐');
 assert.equal(meal.t,'19:05');
 run("mealDraftTime='19:05';mealTimeManual=true;setMealDay(TODAY)");
 assert.equal(run('mealDraftTime'),'');
});
