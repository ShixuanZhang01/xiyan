import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const id='abcdef123456789012345678';
const url='https://www.xiaohongshu.com/explore/'+id;
const row={noteId:id,title:'虾仁鸡蛋',description:'做法：将虾仁煎熟后加入鸡蛋。',noteType:'image',url,coverUrl:'https://sns-img.xhscdn.com/dish',likes:45,collects:13,comments:17};
const free={plan:{id:'Free',monthlyBasePriceUsd:0},isPaying:false};
const token='apify_api_synthetic_test';
const apiFor=(basket=['Prawns','Eggs'],cuisine='any')=>({
 catalog:basket.map(name=>({name,aisle:name==='Cauliflower'?'Vegetables':'Protein',names:[name,name==='Eggs'?'鸡蛋':'']})),
 draft:{basket:new Set(basket),cuisine},displayIngredient:s=>s,
 balance:()=>({min:4,max:6}),rank:notes=>notes.map(note=>({note,have:note.ingredients.filter(n=>basket.includes(n)),need:[],score:10}))
});
const dish={post:0,title:'Eggs with prawns',ingredients:['Prawns','Eggs'],amounts:['150 g','2'],steps:['Pan-fry prawns.','Add eggs and cook.'],proof:'将虾仁煎熟后加入鸡蛋',reason:'Includes protein.',kcal:[180,290]};
const allowance={limits:{maxMonthlyUsageUsd:5},current:{monthlyUsageUsd:0}};
function setup(account=free,rows=[row],usage=allowance){
 const calls=[];
 const sandbox=vm.createContext({URL,Blob,AbortController,Response,setTimeout,clearTimeout,setInterval,clearInterval,
  document:{documentElement:{lang:'en'},getElementById:()=>({append(){}}),createElement:()=>({}),querySelector:()=>null},
  fetch:async (href,options)=>{
   calls.push({href,options});
   if(href==='https://sns-img.xhscdn.com/second')return new Response('mock-image',{headers:{'content-type':'image/jpeg'}});
   return new Response(JSON.stringify(href.endsWith('/users/me')?{data:account}:href.endsWith('/users/me/limits')?{data:usage}:rows),{headers:{'content-type':'application/json'}});
  }});
 for(const file of ['cook-search.js','cook-cuisines.js','cook-ideas.js','cook-live.js','day-guide.js']){
  vm.runInContext(readFileSync(new URL('../../'+file,import.meta.url),'utf8'),sandbox,{filename:file});
 }
 return {calls,ideas:sandbox.CookIdeas,live:sandbox.CookLive,guide:sandbox.DayGuide};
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
 assert.equal(calls.length,3);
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
 const {href,options}=calls[2],body=JSON.parse(options.body);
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
 const {ideas}=setup();
 const make=mod=>ideas.parse({recipes:[{...dish,...mod}]},apiFor(),notes)[0];
 for(const change of [{post:1},{steps:[]},{steps:['https://example.org','Cook']},{ingredients:[]},{proof:'unrelated'},{proof:'虾仁鸡蛋'}]){
  assert.equal(make(change),undefined);
 }
 assert.equal(make({}).cover,null);
 assert.equal(make({}).likes,45);
 assert.equal(make({}).comments,17);
 assert.equal(make({}).id,id);
 assert.equal(make({url:'https://evil.invalid',preview:'https://evil.invalid'}).url,notes[0].url);
 assert.equal(make({}).steps[1],'Add eggs and cook.');
});
test('the selected dish image comes from the same checked post, even if it is not first',()=>{
 const {live,ideas}=setup();
 const note=live.normalise([{...row,images:[{url:'https://sns-img.xhscdn.com/dish-two'}]}],'虾仁')[0];
 const media={cover:'collage',pages:['finished','step']};
 const make=dishImage=>ideas.parse({recipes:[{...dish,dishImage}]},apiFor(),[note],0,media)[0];
 assert.equal(make(2).cover,'finished');
 assert.deepEqual([...make(2).pages],['collage','step']);
 assert.equal(make(2).url,note.url);
 for(const index of [undefined,0,-1,1.5,4,'2'])assert.ok(!make(index).cover);
 assert.equal(ideas.parse({recipes:[{...dish,post:1,proof:'',dishImage:2,methodInPhoto:true}]},apiFor(),[note,{...note,id:'different'}],0,media).length,0);
});
test('the two screenshot baskets yield in-app guides and dish-specific queries',()=>{
 const {ideas}=setup();
 for(const [basket,style,query,en] of [[['Chicken breast','Cauliflower'],'french','法式芥末鸡胸肉','dijon chicken'],[['Tahini','Cauliflower'],'chinese','芝麻酱拌花菜','sesame cauliflower']]){
  const app=apiFor(basket,style);
  app.catalog.find(r=>r.name===basket[0]).aisle=style==='chinese'?'Pantry':'Protein';
  if(style==='chinese')app.catalog[0].names=['芝麻酱'];
  const [n]=ideas.guide(app);
  assert.equal(n.platform,'guide');
  assert.ok(n.steps.length>=3);
  assert.ok(basket.every(x=>n.ingredients.includes(x)));
  const q=ideas.queries(app,[{...n,searchZh:query,searchEn:en}]);
  assert.deepEqual([...q.xhs],[query]);
  assert.deepEqual([...q.tt],[en+' recipe']);
 }
});
test('unrelated posts, restaurant reviews and recipe lists never reach the cards',()=>{
 const {ideas}=setup(),app=apiFor(['Chicken breast','Cauliflower'],'french');
 const entries=['从美食博主的视角，看巴黎女人的松弛感','经典法餐必点，每次巴黎都是这几样菜','16道抗炎家常菜附做法','高血脂必藏：36道家常菜食谱！'].map(title=>({title,post:'鸡胸肉切片做法',media:[]}));
 entries[0].post='Paris';
 assert.equal(ideas.shortlist(entries,app).length,0);
});
test('two bounded searches share one free-plan check. One provider may fail',async()=>{
 const vid='7571414421311065346',url='https://www.tiktok.com/@recipe/video/'+vid;
 const video={id:vid,url,description:'Toss prawns with eggs. Cook until firm.',coverUrl:'https://untrusted.invalid/file',likeCount:5};
 const {live,ideas,calls}=setup(free,[video]);
 const found=await live.search(token,'虾仁 鸡蛋',new AbortController().signal,()=>{},'prawns eggs recipe');
 assert.equal(calls.length,4);
 assert.equal(calls.slice(2).reduce((a,c)=>a+Number(new URL(c.href).searchParams.get('maxTotalChargeUsd')),0),.02);
 assert.equal(found.length,1);
 assert.equal(found[0].media.length,0);
 assert.equal(ideas.shortlist(found,apiFor()).length,1);
 assert.equal(ideas.parse({recipes:[{...dish,proof:'Toss prawns with eggs'}]},apiFor(),found)[0].url,url);
 for(const bad of [{isAd:true},{authorPrivate:true},{url:'https://invalid.test'},{id:'9999999911111111'},{authorUsername:'someoneelse'}])
  assert.equal(live.videos([{...video,...bad}]).length,0);
});
test('unreadable photos keep the caption for analysis and reject non-platform links',()=>{
 const {live}=setup();
 const input=[{...row,coverUrl:'https://other.invalid/pic'}];
 assert.equal(live.normalise(input,'虾仁').length,0);
 const [item]=live.normalise(input,'虾仁',true);
 assert.equal(item.usable,false);
 assert.equal(item.url,url);
 assert.equal(item.media.length,0);
 assert.equal(live.normalise([{...row,url:'https://other.invalid'}],'虾仁',true).length,0);
});
test('only try same-post CDN previews when originals cannot be read',async()=>{
 const {live,calls}=setup();
 const entry=live.normalise([{...row,images:[{url:row.coverUrl,previewUrl:'https://sns-img.xhscdn.com/second'},{previewUrl:'https://example.org/not-a-post'}]}],'虾仁')[0];
 const image=await live.photos(entry,{shrink:f=>f},new AbortController().signal);
 assert.equal(await image.cover.text(),'mock-image');
 assert.deepEqual(calls.map(c=>c.href),[row.coverUrl,'https://sns-img.xhscdn.com/second']);
});
test('a broken cover may use a different readable photo from that post only',async()=>{
 const {live,calls}=setup();
 const entry=live.normalise([{...row,images:[{url:'https://example.org/no.jpg',urlDefault:'https://sns-img.xhscdn.com/second'}]}],'虾仁')[0];
 assert.equal(entry.media.length,2);
 const media=await live.photos(entry,{shrink:f=>f},new AbortController().signal);
 assert.equal(await media.cover.text(),'mock-image');
 assert.equal(media.pages.length,0);
 assert.equal(calls.length,2);
 assert.ok(calls.every(c=>new URL(c.href).hostname==='sns-img.xhscdn.com'&&!c.options.headers));
});


