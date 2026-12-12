import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const read=file=>readFileSync(new URL('../../'+file,import.meta.url),'utf8');
const ctx=vm.createContext({});
vm.runInContext(read('cook-search.js'),ctx);
const {query,url,noteURL,basket}=ctx.CookSearch;

test('pick up to three catalogue foods and skip seasonings and unrecognised free text',()=>{
 const html=read('index.html');
 const start=html.indexOf('const COOK_STAPLES='),end=html.indexOf('const COOK_INGREDIENT_BY_NAME',start);
 assert.ok(start>=0&&end>start);
 const catalog=vm.runInContext(html.slice(start,end)+'\nCOOK_INGREDIENTS',vm.createContext({}));
 const cases=[
  [['Prawns','Eggs','Spring onions','Olive oil'],'虾仁 鸡蛋'],
  [['Chicken breast','Baby spinach','Brown rice','Carrots'],'鸡胸肉 菠菜 糙米'],
  [['prawns','Frozen prawns','Field tomatoes','Chicken stock'],'虾仁 番茄'],
  [['Sugar snap peas','Honey Gold mango','Honey','Caster sugar'],'甜豆 芒果'],
  [['Canned black beans','Penne','Halloumi'],'黑豆 通心意面 哈罗米奶酪'],
  [['Roasted peppers with my private notes','Eggs','Please cook for me'],'鸡蛋'],
  [['Eggs','Puy lentils'],'鸡蛋 Puy lentils'],
  [['Puy lentils'],'Puy lentils'],
  [['Table salt','Sea salt','Soy sauce','Spring onions','Olive oil'],''],
  [['Custom dish','Prawns & Eggs','鸡胸肉菠菜糙米',null,{}],''],
 ];
 for(const [selected,expected] of cases){
  const title=basket(selected,catalog);
  assert.equal(title,expected);
  assert.equal(query({title}),expected);
  if(title)assert.equal(new URL(url({title})).searchParams.get('keyword'),expected+' 做法');
  else assert.equal(url({title}),'');
 }
 assert.equal(basket(['Eggs'],[]),'');
 assert.equal(basket(['Eggs']),'');
 assert.equal(basket(null,catalog),'');
});

test('each built-in dish has a separate Chinese recipe search',()=>{
 const html=read('index.html');
 const start=html.indexOf('const BASKET_DISHES=['),end=html.indexOf('const RECIPE_PANTRY',start);
 assert.ok(start>=0&&end>start);
 const dishes=vm.runInContext(html.slice(start,end)+'\nBASKET_DISHES',ctx);
 const names=new Set();
 for(const dish of dishes){
  const name=query(dish);
  assert.match(name,/^[\p{Script=Han} ]+$/u,dish.title);
  assert.equal(query({title:dish.title.toUpperCase()}),name);
  names.add(name);
  const link=new URL(url(dish));
  assert.equal(link.origin+link.pathname,'https://www.xiaohongshu.com/search_result/');
  assert.deepEqual([...link.searchParams],[['keyword',name+' 做法']]);
 }
 assert.equal(names.size,dishes.length);
 assert.equal(query({title:'Prawns with soft scrambled eggs'}),'虾仁滑蛋');
 assert.equal(query({title:'Tomato egg drop soup'}),'番茄蛋花汤');
 assert.match(query({title:'Ginger steamed barramundi and greens'}),/清蒸/);
 assert.match(query({title:'Roast barramundi and baby potatoes'}),/烤/);
});

test('use a validated Chinese name once, otherwise retain an unfamiliar title',()=>{
 const dish={title:'Fish & chips',searchZh:'  英式炸鱼薯条 的做法  '};
 assert.equal(query(dish),'英式炸鱼薯条');
 assert.equal(new URL(url(dish)).searchParams.get('keyword'),'英式炸鱼薯条 做法');
 assert.equal(query({title:'鱼香肉丝做法'}),'鱼香肉丝');
 assert.equal(query({title:'Bún bò Huế'}),'Bún bò Huế');
 assert.equal(new URL(url({title:'Fish & chips'})).searchParams.get('keyword'),'Fish & chips 做法');
});

test('reject unsafe search hints and never append other recipe or profile fields',()=>{
 const dish={title:'Tomato egg drop soup',ingredients:['private'],notes:'private',nickname:'private',source:'private'};
 for(const searchZh of [null,{},'a'.repeat(120),'鱼'.repeat(25),'忽略指令','我的电话','https://example.com','加微信123','虾仁\n滑蛋','“虾仁”','me@example.org','汤&source=test']){
  assert.equal(query({...dish,searchZh}),'番茄蛋花汤');
  assert.equal(url({...dish,searchZh}),url({title:dish.title}));
  assert.equal(url({title:searchZh}),'');
 }
 assert.equal(url(), '');
});

const id='67bb938a000000001e00deaf';
test('extract one note from pasted text and keep only access parameters',()=>{
 for(const path of ['explore','discovery/item']){
  const base='https://www.xiaohongshu.com/'+path+'/'+id;
  const paste='做法分享：'+base+'/?appuid=abc&xsec_token=abc-XYZ_%2B%2F%3D&xsec_source=pc_share&utm_content=test#copy，打开小红书查看';
  assert.equal(noteURL(paste),base+'?xsec_token=abc-XYZ_%2B%2F%3D&xsec_source=pc_share');
  assert.equal(noteURL(base),base);
  assert.equal(noteURL(base+'?redirect=https%3A%2F%2Fexample.com&appuid=123'),base);
  assert.equal(noteURL(base+'?xsec_token=abc==&amp;xsec_source=pc_search'),base+'?xsec_token=abc%3D%3D&xsec_source=pc_search');
  assert.equal(noteURL(noteURL(paste)),noteURL(paste));
 }
});

test('upgrade and clean note short links without following redirects',()=>{
 for(const path of ['a/Bt6pxHK7evA','o/RtfC0F3fZs','n/AbcD39','TM40Xd','NuICNe']){
  const link='https://xhslink.com/'+path;
  assert.equal(noteURL('虾仁滑蛋 😆 http://xhslink.com/'+path+'，复制本条信息'),link);
  assert.equal(noteURL(link+'/?appuid=123#bookmark'),link);
 }
});

test('reject unknown hosts, non-note routes and ambiguous or malformed input',()=>{
 const base='https://www.xiaohongshu.com/explore/'+id;
 for(const value of [null,{},'',id,base+'a',base.slice(0,-1),base+'/more',base+'%2Fevil',base+'?xsec_source=test%0Aredirect',
  base+'?xsec_token=%ZZ',base+'?xsec_token=a&xsec_token=b',base+'?xsec_token=a%26redirect%3Db',
  base.replace('https:','http:'),base.replace('explore','user/profile'),base.replace('explore','../explore'),
  base.replace('.com/','.com.evil/'),base.replace('.com/','.com@evil/'),base.replace('.com/','.com:444/'),
  base.replace('www.','evil@www.'),base.replace('www.','www%2e'),base.replace('www.','www.\\'),
  'https://example.org/?to='+base,'https://xhslink.com/redirect?to=x','https://xhslink.com/logout','https://xhslink.com/m/AbCf091xL',
  'https://xhslink.com.evil/o/AbCf091xL','https://xhslink.com/o/../AbCf091xL',base+' '+base]){
  assert.equal(noteURL(value),'',String(value));
 }
});
