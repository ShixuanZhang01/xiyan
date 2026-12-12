// Recipe references stay on this device, separate from the health log.
(() => {
 const dbName='xiyan-cook-notes',storeName='notes';
 const maxCoverBytes=3*1024*1024;

 function run(mode,operation){
  return new Promise((resolve,reject)=>{
   const open=indexedDB.open(dbName,1);
   open.onupgradeneeded=()=>open.result.createObjectStore(storeName,{keyPath:'id'});
   open.onerror=()=>reject(open.error);
   let blocked=false;
   open.onblocked=()=>{
    blocked=true;
    reject(new Error('Close other Xiyan tabs and try again.'));
   };
   open.onsuccess=()=>{
    const db=open.result;
    try{
     if(blocked)return;
     const tx=db.transaction(storeName,mode);
     const request=operation(tx.objectStore(storeName));
     // A successful put can still be rolled back when storage is full.
     tx.oncomplete=()=>resolve(request.result);
     tx.onabort=()=>reject(tx.error||new Error('Recipe storage was interrupted.'));
    }catch(error){reject(error)}
    finally{db.close()}
   };
  });
 }
 function checkId(id){
  if(typeof id!=='string'||!id.trim())throw new TypeError('A recipe ID is required.');
 }
 const snapshot=()=>run('readonly',store=>store.getAll());
 async function all(){
  const notes=await snapshot();
  return notes.filter(n=>!n.deleted).sort((a,b)=>b.savedAt-a.savedAt);
 }
 async function save(note){
  if(!note||typeof note!=='object'||Array.isArray(note))throw new TypeError('A recipe is required.');
  const entry={...note,savedAt:Date.now()};
  if(note.pages&&(!Array.isArray(note.pages)||note.pages.length>2||note.pages.some(p=>!(p instanceof Blob)||!p.size||p.type!=='image/jpeg'||p.size>maxCoverBytes)))throw new TypeError('Check the method screenshots.');
  checkId(entry.id);
  const {cover}=entry;
  if(!(cover instanceof Blob)||cover.type!=='image/jpeg'||!cover.size||cover.size>maxCoverBytes)
   throw new TypeError('Choose a JPEG cover up to 3 MB.');
  await run('readwrite',store=>store.put(entry));
  return entry;
 }
 async function remove(id){
  checkId(id);
  await run('readwrite',store=>store.put({id,deleted:true,savedAt:Date.now()}));
 }
 // Only use remote data if the record hasn't changed during the download.
 async function receive(note,expected){
  let applied=false;
  await run('readwrite',store=>{
   const r=store.get(note.id);
   r.onsuccess=()=>{
    if(r.result?.savedAt===expected){store.put(note);applied=true}
   };
   return r;
  });
  return applied;
 }
 globalThis.CookLibrary={all,save,remove,snapshot,receive};
})();