test('unknown, exhausted or near-empty allowance never starts either Actor',async()=>{
 for(const [usage,error] of [
  [null,'quota'],[{},'quota'],[{...allowance,current:{monthlyUsageUsd:'0'}},'quota'],
  [{...allowance,current:{monthlyUsageUsd:-1}},'quota'],
  [{...allowance,current:{monthlyUsageUsd:4.96}},'limit'],
  [{...allowance,limits:{maxMonthlyUsageUsd:0}},'limit'],
  [{current:{monthlyUsageUsd:5},limits:{maxMonthlyUsageUsd:100}},'limit']
 ]){
  const {live,calls}=setup(free,[],usage);
  await assert.rejects(live.search(token,['番茄炒鸡蛋'],new AbortController().signal,()=>{},['tomato eggs recipe']),{code:error});
  assert.equal(calls.length,2);
  assert.ok(calls[1].href.endsWith('/users/me/limits'));
  assert.ok(!calls.some(c=>c.options.method==='POST'));
 }
});
test('three bilingual dishes are searched in two bounded runs, with no raw notes',async()=>{
 const {ideas,live,calls}=setup(),app=apiFor();
 const names=[['虾仁滑蛋','scrambled eggs with shrimp'],['虾仁蒸蛋','steamed egg with prawns'],['香煎虾饼','crispy prawn cakes']];
 const recipes=names.map(([searchZh,searchEn])=>({...dish,title:searchEn,searchZh,searchEn}));
 const plans=ideas.parse({recipes},app);
 assert.equal(plans.length,3);
 const {xhs,tt}=ideas.queries(app,plans);
 assert.equal(xhs.length,3);assert.equal(tt.length,3);
 await live.search(token,xhs,new AbortController().signal,()=>{},tt);
 const requests=calls.filter(c=>c.options.method==='POST');
 assert.equal(requests.length,2);
 const [red,tiktok]=requests.map(c=>JSON.parse(c.options.body));
 assert.deepEqual(red.urls,names.map(([zh])=>zh+' 做法'));
 assert.deepEqual(tiktok.searchQueries,names.map(([,en])=>en+' recipe'));
 assert.ok(red.maxItems*red.urls.length<=4);
 assert.ok(tiktok.maxResultsPerQuery*tiktok.searchQueries.length<=10);
 const malformed=['https://bad.invalid/虾','chicken stir fry','prawns @someone','eggplant soup','蛋','虾仁','tomato salad'];
 for(const name of malformed){
  const q=ideas.queries(app,[{...dish,searchZh:name,searchEn:name}]);
  assert.equal(q.xhs.length+q.tt.length,0,name);
 }
});
test('no eligible dish, extra terms or invalid URLs cannot trigger a run',async()=>{
 const {live,calls}=setup();
 for(const [zh,en] of [[[],[]],[['虾仁滑蛋','虾仁蒸蛋','香煎虾饼','鸡蛋汤'],[]],[['虾仁滑蛋'],['https://bad.invalid']]]){
  await assert.rejects(live.search(token,zh,new AbortController().signal,()=>{},en),{code:'basket'});
 }
 assert.equal(calls.length,0);
 await live.search(token,[],new AbortController().signal,()=>{},['shrimp rolls recipe']);
 assert.equal(calls.filter(c=>c.options.method==='POST').length,1);
 assert.ok(calls.at(-1).href.includes('maxTotalChargeUsd=0.005'));
});
test('device cache is bounded, restores vetted cards without captions, refuses unsafe links, and expires',()=>{
 const {live,ideas}=setup(),app=apiFor();
 let data=null;
 app.LS={get:()=>JSON.parse(data),set:(key,value)=>{data=JSON.stringify(value)},rm:()=>{data=null}};
 const cache=live.matchCache(app),picks=ideas.parse({recipes:[dish]},app,live.normalise([row],'虾仁'));
 cache.put('scope',picks,[],'ok');
 assert.ok(!data.includes(row.description)&&!data.includes(token));
 assert.equal(cache.get('different'),null);
 assert.equal(cache.get('scope').picks[0].url,url);
 const copy=JSON.parse(data);
 data=data.replace(url,'javascript:bad()');
 assert.equal(cache.get('scope'),null);
 copy[0].time-=86400001;data=JSON.stringify(copy);
 assert.equal(cache.get('scope'),null);
 for(let i=0;i<8;i++)cache.put('scope'+i,picks,[],'ok');
 assert.equal(JSON.parse(data).length,6);
 assert.equal(cache.get('scope0'),null);
 cache.clear();assert.equal(cache.get('scope7'),null);
});

