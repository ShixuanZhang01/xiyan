import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const read=file=>readFileSync(new URL('../../'+file,import.meta.url),'utf8');
const context=vm.createContext({document:{documentElement:{lang:'en'}}});
for(const name of ['cook-index.js','cook-sources.js','cook-search.js','cook-notes.js'])vm.runInContext(read(name),context,{filename:name});
const {CookSources:src,CookSearch:search}=context;
const html=read('index.html');
const catalogue=vm.runInContext(html.slice(html.indexOf('const COOK_STAPLES='),html.indexOf('const COOK_INGREDIENT_BY_NAME'))+'\nCOOK_INGREDIENTS',vm.createContext({}));
const basket=['Chicken breast','Cauliflower','Little gem lettuce','Baby bok choy','Tuna'];
const recipes=src.catalogue();
test('mixed basket gets a recipe with a real photo, complete method and no extra main, even without a network response',()=>{
 const matches=src.ranked(recipes,basket,'balanced');
 const first=matches[0];
 assert.equal(first.id,'cn-凉拌鸡丝');
 assert.equal(first.need.length,0);
 assert.ok(first.steps.length>=2);
 assert.ok(first.staples.includes('Soy sauce'));
 assert.equal(decodeURI(first.photo).split('/').at(-1),'凉拌鸡丝.jpg');
 assert.equal(decodeURI(first.url).split('/').at(-1),'凉拌鸡丝.md');
 assert.ok(matches.some(m=>m.used.includes('Cauliflower')&&m.need.includes('pork belly')));
 assert.ok(src.ranked(recipes,[...basket,'Broccoli'],'balanced').some(m=>m.id==='52993'&&m.used.length===2));
});
test('search for a useful pair, retry a different pair and exclude notes and seasonings',()=>{
 const items=['Soy sauce','I am private',...basket,'Spring onions'];
 assert.equal(search.pair(items,catalogue),'鸡胸肉 花菜');
 assert.equal(search.pair(items,catalogue,1),'鸡胸肉 生菜');
 assert.equal(search.pair(['Tuna','Chicken breast'],catalogue),'金枪鱼');
 assert.equal(search.pair(['Prawns','Eggs','Spring onions'],catalogue),'虾仁 鸡蛋');
 assert.equal(search.pair(['personal notes','Oil','Sea salt'],catalogue),'');
});
test('do not match a staple, a substring or a differently prepared grocery item',()=>{
 assert.equal(src.ranked(recipes,['Water','Salt','Soy sauce','Olive oil'],'balanced').length,0);
 assert.notEqual(src.canonical('Chicken stock'),src.canonical('Chicken breast'));
 assert.notEqual(src.canonical('Canned tuna'),src.canonical('Tuna'));
 assert.equal(src.canonical('Chicken breasts'),src.canonical('Chicken breast'));
 assert.equal(src.canonical('Baby bok choy'),src.canonical('Pak choi'));
 assert.equal(src.ranked(recipes,['Eggs','Baby spinach'],'balanced')[0].id,'cn-菠菜炒鸡蛋');
});
test('all recipe links are from known sources and catalogue photos use official endpoints',()=>{
 assert.ok(recipes.length>450);
 assert.equal(new Set(recipes.map(d=>d.id)).size,recipes.length);
 for(const r of recipes){
  assert.ok(r.ingredients.length>0);
  if(r.source==='HowToCook'){
   assert.match(r.photo,/^https:\/\/raw\.githubusercontent\.com\/Anduin2017\/HowToCook\/master\/dishes\//);
   assert.ok(r.steps?.length>=2);
   assert.equal(r.measures.length,r.ingredients.length);
  }else{
   assert.equal(r.url,'https://www.themealdb.com/meal/'+r.id);
   assert.match(r.photo,/^https:\/\/www\.themealdb\.com\/images\/media\/meals\/[a-z0-9]+\.jpg\/medium$/i);
  }
 }
});
test('details, video and estimates must belong to the chosen recipe',()=>{
 const d=recipes.find(r=>r.id==='52993');
 const row={idMeal:d.id,strMeal:d.title,strInstructions:'Step 1\nPrepare vegetables.\nStep 2\nCook the chicken.',strYoutube:'https://www.youtube.com/watch?v=aBc01234567'};
 d.ingredients.forEach((v,i)=>{row['strIngredient'+(i+1)]=v});
 const ready=src.detail(d,row);
 assert.equal(ready.steps.length,2);
 assert.equal(ready.video,row.strYoutube);
 assert.equal(src.detail(d,{...row,idMeal:'99999'}),null);
 assert.equal(src.detail(d,{...row,strIngredient3:'Different ingredient'}),null);
 assert.equal(src.detail(d,{...row,strYoutube:'https://youtube.com.example.org/'}).video,'');
 assert.equal(src.nutrition(d,{items:[{name:'prawns'}],profile:{}},{},'test'),null);
});
test('pantry condiments and lettuce varieties no longer disqualify a social recipe',()=>{
 const match=context.CookNotes.createMatcher({catalog:catalogue,ingredientWords:n=>n.toLowerCase(),isPantry:()=>false});
 const note={ingredients:['Chicken breasts','Lettuce','Black vinegar','Soy sauce','Ginger']};
 const [result]=match([note],basket);
 assert.equal(result.have.length,2);
 assert.equal(result.need.length,0);
});
test('the phone loads both social sources and the in-app recipe reader without the old catalogue',()=>{
 const sw=read('sw.js');
 for(const file of ['cook-index.js','cook-sources.js']){
  assert.ok(!sw.includes("'"+file+"'"));
  assert.ok(!html.includes('src="'+file+'"'));
 }
 for(const file of ['cook-search.js','cook-notes.js','cook-ideas.js','cook-live.js']){
  assert.ok(sw.includes("'"+file+"'"));
  assert.ok(html.includes('src="'+file+'"'));
  assert.doesNotMatch(read(file),/HowToCook|TheMealDB|CookSources|api\.fallback|noResult/i);
 }
 assert.doesNotMatch(html,/id="(?:photo-options|note-more)"|fallback:.*findCook/);
 assert.match(html,/See recipes/);
 assert.doesNotMatch(read('cook-notes.js'),/note-direct|live-results|Search on Xiaohongshu/);
 assert.match(read('cook-notes.js'),/View recipe/);
 assert.match(read('cook-live.js'),/searchQueries/);
});