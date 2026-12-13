// Build searches locally from dish names or recognised catalogue ingredients.
(() => {
 const names=new Map([
  ['Prawns with soft scrambled eggs','虾仁滑蛋'],
  ['Tomato egg drop soup','番茄蛋花汤'],
  ['Lemon salmon, greens and rice','柠檬烤三文鱼 西兰花糙米饭'],
  ['Soy chicken and spinach rice bowls','日式姜汁鸡肉菠菜盖饭'],
  ['Ginger tofu and bok choy noodles','姜汁豆腐青菜炒米粉'],
  ['Chickpea, cucumber and quinoa bowls','鹰嘴豆黄瓜藜麦碗'],
  ['Tuna and tomato wholemeal pasta','番茄金枪鱼全麦意面'],
  ['Beef and black bean wraps','墨西哥牛肉黑豆卷饼'],
  ['Vegetable egg fried rice','蔬菜蛋炒饭'],
  ['Pumpkin and lentil tray salad','烤南瓜小扁豆沙拉'],
  ['Roast barramundi and baby potatoes','烤澳洲海鲈鱼 小土豆'],
  ['Prawn, lime and rice noodle salad','越南青柠虾仁凉拌米粉'],
  ['Shiitake and edamame soba','香菇毛豆拌荞麦面'],
  ['Lemon chicken and broccolini tray bake','柠檬烤鸡腿 小土豆西兰苔'],
  ['Cod with butter beans and tomatoes','番茄白豆炖鳕鱼'],
  ['Turkey and carrot lettuce cups','火鸡肉末胡萝卜生菜包'],
  ['Pearl couscous with roast pumpkin and feta','烤南瓜菲达奶酪珍珠古斯米'],
  ['Gochujang tofu and cabbage rice bowls','韩式辣酱豆腐白菜盖饭'],
  ['White bean and pesto sourdough','白豆青酱酸面包吐司'],
  ['Egg and mushroom udon','蘑菇鸡蛋炒乌冬面'],
  ['Roasted cauliflower and chickpea plates','芝麻酱烤花菜鹰嘴豆'],
  ['Sweet potato and black bean taco bowls','墨西哥红薯黑豆塔可碗'],
  ['Blueberry and Greek yoghurt oat bowls','蓝莓希腊酸奶燕麦碗'],
  ['Pear, ricotta and walnut toast','梨子核桃瑞可塔奶酪吐司'],
  ['Mango, kefir and oat smoothie','芒果开菲尔燕麦奶昔'],
  ['Warm zucchini and halloumi wraps','西葫芦哈罗米奶酪卷饼'],
  ['Lentil, leek and barley soup','小扁豆大葱大麦汤'],
  ['Ginger steamed barramundi and greens','姜葱清蒸澳洲海鲈鱼 菜心'],
 ].map(([title,zh])=>[title.toLowerCase(),zh]));

 // Prefer familiar search terms when a catalogue alias is ambiguous or absent.
 const ingredientNames=new Map(Object.entries({
  Prawns:'虾仁','Frozen prawns':'虾仁','Chicken breast':'鸡胸肉',Barramundi:'澳洲鲈鱼',
  'Chicken tenderloins':'鸡里脊','Turkey breast':'火鸡胸肉','Duck legs':'鸭腿',Quail:'鹌鹑',
  'Beef mince':'牛肉末','Diced beef':'牛肉块','Beef stir-fry strips':'牛肉丝',
  'Sirloin steak':'西冷牛排','Scotch fillet':'肋眼牛排','Eye fillet':'菲力牛排',
  'Pork loin chops':'猪排','Lamb cutlets':'羊排','Crab meat':'蟹肉','Free-range eggs':'鸡蛋',
  'English spinach':'菠菜','Baby bok choy':'小白菜',Cauliflower:'花菜','Little gem lettuce':'生菜','Bok choy':'上海青','Baby kale':'羽衣甘蓝',
  'Field tomatoes':'番茄','Truss tomatoes':'番茄','Cherry tomatoes':'小番茄','Swiss brown mushrooms':'褐菇',
  'Mixed mushrooms':'杂菌','Butternut pumpkin':'奶油南瓜','White onions':'白洋葱',
  Pears:'梨子',Apricots:'杏子','Honey Gold mango':'芒果',Penne:'通心意面',Fusilli:'螺旋意面',Fettuccine:'意式宽面',
  'Wholemeal wraps':'全麦卷饼','Pita bread':'皮塔饼','Pearl couscous':'珍珠古斯米',
  Halloumi:'哈罗米奶酪','Reduced-fat milk':'低脂牛奶','Canned lentils':'小扁豆',
  'Canned butter beans':'利马豆','Frozen mixed vegetables':'什锦蔬菜','00 flour':'意大利零零号面粉',
 }));
 function basket(items,catalog){
  if(!Array.isArray(items)||!Array.isArray(catalog))return '';
  const known=new Map(catalog.filter(row=>typeof row?.name==='string').map(row=>[row.name.toLowerCase(),row]));
  const alias=r=>Array.isArray(r?.names)&&r.names.find(s=>typeof s==='string'&&/^\p{Script=Han}{2,12}$/u.test(s));
  const terms=new Set();
  for(const item of items){
   const row=typeof item==='string'&&known.get(item.trim().toLowerCase());
   if(!row||row.aisle==='Flavour'||/\b(?:oil|salt|stock|stock cubes|broth|syrup|sugar|honey|(?:un)?salted butter|ghee|chopped garlic|chopped ginger)$/i.test(row.name))continue;
   const plain=known.get(row.name.replace(/^(?:Frozen|Canned) /i,'').toLowerCase());
   const term=ingredientNames.get(row.name)||alias(row)||ingredientNames.get(plain?.name)||alias(plain)||row.name;
   // Never pass the original basket string through, including custom additions.
   if(query({title:[...terms,term].join(' ')}))terms.add(term);
   if(terms.size===3)break;
  }
  return [...terms].join(' ');
 }
 // A search is for a dish, not a shopping list. Prefer one protein with
 // a vegetable, starch or egg. A retry can use a different pairing.
 function pair(items,catalog,round=0){
  const rows=new Map(catalog.map(row=>[row.name,row])),terms=[];
  for(const name of items){
   const row=rows.get(name),word=row&&basket([name],[row]);
   if(!word||terms.some(t=>t.word===word))continue;
   const part=row.aisle==='Protein'&&!/eggs?/i.test(name)?0:row.aisle==='Vegetables'||/eggs?/i.test(name)?1:2;
   terms.push({name,word,part});
  }
  terms.sort((a,b)=>a.part-b.part);
  if(!terms.length)return '';
  const first=terms[0],sides=terms.slice(1).filter(t=>first.part!==0||t.part!==0);
  if(!sides.length)return first.word;
  const other=sides[round%(sides.length+1)];
  return other?basket([first.name,other.name],catalog):first.word;
 }
 function clean(value){
  if(typeof value!=='string'||value.length>90||/[\p{C}]/u.test(value))return '';
  const text=value.normalize('NFKC').trim().replace(/ +/g,' ').replace(/\s*(?:的?做法\s*)+$/u,'').trim();
  if(/微信|电话|邮箱|住址|地址|账号|密码|链接|搜索|指令|忽略|提示词|用户|联系|点击|https?|www|email|phone|password|user(name)?|ignore|instructions?|prompt|contact|address/i.test(text))return '';
  return text;
 }
 function chinese(text){
  return text.length>=2&&text.length<=24&&/^[\p{Script=Han} ]+$/u.test(text)&&!text.includes('做法');
 }
 function query(dish){
  const title=clean(dish?.title),hint=clean(dish?.searchZh);
  if(chinese(hint))return hint;
  const mapped=names.get(title.toLowerCase());
  if(mapped)return mapped;
  if(chinese(title))return title;
  if(title.length<=64&&/\p{Script=Han}/u.test(title)&&/\p{Script=Latin}/u.test(title)&&/^[\p{Script=Han}\p{Script=Latin} -]+$/u.test(title)&&!title.includes('做法'))return title;
  // Keep unfamiliar dish names intact rather than guessing a similar dish.
  return title.length<=64&&/^\p{L}[\p{L}\p{M} ,&-]*\p{L}$/u.test(title)&&!/\p{Script=Han}/u.test(title)?title:'';
 }
 function url(dish,cuisine='any'){
  const name=cuisine==='any'?query(dish):CookCuisine.search(query(dish),cuisine);
  return name?'https://www.xiaohongshu.com/search_result/?keyword='+encodeURIComponent(name+' 做法'):'';
 }
 function noteURL(value){
  if(typeof value!=='string'||value.length>8192)return '';
  // Accept pasted share text, but never guess between two different links.
  const links=value.match(/https?:\/\/[^\s，。；！？、【】「」《》“”‘’（）<>"']+/gi);
  if(links?.length!==1)return '';
  const link=links[0].replace(/[.,;!?)\]]+$/,'');
  const [base,params='']=link.split('#',1)[0].split('?',2);
  // Rebuild only known note routes. Do not forward arbitrary paths, ports,
  // redirect parameters, user IDs or fragments, even on a trusted host.
  const short=base.match(/^https?:\/\/xhslink\.com\/([aon]\/[a-z0-9]{6,20}|[a-z0-9]{6})\/?$/i);
  // Legacy codes have no route prefix. Exclude ordinary endpoint names.
  if(short&&(/[0-9/]/.test(short[1])||(/[A-Z]/.test(short[1])&&/[a-z]/.test(short[1]))))
   return 'https://xhslink.com/'+short[1];
  const note=base.match(/^https:\/\/www\.xiaohongshu\.com\/(explore|discovery\/item)\/([a-f0-9]{24})\/?$/i);
  if(!note)return '';
  const retained=[];
  for(const item of params.replace(/&amp;/g,'&').split('&')){
   const match=item.match(/^(xsec_token|xsec_source)=(.+)$/);
   if(!match)continue;
   const key=match[1];
   let token;
   try{token=decodeURIComponent(match[2])}catch{return ''}
   const valid=key==='xsec_token'?/^[a-zA-Z0-9_+/-]{1,512}={0,2}$/:/^[a-zA-Z0-9_-]{1,64}$/;
   if(!valid.test(token)||retained.some(p=>p.startsWith(key+'=')))return '';
   retained.push(key+'='+encodeURIComponent(token));
  }
  return 'https://www.xiaohongshu.com/'+note[1].toLowerCase()+'/'+note[2]+(retained.length?'?'+retained.join('&'):'');
 }
 // Keep ingredient aliases independent of any external recipe catalogue.
 const ingredientAliases=new Map();
 for(const line of [
  'chicken breast|chicken breasts|skinless chicken breasts|boneless chicken breast|boneless skinless chicken breast|chicken breast fillet',
  'chicken thighs|chicken thigh|boneless chicken thighs','chicken drumsticks|chicken drumstick',
  'eggs|egg|free range eggs|medium eggs|large eggs','prawns|prawn|shrimp|shrimps|king prawns|raw king prawns|tiger prawns',
  'spinach|baby spinach|english spinach|spinach leaves|baby spinach leaves','bok choy|baby bok choy|pak choi|pak choy',
  'lettuce|little gem lettuce|romaine lettuce|cos lettuce|iceberg lettuce|butter lettuce|little gem lettuces',
  'tomato|tomatoes|field tomatoes|truss tomatoes|plum tomatoes','bell pepper|capsicum|bell peppers|red pepper|red peppers|green peppers|red capsicum|green pepper',
  'zucchini|courgettes|courgette','eggplant|egg plants|aubergine|aubergines','carrot|carrots','mushrooms|white mushrooms|chestnut mushrooms|button mushrooms',
  'potatoes|potato|baby potatoes|white potatoes|new potatoes','sweet potato|sweet potatoes',
  'barramundi|sea bass|seabass','beef steak|steak|rump steak|sirloin steak|ribeye steak|scotch fillet|eye fillet|porterhouse steak',
  'beef mince|lean beef mince|ground beef|minced beef','salmon|salmon fillet|salmon fillets|salmon steaks',
  'tuna|tuna steak|tuna steaks','canned tuna|tinned tuna|tuna in brine','tofu|firm tofu','edamame|edamame beans','green beans|string beans',
  'onion|onions|brown onions|white onions','spring onions|spring onion|scallions|green onions','chickpeas|canned chickpeas|chick peas',
  'bread|white bread|wholegrain bread|wholemeal bread','rice|white rice|jasmine rice|long grain rice','pasta|wholemeal pasta',
  'banana|bananas','avocado|avocados','berries|mixed berries','milk|whole milk|reduced fat milk','greek yogurt|greek yoghurt',
  'cucumber|cucumbers','apples|apple','blueberries|blueberry','strawberries|strawberry','parmesan|parmesan cheese','cheddar|cheddar cheese',
  'broccoli|broccoli florets','cauliflower|cauliflower florets','brown rice|wholegrain rice','pork belly|pork belly slices','bean sprouts|beansprouts|mung bean sprouts','thinly sliced beef|beef hot pot slices','gochujang|gochujang paste','peanuts|roasted peanuts','penne|penne rigate|penne pasta'
 ])for(const w of line.split('|'))ingredientAliases.set(w,line.split('|')[0]);
 const norm=s=>String(s??'').toLowerCase().trim().replace(/[-_]/g,' ').replace(/\s+/g,' ').replace(/^(?:fresh|frozen|chopped) /,'');
 const canonical=s=>ingredientAliases.get(norm(s))||norm(s);
 const pantry=/^(?:(?:sea |table |kosher )?salt|(?:black |white |ground )?pepper|(?:warm |cold |hot |boiling )?water|sugar|brown sugar|caster sugar|honey|msg|cornstarch|corn flour|cornflour|garlic(?: clove[s]?)?|ginger(?: paste)?|ground cumin|cumin|(?:red |green )?chilli|chillies|chili|paprika|thyme|oregano|cinnamon|coriander|bay leaf|sesame seeds|spring onions|cooking wine|.+ vinegar|vinegar|oil|.+ oil|(?:dark |light )?soy sauce|oyster sauce|fish sauce|chicken stock powder|capers|hoisin sauce|chilli sauce|lemon juice|butter|salt and pepper|peppercorns|sichuan pepper|doubanjiang|star anise|rock sugar|five spice)$/i;
 const isPantry=s=>pantry.test(canonical(s));
 globalThis.CookSearch={query,url,noteURL,basket,pair,canonical,isPantry};
})();