test('an English substring or a translated duplicate is not a new matching dish',()=>{
 const {ideas}=setup();
 const entry={id:'1',title:'Roasted eggplant',post:'Roast eggplant for 30 minutes.',media:[]};
 assert.equal(ideas.shortlist([entry],apiFor(['Eggs'])).length,0);
 const plans=[{title:'Prawns with soft eggs',searchZh:'虾仁滑蛋',searchEn:'scrambled shrimp eggs'},{title:'Steamed eggs'}];
 const result=ideas.remaining(plans,[{id:'1',title:'Shrimp and egg stir fry'}],[{id:'1',title:'粤式虾仁滑蛋做法'}]);
 assert.equal(result.length,1);
 assert.equal(result[0].title,'Steamed eggs');
});

test('Cook plans before starting either job, reuses the device cache and isolates cuisines',async()=>{
 const {live,calls}=setup();
 const app=apiFor(),store=new Map([['cook-apify-free',token]]);
 let aiCalls=0,resolve;
 Object.assign(app,{
  LS:{get:key=>store.get(key),set:(key,value)=>store.set(key,JSON.parse(JSON.stringify(value))),rm:key=>store.delete(key)},
  aiNow:()=>({p:'other'}),cookAI:()=>({p:'cloudflare',img:false}),
  aiJSON:async(prompt,images,job,ai)=>{
   aiCalls++;
   assert.equal(ai.p,'cloudflare');
   if(prompt.startsWith('Read public'))return {recipes:[dish]};
   assert.equal(calls.filter(c=>c.options.method==='POST').length,0);
   return {recipes:[{...dish,cuisine:'Cantonese',searchZh:'虾仁滑蛋',searchEn:'Cantonese shrimp eggs'}]};
  },
  refresh:()=>{if(!instance.state().busy)resolve()}
 });
 app.draft.result={basket:true};
 const instance=live.install(app);
 const run=()=>new Promise(done=>{resolve=done;instance.start()});
 await run();
 assert.equal(instance.state().phase,'ok');
 assert.equal(instance.matches()[0].note.url,url);
 assert.equal(aiCalls,2);
 assert.deepEqual(JSON.parse(calls[2].options.body).urls,['虾仁滑蛋 做法']);
 assert.deepEqual(JSON.parse(calls[3].options.body).searchQueries,['cantonese shrimp eggs recipe']);
 instance.cancel();app.draft.basket=new Set(['Eggs','Prawns']);
 await run();assert.equal(instance.state().phase,'cache');
 assert.equal(calls.length,4);assert.equal(aiCalls,2);
 calls.length=0;
 instance.cancel();app.draft.cuisine='french';
 await run();
 assert.equal(instance.state().phase,'analyse');
 assert.equal(calls.length,0);assert.equal(aiCalls,3);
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