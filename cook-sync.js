// One versioned group per post in the existing private Git tree. No recipe
// image goes through the skin photo cleanup or the public site build.
(() => {
 const idPattern=/^[A-Za-z0-9]{6,24}$/;
 function digest(notes){
  return notes.map(n=>n.id+'-'+n.savedAt).sort().join('.');
 }
 function valid(n,id,stamp){
  const str=(v,k)=>typeof v==='string'&&v.length<=k;
  const list=(v,k,len)=>Array.isArray(v)&&v.length<=k&&v.every(s=>str(s,len));
  if(n?.id!==id||n.savedAt!==stamp||!idPattern.test(id))return false;
  if(n.deleted===true)return true;
  if(!n.url||CookSearch.noteURL(n.url)!==n.url||new URL(n.url).pathname.split('/').pop()!==id||
   !str(n.title,96)||!n.title||!list(n.ingredients,40,1200)||!n.ingredients.length||!list(n.steps,100,5000)||
   !str(n.author??'',64)||!str(n.assumption??'',240)||!str(n.searchTerms??'',64)||!str(n.cuisine??'',32)||
   !str(n.post||'',4000)||!str(n.advice||'',800)||!str(n.reason||'',800))return false;
  if(n.energy!=null&&(!Array.isArray(n.energy)||n.energy.length!==2||!n.energy.every(Number.isFinite)||
   n.energy[0]<=0||n.energy[1]>12000||n.energy[0]>n.energy[1]))return false;
  if(!str(n.flavour??'',180)||[n.likes,n.saves,n.comments].some(x=>x!=null&&(!Number.isSafeInteger(x)||x<0||x>1e9)))return false;
  if(n.profile!=null&&(!['main','side'].includes(n.profile.kind)||Object.entries(n.profile).some(([k,v])=>k!=='kind'&&(!['plant','protein','fibre','carb','discretionary','fish'].includes(k)||v!=null&&typeof v!=='boolean'))))return false;
  const b=n.balance;
  if(b!=null&&(!Number.isFinite(b.min)||!Number.isFinite(b.max)||b.min<0||b.max>10||b.min>b.max||!list(b.why,6,100)))return false;
  return true;
 }
 async function plan({local,tree,read,write,receive}){
  const remote=new Map(),entries=[],state=new Map(local.map(n=>[n.id,n]));
  for(const e of tree){
   const m=/^kyrj\/recipes\/([A-Za-z0-9]{6,24})\/(\d{13})(\.json|-[012]\.jpg)$/.exec(e.path);
   if(!m||e.type!=='blob')continue;
   const [,id,t,ext]=m;
   if(!remote.has(id))remote.set(id,{files:[],stamp:0});
   const r=remote.get(id);
   r.files.push(e);
   if(ext==='.json'&&+t>r.stamp)r.stamp=+t;
  }
  let left=5,more=false,updated=false;
  const entry=(path,sha)=>entries.push({path,mode:'100644',type:'blob',sha});
  for(const id of new Set([...state.keys(),...remote.keys()])){
   const n=state.get(id),r=remote.get(id);
   if(!idPattern.test(id)||r&&!r.stamp)throw {gh:'recipe'};
   if(n?.savedAt===r?.stamp)continue;
   if(left--<=0){more=true;continue}
   const base='kyrj/recipes/'+id+'/';
   if(r&&(!n||n.savedAt<r.stamp)){
    const get=async ext=>{
     const file=r.files.find(f=>f.path===base+r.stamp+ext);
     if(!file||file.size>3145728)throw {gh:'recipe'};
     return read(file.sha);
    };
    const bytes=await get('.json');
    if(bytes.length>150000)throw {gh:'recipe'};
    let data;
    try{data=JSON.parse(new TextDecoder().decode(bytes))}catch{throw {gh:'recipe'}}
    if(!valid(data,id,r.stamp))throw {gh:'recipe'};
    const note={id,savedAt:r.stamp};
    if(data.deleted===true)note.deleted=true;
    else{
     if(!Number.isInteger(data.images)||data.images<1||data.images>3)throw {gh:'recipe'};
     const photos=[];
     for(let i=0;i<data.images;i++){
      const bytes=await get('-'+i+'.jpg');
      if(bytes.length>3145728||bytes[0]!==255||bytes[1]!==216||bytes[2]!==255)throw {gh:'recipe'};
      photos.push(new Blob([bytes],{type:'image/jpeg'}));
     }
     for(const key of ['title','url','ingredients','steps','balance','energy','source','post','advice','reason'])note[key]=data[key];
     for(const key of ['author','assumption','searchTerms','cuisine','flavour','likes','saves','comments','profile'])if(data[key]!=null)note[key]=data[key];
     note.cover=photos[0];note.pages=photos.slice(1);
    }
    if(await receive(note,n?.savedAt)){state.set(id,note);updated=true}
    else more=true;
   }else{
    if(!valid(n,id,n.savedAt))throw {gh:'recipe'};
    const {cover,pages=[],...data}=n;
    const photos=n.deleted?[]:[cover,...pages];
    const path=base+n.savedAt;
    entries.push({path:path+'.json',mode:'100644',type:'blob',content:JSON.stringify({...data,images:photos.length})});
    for(const [index,blob] of photos.entries())entry(path+'-'+index+'.jpg',await write(new Uint8Array(await blob.arrayBuffer())));
    for(const e of r?.files||[])entry(e.path,null);
   }
  }
  return {entries,updated,more,signature:digest([...state.values()])};
 }
 globalThis.CookSync={plan,digest};
})();
