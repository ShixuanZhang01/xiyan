// Dual-source search has one explicit start per service and a combined
// actor charge ceiling. Only recipe cards can enter the results view.
(() => {
 const api='https://api.apify.com/v2/';
 const fail=code=>{throw Object.assign(new Error(code),{code})};
 const str=(x,n=120)=>typeof x==='string'?x.trim().slice(0,n):'';
 const lang=(en,zh)=>document.documentElement.lang.startsWith('zh')?zh:en;
 const $=id=>document.getElementById(id);
 const key='cook-apify-free';
 function free(user){
  const plan=user?.plan;
  return !!plan&&plan.monthlyBasePriceUsd===0&&[plan.id,plan.legacyPlanId].some(id=>/^free$/i.test(id))&&
   user.isPaying!==true&&user.isPayingCustomer!==true&&plan.isPayingCustomer!==true;
 }
 async function fetchLimited(url,options,signal,ms,limit,image=false){
  const ac=new AbortController(),abort=()=>ac.abort();
  if(signal.aborted)fail('cancelled');
  signal.addEventListener('abort',abort,{once:true});
  const timeout=setTimeout(abort,ms);
  try{
   const r=await fetch(url,{...options,signal:ac.signal,credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer'});
   if(!r.ok)fail(image?'image':[401,403].includes(r.status)?'login':[402,429].includes(r.status)?'limit':[400,404,422].includes(r.status)?'request':[408,504].includes(r.status)?'timeout':'network');
   const type=r.headers.get('content-type')?.split(';')[0].toLowerCase();
   if(image&&!/^image\/(jpeg|png|webp|avif)$/.test(type))fail('image');
   if(Number(r.headers.get('content-length'))>limit||!r.body)fail('size');
   const reader=r.body.getReader(),chunks=[];
   let size=0;
   for(;;){
    const {done,value}=await reader.read();
    if(done)break;
    if((size+=value.byteLength)>limit){await reader.cancel();fail('size')}
    chunks.push(value);
   }
   const blob=new Blob(chunks,{type});
   return image?blob:JSON.parse(await blob.text());
  }catch(e){
   if(signal.aborted)fail('cancelled');
   if(ac.signal.aborted)fail('timeout');
   throw e;
  }finally{clearTimeout(timeout);signal.removeEventListener('abort',abort)}
 }
 async function verify(token,signal){
  if(!/^[A-Za-z0-9_-]{16,180}$/.test(token))fail('login');
  const user=await fetchLimited(api+'users/me',{headers:{Authorization:'Bearer '+token}},signal,12000,500000);
  if(!free(user?.data))fail('plan');
 }
 async function checkBudget(token,signal){
  await verify(token,signal);
  const report=await fetchLimited(api+'users/me/limits',{headers:{Authorization:'Bearer '+token}},signal,10000,500000)
   .catch(err=>{if(signal.aborted||err?.code==='limit')throw err;fail('quota')});
  const cap=report?.data?.limits?.maxMonthlyUsageUsd,used=report?.data?.current?.monthlyUsageUsd;
  if(!Number.isFinite(cap)||cap<0||!Number.isFinite(used)||used<0)fail('quota');
  // Leave room beyond the two Actor caps for metered platform usage.
  if(used+0.05>Math.min(5,cap))fail('limit');
 }
 function cdn(value){
  if(typeof value!=='string'||value.length>4096)return '';
  try{
   const u=new URL(value);
   if(!/^https?:$/.test(u.protocol)||u.username||u.password||u.port||!/^([a-z0-9-]+\.)+xhscdn\.com$/i.test(u.hostname))return '';
   u.protocol='https:';return u.href;
  }catch{return ''}
 }
 function normalise(rows,terms,includeLinks=false){
  if(!Array.isArray(rows))fail('network');
  const result=[],seen=new Set();
  for(const item of rows.slice(0,5)){
   const id=item?.noteId;
   let url=typeof item?.url==='string'?CookSearch.noteURL(item.url.replace(/^https:\/\/xiaohongshu\.com\//i,'https://www.xiaohongshu.com/')):'';
   if(!url&&typeof item?.url==='string'&&/^https:\/\/(?:www\.)?rednote\.com\/(?:explore|discovery\/item)\//i.test(item.url)){
    url=CookSearch.noteURL(item.url.replace(/^https:\/\/(?:www\.)?rednote\.com/i,'https://www.xiaohongshu.com'));
   }
   if(typeof id!=='string'||!/^[a-f0-9]{24}$/i.test(id)||seen.has(id)||!url||
      new URL(url).pathname.split('/').pop()!==id||item.noteType!=='image')continue;
   if(typeof item.xsecToken==='string'&&/^[a-zA-Z0-9_+/-]{1,512}={0,2}$/.test(item.xsecToken)&&!new URL(url).searchParams.has('xsec_token')){
    url=CookSearch.noteURL(url+(url.includes('?')?'&':'?')+'xsec_token='+encodeURIComponent(item.xsecToken));
    if(!url)continue;
   }
   const images=Array.isArray(item.images)?item.images.map(i=>[i?.url,i?.imageUrl,i?.urlDefault,i?.urlPre,i].map(cdn).find(Boolean)):[];
   const media=[...new Set([cdn(item.coverUrl),...images].filter(Boolean))].slice(0,3);
   const previews=Array.isArray(item.images)?[...new Set(item.images.map(i=>cdn(i?.previewUrl)).filter(u=>u&&!media.includes(u)))].slice(0,3):[];
   if(!media.length)media.push(...previews.splice(0));
   const title=str(item.title,96),post=str(item.description,4000);
   if(!title||!includeLinks&&(!media.length||!post&&media.length<2))continue;
   const words=(title+' '+post).toLowerCase().split('#')[0];
   const hits=terms.toLowerCase().split(' ').filter(w=>words.includes(w)).length;
   const count=v=>Number.isSafeInteger(v)&&v>=0&&v<=1e9?v:null;
   const likes=count(item.likes),saves=count(item.collects),comments=count(item.comments);
   const popularity=Math.log10(1+(likes||0)+2*(saves||0)+.25*(comments||0));
   const score=hits*5+Math.min(2,popularity/3)+(/步骤|做法|食材|[克勺]|\d+\s*g\b|recipe|ingredients/i.test(words)?4:0)+Math.min(2,post.length/200)+media.length*.25;
   const usable=!!media.length&&!!(post||media.length>1);
   seen.add(id);result.push({platform:'xhs',id,url,title,post,media,previews,score,likes,saves,comments,usable,author:str(item.author?.nickname,64)});
  }
  return result.sort((a,b)=>b.score-a.score);
 }
 function videos(rows){
  if(!Array.isArray(rows))fail('network');
  const list=[],seen=new Set();
  for(const item of rows.slice(0,10)){
   const id=item?.id,post=str(item?.description,3900);
   if(typeof id!=='string'||!/^\d{15,22}$/.test(id)||!post||item.isAd||item.isPhotoPost||item.authorPrivate||seen.has(id))continue;
   const link=str(item.url,230).match(/^https:\/\/www\.tiktok\.com\/@([a-zA-Z0-9._]{1,40})\/video\/([0-9]+)\/?(?:\?.*)?$/);
   if(!link||link[2]!==id||item.authorUsername&&link[1]!==item.authorUsername)continue;
   seen.add(id);
   const url='https://www.tiktok.com/@'+link[1]+'/video/'+id;
   let preview='';
   try{
    const u=new URL(item.coverUrl);
    if(u.protocol==='https:'&&!u.port&&!u.username&&!u.password&&u.href.length<=4096&&
     /\.(?:tiktokcdn(?:-us|-eu)?\.com|tiktokcdn\.eu|tiktokv\.com|tiktok\.com|byteoversea\.com)$/i.test(u.hostname))preview=u.href;
   }catch{}
   const count=x=>Number.isSafeInteger(x)&&x>=0?x:null;
   list.push({platform:'tiktok',id,url,author:link[1],post,title:post.split(/[\n#]/)[0].slice(0,95),media:preview?[preview]:[],
    likes:count(item.likeCount),saves:count(item.saveCount),comments:count(item.commentCount)});
  }
  return list;
 }
 async function runActor(token,actor,cap,input,signal,progress){
  const path='actors/'+actor+'/runs?maxTotalChargeUsd='+cap+'&timeout=50&restartOnError=false&waitForFinish=3';
  const body=JSON.stringify(input);
  // One billable start only. Follow that same run via short requests on mobile.
  const headers={Authorization:'Bearer '+token};
  const result=await fetchLimited(api+path,{method:'POST',headers:{...headers,'Content-Type':'application/json'},body},signal,14000,1500000);
  let rows=result;
  if(!Array.isArray(result)){
   let run=result?.data;
   const safe=id=>typeof id==='string'&&/^[A-Za-z0-9]{8,32}$/.test(id);
   const id=run?.id;
   if(!safe(id))fail('request');
   for(let i=0;['READY','RUNNING','TIMING-OUT','ABORTING'].includes(run?.status);i++){
    if(i>=12)fail('timeout');
    progress(run.status==='READY'?'queued':'search');
    run=(await fetchLimited(api+'actor-runs/'+id+'?waitForFinish=5',{headers},signal,10500,500000))?.data;
    if(run?.id!==id)fail('request');
   }
   if(run.status==='TIMED-OUT')fail('timeout');
   if(run.status!=='SUCCEEDED'||!safe(run.defaultDatasetId))fail('failed');
   progress('results');
   rows=await fetchLimited(api+'datasets/'+run.defaultDatasetId+'/items?limit='+(input.maxItems*(input.urls?.length||1))+'&clean=true&format=json',{headers},signal,10000,1500000);
  }
  return rows;
 }
 async function search(token,terms,signal,progress=()=>{},tt='',usable=null){
  const list=v=>Array.isArray(v)?v:v?[v]:[];
  const zh=[...new Set(list(terms))],en=[...new Set(list(tt))];
  if(!(zh.length+en.length)||zh.length>3||en.length>3||
     zh.some(t=>typeof t!=='string'||!/^[\p{L}\p{M}\p{N} -]{2,64}$/u.test(t))||
     en.some(t=>typeof t!=='string'||!/^[a-zA-Z0-9 -]{2,96}$/.test(t)))fail('basket');
  await checkBudget(token,signal);
  if(signal.aborted)fail('cancelled');
  progress('starting');
  const tasks=[];
  if(zh.length){
   // This actor counts maxItems PER query, unlike the TikTok actor.
   const input={urls:zh.map(t=>t+' 做法'),maxItems:Math.floor((en.length?4:5)/zh.length),noteType:'image',keywordMatchIn:['off'],expandQueries:false,includeMedia:true,includeAuthorDetails:false};
   tasks.push(runActor(token,'KGA9b5XQeeDziSZut',en.length?'0.015':'0.02',input,signal,progress)
    .then(rows=>normalise(rows,zh.join(' '),true)));
  }
  if(en.length)tasks.push(runActor(token,'a8lETyMNCF1YNLmWZ','0.005',
   {searchQueries:en,searchType:'videos',maxResultsPerQuery:Math.floor(10/en.length),maxItems:10,searchRegion:'AU'},signal,progress).then(videos));
  // One provider can return a useful recipe even when the other times out.
  const all=Promise.allSettled(tasks);
  let results=await (async()=>{
   if(!usable||tasks.length<2)return all;
   const first=await Promise.race(tasks.map(t=>t.catch(()=>[])));
   if(signal.aborted||!usable(first))return all;
   // Don't leave an actionable post waiting behind a slow second search.
   let wait;
   try{return await Promise.race([all,new Promise(resolve=>{
    wait=setTimeout(()=>resolve([{status:'fulfilled',value:first}]),4500);
   })])}finally{clearTimeout(wait)}
  })();
  if(signal.aborted)fail('cancelled');
  const posts=results.flatMap(r=>r.status==='fulfilled'?r.value:[]);
  const failed=results.find(r=>r.status==='rejected');
  if(!posts.length&&failed)throw failed.reason;
  return posts;
 }
 async function photos(entry,app,signal){
  // A cover can be a collage or an expired URL. Check up to three images
  // belonging to this post only. The model must identify the finished dish.
  const get=async url=>app.shrink(await fetchLimited(url,{},signal,10000,6000000,true),1200,.82);
  const read=async urls=>(await Promise.all(urls.map(url=>get(url).catch(()=>null)))).filter(Boolean);
  let images=await read(entry.media);
  if(!signal.aborted&&!images.length&&entry.previews?.length)images=await read(entry.previews);
  if(!images.length)fail('image');
  return {cover:images[0],pages:images.slice(1)};
 }
 function explain(code){
  const messages={
   verify:['Checking Apify Free usage…','正在核对 Apify 免费额度…'],
   planning:['Choosing dishes for your basket…','正在根据食材和菜系选菜…'],
   search:['Looking up recipes by dish name…','正在按菜名查找做法…'],
   reading:['Checking ingredients and steps…','正在核对用料和步骤…'],
   ok:['Recipes from matching posts','已匹配有做法的作品'],
   cache:['Saved on this phone · no new search','已用本机缓存，未重新检索'],
   cachedEmpty:['Saved AI recipes · no verified post last time','已用本机 AI 菜谱，上次未匹配到有做法的原作'],
   local:['Based on your basket','根据食材篮搭配'],
   empty:['No matching post with clear steps.','没有找到步骤完整的匹配作品。'],
   ai:['Set up AI for personalised recipes.','配置 AI 后可按食材定制菜谱。'],
   timeout:['Search timed out. You can try again.','本次搜索超时，可稍后重试。'],
   stopped:['Stopped waiting. A started run may still count.','已停止等待，已启动的任务仍可能计入额度。'],
   failed:['Apify did not complete the run. Check Runs in Apify.','Apify 任务未完成，可在 Apify 的 Runs 中查看。'],
   request:['Apify rejected the search or its results were unavailable.','Apify 拒绝了请求或结果不可用。'],
   login:['Check your Apify token and its permissions.','请检查 Apify 令牌和权限。'],
   plan:['Only a verified Apify Free account can run a search.','仅支持已验证的 Apify 免费账户，未执行搜索。'],
   quota:['Couldn’t verify Apify usage. Check your token permissions. No search started.','无法核对 Apify 用量，请检查令牌权限。未启动搜索。'],
   limit:['Free search paused. Check your Apify allowance or try next cycle.','免费搜索已暂停，请检查 Apify 额度或等下个周期。'],
   names:['No clear dish name to search. Try a different mix.','暂时没匹配到可检索的具体菜名，可以换一批。'],
   provider:['Set up Cloudflare AI or use your selected AI once. Other providers may charge.','可在设置中配置 Cloudflare AI，或单次使用当前 AI，其他服务可能收费。'],
   storage:['Can’t save on this device. Check your storage.','无法保存，请检查本机存储空间。'],
   network:['Search unavailable. Check your connection and free quota.','搜索暂不可用，请检查网络和免费额度。'],
   analyse:['AI couldn’t check this recipe. Try again later.','AI 没能完成分析，请稍后重试。'],
   basket:['Pick a main ingredient from the catalogue.','请在食材库里选择一种主料。'],
  };
  return lang(...(messages[code]||messages.network));
 }
 // Keep only compact cards on this device. Never cache API keys, source
 // captions, image bytes, or the prompt. The private shelf owns saved photos.
 const cacheKey='cook-matches-v1';
 function matchCache(app){
  function entries(){
   const saved=app.LS.get(cacheKey);
   if(!Array.isArray(saved))return [];
   const valid=saved.slice(0,6).filter(v=>{
    const age=Date.now()-v?.time;
    return age>=0&&age<(v.code==='empty'?30*60000:86400000)&&Array.isArray(v.cards)&&v.cards.length>0&&v.cards.length<=6;
   });
   if(valid.length!==saved.length)app.LS.set(cacheKey,valid);
   return valid;
  }
  function restore(n){
   if(!n||!str(n.title)||!str(n.id)||!['xhs','tiktok','idea'].includes(n.platform)||
      !Array.isArray(n.steps)||n.steps.length<2||n.steps.length>12||
      !Array.isArray(n.ingredients)||!n.ingredients.length||n.ingredients.length>24||
      ![...n.steps,...n.ingredients].every(v=>str(v))||
      n.energy&&(!Array.isArray(n.energy)||n.energy.length!==2||!n.energy.every(Number.isFinite)))return null;
   let url='',preview='',cover=null;
   if(n.platform==='xhs'){
    url=CookSearch.noteURL(n.url);
    if(!url||!/^[a-f0-9]{24}$/i.test(n.id)||new URL(url).pathname.split('/').pop()!==n.id)return null;
    cover=app.ranked?.().find(m=>m.note.id===n.id)?.note.cover||null;
    if(!cover)preview=cdn(n.preview);
   }else if(n.platform==='tiktok'){
    const [video]=videos([{id:n.id,url:n.url,authorUsername:n.author,description:n.title,coverUrl:n.preview}]);
    if(!video)return null;
    url=video.url;preview=video.media[0]||'';
   }
   const note={...n,url,preview,cover,post:'',pages:[],source:'ai',balance:app.balance(n.ingredients,n.steps,n.title,n.profile)};
   for(const k of ['likes','saves','comments'])if(!Number.isSafeInteger(note[k]))note[k]=null;
   return note;
  }
  return {
   get(scope){
    const found=entries().find(v=>v.scope===scope);
    if(!found)return null;
    try{
     const notes=found.cards.map(restore);
     if(notes.includes(null)||!app.rank(notes).length)return null;
     return {picks:notes.filter(n=>n.url),plans:notes.filter(n=>!n.url),code:found.code};
    }catch{return null}
   },
   put(scope,picks,plans,code){
    if(![...app.draft.basket].every(name=>app.catalog.some(r=>r.name===name)))return;
    const cards=[...picks,...plans].map(({post,cover,pages,searchZh,searchEn,balance,...card})=>card);
    if(!cards.length||cards.length>6)return;
    const fresh={time:Date.now(),scope,cards,code};
    if(JSON.stringify(fresh).length>80000)return;
    app.LS.set(cacheKey,[fresh,...entries().filter(v=>v.scope!==scope)].slice(0,6));
   },
   clear(){app.LS.rm(cacheKey)}
  };
 }
 function install(app){
  let active=null,phase='',connecting=false,deadline,tick,started;
  let picks=[],plans=[],backup=[],revision=0;
  const cache=matchCache(app);
  const token=()=>str(app.LS.get(key),181);
  const connected=()=>!!token();
  const context=()=>JSON.stringify([document.documentElement.lang,app.draft.cuisine,app.draft.mood,[...app.draft.basket].sort()]);
  const all=()=>[...picks,...plans,...(!picks.length&&!plans.length?backup:[])];
  function matches(){
   const result=CookIdeas.rank(all(),app);
   if(!result.length&&backup.length)return backup.map(note=>({note,have:note.ingredients.filter(n=>app.draft.basket.has(n)),need:[],pantry:note.ingredients.filter(n=>!app.draft.basket.has(n))}));
   return result;
  }
  function update(value){phase=value;revision++;app.refresh()}
  function stop(){clearInterval(tick);clearTimeout(deadline);active?.abort();active=null}
  function cancel(){stop();phase='';picks=[];plans=[];backup=[]}
  function elapsed(){return Math.max(0,Math.floor((Date.now()-started)/1000))+'s'}
  const settings=$('note-live');
  const setup=$('note-live-config');
  const input=$('note-live-key');
  function syncUI(){
   $('note-live-badge').textContent=connected()?lang('Token saved','已保存令牌'):lang('Set up once','首次设置');
   setup.hidden=connected();
   $('note-live-off').hidden=!connected();
   $('note-live-info').textContent=lang('AI suggests dishes from your basket and cuisine. Apify gets only dish names for Xiaohongshu and TikTok. AI checks the posts and available photos. Matches stay on this device for up to 24 hours. A saved Xiaohongshu recipe can sync privately if enabled.','AI 按食材和菜系拟菜名，Apify 只用菜名检索小红书和 TikTok。AI 再核对原文和可读图片。匹配结果在本机缓存最多 24 小时，已保存的小红书菜谱可随私人同步备份。');
  }
  const connect=$('note-live-connect'),msg=$('note-live-msg'),off=$('note-live-off');
  settings.innerHTML='<summary><span class="note-brand">'+lang('Recipe sources','菜谱来源')+'</span>'+lang('Auto-match','自动配菜')+'<span id="note-live-badge"></span></summary>'+
   '<p class="d" id="note-live-info"></p><p class="d">'+lang('Apify Free only. Up to two searches per tap, combined tool limit US$0.02. Platform and AI usage may count separately.','仅限 Apify 免费账户。每次点击最多两次检索，工具费用合计上限 0.02 美元，平台资源与 AI 用量可能另计。')+'</p>';
  settings.append(setup);
  const link=(url,label)=>'<a href="'+url+'" target="_blank" rel="noopener noreferrer">'+label+' ↗</a>';
  $('note-live-guide').innerHTML=link('https://console.apify.com/settings/integrations',lang('Get an Apify token','获取 Apify 令牌'))+' · '+
   link('https://apify.com/insights_data/rednote-xiaohongshu-search-scraper',lang('Xiaohongshu','小红书'))+' · '+link('https://apify.com/cirkit/tiktok-search-scraper','TikTok');
  $('note-live-label').textContent=lang('Apify Free token · stored only on this device','Apify 免费账户令牌，仅存本机');
  const clear=document.createElement('button');
  clear.type='button';clear.className='mini';clear.textContent=lang('Clear recipe cache','清除菜谱缓存');
  clear.onclick=()=>{cache.clear();msg.textContent=lang('Recipe cache cleared.','已清除本机菜谱缓存。')};
  settings.append(off,clear,msg);
  off.textContent=lang('Disconnect & forget token','断开并删除令牌');
  connect.textContent=lang('Connect','连接');
  syncUI();
  off.onclick=()=>{
   cancel();input.value='';cache.clear();app.LS.set(key,null);syncUI();msg.textContent=connected()?explain('storage'):'';
   app.refresh();
  };
  setup.onsubmit=async e=>{
   e.preventDefault();
   if(connecting)return;
   const value=input.value.trim();
   connecting=connect.disabled=true;msg.textContent=lang('Checking the free plan…','正在核对免费套餐…');
   try{
    await verify(value,new AbortController().signal);
    if(!app.LS.set(key,value))fail('storage');
    cache.clear();input.value='';syncUI();msg.textContent=lang('Free plan verified. Tap See recipes to get dishes.','已验证免费套餐。点“查看菜谱”开始配菜。');
    app.refresh();
   }catch(err){msg.textContent=explain(err.code)}
   finally{connecting=connect.disabled=false}
  };
  function bind(box){
   const open=box.querySelector('[data-live-setup]');
   if(open)open.onclick=()=>{app.draft.result=null;app.refresh();settings.open=true;settings.scrollIntoView({block:'start'});if(!connected())input.focus({preventScroll:true})};
   const again=box.querySelector('[data-live-again]');
   if(again)again.onclick=()=>start(true);
   const once=box.querySelector('[data-live-once]');
   if(once)once.onclick=()=>start(true,true);
   const skip=box.querySelector('[data-live-stop]');
   if(skip)skip.onclick=()=>{stop();rescue();update('stopped')};
  }
  function panel(){
   const busy=!!active;
   const label=explain(phase||'planning');
   const action=busy?'<button type="button" class="mini" data-live-stop>'+lang('Stop','停止')+'</button>':
    phase==='provider'?'<button type="button" class="mini" data-live-once>'+app.esc(lang('Use '+(app.aiNow()?.n||'AI')+' once','单次使用 '+(app.aiNow()?.n||'AI')))+'</button>':
    phase==='ai'?'<button class="mini" type="button" data-act="mealsetup">'+lang('Set up AI','配置 AI')+'</button>':
    phase==='login'||phase==='plan'||phase==='quota'?'<button type="button" data-live-setup class="mini">'+lang('Settings','检查设置')+'</button>':
    '<button type="button" class="mini" data-live-again>'+lang('New ideas','换一批')+'</button>';
   const setupLink=!connected()&&!busy?'<button type="button" data-live-setup class="mini">'+lang('Connect Apify','连接 Apify')+'</button>':'';
   const setupAI=phase==='provider'?'<br><button class="mini" type="button" data-act="mealsetup">'+lang('AI settings','AI 设置')+'</button>':'';
   return '<div class="live-line" role="status"><div><span>'+app.esc(label)+'</span>'+(busy?' <time data-live-timer>'+elapsed()+'</time>':'')+setupAI+setupLink+'</div>'+action+'</div>';
  }
  function rescue(){
   if(!picks.length&&!plans.length)backup=CookIdeas.guide(app);
  }
  function start(force=false,allowOther=false){
   if(active)return true;
   const secret=token(),ai=app.cookAI?.()||app.aiNow();
   const scope=JSON.stringify([context(),!!secret,ai?.p||'']);
   const saved=!force&&cache.get(scope);
   if(saved){
    picks=saved.picks;plans=saved.plans;backup=[];update(saved.code==='empty'?'cachedEmpty':'cache');return true;
   }
   const avoid=force?all().map(n=>n.title):[];
   if(!ai||ai.cc){rescue();update('ai');return true}
   if(ai.p!=='cloudflare'&&!allowOther){rescue();update('provider');return true}
   picks=[];plans=[];backup=[];
   const ac=new AbortController(),signal=ac.signal,basket=context();
   const current=()=>active===ac&&!signal.aborted&&app.draft.result?.basket&&context()===basket&&token()===secret;
   active=ac;started=Date.now();
   const finish=code=>{
    if(!current()){if(active===ac)cancel();return}
    stop();rescue();
    if(['ok','local','empty'].includes(code))cache.put(scope,picks,plans,code);
    update(picks.length?'ok':code);
   };
   deadline=setTimeout(()=>finish('timeout'),120000);
   tick=setInterval(()=>{
    if(!current()){if(active===ac)cancel();return}
    if(Date.now()-started>120000){finish('timeout');return}
    const el=document.querySelector('[data-live-timer]');if(el)el.textContent=elapsed();
   },1000);
   update('planning');
   async function discover(){
    const draft=await app.aiJSON(CookIdeas.prompt(app,[],-1,avoid),[],null,ai);
    if(!current())return;
    plans=CookIdeas.parse(draft,app);
    if(!plans.length)return 'analyse';
    if(!secret)return 'local';
    const q=CookIdeas.queries(app,plans);
    if(!q.xhs.length&&!q.tt.length)return 'names';
    update('verify');
    const entries=await search(secret,q.xhs,signal,status=>{
     if(current()&&status==='starting')update('search');
    },q.tt,rows=>CookIdeas.shortlist(rows,app).some(e=>e.post.length>70));
    if(!current())return;
    const top=CookIdeas.shortlist(entries,app);
    if(!top.length)return 'empty';
    update('reading');
    let media=null;
    const i=ai.img?top.findIndex(e=>e.platform==='xhs'&&e.media.length):-1;
    if(i>=0)try{media=await photos(top[i],app,signal)}catch{}
    if(!current())return;
    const images=media?[media.cover,...media.pages]:[],index=media?i:-1;
    const v=await app.aiJSON(CookIdeas.prompt(app,top,index),images,null,ai);
    if(!current())return;
    picks=CookIdeas.parse(v,app,top,index,media);
    if(!picks.length)return 'empty';
    plans=CookIdeas.remaining(plans,picks,top);
    const photoPick=CookIdeas.rank(picks,app).find(m=>m.note.platform==='xhs'&&m.note.cover)?.note;
    if(photoPick){
     try{await app.store({...photoPick,searchTerms:q.xhs.join(' ').slice(0,64),flavour:photoPick.flavour.slice(0,180)},signal)}catch{}
    }
    return 'ok';
   }
   discover().then(finish,err=>{
    const code=err?.code;
    finish(['login','plan','limit','quota','request','timeout','network','failed'].includes(code)?code:'analyse');
   });
   return true;
  }
  return {start,bind,panel,cancel,connected,matches,state:()=>({phase,revision,busy:!!active})};
 }
 globalThis.CookLive={install,free,normalise,search,videos,photos,matchCache};
})();
