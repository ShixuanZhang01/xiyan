import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const ctx=vm.createContext({Blob,URL,TextDecoder,document:{documentElement:{lang:'en'}}});
for(const name of ['cook-search','cook-sync','cook-notes']){
 vm.runInContext(readFileSync(new URL('../../'+name+'.js',import.meta.url),'utf8'),ctx);
}
const {CookSync,CookNotes}=ctx;
const jpeg=new Blob([new Uint8Array([255,216,255,224])],{type:'image/jpeg'});
const note={id:'Ab12345',title:'蛋',steps:['Cook'],ingredients:['Eggs'],balance:{min:3,max:5,why:['Protein']},
 energy:[80,90],url:'https://xhslink.com/a/Ab12345',advice:'Serve with vegetables.',post:'Eggs',reason:'Eggs',
 source:'ai',savedAt:1797067689288,cover:jpeg,pages:[jpeg]};
function fixture(){
 const tree=[],blobs={};
 const write=async bytes=>{const sha=String(Object.keys(blobs).length);blobs[sha]=bytes;return sha};
 const send=async (local,receive=()=>true)=>{
  const res=await CookSync.plan({tree,local,write,read:sha=>blobs[sha],receive});
  for(const e of res.entries){
   if(e.sha===null){tree.splice(tree.findIndex(f=>f.path===e.path),1);continue}
   tree.push({path:e.path,type:'blob',sha:e.sha||await write(new TextEncoder().encode(e.content))});
  }
  return res;
 };
 return {send,tree,blobs};
}
test('sync round trips one source, JPEG cover, method pages and AI assessment as a group',async()=>{
 const {send,tree}=fixture();
 const upload=await send([note]);
 assert.equal(tree.length,3);
 assert.ok(tree.every(e=>e.path.startsWith('kyrj/recipes/Ab12345/')));
 let saved;
 const receive=await send([],n=>(saved=n));
 assert.deepEqual(JSON.parse(JSON.stringify(saved)),JSON.parse(JSON.stringify(note)));
 assert.equal(upload.signature,receive.signature);
 assert.equal(saved.pages[0].size,note.cover.size);
 assert.equal((await send([saved])).entries.length,0);
 const removed={deleted:true,id:note.id,savedAt:note.savedAt+1};
 await send([removed]);
 assert.equal(tree.length,1);
 await send([note],n=>(saved=n));
 assert.equal(saved.deleted,true);
 assert.equal(saved.cover,undefined);
});
test('concurrent edits are retried and broken images are never applied',async()=>{
 const {send,tree,blobs}=fixture();
 await send([note]);
 const conflict=await send([],()=>false);
 assert.equal(conflict.more,true);
 blobs[tree.find(e=>e.path.endsWith('.jpg')).sha]=new Uint8Array([42]);
 await assert.rejects(send([],()=>assert.fail('invalid download')),e=>e.gh==='recipe');
});
test('sync validates origin and numeric ranges before uploading',async()=>{
 const {send}=fixture();
 for(const alt of [{url:'https://example.org/'},{energy:[90,0]},{balance:{min:4,max:11,why:[]}}]){
  await assert.rejects(send([{...note,...alt}]),e=>e.gh==='recipe');
 }
});
test('AI receives post content without share links and needs a complete per-serving estimate',()=>{
 const api={ingredientWords:s=>s.toLowerCase(),phoFromAI:v=>v,foodEnergy:()=>[90,110],foodRule:'Test'};
 assert.doesNotMatch(CookNotes.prompt(api,'eggs https://xhslink.com/a/Ab12345'),/xhslink/);
 const v={ingredients:['Eggs'],incomplete:false,servings:1,items:[{name:'Eggs',gramsLo:65,gramsHi:75,kcal100Lo:136,kcal100Hi:150}]};
 assert.deepEqual(CookNotes.readEstimate(v,api,'test'),[90,110]);
 for(const alt of [{incomplete:true},{servings:null},{ingredients:['Eggs','Oil']},{ingredients:['Oil']},{items:[]}]){
  assert.equal(CookNotes.readEstimate({...v,...alt},api,'test'),null);
 }
});
