// Keep the JPEG in the existing photo store. Day records only contain opaque IDs.
(()=>{
 const safe=id=>typeof id==='string'&&/^[a-zA-Z0-9_-][a-zA-Z0-9_.-]{0,119}$/.test(id);
 function ids(meal){
  return Array.isArray(meal?.photos)?[...new Set(meal.photos.filter(safe))].slice(0,3):[];
 }
 function refs(days){
  const all=new Set();
  for(const day of Object.values(days)){
   for(const id of Object.values(day?.skin?.ph||{}))if(id)all.add(id);
   for(const meal of day?.meals||[])for(const id of ids(meal))all.add(id);
  }
  return [...all];
 }
 async function discard(photos,store){
  await Promise.allSettled(photos.map(id=>store.del(id)));
 }
 async function attach(files,store){
  if(!store.ok())throw new Error('photo storage unavailable');
  const photos=[];
  try{
   for(const file of files){
    const id=await store.put(file);
    if(!safe(id))throw new Error('missing photo ID');
    photos.push(id);
   }
   return photos;
  }catch(error){await discard(photos,store);throw error}
 }
 async function restore(day,read){
  for(const meal of day.meals||[]){
   if(!meal.photos)continue;
   const photos=[];
   for(const id of ids(meal)){
    const stored=await read(id);
    if(safe(stored))photos.push(stored);
   }
   if(photos.length)meal.photos=photos;else delete meal.photos;
  }
 }
 const previews=new WeakMap();
 function preview(box,files,caption,remove,disabled){
  let {draft,urls}=previews.get(box)||{draft:[],urls:[]};
  if(draft.length!==files.length||draft.some((file,i)=>file!==files[i])){
   urls.forEach(u=>URL.revokeObjectURL(u));draft=files.slice();urls=draft.map(f=>URL.createObjectURL(f));
   previews.set(box,{draft,urls});
   box.replaceChildren();
   for(const url of urls){
    const img=document.createElement('img');img.alt='';img.src=url;box.append(img);
   }
   if(files.length){
    const text=document.createElement('small'),button=document.createElement('button');
    text.textContent=caption;button.type='button';button.className='mini';button.dataset.act='detachmeal';button.textContent=remove;
    box.append(text,button);
   }
  }
  box.hidden=!files.length;
  if(box.lastElementChild)box.lastElementChild.disabled=disabled;
 }
 globalThis.MealPhotos={ids,refs,attach,discard,restore,preview};
})();
