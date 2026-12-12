import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const id='abcdef123456789012345678';
const url='https://www.xiaohongshu.com/explore/'+id;
const row={noteId:id,title:'虾仁鸡蛋',description:'做法：将虾仁煎熟后加入鸡蛋。',noteType:'image',url,coverUrl:'https://sns-img.xhscdn.com/dish',likes:45,collects:13,comments:17};
const free={plan:{id:'Free',monthlyBasePriceUsd:0},isPaying:false};
const token='apify_api_synthetic_test';
function setup(account=free,rows=[row]){
 const calls=[];
 const sandbox=vm.createContext({URL,Blob,AbortController,Response,setTimeout,clearTimeout,
  document:{documentElement:{lang:'en'}},
  fetch:async (href,options)=>{
   calls.push({href,options});
   return new Response(JSON.stringify(href.endsWith('/users/me')?{data:account}:rows),{headers:{'content-type':'application/json'}});
  }});
 for(const file of ['cook-search.js','cook-live.js','day-guide.js']){
  vm.runInContext(readFileSync(new URL('../../'+file,import.meta.url),'utf8'),sandbox,{filename:file});
 }
 return {calls,live:sandbox.CookLive,guide:sandbox.DayGuide};
}

test('auto-match never starts a run for a paid, missing or uncertain plan',async()=>{
 for(const user of [null,{}, {plan:{id:'Free'}}, {...free,isPaying:true},{plan:{id:'Starter',monthlyBasePriceUsd:0}},{plan:{id:'free',monthlyBasePriceUsd:10}}]){
  const {live,calls}=setup(user);
  await assert.rejects(live.search(token,'虾仁 鸡蛋',new AbortController().signal),/plan/);
  assert.equal(calls.length,1);
  assert.ok(calls[0].href.endsWith('/users/me'));
 }
});
test('bounded search sends just catalogue terms, keeps credentials out of URLs and posts',async()=>{
 const {live,calls}=setup();
 const data=await live.search(token,'虾仁 鸡蛋',new AbortController().signal);
 assert.equal(calls.length,2);
 assert.equal(data[0].id,id);
 assert.equal(data[0].saves,13);
 for(const {href,options} of calls){
  assert.equal(new URL(href).hostname,'api.apify.com');
  assert.equal(options.headers.Authorization,'Bearer '+token);
  assert.equal(options.credentials,'omit');
  assert.equal(options.redirect,'error');
  assert.equal(options.cache,'no-store');
  assert.ok(!href.includes(token)&&!options.body?.includes(token));
 }
 const {href,options}=calls[1],body=JSON.parse(options.body);
 assert.equal(options.method,'POST');
 assert.equal(new URL(href).searchParams.get('maxTotalChargeUsd'),'0.02');
 assert.deepEqual(body.urls,['虾仁 鸡蛋 做法']);
 assert.equal(body.maxItems,5);
 assert.equal(body.expandQueries,false);
});
test('cancelled and inappropriate queries make no network requests',async()=>{
 const {live,calls}=setup(),controller=new AbortController();
 await assert.rejects(live.search(token,'https://example.org/',controller.signal),/basket/);
 controller.abort();
 await assert.rejects(live.search(token,'虾仁',controller.signal),/cancelled/);
 assert.equal(calls.length,0);
});
test('require a matching photo post, a safe CDN and a verified method',()=>{
 const {live}=setup();
 for(const mod of [{noteType:'video'},{noteId:'a'.repeat(24)},{url:'https://example.org/'+id},{coverUrl:'https://sns.xhscdn.com.example.org/dish'},{description:''}]){
  assert.equal(live.normalise([{...row,...mod}],'虾仁').length,0);
 }
 const notes=live.normalise([{...row,xsecToken:'a/b+c='},row],'虾仁');
 assert.equal(notes.length,1);
 assert.equal(new URL(notes[0].url).searchParams.get('xsec_token'),'a/b+c=');
 const v={finishedDish:true,ingredients:['Prawns','Eggs'],steps:['Cook prawns and add eggs.'],reason:'Includes protein.'};
 const api={balance:()=>({min:4,max:6}),energy:()=>[175,250]};
 const make=mod=>live.recipe(notes[0],{cover:'local cover'},{...v,...mod},api,'test','虾仁');
 for(const change of [{finishedDish:false},{steps:[]},{steps:['https://example.org']},{ingredients:[]}]){
  assert.equal(make(change),null);
 }
 assert.equal(make({}).cover,'local cover');
 assert.equal(make({}).likes,45);
 assert.equal(make({}).comments,17);
 assert.equal(make({}).id,id);
});
test('show half stars and uncertainty without changing the stored score',()=>{
 const {guide}=setup(),score={min:6,max:9};
 assert.equal(guide.value(score),'3–4.5');
 assert.match(guide.stars(score),/--known:60%;--possible:90%/);
 assert.match(guide.stars(score),/★★★★★/);
 assert.equal(guide.value(null),'—');
 assert.equal(guide.value({min:9,max:9}),'4.5');
});
test('use logged context without sending personal photos or meal notes',()=>{
 const {guide}=setup();
 const days=guide.context(10,{add:(date,n)=>date+n,peek:k=>k===8?{meals:[{text:'private',pho:{profile:{protein:true}}}],stress:3,sleep:8,sets:5}:null,allSets:d=>d.sets,planOf:k=>k===8?'A':'U'});
 assert.equal(days[2].proteinMeals,1);
 assert.equal(days[0].sleepHours,null);
 assert.ok(!JSON.stringify(days).includes('private'));
 assert.equal(guide.suggestion(days,'muscle','C').type,'B');
 days[0].sleepHours=4;
 assert.equal(guide.suggestion(days,'muscle','C').type,'R');
 days[0].workingSets=1;
 assert.equal(guide.suggestion(days,'muscle','C').type,'X');
});
test('coach responds to session changes and respects ordinary rest intervals',()=>{
 const {guide}=setup();
 assert.equal(guide.concern([{name:'Squat',sets:3}],6),null);
 assert.match(guide.concern([{name:'Squat',sets:8}],0).text,/Squat/);
 assert.match(guide.timerIssue({ra:220},{},90),/longer/);
 assert.match(guide.timerIssue({r:10,w:30},{r:5,w:30},90),/dropped/);
 assert.equal(guide.timerIssue({ra:120,r:10,w:30},{r:5,w:40},120),'');
});