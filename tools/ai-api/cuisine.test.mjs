import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const ctx=vm.createContext({
 document:{documentElement:{lang:'en'}},
 Blob,URL,AbortController,setTimeout,clearTimeout
});
for(const file of ['cook-cuisines','cook-index','cook-sources','cook-search','cook-live','cook-visuals']){
 vm.runInContext(readFileSync(new URL('../../'+file+'.js',import.meta.url),'utf8'),ctx);
}
const {CookCuisine:cuisine,CookSources:sources,CookLive:live,IngredientIcons:art}=ctx;
const rows=sources.catalogue();
const rank=(basket,style='any')=>sources.ranked(rows,basket,'balanced',style);

test('A regional choice constrains both local dishes and online search terms',()=>{
 assert.equal(cuisine.accepts('chinese','粤菜'),true);
 assert.equal(cuisine.accepts('cantonese','Chinese'),false);
 assert.equal(cuisine.accepts('cantonese','川菜'),false);
 assert.equal(cuisine.accepts('western','Italian'),true);
 assert.equal(cuisine.accepts('italian','Japanese'),false);
 assert.equal(cuisine.search('虾仁 鸡蛋','cantonese'),'粤菜 虾仁 鸡蛋');
 assert.equal(cuisine.search('','sichuan'),'');
 assert.equal(cuisine.search('鸡蛋','any'),'鸡蛋');
 const groups=[
  ['cantonese',['Prawns','Eggs']],['sichuan',['Chicken breast','Peanuts']],
  ['italian',['Penne','Tomato','Spaghetti']],['korean',['Eggs','Jasmine rice','Carrots','Zucchini']],
  ['japanese',['Salmon']]
 ];
 const photos=new Set();
 for(const [style,basket] of groups){
  const matches=rank(basket,style);
  assert.ok(matches.length,style);
  assert.ok(matches.every(d=>d.used.length&&d.used.every(n=>basket.includes(n))&&cuisine.accepts(style,cuisine.style(d))));
  photos.add(matches[0].photo);
 }
 assert.equal(photos.size,groups.length);
 assert.equal(rank(['Eggplant'],'cantonese').length,0);
});

test('A basket with multiple usable ingredients beats single-ingredient defaults',()=>{
 const foods=['Eggplant','Potatoes','Capsicum','Chicken breast'];
 assert.equal(rank(foods)[0].id,'cn-地三鲜');
 assert.equal(rank(foods)[0].used.length,3);
 assert.equal(rank(foods)[0].need.length,0);
 assert.ok(rank(foods)[0].staples.includes('Doubanjiang'));
 assert.equal(rank(['Eggplant','Chicken breast'])[0].id,'cn-凉拌鸡丝');
 assert.equal(rank(['Chicken breast','Eggplant'])[0].id,'cn-烤茄子');
 assert.equal(rank(foods,'sichuan')[0].id,'cn-宫保鸡丁');
 assert.equal(rank(['Salmon']).some(d=>d.id==='cn-地三鲜'),false);
 assert.equal(rank([]).length,0);
});

function mockRun(status){
 const calls=[];
 ctx.fetch=async(url,options)=>{
  calls.push({url,options});
  const reply=data=>new Response(JSON.stringify(data),{headers:{'Content-Type':'application/json'}});
  if(url.endsWith('users/me'))return reply({data:{plan:{id:'Free',monthlyBasePriceUsd:0}}});
  if(url.endsWith('users/me/limits'))return reply({data:{limits:{maxMonthlyUsageUsd:5},current:{monthlyUsageUsd:0}}});
  if(options.method==='POST')return reply({data:{id:'test1234567890',status:'RUNNING'}});
  if(url.includes('actor-runs/test1234567890?'))return reply({data:{id:'test1234567890',status,defaultDatasetId:'dataset12345678'}});
  assert.match(url,/datasets\/dataset12345678\/items/);
  return reply([]);
 };
 return calls;
}
const token='apify_api_synthetic_test';
const lookup=phases=>live.search(token,'粤菜 虾仁 鸡蛋',new AbortController().signal,p=>phases.push(p));
test('A single capped search follows the same Apify run to its dataset',async()=>{
 const calls=mockRun('SUCCEEDED'),phases=[];
 assert.equal((await lookup(phases)).length,0);
 assert.deepEqual(phases,['starting','search','results']);
 assert.equal(calls.length,5);
 assert.equal(calls.filter(c=>c.options.method==='POST').length,1);
 assert.ok(calls.every(c=>!c.url.includes(token)&&c.options.headers.Authorization==='Bearer '+token));
 assert.match(calls[2].url,/maxTotalChargeUsd=0\.02/);
 assert.deepEqual(JSON.parse(calls[2].options.body).urls,['粤菜 虾仁 鸡蛋 做法']);
});

test('Failure or timeouts stop polling and never read a partial dataset',async()=>{
 for(const [status,code] of [['TIMED-OUT','timeout'],['FAILED','failed'],['RUNNING','timeout']]){
  const calls=mockRun(status);
  await assert.rejects(lookup([]),{code});
  assert.ok(calls.length<=15);
  assert.ok(!calls.some(c=>c.url.includes('datasets/')));
 }
});

test('Ingredient art accepts only bounded local drawing parameters',()=>{
 assert.ok(art.valid(['bacon','bb4122','ffc4aa',3]));
 for(const bad of [['https://example.com','bb4122','ffc4aa',1],['bacon','red','abcabc',1],['bacon','bb4122','ffc4aa',99],null]){
  assert.equal(art.valid(bad),false);
 }
});
