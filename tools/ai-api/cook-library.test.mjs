import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync(new URL('../../cook-library.js',import.meta.url),'utf8');
const jpeg=(size=4)=>new Blob([new Uint8Array(size)],{type:'image/jpeg'});

// Simulate just the IndexedDB calls used by the library, including late aborts.
function setup(){
 const rows=new Map(),state={opened:0,closed:0,abort:false};
 const db={
  createObjectStore(name,options){
   assert.equal(name,'notes');
   assert.equal(options.keyPath,'id');
  },
  transaction(name,mode){
   assert.equal(name,'notes');
   const tx={objectStore(store){
    assert.equal(store,name);
    return {
     getAll(){assert.equal(mode,'readonly');return {result:structuredClone([...rows.values()])}},
     put(entry){
      assert.equal(mode,'readwrite');
      const saved=structuredClone(entry);
      tx.commit=()=>rows.set(saved.id,saved);
      return {result:entry.id};
     },
     delete(id){
      assert.equal(mode,'readwrite');
      tx.commit=()=>rows.delete(id);
      return {};
     }
    };
   }};
   queueMicrotask(()=>{
    if(state.abort){
     tx.error=new Error('Quota exceeded');
     tx.onabort();
    }else{
     tx.commit?.();
     tx.oncomplete();
    }
   });
   return tx;
  },
  close(){state.closed++}
 };
 const indexedDB={open(name,version){
  assert.equal(name,'xiyan-cook-notes');
  assert.equal(version,1);
  const req={result:db},first=!state.opened++;
  queueMicrotask(()=>{
   if(first)req.onupgradeneeded();
   req.onsuccess();
  });
  return req;
 }};
 let time=100;
 const ctx=vm.createContext({indexedDB,Blob,Date:{now:()=>++time}});
 vm.runInContext(source,ctx);
 return {...ctx.CookLibrary,state};
}

test('save replaces by ID and returns a fresh timestamp, list newest first and remove only the selected note',async()=>{
 const {save,all,remove,state}=setup();
 assert.deepEqual(await all(),[]);
 const note={id:'a',title:'Tomato soup',cover:jpeg(),savedAt:0};
 const stored=await save(note);
 assert.equal(stored.savedAt,101);
 assert.equal(note.savedAt,0);
 await save({...note,id:'b'});
 assert.deepEqual((await all()).map(x=>x.id),['b','a']);
 await save({...note,title:'Egg drop soup'});
 const entries=await all();
 assert.deepEqual(entries.map(x=>x.id),['a','b']);
 assert.equal(entries[0].title,'Egg drop soup');
 assert.equal(entries[0].cover.type,'image/jpeg');
 await remove('a');
 await remove('missing');
 assert.deepEqual((await all()).map(x=>x.id),['b']);
 assert.equal(state.opened,state.closed);
});

test('validate recipe IDs and JPEG size before opening storage',async()=>{
 const {save,remove,state}=setup();
 for(const id of [undefined,3,'','  ',{},null]){
  await assert.rejects(save({id,cover:jpeg()}),/ID/);
  await assert.rejects(remove(id),/ID/);
 }
 const limit=3*1024*1024;
 for(const cover of [null,{type:'image/jpeg',size:4},new Blob(['x'],{type:'image/png'}),jpeg(0),jpeg(limit+1)])
  await assert.rejects(save({id:'a',cover}),/JPEG/);
 for(const input of [null,1,[],undefined])await assert.rejects(save(input),/recipe/);
 assert.equal(state.opened,0);
 assert.equal((await save({id:'a',cover:jpeg(limit)})).cover.size,limit);
});

test('a transaction abort rejects the save and retains the old recipe',async()=>{
 const {save,all,state}=setup();
 const note={id:'a',title:'Original',cover:jpeg()};
 await save(note);
 state.abort=true;
 await assert.rejects(save({...note,title:'New'}),/Quota exceeded/);
 state.abort=false;
 assert.equal((await all())[0].title,'Original');
 assert.equal(state.opened,state.closed);
});
