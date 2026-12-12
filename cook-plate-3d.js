/* Recipe meshes and materials, generated locally from the ingredient list. */
(() => {
 const TAU=Math.PI*2;
 const MATERIAL={plain:0,skin:1,flesh:2,roast:3,greens:4,citrus:5,skinPotato:6,ceramic:7,table:8,grain:9,cutPotato:10,liquid:11,glaze:12};
 const modes=['plate','bowl','salad','pasta','soup','wrap','toast','glass'];
 const cuts=['whole','halved','sliced','diced','shredded','fillet','florets','mixed'];
 const cooking=['raw','roasted','seared','steamed','grilled','simmered','stir-fried'];
 const layouts=['plated','mixed','layered'],placements=['base','mixed','side','topping'];
 const clean=s=>String(s??'').trim().toLowerCase();
 function inferredStyle(title){
  const styles=[['soup',/\b(?:soup|broth|stew)\b/i],['glass',/smoothie|shake/i],['bowl',/bowls?|porridge|fried rice/i],
   ['wrap',/\b(?:wraps?|tacos?|lettuce cups)\b/i],['toast',/toast|sourdough/i],['salad',/salad/i],['pasta',/pasta|penne|spaghetti|noodles|soba|udon/i]];
  return styles.find(([,pattern])=>pattern.test(title))?.[0]||'plate';
 }
 function inferredCook(steps,title){
  const text=title+' '+steps.join(' ');
  const fry=/stir[- ]?fr(?:y|ied)|toss over heat/i;
  if(fry.test(title))return 'stir-fried';
  if(/roast|bake|oven/i.test(title))return 'roasted';
  if(fry.test(text))return 'stir-fried';
  if(/steam|poach/i.test(text))return 'steamed';
  if(/roast|bake|oven/i.test(text))return 'roasted';
  if(/grill|chargrill/i.test(text))return 'grilled';
  if(/pan.fry|sear|brown in|fry the/i.test(text))return 'seared';
  return /simmer|stew/i.test(text)?'simmered':'raw';
 }
 function recipeScene(dish){
  const title=String(dish.title);
  const plating=dish.plating||{};
  const mode=modes.includes(plating.style)?plating.style:inferredStyle(title);
  const method=cooking.includes(plating.method)?plating.method:inferredCook(dish.steps||[],title);
  const info=new Map((plating.parts||[]).map(part=>[part.index,part]));
  const mixed=/\bstir[- ]?fr(?:y|ied)|fried rice/i.test(title),
   layering=/rice bowls?|over rice|on toast/i.test(title)||(mode==='bowl'&&dish.ingredients.some(x=>/\brice\b/i.test(x.name)));
  const layout=layering&&!/fried rice/i.test(title)?'layered':mixed?'mixed':
   layouts.includes(plating.layout)?plating.layout:['salad','pasta'].includes(mode)?'mixed':mode==='toast'?'layered':'plated';
  const names=dish.ingredients.filter(part=>!part.optional).map(part=>clean(part.name));
  const glaze=['stir-fried','seared','grilled'].includes(method)&&names.some(name=>/soy sauce|teriyaki|oyster sauce|miso|gochujang|honey/.test(name));
  const servings=Math.max(1,Math.min(8,Number(dish.servings)||2));
  const omitted=[];
  const parts=dish.ingredients.flatMap(({name,amount,optional},index)=>{
   if(optional)return [];
   const label=clean(name);
   const visual=/^(?:soy sauce|ginger|garlic|chilli flakes|water|sesame oil|olive oil|stock|broth)$/i.test(label)?null:
    /\b(?:spring onion|scallion)s?\b/.test(label)?['pod','#659651']:
    /\bchicken\b/.test(label)&&!/mince|ground/.test(label)?['chicken','#d19b62']:
    /\b(?:pasta|penne|rigatoni|macaroni|fusilli)\b/.test(label)?['pasta','#e6b562']:
    /\b(?:spaghetti|linguine|fettuccine|tagliatelle)\b/.test(label)?['noodles','#e6bc68']:
    /\bcarrots?\b/.test(label)?['carrot','#df6d28']:
    /\b(?:mushrooms?|shiitake|portobellos?|enoki)\b/.test(label)?['mushroom','#997757']:
    /\b(?:capsicums?|bell peppers?)\b/.test(label)?['pepper',/green/.test(label)?'#62913d':/yellow/.test(label)?'#dda530':'#cc5236']:
    /\b(?:green beans|asparagus|snow peas)\b/.test(label)?['pod','#4b812c']:
    /\b(?:baby )?potatoes?\b/.test(label)&&!/sweet/.test(label)?['potato','#c88e45']:
    /\b(?:sweet potato|pumpkin|butternut)\b/.test(label)?['potato','#d68031']:
    /\b(?:sponge|walnuts?|almonds?|cashews?)\b/.test(label)?['bean','#a6743b']:
    /\b(?:canned |tinned )?tuna\b/.test(label)&&/canned|tinned/.test(label)?['flakes','#be9870']:
    /\b(?:ricotta|cottage cheese|yogh?urt|kefir)\b/.test(label)?['cream','#f2e7ca']:
    /\b(?:mango|peach|banana)\b/.test(label)?['fruit','#efb63f']:
    /\b(?:lime|lemon)\b/.test(label)?['wedge',label.includes('lime')?'#94a338':'#eeb936']:
    /\b(?:strawberr\w*|raspberr\w*|blueberr\w*|grapes)\b/.test(label)?['bean',label.includes('blue')?'#48547d':'#bf4d48']:
    /\b(?:eggplants?|zucchinis?|cucumbers?|avocados?|tomatoes?)\b/.test(label)?['slice',/tomato/.test(label)?'#bb4e31':label.includes('eggplant')?'#593f52':'#7fa356']:
    /\b(?:choy sum|bok choy)\b/.test(label)?['leaf','#46863e']:
    /\b(?:toast|sourdough|wholegrain bread|wholemeal wraps?|tortillas?)\b/.test(label)?['bread','#d7a361']:
    CookVisuals.ingredientForm(name);
   if(!visual){
    if(!/\b(?:oil|salt|pepper|vinegar|water|sauce|stock|ginger|garlic|spice|paprika|paste|cinnamon|seasoning)\b/.test(label))omitted.push(name);
    return [];
   }
   const [shape,color]=visual;
   const {cut,placement}=info.get(index)||{};
   const band=layout==='layered'&&['grain','bread'].includes(shape)?'base':
    shape==='wedge'?'side':mixed?'mixed':
    placements.includes(placement)?placement:layout==='mixed'?'mixed':layout==='layered'?'topping':'side';
   return [{name,shape,color,cut:cuts.includes(cut)?cut:'',placement:band,amount:String(amount||'')}];
  });
  return {title,mode,method,layout,glaze,servings,parts,omitted};
 }

 function rng(seed){
  let state=2166136261;
  for(const char of seed)state=Math.imul(state^char.codePointAt(0),16777619);
  return ()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296);
 }
 const sub=(a,b)=>a.map((value,i)=>value-b[i]);
 const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
 const unit=v=>{const n=Math.hypot(...v)||1;return v.map(x=>x/n)};
 const rgb=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255);
 const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
 function rotate(x,z,angle){return [x*Math.cos(angle)-z*Math.sin(angle),x*Math.sin(angle)+z*Math.cos(angle)]}
 function transform(x,y,z,angle,shape){
  return (u,v)=>{const p=shape(u,v),a=rotate(p[0],p[2],angle);return [x+a[0],y+p[1],z+a[1]]};
 }
 function surface(vertices,shape,columns,rows,color,material,reverse=false){
  const points=[];
  for(let row=0;row<=rows;row++){
   const v=row/rows;
   for(let col=0;col<=columns;col++){
    const u=col/columns,p=shape(u,v),epsilon=.0009;
    const tangent=sub(shape(u+epsilon,v),shape(u-epsilon,v));
    const bitangent=sub(shape(u,Math.min(.999999,v+epsilon)),shape(u,Math.max(.000001,v-epsilon)));
    const normal=unit(reverse?cross(bitangent,tangent):cross(tangent,bitangent));
    const m=typeof material==='function'?material(u,v):material;
    const c=typeof color==='function'?color(u,v):color;
    points.push([...p,...normal,...c,m,u,v]);
   }
  }
  for(let row=0;row<rows;row++)for(let col=0;col<columns;col++){
   const a=(columns+1)*row+col,b=a+columns+1;
   for(const i of [a,b,a+1,a+1,b,b+1])vertices.push(...points[i]);
  }
 }
 function ellipsoid(vertices,x,y,z,rx,ry,rz,turn,c,m,detail=12,texture=.04){
  surface(vertices,transform(x,y,z,turn,(u,v)=>{
   const a=u*TAU,p=v*Math.PI,r=Math.sin(p),warp=1+texture*(Math.cos(3*a+p)+.5*Math.sin(7*a-2*p));
   return [rx*Math.cos(a)*r*warp,ry*Math.cos(p),rz*Math.sin(a)*r*warp];
  }),detail,Math.max(6,Math.ceil(detail/2)),c,m);
 }
 function lathe(vertices,outline,c,m){
  surface(vertices,(u,v)=>{
   const k=Math.min(v*(outline.length-1),outline.length-1-.000001),i=Math.floor(k),t=k-i;
   const [r0,y0]=outline[i],[r1,y1]=outline[i+1],r=r0+(r1-r0)*t,y=y0+(y1-y0)*t;
   return [r*Math.cos(u*TAU),y,r*Math.sin(u*TAU)];
  },72,outline.length-1,c,m,true);
 }
 function fillet(vertices,x,y,z,turn,part,method){
  const salmon=clean(part.name).includes('salmon'),base=rgb(salmon?'#ed976f':'#f4dfbc'),skin=rgb(salmon?'#75614b':'#82705a');
  const cooked=method!=='steamed'&&method!=='simmered';
  const skinSide=u=>Math.cos(u*TAU)<-.14&&cooked;
  surface(vertices,transform(x,y,z,turn,(u,v)=>{
   const a=TAU*u,tip=Math.pow(Math.max(.0001,Math.sin(Math.PI*v)),.46),width=tip*(1.18-.57*v);
   const flank=.83+.18*Math.cos(3*a+v*7)+.045*Math.sin(11*a-8*v);
   return [(v-.5)*2.55, .29+Math.cos(a)*width*.27*flank, Math.sin(a)*width*.71*flank+.13*Math.sin(v*6)];
  }),36,39,(u)=>skinSide(u)?skin:base,(u)=>skinSide(u)?MATERIAL.skin:MATERIAL.flesh);
 }
 function potato(vertices,x,y,z,size,turn,color,cut=true){
  const flesh=rgb(clean(color).startsWith('#d6')?'#e6a14d':'#ebbf73'),skin=rgb(color);
  surface(vertices,transform(x,y,z,turn,(u,v)=>{
   const a=u*TAU,p=v*Math.PI,warp=1+.12*Math.sin(3*a+.4)+.065*Math.sin(5*a+3*p);
   const top=cut?Math.min(Math.cos(p),.33)+Math.max(0,Math.cos(p)-.33)*.08:Math.cos(p);
   return [size*warp*Math.cos(a)*Math.sin(p),size*.66*(.47+top),size*.8*warp*Math.sin(a)*Math.sin(p)];
  }),24,24,(_,v)=>cut&&v<.397?flesh:skin,(_,v)=>cut&&v<.397?MATERIAL.cutPotato:MATERIAL.skinPotato);
 }
 function noodle(vertices,x,y,z,turn,c,thick){
  surface(vertices,transform(x,y,z,turn,(u,v)=>{
   const winding=(v+.24)*TAU*1.55,a=u*TAU,r=.09+v*.48;
   return [Math.cos(winding)*(r+Math.cos(a)*thick),.09+.16*(1-v)+.035*Math.sin(winding*2)+Math.sin(a)*thick,Math.sin(winding)*(r+Math.cos(a)*thick)];
  }),8,38,c,MATERIAL.grain,true);
 }
 function penne(vertices,x,y,z,turn,c,size){
  surface(vertices,transform(x,y,z,turn,(u,v)=>{
   const a=u*TAU,p=v*TAU;
   const wall=.071+.016*Math.sin(p)+.004*Math.cos(a*12);
   const length=Math.atan(30*Math.cos(p))/Math.atan(30);
   return [size*(length*.225+Math.cos(a)*.04),size*(.105+wall*Math.sin(a)),size*wall*Math.cos(a)];
  }),16,20,c,MATERIAL.grain,true);
 }
 function carrot(vertices,x,y,z,turn,c,size,shredded){
  surface(vertices,transform(x,y,z,turn,(u,v)=>{
   const a=u*TAU,p=v*Math.PI,r=Math.sin(p)**.4,edge=1+.075*Math.sin(a*5);
   return [Math.cos(a)*r*edge*size*(shredded?.28:.16),size*(.051+Math.cos(p)*(shredded?.035:.05)),Math.sin(a)*r*edge*size*(shredded?.053:.13)];
  }),12,8,c,MATERIAL.plain);
 }
 function mushroom(vertices,x,y,z,a,c,size){
  ellipsoid(vertices,x,y+.065*size,z,.071*size,.10*size,.067*size,a,rgb('#dfbf9c'),MATERIAL.flesh,10);
  ellipsoid(vertices,x,y+.158*size,z,.202*size,.092*size,.16*size,a,c,MATERIAL.roast,15,.09);
 }
 function pepper(vertices,x,y,z,turn,c,size){
  surface(vertices,transform(x,y,z,turn,(u,v)=>{
   const a=(v-.5)*2.45,p=TAU*u,r=.25+.041*Math.cos(p);
   return [r*Math.sin(a)*size,(.07+.044*Math.sin(p)+.02*Math.cos(a*3))*size,(r*Math.cos(a)-.13)*size];
  }),9,16,c,MATERIAL.glaze,true);
 }
 function curvePod(vertices,x,y,z,turn,size,c,shell=false){
  surface(vertices,transform(x,y,z,turn,(u,v)=>{
   const a=u*TAU,curve=v*(shell?3.7:1.34)-.55;
   const body=(shell?.15:.057)*Math.pow(Math.max(.001,Math.sin(Math.PI*v)),.47)*(1+.09*Math.cos(v*35));
   const center=shell?.42:.82;
   return [size*Math.sin(curve)*(center+body*Math.cos(a)),size*(.085+body*Math.sin(a)+.055*Math.sin(Math.PI*v)),size*(Math.cos(curve)*(center+body*Math.cos(a))-center)];
  }),12,24,c,shell?MATERIAL.roast:MATERIAL.greens,true);
 }
 function leaf(vertices,x,y,z,turn,size,c){
  surface(vertices,transform(x,y,z,turn,(u,v)=>{
   const a=(u-.5)*2,w=Math.pow(Math.max(.0001,Math.sin(Math.PI*v)),.85);
   return [(v-.33)*size,.07+size*(.12*Math.sin(v*5)+.08*Math.abs(a)*Math.sin(23*v)),w*a*size*(.29+.06*Math.cos(v*34))];
  }),15,22,c,MATERIAL.greens);
 }
 function roundedCube(vertices,x,y,z,size,turn,c,material=MATERIAL.roast){
  const pow=(v)=>Math.sign(v)*Math.pow(Math.abs(v),.46);
  surface(vertices,transform(x,y,z,turn,(u,v)=>{
   const a=u*TAU,p=v*Math.PI,r=pow(Math.sin(p));
   return [pow(Math.cos(a))*r*size,.62*size*(1+pow(Math.cos(p))),pow(Math.sin(a))*r*size];
  }),16,12,c,material);
 }
 function wedge(vertices,x,y,z,turn,c){
  const shape=transform(x,y,z,turn,(u,v)=>{
   const t=(v-.5)*Math.PI*.83,angle=(u-.5)*1.1,r=.48+.05*Math.sin(v*Math.PI);
   return [Math.sin(t)*r*Math.cos(angle),.08+Math.cos(t)*r*Math.cos(angle),Math.sin(angle)*.31];
  });
  surface(vertices,shape,18,22,c,MATERIAL.citrus,true);
  for(const side of [0,1]){
   surface(vertices,(u,v)=>{const p=shape(side,v),o=shape(side,0);return [o[0]+(p[0]-o[0])*u,o[1]+(p[1]-o[1])*u,o[2]]},
    6,25,rgb('#f6db71'),MATERIAL.citrus,side===0);
  }
 }
 function placeFood(vertices,part,x,y,z,turn,rnd,scene,small,scale){
  const {method,layout,glaze}=scene;
  const c=rgb(part.color),cin=part.shape==='fillet'&&!/tuna/i.test(part.name);
  if(cin){fillet(vertices,x,y,z,turn,part,method);return}
  if(part.shape==='wedge'){wedge(vertices,x,y,z,turn,c);return}
  const grain=part.shape==='grain',mixed=part.placement==='mixed';
  const grainBed=grain&&(mixed||part.placement==='base');
  const roughCount={grain:280,noodles:40,pasta:47,potato:8,pod:15,leaf:17,floret:9,chicken:14,roast:5,cube:12,bean:38,fruit:8,slice:8,oval:4,curl:8,bread:2,flakes:16,cream:4,carrot:18,mushroom:10,pepper:16};
  const count=Math.max(2,Math.round((roughCount[part.shape]||8)*(small?.64:1)*scale));
  if(grainBed){
   ellipsoid(vertices,x,y+.03,z,mixed?1.39:1.43,mixed?.22:.26,mixed?1.07:1.15,turn,c,MATERIAL.grain,22,.12);
  }
  for(let i=0;i<count;i++){
   const t=grainBed?i*2.399963+rnd()*.24:rnd()*TAU,r=Math.sqrt(grainBed?(i+rnd())/count:rnd()),a=turn+rnd()*TAU;
   const spread=(part.placement==='base'?1.41:mixed?1.54:part.placement==='topping'?.66:small?.77:.9)*Math.sqrt(scale);
   const px=x+r*Math.cos(t)*spread,pz=z+r*Math.sin(t)*spread*.8;
   const py=y+(grainBed?.06+.25*Math.sqrt(1-r*r):(1-r)*(mixed?.21:.10))+rnd()*.042;
   const tint=c.map((v,channel)=>Math.min(1,v*(.86+rnd()*.25)*(glaze&&part.shape==='chicken'?[.94,.81,.72][channel]:1)));
   const s=(.86+rnd()*.27)*(small?.86:1);
   switch(part.shape){
    case 'potato':potato(vertices,px,py,pz,.36*s,a,part.color,part.cut!=='whole');break;
    case 'pod':curvePod(vertices,px,py,pz,a,.76*s,tint);break;
    case 'curl':curvePod(vertices,px,py,pz,a,.71*s,tint,true);break;
    case 'leaf':leaf(vertices,px,py,pz,a,.86*s,tint);break;
    case 'floret':{
     ellipsoid(vertices,px,py+.08,pz,.086,.18,.095,a,rgb('#7f9448'),MATERIAL.greens,9);
     for(let j=0;j<7;j++){const t=j*TAU/7;ellipsoid(vertices,px+.14*Math.cos(t)*s,py+(.23+.069*Math.sin(t*3))*s,pz+.12*Math.sin(t)*s,.128*s,.119*s,.127*s,a,tint,MATERIAL.greens,8,.18)}
     break;
    }
    case 'noodles':noodle(vertices,px,py,pz,a,tint,.034*s);break;
    case 'pasta':penne(vertices,px,py,pz,a,tint,s);break;
    case 'carrot':carrot(vertices,px,py,pz,a,tint,s,part.cut==='shredded');break;
    case 'mushroom':mushroom(vertices,px,py,pz,a,tint,s);break;
    case 'pepper':pepper(vertices,px,py,pz,a,tint,s);break;
    case 'cube':roundedCube(vertices,px,py,pz,.27*s,a,tint);break;
    case 'grain':ellipsoid(vertices,px,py,pz,.091*s,.028*s,.041*s,a,tint,MATERIAL.grain,7);break;
    case 'bean':ellipsoid(vertices,px,py+.03,pz,.115*s,.065*s,.088*s,a,tint,MATERIAL.grain,11);break;
    case 'chicken':{
     const strips=part.cut!=='diced'&&(part.cut==='sliced'||layout!=='plated');
     if(part.cut==='diced')roundedCube(vertices,px,py,pz,.17*s,a,tint,glaze?MATERIAL.glaze:MATERIAL.roast);
     else ellipsoid(vertices,px,py+.12,pz,(strips?.37:.43)*s,(strips?.092:.14)*s,(strips?.15:.24)*s,a,tint,glaze?MATERIAL.glaze:MATERIAL.roast,15,.13);
     break;
    }
    case 'roast':ellipsoid(vertices,px,py+.19,pz,.5*s,.18*s,.28*s,a,tint,MATERIAL.roast,18,.13);break;
    case 'bread':ellipsoid(vertices,x+(i-.5)*.34,y+.065,z,.61*s,.14,.46*s,turn,tint,MATERIAL.roast,20,.12);break;
    case 'cream':ellipsoid(vertices,px,py+.03,pz,.29*s,.102*s,.23*s,a,tint,MATERIAL.liquid,15);break;
    case 'slice':ellipsoid(vertices,px,py+.045,pz,.259*s,.052,.20*s,a,tint,MATERIAL.greens,16);break;
    case 'fruit':roundedCube(vertices,px,py,pz,.2*s,a,tint,MATERIAL.plain);break;
    case 'flakes':ellipsoid(vertices,px,py+.04,pz,.16*s,.074*s,.12*s,a,tint,MATERIAL.flesh,10,.21);break;
    default:ellipsoid(vertices,px,py+.07,pz,.23*s,.088,.16*s,a,tint,MATERIAL.plain,13);
   }
  }
 }
 function makeMesh(scene){
  const vertices=[],mode=scene.mode,base=rgb(mode==='bowl'?'#e0e6d7':mode==='pasta'?'#e5e9ea':'#f2e8da'),bottom=mode==='soup'?.42:.16,shadows=new Float32Array(30);
  const bowl=['bowl','salad','soup'].includes(mode);
  surface(vertices,(u,v)=>[(u-.5)*34,-.12,(v-.5)*34],1,1,rgb('#cbb398'),MATERIAL.table,true);
  if(mode==='glass'){
   lathe(vertices,[[0,.03],[.64,.03],[.72,.08],[.81,1.67],[.81,1.75],[.75,1.77],[.69,.17],[0,.17]],rgb('#eed49f'),MATERIAL.liquid);
   lathe(vertices,[[0,1.59],[.73,1.59],[.76,1.63],[0,1.66]],rgb(scene.parts.find(x=>x.shape==='fruit')?.color||'#eaaa52'),MATERIAL.liquid);
   return {vertices:new Float32Array(vertices),shadows};
  }
  const profile=bowl?[[0,.01],[1.23,.01],[1.44,.1],[1.76,.35],[2.05,.7],[2.08,.76],[2.03,.81],[1.96,.78],[1.85,.58],[1.61,.33],[1.25,.17],[0,.17]]:
   [[0,.01],[1.91,.01],[2.16,.06],[2.39,.15],[2.48,.21],[2.48,.28],[2.43,.31],[2.38,.29],[2.13,.22],[1.87,.16],[0,.16]];
  lathe(vertices,profile,base,MATERIAL.ceramic);
  if(mode==='soup')lathe(vertices,[[0,.405],[1.65,.405],[1.69,.42],[1.65,.444],[0,.444]],rgb(scene.parts.some(x=>clean(x.name).includes('tomato'))?'#ab4a32':'#b8793b'),MATERIAL.liquid);
  if(mode==='wrap'){
   for(const x of [-.64,.64]){
    surface(vertices,transform(x,.5,0,-.18,(u,v)=>{const a=(u-.05)*TAU*.86;return [.53*Math.sin(a),.42*Math.cos(a),-1.16+2.3*v]}),36,9,rgb('#dbb27b'),MATERIAL.roast,true);
   }
  }
  const order={base:0,mixed:1,topping:2,side:3};
  const parts=scene.parts.slice(0,10).sort((a,b)=>order[a.placement]-order[b.placement]);
  const n=parts.length,hasBase=parts.some(p=>p.placement==='base');
  const hero=parts.find(part=>part.shape==='fillet'&&part.placement==='side');
  parts.forEach((part,i)=>{
   const angle=.38+i*TAU/n,compact=bowl||n>4||mode==='wrap',bulk=part.shape==='fillet'?1.06:part.shape==='wedge'?.84:.97;
   const radius=n===1||part.placement==='base'?0:part.placement==='mixed'?.21:part===hero?.69:part.placement==='topping'?.66:(compact?.99:1.18)*bulk;
   const amount=part.amount.match(/(?:(\d+)\s*(?:x|×)\s*)?(\d+(?:\.\d+)?)\s*(kg|g)\b/i);
   const grams=amount?(Number(amount[1])||1)*Number(amount[2])*(amount[3].toLowerCase()==='kg'?1000:1)/scene.servings:90;
   const scale=Math.max(.66,Math.min(1.26,.67+grams/260));
   const x=Math.cos(angle)*radius,z=Math.sin(angle)*radius;
   shadows.set([x,z,part.shape==='wedge'?.54:part.shape==='fillet'?1.02:.73],i*3);
   const rnd=rng(scene.title+'|'+part.name+'|'+i);
   placeFood(vertices,part,x,bottom+(hasBase&&part.placement==='topping'?.29:0),z,angle+1,rnd,scene,compact,scale);
  });
  return {vertices:new Float32Array(vertices),shadows};
 }

 const vertexSource=`
  attribute vec3 position;attribute vec3 normal;attribute vec3 colour;attribute float material;attribute vec2 uv;
  uniform mat4 camera;uniform mat4 projection;uniform mat3 spin;
  varying vec3 world;varying vec2 localPlane;varying vec3 N;varying vec3 base;varying float mat;varying vec2 st;
  void main(){world=spin*position;N=spin*normal;base=colour;mat=material;st=uv;
   localPlane=position.xz;
   gl_Position=projection*camera*vec4(world,1.0);}
 `;
 const fragmentSource=`
  precision mediump float;
  uniform vec3 eye;
  uniform vec3 foodShadows[10];
  varying vec3 world;varying vec2 localPlane;varying vec3 N;varying vec3 base;varying float mat;varying vec2 st;
  float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*4375.134);}
  float noise(vec2 p){vec2 i=floor(p),u=fract(p);u=u*u*(3.0-2.0*u);
   return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),u.x),u.y);}
  void main(){
   vec3 col=base; float gloss=.2; float bump=.18; float n=noise(st*84.0);float coarse=noise(st*17.0);
   if(mat>.5&&mat<1.5){
    vec2 t=st*vec2(44.,98.); t.x+=.5*mod(floor(t.y),2.);
    float scale=pow(1.-length(fract(t)-.5),4.);
    col*=.72+.4*coarse+.64*scale; gloss=.73; bump=.31;
   } else if(mat<2.5&&mat>1.5){
    float fibres=pow(.5+.5*sin((st.y+.085*sin(st.x*9.0)+coarse*.017)*162.0),7.0);
    col=mix(col*(.83+.21*n),vec3(1.0,.92,.78),fibres*.39);gloss=.37;
   } else if(mat<3.5&&mat>2.5){
    float sear=smoothstep(.36,.82,coarse*.72+n*.28);
    col=mix(col*(.95+.17*n),col*vec3(.58,.36,.24),sear*.67);gloss=.58;bump=.29;
   } else if(mat<4.5&&mat>3.5){
    float vein=pow(1.0-abs(2.0*st.x-1.0),14.0);
    col*=.74+.47*coarse+.18*n+.24*vein;gloss=.42;
   } else if(mat<5.5&&mat>4.5){
    col*=.87+.23*n+.15*pow(abs(sin(st.y*60.)),15.);gloss=.74;
   } else if(mat<6.5&&mat>5.5){
    col*=.64+.42*coarse+.19*n;gloss=.36;
   } else if(mat<7.5&&mat>6.5){
    n=hash(floor(world.xz*145.0));col*=.96-.23*smoothstep(.965,1.0,n);gloss=.47;bump=.04;
    float shadow=0.;
    for(int i=0;i<10;i++){
     vec3 food=foodShadows[i];float reach=food.z+.001;
     shadow=max(shadow, step(.01,food.z)*(1.-smoothstep(reach*.27,reach,length(localPlane-food.xy))));
    }
    col*=1.-.23*shadow;
   } else if(mat<8.5&&mat>7.5){
    n=noise(world.xz*58.0);coarse=noise(world.xz*1.9);
    vec2 q=world.xz-vec2(.22,-.13);float drop=1.0-smoothstep(1.68,2.85,length(q));
    col*=.92+.08*coarse+.057*n-.44*drop;gloss=.025;bump=.045;
   } else if(mat<9.5&&mat>8.5){
    col*=.83+.32*n;gloss=.36;
   } else if(mat<10.5&&mat>9.5){
    float gold=smoothstep(.32,.75,coarse*.68+n*.32);
    col=mix(col*(.95+.2*n),vec3(.52,.22,.065),gold*.52);gloss=.56;bump=.22;
   } else if(mat>11.5){
    col*=.75+.36*coarse+.2*n;gloss=.84;bump=.12;
   } else if(mat>10.5){
    col*=.96+.12*coarse;gloss=.7;
   }
   vec3 norm=normalize(N+vec3(n-.5,coarse-.5,n-.5)*bump);
   if(!gl_FrontFacing&&dot(norm,eye-world)<0.0)norm=-norm;
   vec3 key=normalize(vec3(-3.,6.,4.)),rim=normalize(vec3(4.,3.,-4.));
   vec3 view=normalize(eye-world);
   float d=max(0.,dot(norm,key));
   float spec=pow(max(0.,dot(norm,normalize(key+view))),24.)*gloss;
   float side=pow(max(0.,dot(norm,rim)),2.)*.14;
   float ambient=.48+.14*max(norm.y,0.);
   float contact=mat<6.5||mat>8.5?mix(.77,1.,smoothstep(.16,.59,world.y)):1.;
   gl_FragColor=vec4(clamp(col*(ambient+.52*d+side)*contact+spec*vec3(.4,.34,.26),0.,1.),1.);
  }
 `;

 function projection(fov,aspect){
  const f=1/Math.tan(fov/2),near=.1,far=40,k=1/(near-far);
  return [f/aspect,0,0,0,0,f,0,0,0,0,(far+near)*k,-1,0,0,2*far*near*k,0];
 }
 function camera(eye,target){
  const z=unit(sub(eye,target)),x=unit(cross([0,1,0],z)),y=cross(z,x);
  return [x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-dot(x,eye),-dot(y,eye),-dot(z,eye),1];
 }
 const baked=new Map();
 const canvasStates=new WeakMap();
 let renderer;
 function webRenderer(){
  if(renderer)return renderer;
  const canvas=document.createElement('canvas');
  const gl=canvas.getContext('webgl',{alpha:false,antialias:true,preserveDrawingBuffer:true});
  if(!gl)return null;
  const program=gl.createProgram();
  for(const [type,source] of [[gl.VERTEX_SHADER,vertexSource],[gl.FRAGMENT_SHADER,fragmentSource]]){
   const shader=gl.createShader(type);
   gl.shaderSource(shader,source);gl.compileShader(shader);
   if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
   gl.attachShader(program,shader);gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  const buffer=gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
  [['position',3,0],['normal',3,3],['colour',3,6],['material',1,9],['uv',2,10]].forEach(([name,size,offset])=>{
   const attribute=gl.getAttribLocation(program,name);
   gl.enableVertexAttribArray(attribute);gl.vertexAttribPointer(attribute,size,gl.FLOAT,false,48,offset*4);
  });
  gl.enable(gl.DEPTH_TEST);
  const uniforms=Object.fromEntries(['camera','projection','spin','eye','foodShadows[0]'].map(key=>[key,gl.getUniformLocation(program,key)]));
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();renderer=null});
  renderer={canvas,gl,uniforms,lastKey:null};
  return renderer;
 }
 function draw(canvas,scene,{angle=0,elevation=41}={}){
  if(!scene.parts.length)return false;
  const engine=webRenderer();
  const image=canvas.getContext('2d');
  if(!engine||!image)return false;
  const {gl,uniforms}=engine,key=JSON.stringify(scene);
  if(engine.canvas.width!==canvas.width)engine.canvas.width=canvas.width;
  if(engine.canvas.height!==canvas.height)engine.canvas.height=canvas.height;
  if(!baked.has(key)){
   if(baked.size>=4)baked.delete(baked.keys().next().value);
   baked.set(key,makeMesh(scene));
  }
  const mesh=baked.get(key);
  if(engine.lastKey!==key){
   gl.bufferData(gl.ARRAY_BUFFER,mesh.vertices,gl.STATIC_DRAW);engine.lastKey=key;
  }
  const a=angle*Math.PI/180,c=Math.cos(a),s=Math.sin(a),pitch=elevation*Math.PI/180;
  const distance=scene.mode==='glass'?6.1:9.12;
  const target=[0,scene.mode==='glass'?.82:.33,0];
  const eye=[0,target[1]+Math.sin(pitch)*distance,Math.cos(pitch)*distance];
  gl.viewport(0,0,canvas.width,canvas.height);
  gl.clearColor(.76,.67,.56,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  gl.uniformMatrix4fv(uniforms.camera,false,camera(eye,target));
  gl.uniformMatrix4fv(uniforms.projection,false,projection(.56,canvas.width/canvas.height));
  gl.uniformMatrix3fv(uniforms.spin,false,[c,0,s,0,1,0,-s,0,c]);
  gl.uniform3fv(uniforms.eye,eye);
  gl.uniform3fv(uniforms['foodShadows[0]'],mesh.shadows);
  gl.drawArrays(gl.TRIANGLES,0,mesh.vertices.length/12);
  image.drawImage(engine.canvas,0,0);
  return true;
 }
 function moveView(canvas,angle,elevation){
  const state=canvasStates.get(canvas);
  if(!state)return;
  cancelAnimationFrame(state.frame);
  const from=state.angle,low=state.elevation,start=performance.now();
  state.targetAngle=angle;state.targetElevation=elevation;
  const step=now=>{
   if(!canvas.isConnected||!canvas.getClientRects().length)return;
   const t=Math.min(1,(now-start)/320),progress=1-(1-t)**3;
   state.angle=from+(angle-from)*progress;
   state.elevation=low+(elevation-low)*progress;
   draw(canvas,state.scene,state);
   if(t<1)state.frame=requestAnimationFrame(step);
  };
  if(matchMedia('(prefers-reduced-motion: reduce)').matches){step(start+320);return}
  state.frame=requestAnimationFrame(step);
 }
 function turn(canvas,direction=1){
  const state=canvasStates.get(canvas);
  if(state)moveView(canvas,state.targetAngle+direction*45,state.targetElevation);
 }
 function view(canvas,above){
  const state=canvasStates.get(canvas);
  if(state)moveView(canvas,state.targetAngle,above?78:41);
 }
 function attach(canvas,scene){
  if(canvasStates.has(canvas))return;
  const state={scene,angle:0,targetAngle:0,elevation:41,targetElevation:41,frame:0};
  canvasStates.set(canvas,state);
  let drag=null;
  canvas.addEventListener('pointerdown',event=>{
   if(drag||!event.isPrimary||event.button!==0)return;
   drag={id:event.pointerId,x:event.clientX,y:event.clientY,angle:state.angle,active:false};
  });
  canvas.addEventListener('pointermove',event=>{
   if(drag?.id!==event.pointerId)return;
   const dx=event.clientX-drag.x,dy=event.clientY-drag.y;
   if(!drag.active){
    if(Math.abs(dx)<5||Math.abs(dx)<=Math.abs(dy))return;
    canvas.setPointerCapture(event.pointerId);drag.active=true;
    state.elevation=state.targetElevation;
   }
   state.targetAngle=drag.angle+dx*240/Math.max(200,canvas.clientWidth);
   cancelAnimationFrame(state.frame);
   state.frame=requestAnimationFrame(()=>{
    state.angle=state.targetAngle;draw(canvas,scene,state);
   });
  });
  const stop=event=>{if(drag?.id===event.pointerId)drag=null};
  for(const type of ['pointerup','pointercancel','lostpointercapture','pointerleave'])canvas.addEventListener(type,stop);
  canvas.addEventListener('keydown',event=>{
   if(event.key!=='ArrowLeft'&&event.key!=='ArrowRight')return;
   event.preventDefault();turn(canvas,event.key==='ArrowLeft'?-1:1);
  });
 }
 globalThis.CookPlate3D={recipeScene,draw,attach,turn,view};
})();
