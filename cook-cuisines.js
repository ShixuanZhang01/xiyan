// Shared by the catalogue, the recipe generator and the public post search.
(() => {
 const groups={
  any:['Any cuisine','不限菜系'],
  chinese:['Chinese','中餐',['cantonese','sichuan','hunan','dongbei','anhui','shandong','jiangsu','zhejiang','fujian']],
  western:['Western','西餐',['italian','french','spanish','greek','british','american','australian','mediterranean']],
  japanese:['Japanese','日料'],korean:['Korean','韩餐'],thai:['Thai','泰餐'],vietnamese:['Vietnamese','越南菜'],
  mexican:['Mexican','墨西哥菜'],malaysian:['Malaysian','马来西亚菜'],turkish:['Turkish','土耳其菜']
 };
 const options={...groups,
  cantonese:['Cantonese','粤菜'],sichuan:['Sichuan','川菜'],hunan:['Hunan','湘菜'],dongbei:['Northeastern Chinese','东北菜'],
  anhui:['Anhui','徽菜'],shandong:['Shandong','鲁菜'],jiangsu:['Jiangsu','苏菜'],zhejiang:['Zhejiang','浙菜'],fujian:['Fujian','闽菜'],
  italian:['Italian','意大利菜'],french:['French','法国菜'],spanish:['Spanish','西班牙菜'],greek:['Greek','希腊菜'],
  british:['British','英国菜'],american:['American','美式'],australian:['Australian','澳洲菜'],mediterranean:['Mediterranean','地中海菜']
 };
 const valid=k=>Object.hasOwn(options,k)&&typeof k==='string';
 const parent=k=>Object.keys(groups).find(g=>groups[g][2]?.includes(k))||k;
 const name=(k,cn=false)=>valid(k)?options[k][cn?1:0]:'';
 const aliases={france:'french','united states':'american',szechuan:'sichuan',szechwan:'sichuan',dongbei:'dongbei',
  'modern australian':'australian','意式':'italian','意餐':'italian','日式':'japanese','日本料理':'japanese','韩式':'korean','韩国料理':'korean','川味':'sichuan','广式':'cantonese','粤式':'cantonese','中式':'chinese'};
 function key(value){
  if(typeof value!=='string')return '';
  const text=value.toLowerCase().trim().replace(/[- ](inspired|style|cuisine|food)$/,'');
  if(valid(text))return text;
  if(Object.hasOwn(aliases,text))return aliases[text];
  return Object.keys(options).find(k=>name(k,true)===text||name(k).toLowerCase()===text)||'';
 }
 function accepts(selected,style){
  if(!selected||selected==='any')return true;
  const k=key(style);
  return !!k&&(selected===k||selected===parent(k));
 }
 // Use explicit recipe IDs and the source's area. Never infer a regional style from a single ingredient.
 const regional={
  cantonese:['cn-白灼菜心','cn-香菇滑鸡','cn-白灼虾','cn-清蒸鲈鱼','cn-炒滑蛋','52949','52953','53368','53370'],
  sichuan:['cn-宫保鸡丁','52945','52946','52947','52950','53371','53374'],
  dongbei:['cn-地三鲜'],hunan:['cn-湖南家常红烧肉'],anhui:['cn-徽派红烧肉'],
  korean:['cn-韩式拌饭'],japanese:['cn-日式咖喱饭','53383'],western:['cn-牛排']
 };
 const styles=new Map(Object.entries(regional).flatMap(([k,ids])=>ids.map(id=>[id,k])));
 function style(d){
  return styles.get(d.id)||key(d.area)||key(d.cuisine)||(d.source==='HowToCook'?'chinese':'');
 }
 function noteStyle(n){
  if(valid(n.cuisine)&&n.cuisine!=='any')return n.cuisine;
  const title=String(n.title||'').toLowerCase();
  return Object.keys(options).filter(k=>k!=='any').sort((a,b)=>Number(!!groups[a])-Number(!!groups[b]))
    .find(k=>title.includes(name(k,true))||new RegExp('\\b'+name(k).toLowerCase()+'\\b').test(title))||'';
 }
 function search(terms,k){
  if(!terms||!valid(k)||k==='any')return terms;
  return name(k,true)+' '+terms;
 }
 function instruction(k){
  if(!valid(k)||k==='any')return '';
  const family=parent(k),regional=k!==family?' ('+name(family)+')':'';
  return 'Only include dishes genuinely matching '+name(k)+regional+' cuisine. Check technique and ingredients. Exclude weak or uncertain matches. Do not relabel a dish. Set cuisine to "'+name(k)+'" for a match. ';
 }
 function render(selected){
  const first=document.getElementById('basket-cuisine'),second=document.getElementById('basket-region');
  if(!first||!second)return;
  const cn=document.documentElement.lang.startsWith('zh'),group=parent(selected),choices=groups[group]?.[2];
  const option=(k,label=name(k,cn))=>'<option value="'+k+'">'+label+'</option>';
  if(first.dataset.language!==String(cn)){
   first.innerHTML=Object.keys(groups).map(k=>option(k)).join('');
   first.dataset.language=String(cn);
  }
  first.value=group;
  document.getElementById('cuisine-heading').textContent=cn?'菜系':'Cuisine';
  second.parentElement.hidden=!choices;
  if(choices){
   document.getElementById('region-heading').textContent=cn?'具体风味':'Style';
   if(second.dataset.group!==group+cn){
    second.innerHTML=option(group,cn?'不限':'All '+name(group)) +choices.map(k=>option(k)).join('');
    second.dataset.group=group+cn;
   }
   second.value=selected;
  }
 }
 globalThis.CookCuisine={valid,name,key,accepts,style,noteStyle,search,instruction,render};
})();
