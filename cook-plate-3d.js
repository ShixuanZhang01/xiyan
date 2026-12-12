/* Recipe meshes and materials, generated locally from the ingredient list. */
(() => {
 const TAU=Math.PI*2;
 const MATERIAL={plain:0,skin:1,flesh:2,roast:3,greens:4,citrus:5,skinPotato:6,ceramic:7,table:8,grain:9,cutPotato:10,liquid:11,glaze:12,crust:13,meat:14,floret:15,pulp:16,prawn:17,porous:18,curd:19,saucedPasta:20};
 const modes=['plate','bowl','salad','pasta','soup','wrap','toast','glass'];
 const cuts=['whole','halved','sliced','diced','shredded','fillet','florets','mixed'];
 const cooking=['raw','roasted','seared','steamed','grilled','simmered','stir-fried'];
 const layouts=['plated','mixed','layered'],placements=['base','mixed','side','topping'];
 const clean=s=>String(s??'').trim().toLowerCase();
 function inferredStyle(title){
  const styles=[['soup',/\b(?:soup|broth|stew)\b/i],['glass',/smoothie|shake/i],['bowl',/bowls?|porridge|fried rice|scrambled eggs|prawns with eggs/i],
   ['wrap',/\b(?:wraps?|tacos?|lettuce cups)\b/i],['toast',/toast|sourdough/i],['salad',/salad/i],['pasta',/pasta|penne|spaghetti|noodles|soba|udon/i]];
  return styles.find(([,pattern])=>pattern.test(title))?.[0]||'plate';
 }
 function inferredCook(steps,title){
  const text=title+' '+steps.join(' ');
  const fry=/stir[- ]?fr(?:y|ied)|toss over heat/i;
  if(fry.test(title))return 'stir-fried';
  if(/scrambled eggs|omelette/i.test(title))return 'seared';
  if(/roast|bake|oven/i.test(title))return 'roasted';
  if(fry.test(text))return 'stir-fried';
  if(/roast|bake|oven/i.test(text))return 'roasted';
  if(/\b(?:steam(?:ed)?|poach\w*)\b/i.test(text))return 'steamed';
  if(/grill|chargrill/i.test(text))return 'grilled';
  if(/pan.fry|sear|brown (?:in|the)|fry the|hot (?:oiled )?pan|cook .{1,26}in (?:the )?oil/i.test(text))return 'seared';
  return /simmer|stew/i.test(text)?'simmered':'raw';
 }
 function recipeScene(dish){
  const title=String(dish.title);
  const plating=dish.plating||{};
  const mode=modes.includes(plating.style)?plating.style:inferredStyle(title);
  const method=cooking.includes(plating.method)?plating.method:inferredCook(dish.steps||[],title);
  const info=new Map((plating.parts||[]).map(part=>[part.index,part]));
  const steps=clean((dish.steps||[]).join(' '));
  const mixed=/scrambl|egg drop|\bstir[- ]?fr(?:y|ied)|fried rice/i.test(title),
   layering=/rice bowls?|over (?:the )?rice|on toast/i.test(title+' '+steps)||(mode==='bowl'&&dish.ingredients.some(x=>!x.optional&&/\b(rice|oats|quinoa)\b(?! (noodles?|paper|vinegar|flour|bran oil))/i.test(x.name)));
  const layout=layering&&!/fried rice/i.test(title)?'layered':mixed?'mixed':
   layouts.includes(plating.layout)?plating.layout:['salad','pasta','soup'].includes(mode)?'mixed':mode==='toast'?'layered':'plated';
  const names=dish.ingredients.filter(part=>!part.optional).map(part=>clean(part.name));
  const glaze=['stir-fried','seared','grilled','roasted'].includes(method)&&names.some(name=>/soy sauce|teriyaki|oyster sauce|miso|gochujang|honey/.test(name));
  const tomatoSauce=names.some(name=>/passata|tomato (?:sauce|purée|paste)|(?:canned|tinned|crushed|diced) tomatoes/.test(name));
  const scrambled=/egg drop|scrambl|fried rice|beat (?:the )?eggs?|omelette/.test(clean(title)+' '+steps);
  const servings=Math.max(1,Math.min(8,Number(dish.servings)||2));
  const omitted=[];
  const parts=dish.ingredients.flatMap(({name,amount,optional},index)=>{
   if(optional)return [];
   const label=clean(name);
   if(/\b(?:stock|broth|oil|vinegar|flour|water|milk|powder|sauce|paste|passata|juice|purée|spice|seasoning|zest|cinnamon|paprika|gochujang|miso|ginger|garlic|chilli flakes|salt|peppercorns?|pesto)\b/.test(label)||/^(?:black |white )?pepper$/.test(label))return [];
   const visual=/\b(?:spring onion|scallion|leek)s?\b/.test(label)?['ring','#699941']:
    /\b(?:onion|shallot)s?\b/.test(label)?['ring',label.includes('red')?'#aa5577':'#f6d890']:
    /\b(?:parsley|coriander|cilantro|chives?|dill|mint|oregano)\b/.test(label)?['herb','#4f8430']:
    /\b(?:chia|pumpkin|sesame|sunflower|hemp) seeds?\b/.test(label)?['seed',label.includes('chia')?'#352a22':'#f1da9a']:
    /\b(?:canned|tinned|crushed|diced) tomatoes\b/.test(label)&&tomatoSauce?['sauce','#bb411c']:
    /\b(?:ground|mince[sd]?)\b/.test(label)&&/chicken|turkey|beef|lamb|pork|veal|kangaroo|duck/.test(label)?['mince',/chicken|turkey/.test(label)?'#cb9567':'#8e4727']:
    /\b(?:scotch|eye) fillet\b/.test(label)?['roast','#a95934']:
    /\b(?:sweet ?corn|corn(?: kernels)?)\b/.test(label)?['corn','#ffbd26']:
    /frozen mixed vegetables/.test(label)?['vegetables','#81ac37']:
    /edamame|green peas/.test(label)?['bean','#86b638']:
    /(?:butter|white|cannellini) beans/.test(label)?['bean','#dcc28b']:
    /chickpeas?/.test(label)?['bean','#dfaa55']:
    /cabbage|wombok/.test(label)?['leaf',/red|purple/.test(label)?'#812c58':'#a3bd53']:
    /\b(?:gnocchi|scallops?)\b/.test(label)?['medallion','#e9c48a']:
    /\b(?:calamari|squid)\b/.test(label)?['ring','#f6e0c9']:
    /\b(?:eggs?|omelette)\b/.test(label)&&!/noodle|pasta/.test(label)?[scrambled?'scramble':'egg','#ffba23']:
    /(?:jasmine|basmati|white|sushi|arborio) rice\b|^rice$/.test(label)?['grain','#fff5df']:
    /soba/.test(label)?['noodles','#b08861']:
    /(?:rice noodles|vermicelli|udon)/.test(label)?['noodles','#ffebc5']:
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
    /\bavocados?\b/.test(label)?['avocado','#bed659']:
    /\b(?:eggplants?|zucchinis?|cucumbers?|tomato(?:es)?)\b/.test(label)?['slice',/tomato/.test(label)?'#d63c1a':label.includes('eggplant')?'#593f52':'#7fa356']:
    /\b(?:choy sum|bok choy)\b/.test(label)?['leaf','#46863e']:
    /\b(?:toast|sourdough|bread|pita|naan|wraps?|tortillas?|flatbread)\b/.test(label)?['bread','#d7a361']:
    CookVisuals.ingredientForm(name);
   if(!visual){
    if(!/\b(?:oil|salt|pepper|vinegar|water|sauce|stock|ginger|garlic|spice|paprika|paste|cinnamon|seasoning)\b/.test(label))omitted.push(name);
    return [];
   }
   const [shape,color]=visual;
   if(shape==='bread'&&mode!=='toast'&&mode!=='wrap'&&!/bread|toast|pita|sandwich/i.test(title)){omitted.push(name);return []}
   const {cut,placement}=info.get(index)||{};
   const band=['seed','herb','ring'].includes(shape)?'topping':
    layout==='layered'&&['grain','bread'].includes(shape)?'base':
    shape==='wedge'?'side':mixed?'mixed':
    placements.includes(placement)?placement:layout==='mixed'?'mixed':layout==='layered'?'topping':'side';
   const suggested=shape==='chicken'&&/slic\w* (?:the )?chicken/.test(steps)?'sliced':
    shape==='carrot'&&/(?:grat|shred)\w* (?:the )?carrot/.test(steps)?'shredded':
    shape==='egg'&&/(?:boil\w* (?:the )?egg|boiled egg)/.test(steps+' '+clean(title))?'halved':'';
   return [{name,shape,color,cut:cuts.includes(cut)?cut:suggested,placement:band,amount:String(amount||'')}];
  });
  const substantial=parts.some(p=>!['seed','herb','ring','wedge'].includes(p.shape));
  const gratedGinger=dish.ingredients.some(x=>!x.optional&&/\bginger\b/i.test(x.name)&&/grat|shred|minc/i.test(x.amount+' '+steps));
  return {title,mode,method,layout,glaze,tomatoSauce,gratedGinger,servings,parts:substantial?parts:[],omitted};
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
 // Share vertices within a patch. Each batch fits WebGL 1's 16-bit indices,
 // including on older phones without the 32-bit index extension.
 class Mesh {
  data=new Float32Array(12*16384);
  elements=new Uint16Array(6*16384);
  batches=[];
  count=0;
  cursor=0;
  patch(points,triangles){
   const last=this.batches.at(-1);
   if(!last||this.count-last.start+points>65535)this.batches.push({start:this.count,offset:this.cursor,size:0});
   if((this.count+points)*12>this.data.length){
    const grown=new Float32Array(this.data.length*2);grown.set(this.data);this.data=grown;
   }
   if(this.cursor+triangles*3>this.elements.length){
    const grown=new Uint16Array(this.elements.length*2);grown.set(this.elements);this.elements=grown;
   }
   const batch=this.batches.at(-1);
   batch.size+=triangles*3;
   return this.count-batch.start;
  }
  finish(){
   return {vertices:this.data.slice(0,this.count*12),indices:this.elements.slice(0,this.cursor),batches:this.batches};
  }
 }
 function surface(vertices,shape,columns,rows,color,material,reverse=false){
  if(vertices.mini&&columns<70){columns=Math.max(5,Math.ceil(columns*.6));rows=Math.max(4,Math.ceil(rows*.6))}
  const start=vertices.patch((columns+1)*(rows+1),2*columns*rows);
  for(let row=0;row<=rows;row++){
   const v=row/rows;
   for(let col=0;col<=columns;col++){
    const u=col/columns,p=shape(u,v),epsilon=.0009;
    const t=Math.max(.001,Math.min(.999,v));
    const tangent=sub(shape(u+epsilon,t),shape(u-epsilon,t));
    const bitangent=sub(shape(u,Math.min(.999999,v+epsilon)),shape(u,Math.max(.000001,v-epsilon)));
    const normal=unit(reverse?cross(bitangent,tangent):cross(tangent,bitangent));
    const m=typeof material==='function'?material(u,v):material;
    const c=typeof color==='function'?color(u,v):color;
    const i=vertices.count++*12,out=vertices.data;
    out.set(p,i);out.set(normal,i+3);out.set(c,i+6);out[i+9]=m;out[i+10]=u;out[i+11]=v;
   }
  }
  for(let row=0;row<rows;row++)for(let col=0;col<columns;col++){
   const a=start+(columns+1)*row+col,b=a+columns+1;
   vertices.elements.set([a,b,a+1,a+1,b,b+1],vertices.cursor);vertices.cursor+=6;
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
   const a=u*TAU,w=m===MATERIAL.ceramic?Math.min(1,y*2.4)*(.021*Math.cos(12*a)+.009*Math.sin(7*a)+.011*Math.sin(3*a)):0;
   return [(r+w)*Math.cos(a),y+w*.47,(r+w)*Math.sin(a)];
  },m===MATERIAL.ceramic?168:72,outline.length-1,c,m,true);
 }
 const softEdge=(x,p)=>Math.sign(x)*Math.abs(x)**p;
 const blend=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
 // Keep material seams on mesh edges. Interpolating material numbers across
 // a single triangle otherwise produces coloured bands as the plate turns.
 function fillet(vertices,x,y,z,turn,part,method){
  const salmon=/salmon|ocean trout/i.test(part.name),tuna=/tuna/i.test(part.name);
  const flesh=rgb(salmon?'#f59462':tuna?'#d48070':'#f6e3c4'),skin=rgb(salmon?'#67503b':'#736353');
  const crust=!['raw','steamed','simmered'].includes(method);
  const filletPoint=transform(x,y,z,turn,(u,v)=>{
   const a=TAU*u,tip=Math.max(0,Math.sin(Math.PI*v))**.21;
   const across=softEdge(Math.sin(a),.58),height=softEdge(Math.cos(a),.6);
   const flake=.017*Math.cos(TAU*(v*12-.4*Math.abs(across)))+.008*Math.sin(52*v+a*7);
   const width=(.795-.411*v+.036*Math.sin(14*v)+.011*Math.sin(77*v))*tip;
   const depth=(.34-.15*v+.024*Math.sin(10*v+across*2)+flake)*tip;
   return [(v-.5)*2.35+.1*across,.245-.082*v+height*(height<0?.173*tip:depth)+.047*across*tip,
    across*width+.09*Math.sin(v*6)+flake*tip];
  });
  const band=(start,span,w,color,material)=>surface(vertices,(u,v)=>filletPoint(start+span*u,v),w,48,color,material);
  if(crust){
   band(-.16,.32,12,rgb(salmon?'#ec8b41':'#e1a85a'),MATERIAL.crust);
   band(.16,.18,7,flesh,MATERIAL.flesh);
   band(.34,.32,10,skin,MATERIAL.skin);
   band(.66,.18,7,flesh,MATERIAL.flesh);
  }else band(0,1,36,flesh,MATERIAL.flesh);
 }
 function meat(vertices,x,y,z,turn,c,s,beef=false,glaze=false,diced=false,method='seared',bed=null){
  const browned=!['steamed','simmered'].includes(method),phase=turn*3.17;
  const cut=rgb(beef?'#ae6b55':'#f4d9ae');
  const crust=blend(rgb(beef?'#7f3b21':glaze?'#b95b21':'#d58031'),c,.27);
  const inside=glaze?blend(cut,crust,.35):cut;
  // Follow the slope of the grain bed along the full length of each slice.
  const slope=bed?(bed(x+.35*Math.cos(turn),z+.35*Math.sin(turn))-bed(x-.35*Math.cos(turn),z-.35*Math.sin(turn)))/.7:0;
  const point=transform(x,y,z,turn,(u,v)=>{
   const a=TAU*u,tip=Math.max(0,Math.sin(Math.PI*v))**(diced?.16:.31);
   const edge=1+.085*Math.sin(phase+v*12+a*2)+.048*Math.cos(v*24-a*3)+.03*Math.sin(v*52+a*3+phase);
   const side=softEdge(Math.sin(a),.51),top=softEdge(Math.cos(a),.59);
   const h=(diced?.14:.134)*top*edge*tip,w=(diced?.18:bed?.17:.133)*side*edge*tip;
   const length=(v-.5)*(diced?.38:bed?.75:.86);
   const tilt=.92*Math.sin(phase)+.36*Math.cos(3*v+phase);
   return [s*(length+.033*side*tip),
    s*((diced?.145:.133)+h*Math.cos(tilt)-w*Math.sin(tilt)+.018*Math.sin(phase+7*v)+slope*length),
    s*(w*Math.cos(tilt)+h*Math.sin(tilt)+.077*Math.sin(phase+5*v))];
  });
  const rows=diced?10:18;
  if(!browned){surface(vertices,point,16,rows,inside,MATERIAL.meat);return}
  surface(vertices,(u,v)=>point(.36*u-.18,v),7,rows,crust,MATERIAL.crust);
  surface(vertices,(u,v)=>point(.64*u+.18,v),11,rows,(u,v)=>{
   const edge=Math.max(Math.abs(2*u-1),Math.abs(2*v-1));
   return blend(inside,crust,Math.min(1,edge**6+.48*Math.sin(Math.PI*u)**6));
  },MATERIAL.meat);
 }
 function egg(vertices,x,y,z,turn,s,boiled=false){
  const white=rgb('#faf1dc'),yolk=rgb(boiled?'#f7a025':'#ffad11');
  if(boiled){
   surface(vertices,transform(x,y,z,turn,(u,v)=>{
    const a=TAU*u,p=v*Math.PI*.5,r=Math.cos(p);
    return [.38*s*r*Math.cos(a),.26*s*(1-Math.sin(p)),.267*s*r*Math.sin(a)*(1+.135*Math.cos(a)*r)];
   }),24,7,white,MATERIAL.plain);
   surface(vertices,transform(x,y,z,turn,(u,v)=>{
    const a=TAU*u;
    return [.38*s*v*Math.cos(a),.26*s,.267*s*v*Math.sin(a)*(1+.135*Math.cos(a)*v)];
   }),24,3,white,MATERIAL.plain);
   ellipsoid(vertices,x+.049*s*Math.cos(turn),y+.262*s,z+.049*s*Math.sin(turn),.182*s,.022*s,.162*s,turn,yolk,MATERIAL.pulp,18,.02);
  }else{
   const lace=rgb('#d69c53');
   surface(vertices,transform(x,y,z,turn,(u,v)=>{
    const a=TAU*u,p=v*Math.PI,r=Math.sin(p)**.67;
    const edge=1+.08*Math.cos(3*a)+.083*Math.sin(5*a+turn)+.035*Math.sin(12*a)+.019*Math.sin(19*a+turn);
    return [.607*s*r*edge*Math.cos(a),s*(.037+.035*Math.cos(p)+r**4*(.009*Math.sin(13*a)+.006*Math.sin(19*a))),.52*s*r*edge*Math.sin(a)];
   }),48,10,(_,v)=>blend(white,lace,Math.sin(v*Math.PI)**48),MATERIAL.plain);
   surface(vertices,transform(x,y,z,turn,(u,v)=>{
    const a=TAU*u,p=v*Math.PI;
    return [s*(.067+.237*Math.sin(p)*Math.cos(a)),s*(.067+.15*Math.max(-.3,Math.cos(p))),s*.221*Math.sin(p)*Math.sin(a)];
   }),24,12,yolk,MATERIAL.pulp);
  }
 }
 function vegetableSlice(vertices,x,y,z,turn,c,s,tomato=false){
  const aubergine=!tomato&&c[1]<c[0]&&c[1]<c[2];
  const skin=blend(c,rgb(tomato?'#dd3516':aubergine?'#48243c':'#316621'),.67);
  const flesh=rgb(tomato?'#fd6340':aubergine?'#e7c383':'#d5df92'),pulp=rgb(tomato?'#c82f18':aubergine?'#b98a50':'#b8ce76');
  const seed=rgb(tomato?'#ffd275':'#f5f0c3');
  const h=tomato?.205:.088,tilt=.047*Math.sin(turn*2.33);
  const slice=(a,r,b)=>[s*.226*r*Math.cos(a),s*(b+tilt*r*Math.sin(a)),s*.205*r*Math.sin(a)];
  const rim=a=>1+.037*Math.sin(3*a+turn)+.02*Math.cos(6*a);
  surface(vertices,transform(x,y,z,turn,(u,v)=>{
   const a=u*TAU,p=v*Math.PI*.5;
   return slice(a,rim(a)*(tomato?Math.cos(p):1-v**12),h*(1-Math.sin(p)));
  }),18,6,skin,MATERIAL.pulp);
  const lobes=tomato?2:3;
  surface(vertices,transform(x,y,z,turn,(u,v)=>slice(u*TAU,v*rim(u*TAU),h)),24,7,(u,v)=>{
   if(v>.86)return skin;
   return blend(flesh,pulp,Math.sin(u*lobes*Math.PI)**2*Math.sin(v*Math.PI)**2);
  },MATERIAL.pulp);
  for(let i=0;i<6;i++){
   const a=TAU*(i+.5)/6;
   const [dx,dy,dz]=slice(a,.53+.08*Math.cos(i*5),h+.003);
   const [sx,sz]=rotate(dx,dz,turn);
   surface(vertices,transform(x+sx,y+dy,z+sz,turn+a,(u,v)=>{
    const t=u*TAU,r=Math.sin(v*Math.PI);
    return [.026*s*r*Math.cos(t),.009*s*Math.cos(v*Math.PI),.013*s*r*Math.sin(t)];
   }),5,3,seed,MATERIAL.pulp);
  }
 }
 // Tomato wedges collapse in broth. Vary the exposed edge, with a thin
 // red skin around the softer flesh instead of flat salad slices.
 function simmeredTomato(mesh,x,z,turn,s){
  const skin=rgb('#bf2309'),core=rgb('#ff9b3a'),red=rgb('#fa4114');
  surface(mesh,transform(x,.565,z,turn,(u,v)=>{
   const a=TAU*u,r=Math.sin(Math.PI*v)**.56;
   const fold=.023*Math.sin(v*11+turn)+.014*Math.sin(a*3+v*23);
   return [s*((v-.5)*.59+.035*r*Math.cos(a)),
    s*(r*(.094*Math.cos(a)+.051*Math.sin(a))+(v-.5)*.098*Math.cos(turn)+fold),
    s*(r*(.151*Math.sin(a)+.124)+fold)];
  }),15,14,(u,v)=>blend(blend(red,core,.48*Math.cos(v*13+u*6)**8),skin,.85*Math.max(0,Math.sin(u*TAU))**4),MATERIAL.pulp);
 }
 function curd(vertices,x,y,z,turn,s){
  const gold=rgb('#f9b61d'),cream=rgb('#fff2ad'),phase=turn*3.41;
  // Overlap the soft folds so the egg has rounded, silky edges from any angle.
  for(let fold=0;fold<3;fold++){
   const shift=phase+fold*2.38,offset=[-.053,.055,-.008][fold];
   surface(vertices,transform(x,y,z,turn,(u,v)=>{
    const a=u*TAU,tip=Math.max(0,Math.sin(Math.PI*v))**.42;
    const across=Math.sin(a),wave=Math.sin(8*v+shift+across*.8);
    const curl=.024*across*Math.sin(5*v+shift)+.014*wave;
    const width=(.103+.014*Math.cos(12*v+shift))*tip;
    return [s*((v-.5)*(.38-.026*fold)+.021*across*tip),
     s*(.066+fold*.048+tip*(.047*Math.cos(a)+curl)),
     s*.87*(offset+width*across+.024*Math.sin(6*v+phase)+.009*wave)];
   }),12,10,(u,v)=>{
    const streak=.5+.5*Math.cos(2*TAU*u+.72*Math.sin(8*v+shift));
    return blend(gold,cream,.09+.075*fold+.52*streak**4);
   },MATERIAL.pulp);
  }
 }
 function avocado(vertices,x,y,z,turn,c,s){
  const core=rgb('#e7e980'),outer=blend(c,rgb('#35812f'),.73);
  surface(vertices,transform(x,y,z,turn,(u,v)=>{
   const a=u*TAU,t=2*v-1,tip=Math.max(0,1-t*t);
   const edge=.24*tip**.6*(1+.18*t);
   const pit=.112*Math.max(0,1-((t-.11)/.54)**2)**.61;
   const across=pit+(edge-pit)*(.5+.5*softEdge(Math.cos(a),.48))-.116;
   return [.43*s*t,s*(.083+.078*softEdge(Math.sin(a),.55)*tip**.32+across*.25),s*across];
  }),14,20,(u,v)=>blend(core,outer,.87*(.5+.5*Math.cos(TAU*u))**3+.13*(2*v-1)**2),MATERIAL.plain,true);
 }
 function broccoli(vertices,x,y,z,turn,c,s){
  const cauliflower=c[0]>.61,stalk=rgb(cauliflower?'#ebe2bc':'#95bd4c');
  const stem=blend(stalk,c,.32);
  surface(vertices,transform(x,y,z,turn,(u,v)=>{
   const a=TAU*u,r=.058+.064*(1-v)**3+.009*Math.sin(a*4);
   return [s*(r*Math.cos(a)-.12*v),s*.278*(1-v),s*r*Math.sin(a)];
  }),10,5,stem,MATERIAL.greens);
  for(let i=0;i<8;i++){
   const a=turn+i*TAU/7,r=i===7?0:.132+.016*Math.sin(i*5+turn);
   const dx=s*r*Math.cos(a),dz=s*r*Math.sin(a);
   const h=s*(i===7?.296:.216+.042*Math.cos(i*5+turn));
   if(i!==7){
    surface(vertices,(u,v)=>{
     const t=u*TAU,b=s*(.048-.017*v);
     return [x+b*Math.cos(t)+dx*(1-v),y+h-.128*s*v,z+b*Math.sin(t)+dz*(1-v)];
    },6,2,stem,MATERIAL.greens);
   }
   const size=s*(i===7?.126:.111+.014*Math.cos(i+turn));
   ellipsoid(vertices,x+dx,y+h,z+dz,size,size*.9,size*.93,a,blend(c,stalk,.09+.078*Math.sin(a*3)),MATERIAL.floret,8,.17);
  }
 }
 function prawn(vertices,x,y,z,turn,c,s){
  const flesh=blend(c,rgb('#ffd1a5'),.65);
  const tail=rgb('#ed6c35'),end=2.39;
  surface(vertices,transform(x,y,z,turn,(u,v)=>{
   const a=TAU*u,t=end-(5.1+.34*Math.sin(turn*3))*(1-v);
   const ridge=.98+.061*Math.cos(v*TAU*7)+.041*Math.cos(5*a+17*v)+.021*Math.cos(a*3-37*v);
   const width=.141*ridge*(1-.67*v**1.5)*Math.max(0,Math.sin(Math.PI*v))**.22;
   const r=.185+width*Math.cos(a)+.024*Math.sin(turn*4+v*7.);
   return [s*r*Math.sin(t),s*(.109-.057*v**2+width*Math.sin(a)+.031*Math.sin(turn*5+v*8)),s*(r*Math.cos(t)-.052)];
  }),12,35,flesh,MATERIAL.prawn,true);
  for(const side of [-1,1]){
   const [dx,dz]=rotate(s*(.191*Math.sin(end)+.06*Math.cos(end+side*.55)),
    s*(.191*Math.cos(end)-.052-.06*Math.sin(end+side*.55)),turn);
   ellipsoid(vertices,x+dx,y+.048*s,z+dz,.094*s,.02*s,.046*s,turn-end-side*.55,tail,MATERIAL.pulp,8);
  }
 }
 function potato(vertices,x,y,z,size,turn,color,cut=true){
  const flesh=rgb(clean(color).startsWith('#d6')?'#eb973d':'#f1c474'),skin=rgb(color);
  const face=transform(x,y,z,turn,(u,v)=>{
   const a=u*TAU,p=v*Math.PI,warp=1+.085*Math.sin(3*a+turn)+.048*Math.sin(5*a+3*p);
   const r=warp*Math.sin(p),tilt=.21*Math.sin(turn*3.17);
   const top=cut?Math.min(Math.cos(p),.33)+Math.max(0,Math.cos(p)-.33)*.08:Math.cos(p);
   return [size*r*Math.cos(a),size*(.68*(.94+top)+tilt*r*Math.sin(a)),size*.8*r*Math.sin(a)];
  });
  const seam=cut?.395:0;
  if(cut)surface(vertices,(u,v)=>face(u,seam*v),18,7,flesh,MATERIAL.cutPotato);
  surface(vertices,(u,v)=>face(u,seam+(1-seam)*v),18,cut?10:17,skin,MATERIAL.skinPotato);
 }
 function noodle(vertices,x,y,z,turn,c,thick){
  surface(vertices,transform(x,y,z,turn,(u,v)=>{
   const winding=(v+.24)*TAU*(1.4+.22*Math.sin(turn)),a=u*TAU;
   const r=.105+v*.43+.063*Math.sin(3*winding+turn)+Math.cos(a)*thick;
   return [Math.cos(winding)*r,.09+.16*(1-v)+.049*Math.sin(winding*2)+Math.sin(a)*thick,.82*Math.sin(winding)*r];
  }),7,36,c,MATERIAL.plain);
 }
 function penne(vertices,x,y,z,turn,c,size,sauce){
  // The cut rims and dark inner tube share the same slanted plane.
  const tube=[[-.218,.053,.56],[-.221,.06,.93],[-.221,.078,1.12],[-.207,.086,1],[-.1,.087,1],
   [0,.087,1],[.1,.087,1],[.207,.086,1],[.221,.078,1.12],[.221,.06,.93],[.218,.053,.56],[0,.052,.29],[-.218,.053,.56]];
  surface(vertices,transform(x,y,z,turn,(u,v)=>{
   const a=u*TAU,k=v*(tube.length-1),i=Math.min(Math.floor(k),tube.length-2),f=k-i;
   const length=tube[i][0]*(1-f)+tube[i+1][0]*f;
   const wall=tube[i][1]*(1-f)+tube[i+1][1]*f+.003*Math.cos(a*10);
   return [size*(length+Math.cos(a)*.047),size*(.106+wall*Math.sin(a)+length*.19*Math.sin(turn*3)),size*(wall*Math.cos(a)+length*length*.25)];
  }),18,tube.length-1,(_,v)=>c.map(value=>value*tube[Math.round(v*(tube.length-1))][2]),sauce?MATERIAL.saucedPasta:MATERIAL.plain,true);
 }
 function carrot(vertices,x,y,z,turn,c,size,shredded){
  const core=blend(c,rgb('#ffae43'),.54);
  surface(vertices,transform(x,y,z,turn,(u,v)=>{
   const a=u*TAU,p=v*Math.PI,r=Math.sin(p)**.4,edge=1+.075*Math.sin(a*5);
   return [Math.cos(a)*r*edge*size*(shredded?.28:.16),size*(.051+Math.cos(p)*(shredded?.035:.05)+r*.024*Math.sin(a+turn)),Math.sin(a)*r*edge*size*(shredded?.053:.13)];
  }),12,10,(_,v)=>!shredded&&v<.155?core:c,MATERIAL.pulp);
 }
 function mushroom(vertices,x,y,z,a,c,size){
  const inside=blend(c,rgb('#f2d3a4'),.67),gill=rgb('#62331c');
  const slice=(cx,cz,rx,rz,h,color,material)=>{
   surface(vertices,transform(x,y,z,a,(u,v)=>{
    const t=TAU*u,p=Math.PI*v,r=Math.sin(p)**.48;
    const dx=cx+rx*r*Math.cos(t),dz=cz+rz*r*Math.sin(t);
    return [size*dx,size*(.052+softEdge(Math.cos(p),.5)*h+dx*.15*Math.sin(3*a)),size*dz];
   }),14,8,color,material);
  };
  slice(0,-.071,.224,.129,.05,(_,v)=>blend(inside,c,Math.sin(v*Math.PI)**5),MATERIAL.roast);
  for(const side of [-1,1])slice(.126*side,.009,.077,.048,.055,gill,MATERIAL.plain);
  slice(0,.092,.067,.117,.059,inside,MATERIAL.plain);
 }
 function pepper(vertices,x,y,z,turn,c,size){
  surface(vertices,transform(x,y,z,turn,(u,v)=>{
   const a=(v-.5)*2.45,p=TAU*u,taper=Math.max(0,Math.sin(Math.PI*v))**.11;
   const r=.25+.052*softEdge(Math.cos(p),.55)*taper;
   return [r*Math.sin(a)*size,(.073+.044*softEdge(Math.sin(p),.63)*taper+.027*Math.sin(3*a+turn))*size,(r*Math.cos(a)-.13)*size];
  }),10,15,(u)=>blend(c,rgb('#ffdb7a'),.18*(1-Math.cos(TAU*u))),MATERIAL.pulp,true);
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
  const phase=turn*2.37,vein=blend(c,rgb('#c2d67c'),.44);
  const rib=(a,v)=>Math.cos(32*v-3*Math.abs(a))**8;
  surface(vertices,transform(x,y,z,turn,(u,v)=>{
   const a=(u-.5)*2,w=Math.max(0,Math.sin(Math.PI*v))**.72;
   const curl=.087*Math.sin(phase+4*v)*a+.062*a*a+.043*a*a*Math.sin(phase+21*v);
   const mid=.012+w*(.128+.057*Math.sin(6*v+phase));
   const width=w*(.307-.082*v+.028*Math.cos(phase+32*v));
   return [(v-.5)*size,size*(mid+w*(curl+.014*rib(a,v))),size*(a*width+.048*Math.sin(phase+v*5))];
  }),12,20,(u,v)=>blend(c,vein,u===.5?.82:.26*rib(2*u-1,v)),MATERIAL.greens);
 }
 function roundedCube(vertices,x,y,z,size,turn,c,material=MATERIAL.roast){
  const pow=(v)=>Math.sign(v)*Math.pow(Math.abs(v),.46);
  surface(vertices,transform(x,y,z,turn,(u,v)=>{
   const a=u*TAU,p=v*Math.PI,r=pow(Math.sin(p));
   return [pow(Math.cos(a))*r*size,.62*size*(1+pow(Math.cos(p))),pow(Math.sin(a))*r*size];
  }),16,12,c,material);
 }
 function wedge(vertices,x,y,z,turn,c){
  const pulp=rgb(c[1]>c[0]?'#c3d560':'#ffdb48'),pith=rgb('#fff1bf');
  const rind=(u,v,r)=>{
   const a=(u-.5)*Math.PI,angle=v*1.17;
   return [.482*r*Math.sin(a),.009+.408*r*Math.cos(a)*Math.sin(angle),.415*r*Math.cos(a)*Math.cos(angle)-.197];
  };
  surface(vertices,transform(x,y,z,turn,(u,v)=>rind(u,v,1)),32,9,c,MATERIAL.citrus);
  for(const side of [0,1]){
   surface(vertices,transform(x,y,z,turn,(u,v)=>rind(u,side,v)),40,11,
    (u,v)=>v>.96?c:v>.86||v<.095?pith:blend(pulp,pith,.52*Math.cos(u*Math.PI*8)**12),MATERIAL.pulp,side===1);
  }
 }
 // A continuous mound under a tightly packed surface of individual grains.
 // Toppings use the very same height function, including at the shoulders.
 function riceBed(mesh,x,z,width,depth,h,c,rnd,part,base){
  const round=/couscous|quinoa|millet/i.test(part.name);
  const hill=(dx,dz)=>Math.max(0,1-((dx+.074*Math.sin(4*dz))/width)**2-((dz+.075*Math.sin(6*dx))/depth)**2)**.84;
  const top=(px,pz)=>base+h*hill(px-x,pz-z)+.028*Math.sin(12*px+4*pz)*Math.sin(pz*14)+.009*Math.cos(32*pz-13*px);
  surface(mesh,(u,v)=>{
   const dx=width*v*Math.cos(TAU*u),dz=depth*v*Math.sin(TAU*u);
   return [x+dx,top(x+dx,z+dz)-.073,z+dz];
  },48,16,c.map(a=>a*.94),MATERIAL.grain);
  const count=Math.round(width*depth*(round?629:586));
  for(let i=0;i<count;i++){
   const angle=2.399963*i,r=Math.sqrt((i+rnd())/count)*(1+.033*Math.cos(7*angle)+.036*Math.sin(5*angle))*(1+.055*rnd());
   const px=x+width*r*Math.cos(angle)+(rnd()-.5)*.06,pz=z+depth*r*Math.sin(angle)+(rnd()-.5)*.06;
   const py=top(px,pz)+rnd()*.064-.018;
   const s=.81+rnd()*.34,l=round?.047:.066,w=round?.043:.033;
   const shade=.84+rnd()*.22;
   ellipsoid(mesh,px,py,pz,l*s,.031*s,w*s,rnd()*TAU,c.map(k=>k*shade),MATERIAL.grain,6,.065);
  }
  return top;
 }
 function breadBase(mesh,x,z,a,lettuce,wrap){
  const edge=rgb(lettuce?'#4a7d25':wrap?'#bc7938':'#90451e'),crumb=rgb(lettuce?'#b5da60':'#edc07b');
  surface(mesh,transform(x,.18,z,a,(u,v)=>{
   const t=TAU*u,p=Math.PI*v,r=Math.sin(p)**.46;
   const X=.77*r*softEdge(Math.cos(t),.68),Z=1.29*r*softEdge(Math.sin(t),.69);
   const fold=wrap?.75*(X/.77)**4:0;
   return [X*(wrap?1-.18*fold:1),.071+.068*Math.cos(p)+fold*(1+.09*Math.cos(t*16)),Z];
  }),40,22,(_,v)=>blend(crumb,edge,(Math.sin(v*Math.PI)**(wrap?6:18))*.96),lettuce?MATERIAL.greens:MATERIAL.porous);
 }
 function ring(mesh,x,y,z,a,size,c){
  surface(mesh,transform(x,y,z,a,(u,v)=>{
   const r=size*(.076+.014*Math.cos(u*TAU)),t=TAU*v;
   return [r*Math.cos(t),size*(.048+.029*Math.sin(u*TAU)+.028*Math.sin(t)),r*Math.sin(t)];
  }),7,14,c,MATERIAL.pulp);
 }
 function portion(part,servings){
  const match=part.amount.match(/(?:(\d+)\s*(?:x|×)\s*)?(\d+(?:\.\d+)?)\s*(kg|g)\b/i);
  if(!match)return 1;
  const grams=(Number(match[1])||1)*Number(match[2])*(match[3].toLowerCase()==='kg'?1000:1)/servings;
  return Math.min(1.36,Math.max(.48,.48+grams/175));
 }
 function itemType(part){
  if(['seed','herb','ring'].includes(part.shape))return 'finish';
  if(part.shape==='wedge')return 'citrus';
  if(['grain','bread','noodles','pasta'].includes(part.shape)||part.placement==='base')return 'base';
  return 'main';
 }
 // Curds cook as a folded sheet. Shorter wisps sit in broth for egg drop soup.
 function folds(mesh,rnd,soup){
  const golden=rgb('#ffa70c'),cream=rgb('#ffef9e');
  if(!soup)surface(mesh,(u,v)=>{
   const a=u*TAU,r=1.60*v*(1+.041*Math.sin(9*a)+.042*Math.cos(a*6));
   const x=r*Math.cos(a),z=r*Math.sin(a);
   return [x,.348+.39*Math.sqrt(1-v*v)+.073*Math.sin(x*10+z*4)*Math.cos(z*8)+.035*Math.sin(x*28-z*21),z];
  },70,30,golden,MATERIAL.curd);
  const pieces=soup?87:95;
  for(let i=0;i<pieces;i++){
   const a=2.399963*i+rnd()*.39,r=Math.sqrt((i+rnd())/pieces),l=(soup?1.5:1.405)*r;
   const x=l*Math.cos(a),z=l*Math.sin(a),dir=rnd()*TAU;
   const y=soup?.575+(rnd()-.5)*.036:.445+.365*Math.sqrt(1-r*r)+(rnd()-.5)*.122;
   const length=(.36+rnd()*.47)*(soup?.94:1),width=(.15+rnd()*.27)*(soup?.53:1),level=soup?.48:1;
   const phase=rnd()*TAU,tone=rnd()*.29;
   surface(mesh,transform(x,y,z,dir,(u,v)=>{
    const theta=TAU*u,across=Math.cos(theta),edge=Math.sin(Math.PI*v)**.51;
    const roll=Math.sin(theta)*edge,fold=Math.sin(phase+v*11+across*2),twist=Math.sin(phase*2+v*5);
    return [(v-.5)*length+.045*fold,level*(.061*roll+.068*twist+.032*fold+.071*edge*across*twist+.014*Math.sin(26*v+9*across)),
     width*edge*across*.5+.087*fold+.035*twist];
   }),9,18,(u,v)=>blend(golden,cream,tone+.56*Math.abs(Math.cos(TAU*u+v*3+phase))**7),MATERIAL.curd);
  }
 }
 // Sauce clings to the food geometry. Use a coarse height field for the
 // finishing layer so it follows the tops of individual pieces.
 function surfaceHeights(mesh){
  const top=new Float32Array(80*80);
  const grid=(x,z)=>Math.floor(x*20+40)+80*Math.floor(z*20+40);
  for(let j=0;j<mesh.count*12;j+=12){
   const at=grid(mesh.data[j],mesh.data[j+2]);
   if(mesh.data[j+9]!==MATERIAL.ceramic)top[at]=Math.max(top[at],mesh.data[j+1]);
  }
  return (x,z)=>{const k=grid(x,z);return Math.max(top[k],top[k-1],top[k+1],top[k-80],top[k+80])};
 }
 function crushedTomatoes(mesh,rnd){
  const onTop=surfaceHeights(mesh);
  for(let i=0;i<134;i++){
   const a=rnd()*TAU,r=Math.sqrt(rnd())*1.55,x=r*Math.cos(a),z=r*Math.sin(a);
   const y=onTop(x,z);
   if(y<.23)continue;
   const s=.04+.125*rnd()**2;
   ellipsoid(mesh,x,y-.026,z,s,.039,s*.76,a,blend(rgb('#99210a'),rgb('#ef5413'),rnd()),MATERIAL.pulp,8,.27);
  }
 }
 function makeMesh(scene,mini=false){
  const mesh=new Mesh(),{mode,layout,glaze,method}=scene;
  mesh.mini=mini;
  const bowl=['bowl','salad','soup','pasta'].includes(mode),soup=mode==='soup',wrap=mode==='wrap';
  const porcelain=rgb(bowl?'#efe2c9':'#e7e2d6');
  surface(mesh,(u,v)=>[(u-.5)*36,bowl?-.137:-.004,(v-.5)*36],1,1,rgb('#c5b29c'),MATERIAL.table,true);
  if(mode==='glass'){
   const color=rgb(scene.parts.find(x=>['fruit','bean','slice'].includes(x.shape))?.color||'#eaaa52');
   lathe(mesh,[[0,.01],[.58,.01],[.69,.08],[.83,1.8],[.82,1.82],[.8,1.82],[.78,1.68],[0,1.68]],blend(color,rgb('#faeace'),.23),MATERIAL.liquid);
   lathe(mesh,[[0,1.67],[.79,1.67],[.79,1.7],[0,1.71]],blend(color,rgb('#fdf6e4'),.31),MATERIAL.pulp);
   const rnd=rng(scene.title);
   for(let i=0;i<105;i++){
    const a=rnd()*TAU,r=Math.sqrt(rnd())*.76,s=.01+rnd()**3*.045;
    ellipsoid(mesh,r*Math.cos(a),1.71,r*Math.sin(a),s,s*.43,s,a,rgb('#fff5dc'),MATERIAL.liquid,6);
   }
   return mesh.finish();
  }
  const profile=bowl?[[0,-.131],[1.03,-.131],[1.24,-.066],[1.54,.074],[1.78,.28],[1.99,.607],[2.046,.818],[2.041,.852],[2.014,.87],[1.987,.867],[1.967,.837],[1.87,.59],[1.75,.39],[1.57,.26],[1.34,.18],[1,.155],[0,.155]]:
   [[0,.01],[1.51,.01],[1.68,.05],[1.97,.086],[2.31,.19],[2.451,.32],[2.465,.381],[2.45,.411],[2.403,.408],[2.34,.34],[2.16,.229],[1.96,.164],[1.65,.15],[0,.15]];
  lathe(mesh,profile,porcelain,MATERIAL.ceramic);
  const sauce=scene.tomatoSauce;
  if(soup||sauce){
   const level=soup?.585:.207,r=soup?1.87:bowl?1.54:1.7;
   lathe(mesh,[[0,.16],[r-.22,.16],[r,level],[r*.7,level],[0,level]],rgb(sauce||/tomato/i.test(scene.title)?'#da5914':'#c27828'),MATERIAL.liquid);
  }
  const parts=scene.parts;
  const grain=parts.find(p=>p.shape==='grain'),noodles=parts.some(p=>p.shape==='noodles'||p.shape==='pasta');
  const layered=layout==='layered'||mode==='toast',mixed=layout==='mixed'||soup;
  const breads=wrap||mode==='toast'||parts.some(p=>p.shape==='bread'),lettuce=wrap&&!parts.some(p=>p.shape==='bread')&&parts.some(p=>/lettuce/i.test(p.name));
  const stand=parts.filter(p=>!['wedge','herb','ring','seed','sauce'].includes(p.shape)&&p.shape!=='bread'&&!(lettuce&&/lettuce/i.test(p.name)));
  const rngFor=p=>rng(scene.title+'|'+p.name);
  const alone=stand.length===1;
  const commonBed=grain&&(mixed||layered||alone);
  const riceScale=grain?Math.sqrt(portion(grain,scene.servings)):1;
  let ground=()=>soup?.48:.16;
  if(breads)for(const x of [-.74,.74])breadBase(mesh,x,0,-.14,lettuce,wrap);
  if(grain&&!soup){
   const scale=(.42+riceScale*.58),rnd=rngFor(grain);
   const colour=rgb(/fried rice/i.test(scene.title)?'#edbe66':/brown|barley|farro/i.test(grain.name)?'#e6b56f':grain.color);
   if(commonBed)ground=riceBed(mesh,0,0,Math.min(1.75,1.74*scale),Math.min(1.68,1.63*scale),(.62+(layered?0:.07))*scale,colour,rnd,grain,bowl?.265:.175);
   else riceBed(mesh,-.53,.51,1.37*scale,1.10*scale,.40*scale,colour,rnd,grain,.185);
  }
  const hero=stand.find(p=>p.shape==='fillet')||stand.find(p=>['chicken','roast','curl','cube','mince','egg'].includes(p.shape));
  const mains=stand.filter(p=>p.shape!=='grain'&&p!==hero);
  const count={noodles:53,pasta:86,potato:8,pod:18,leaf:26,floret:11,chicken:11,roast:10,cube:14,bean:59,fruit:15,slice:11,egg:1,curl:9,flakes:22,cream:7,carrot:23,mushroom:15,pepper:20,mince:102,corn:67,scramble:46,vegetables:110,medallion:12,avocado:7,grain:130};
  const sequence=stand.filter(p=>p.shape!=='grain'||soup).sort((a,b)=>priority(a)-priority(b));
  function priority(p){return p.shape==='leaf'&&!layered?0:itemType(p)==='base'?1:p===hero?4:2}
  for(const p of sequence){
   const rnd=rngFor(p),shape=p.shape,label=clean(p.name);
   const scale=portion(p,scene.servings);
   const size=Math.pow(scale,.25);
   const isMeat=shape==='chicken'||shape==='roast';
   const detailed=shape==='egg'||shape==='avocado'||shape==='fillet';
   const bed=shape==='noodles'||shape==='pasta';
   const tossed=(p.placement==='mixed'||(mixed&&p.placement!=='side')||alone||bed)&&!detailed;
   const eggDish=stand.some(q=>q.shape==='scramble');
   const c=rgb(p.color);
   const j=mains.indexOf(p);
   let x=0,z=0,turn=-.25;
   if(!tossed&&!alone){
    if(hero===p){
     x=layered?-.24:.36;z=layered?.27:.075;turn=layered?-.49:.52;
     if(shape==='fillet'&&layered){x=.12;z=.1;turn=-.3}
    }else if(hero&&mains.length===1){
     x=layered?.38:-.55;z=grain&&!commonBed?-.68:layered?-.43:-.18;
    }else{
     const arc=hero?(layered?.06:2.30):.65;
     const step=hero?(layered?2.5:2.12)/Math.max(1,mains.length-1):TAU/Math.max(1,mains.length);
     const a=arc+step*j*(layered&&hero?-1:1);
     const r=bowl?.86:.94;
     x=Math.cos(a)*r;z=Math.sin(a)*r;
    }
   }
   if(shape==='fillet'){
    fillet(mesh,x,layered&&grain?ground(x,z)-.128:soup?.47:grain?.237:.132,z,turn,p,method);
    continue;
   }
   if(shape==='egg'){
    if(p.cut==='halved')for(const dx of [-.39,.39])egg(mesh,x+dx,ground(x+dx,z),z,.91,1.22,true);
    else egg(mesh,x,ground(x,z)+(noodles?.42:.035),z,turn,1.22);
    continue;
   }
   const looseSlices=isMeat&&layered&&glaze&&p.cut!=='whole';
   const fan=!tossed&&!looseSlices&&((isMeat&&p.cut!=='diced')||shape==='avocado');
   const fluffy=shape==='scramble'&&!grain&&!noodles;
   if(fluffy){folds(mesh,rnd,soup);continue}
   const pieces=fan?Math.round(6.5*size):Math.max(2,Math.round((count[shape]||8)*size*(stand.length>6?.75:1)));
   const phase=rnd()*TAU;
   for(let i=0;i<pieces;i++){
    const f=(i+.5)/pieces,r=Math.sqrt(f);
    const a=2.399963*i+phase+rnd()*.44;
    const large=shape==='leaf'||shape==='noodles'||shape==='pod'||shape==='curl';
    const spread=breads?.61:tossed?(large?(shape==='noodles'?1.10:1.33):1.55):p===hero?.89:layered?.94:.87;
    let px=x+Math.cos(a)*r*spread,pz=z+Math.sin(a)*r*spread*.93;
    let direction=rnd()*TAU;
    if(isMeat&&tossed)direction=turn+rnd()*2.5;
    if(looseSlices){
     px=-.13+Math.cos(a)*r*1.19;pz=.08+Math.sin(a)*r*1.04;
     direction=turn+.73*Math.sin(2*a)+rnd()*1.28;
    }
    if(fan){
     const q=f-.5;
     direction=turn+q*.46+rnd()*.3;
     const [u,v]=rotate(.093*Math.sin(q*4)+(rnd()-.5)*.15,q*(isMeat?1.93:1.27),turn);
     px=x+u;pz=z+v;
    }
    if(breads){px=(i%2?-.74:.74)+Math.cos(a)*r*.475;pz=Math.sin(a)*r*1.07}
    const plateRadius=Math.hypot(px,pz);
    const maxRadius=bowl?(large?1.42:1.61):large?1.69:1.88;
    if(plateRadius>maxRadius){px*=maxRadius/plateRadius;pz*=maxRadius/plateRadius}
    const mound=Math.sqrt(1-r*r);
    const depth=bed?.46:fluffy?.42:(noodles&&shape!=='leaf')?.54:shape==='leaf'?.28:.17;
    const bedHeight=commonBed||soup?0:depth*mound*(tossed?.96:.29);
    let py=(breads?.35:ground(px,pz))+bedHeight+(rnd()-.5)*(bed?.19:.082);
    if(shape==='curl'&&eggDish)py=.407+.365*mound+(rnd()-.5)*.122;
    if(p.placement==='topping'&&!grain&&!bed&&!soup&&!breads&&!noodles&&!eggDish)py+=.09;
    if(soup&&shape==='slice')py=.45+rnd()*.042;
    if(bowl)py=Math.max(py,.18+Math.max(0,Math.hypot(px,pz)-1.31)*.52);
    if(noodles&&!bed&&!soup)py+=shape==='leaf'?.205:.074;
    if(fan)py=ground(px,pz)-.056+.055*(1-f);
    if(looseSlices)py=ground(px,pz)-.072+.079*mound;
    if(shape==='leaf'&&layered)py+=rnd()*.092;
    if(shape==='leaf'&&layered&&i%3===0){
     px=1.14*Math.cos(a);pz=1.06*Math.sin(a);py=ground(px,pz)+.012;
    }
    if(shape==='floret'&&grain&&!commonBed&&i%4===0){pz+=.35;px-=.3;py+=.049}
    if(shape==='leaf'&&noodles&&i%3===0)py+=.156;
    if(shape==='flakes'&&noodles)py+=.042;
    const s=(.87+rnd()*.27)*size*(stand.length>=6?.86:1);
    const lum=.87+rnd()*.22;
    let tint=c.map(k=>Math.min(1,k*lum));
    if(sauce&&['pasta','noodles','flakes'].includes(shape))tint=blend(tint,rgb('#df4314'),.42+.39*rnd());
    switch(shape){
     case 'avocado':avocado(mesh,px,py,pz,direction,tint,s*1.15);break;
     case 'potato':if(/pumpkin|sweet potato/.test(label))roundedCube(mesh,px,py,pz,.25*s,direction,tint,MATERIAL.cutPotato);
      else potato(mesh,px,py,pz,.338*s,direction,p.color,p.cut!=='whole');break;
     case 'pod':curvePod(mesh,px,py-.072,pz,tossed?direction:turn+rnd()*.65,.89*s,tint);break;
     case 'curl':prawn(mesh,px,py,pz,direction,tint,s*(eggDish?1.25:1.12));break;
     case 'leaf':leaf(mesh,px,py,pz,direction,(method==='raw'?.94:.77)*s,tint);break;
     case 'floret':broccoli(mesh,px,py-.065,pz,direction,tint,s*1.27);break;
     case 'noodles':noodle(mesh,px,py-.044,pz,direction,tint,(/udon/.test(label)?.057:.038)*s);break;
     case 'pasta':penne(mesh,px,py,pz,direction,tint,s*1.18,sauce);break;
     case 'carrot':carrot(mesh,px,py,pz,direction,tint,s,p.cut==='shredded');break;
     case 'mushroom':mushroom(mesh,px,py,pz,direction,tint,s*1.23);break;
     case 'pepper':pepper(mesh,px,py,pz,direction,tint,s*1.14);break;
     case 'cube':roundedCube(mesh,px,py,pz,(/feta|cheese/.test(label)?.126:.22)*s,direction,tint,glaze?MATERIAL.roast:MATERIAL.porous);break;
     case 'bean':ellipsoid(mesh,px,py+.053,pz,.129*s,.094*s,.103*s,direction,tint,MATERIAL.pulp,10,.1);break;
     case 'grain':ellipsoid(mesh,px,py+.071,pz,.074*s,.04*s,.043*s,direction,tint,MATERIAL.grain,6);break;
     case 'chicken':case 'roast':meat(mesh,px,py,pz,direction,tint,s*(fan?1.42:looseSlices?1.21:1.04),shape==='roast',glaze,p.cut==='diced',method,commonBed?ground:null);break;
     case 'scramble':curd(mesh,px,py+(soup?.062:0),pz,direction,s*(soup?.95:fluffy?1.51:.69));break;
     case 'vegetables':
      if(i%3===0)roundedCube(mesh,px,py,pz,.084*s,direction,rgb('#ee7327'),MATERIAL.pulp);
      else if(i%3===1)ellipsoid(mesh,px,py+.048,pz,.077*s,.079*s,.076*s,direction,tint,MATERIAL.pulp,8);
      else ellipsoid(mesh,px,py+.048,pz,.082*s,.066*s,.063*s,direction,rgb('#ffbc12'),MATERIAL.pulp,8,.1);
      break;
     case 'corn':case 'mince':ellipsoid(mesh,px,py+.06,pz,.102*s,.076*s,.071*s,direction,tint,shape==='corn'?MATERIAL.pulp:MATERIAL.roast,8,shape==='corn'?.08:.31);break;
     case 'cream':ellipsoid(mesh,px,py+.057,pz,.38*s,.148*s,.296*s,direction,tint,MATERIAL.liquid,14,.095);break;
     case 'slice':if(soup&&/tomato/.test(label))simmeredTomato(mesh,px,pz,direction,s*1.16);
      else if(/tomato|cucumber|zucchini|eggplant/.test(label))vegetableSlice(mesh,px,py,pz,direction,tint,s*1.13,/tomato/.test(label));
      else ellipsoid(mesh,px,py+.074,pz,.255*s,.07*s,.174*s,direction,tint,MATERIAL.pulp,14);break;
     case 'fruit':roundedCube(mesh,px,py,pz,.18*s,direction,tint,MATERIAL.pulp);break;
     case 'flakes':ellipsoid(mesh,px,py+.072,pz,.177*s,.096*s,.145*s,direction,tint,MATERIAL.meat,10,.34);break;
     default:ellipsoid(mesh,px,py+.1,pz,.23*s,.135*s,.19*s,direction,tint,MATERIAL.roast,13);
    }
   }
  }
  // Place any herbs that are actually in the recipe on the cooked surface.
  if(sauce&&noodles)crushedTomatoes(mesh,rng(scene.title));
  const trim=parts.filter(p=>itemType(p)==='finish');
  const floret=parts.find(p=>p.shape==='floret');
  if(trim.length||scene.gratedGinger||floret){
   const onTop=surfaceHeights(mesh);
   // Crumbs from the roasted florets collect on adjacent food.
   if(floret){
    const rnd=rngFor(floret),c=rgb(floret.color);
    for(let i=0;i<46;i++){
     const a=rnd()*TAU,r=rnd()*1.45,x=r*Math.cos(a)-.25,z=r*Math.sin(a)-.12;
     const y=onTop(x,z);
     if(y<.26)continue;
     const size=.012+.026*rnd();
     ellipsoid(mesh,x,y-.01,z,size*1.3,size,size,a,blend(c,rgb('#c5d758'),rnd()*.45),MATERIAL.floret,6,.17);
    }
   }
   if(scene.gratedGinger){
    const rnd=rng(scene.title+' ginger'),ginger=rgb('#efbb57');
    for(let i=0;i<59;i++){
     const a=rnd()*TAU,r=1.28*Math.sqrt(rnd()),x=r*Math.cos(a),z=r*Math.sin(a),y=onTop(x,z);
     if(y>.27)ellipsoid(mesh,x,y-.002,z,.024+rnd()*.035,.016,.012,a*5,ginger,MATERIAL.pulp,6,.24);
    }
   }
   for(const part of trim){
    const rnd=rngFor(part),c=rgb(part.color);
    const allium=part.shape==='ring'&&!/spring|scallion/i.test(part.name);
    for(let i=0;i<(part.shape==='seed'?93:allium?16:62);i++){
     const a=rnd()*TAU,r=1.5*Math.sqrt(rnd()),x=Math.cos(a)*r,z=Math.sin(a)*r;
     const y=onTop(x,z);
     if(y<.2)continue;
     if(part.shape==='ring'&&(i%3||allium))ring(mesh,x,y-.015,z,a,allium?1.61:.46+rnd()*.37,blend(c,rgb('#add844'),rnd()*.44));
     else if(part.shape==='seed')ellipsoid(mesh,x,y+.009,z,.039,.014,.019,a,c,MATERIAL.plain,6);
     else for(let j=0;j<3;j++)leaf(mesh,x,y-.012,z,a+j*2,.147+rnd()*.075,c);
    }
   }
  }
  const lemon=parts.find(p=>p.shape==='wedge');
  if(lemon){
   const lx=bowl?-.96:hero?.71:-.26,lz=bowl?-.99:-.83;
   const support=surfaceHeights(mesh)(lx,lz);
   wedge(mesh,lx,Math.max(bowl?.39:.178,support-.093),lz,2.84,rgb(lemon.color));
  }
  return mesh.finish();
 }
 const vertexSource=`
  attribute vec3 position,normal,colour;
  attribute float material;
  attribute vec2 uv;
  uniform mat4 camera,projection;
  uniform mat3 spin;
  uniform bool bake;
  varying vec3 world,plane,N,base;
  varying float mat;
  varying vec2 st;
  void main(){
   world=spin*position;plane=position;N=spin*normal;base=colour;mat=material;st=uv;
   gl_Position=bake?vec4(plane.xz/3.,.83-plane.y*.8,1.):projection*camera*vec4(world,1.);
  }
 `;
 const fragmentSource=`
  #ifdef GL_FRAGMENT_PRECISION_HIGH
  precision highp float;
  #else
  precision mediump float;
  #endif
  uniform vec3 eye;
  uniform bool bake;
  uniform sampler2D heights;
  uniform vec2 sun;
  uniform float radius;
  uniform bool glazed;
  varying vec3 world,plane,N,base;
  varying float mat;
  varying vec2 st;
  float hash(vec2 p){
   vec3 v=fract(p.xyx*vec3(.1031,.11369,.13787));v+=dot(v,v.yzx+19.19);
   return fract((v.x+v.y)*v.z);
  }
  float noise(vec2 p){
   vec2 i=floor(p),u=fract(p);u=u*u*(3.-2.*u);
   return mix(mix(hash(i),hash(i+vec2(1.,0.)),u.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),u.x),u.y);
  }
  float above(vec2 offset){return texture2D(heights,(plane.xz+offset)/6.+.5).r*2.4-plane.y;}
  // A plate-space height field is shared across all camera views. Sample
  // near neighbours for contact and a wider cone towards the window light.
  vec2 shade(vec3 norm,float grain){
   vec2 p=vec2(.035,.013);
   float ao=0.,shade=0.;
   for(int i=0;i<12;i++){
    float j=float(i)/11.;
    p=mat2(-.7374,.6755,-.6755,-.7374)*p;
    vec2 d=p*(1.+j*j*8.);
    float dh=above(d);
    ao+=smoothstep(.01,length(d)*1.6+.022,dh-.03*length(d));
    float dist=.036+j*j*.70;
    float h=above(dist*(sun+p*(7.+4.*grain)));
    shade+=smoothstep(-.016,dist*.42+.012,h-dist-.018);
   }
   float side=smoothstep(-.55,.55,norm.y);
   return vec2(1.-ao*.049*(.38+.62*side),1.-smoothstep(0.,9.,shade)*.85);
  }
  void main(){
   if(bake){gl_FragColor=vec4(plane.y/2.4,0.,0.,1.);return;}
   float m=floor(mat+.5);
   vec2 q=plane.xz+vec2(.37,-.71)*plane.y;
   float n=noise(q*113.),coarse=noise(q*14.),fine=hash(floor(q*242.));
   if(m==8.){
    // Premultiplied contact shadow lets the real card or page colour show
    // through, including when the device switches to the dark theme.
    float r=length(world.xz-vec2(.09,.092))/radius;
    float contact=(1.-smoothstep(.5,.88,r))*.42;
    float soft=(1.-smoothstep(.51,1.03,length(world.xz-vec2(.165,.12))/radius))*.225;
    float alpha=(contact+soft)*1.13;
    gl_FragColor=vec4(vec3(.168,.097,.031)*alpha,alpha);
    return;
   }
   vec3 col=base;
   float gloss=.3,bump=.11,shine=46.;
   float toast=noise(q*5.)*.35+coarse*.41+noise(q*34.)*.17+fine*.07;
   if(m==1.){
    vec2 t=st*vec2(20.,61.);t.x+=.5*mod(floor(t.y),2.);
    col*=.72+.4*coarse+.74*pow(1.-length(fract(t)-.5),3.);gloss=.65;bump=.35;
   }else if(m==2.){
    float fibres=pow(.5+.5*cos((st.y-.037*sin(st.x*5.)+.011*coarse)*79.),10.);
    col=mix(col*(.84+.18*n+.11*coarse),vec3(1.,.95,.79),fibres*.61);gloss=.59;
   }else if(m==3.||m==10.||m==13.){
    float sear=smoothstep(.31,.85,toast);
    col=mix(col*vec3(1.18,1.18,1.09),col*vec3(.54,.27,.13),sear);
    col*=.88+.21*n+.06*fine;
    if(m==13.){
     float flake=pow(.5+.5*cos((st.y-.045*abs(2.*st.x-1.)+.006*coarse)*76.),8.);
     col=mix(col,vec3(.31,.092,.015),smoothstep(.53,.85,toast+.095*flake));
     col*=.91+.12*flake-.27*smoothstep(.83,.91,noise(q*63.));
     if(glazed)col=mix(col,vec3(.56,.145,.018),smoothstep(.42,.72,toast)*.58);
    }
    gloss=.73;bump=.48;shine=53.;
   }else if(m==4.){
    float vein=pow(max(0.,1.-abs(2.*st.x-1.)),20.);
    col*=.52+.59*coarse+.16*n+.31*vein;gloss=.49;bump=.26;
   }else if(m==5.){
    col*=.87+.26*n;gloss=.72;bump=.27;
   }else if(m==6.){
    col*=.61+.55*coarse+.2*n;gloss=.5;bump=.28;
   }else if(m==7.){
    float edge=smoothstep(.965,.99,length(plane.xz)/radius);
    float rim=1.-smoothstep(.004,.064,abs(st.y-(radius<2.2?.509:.536)));
    col*=.947+.042*coarse+.041*n+.024*fine-.31*smoothstep(.964,1.,hash(floor(q*92.)));
    col=mix(col,vec3(.57,.36,.15)*(.71+.56*n),rim*edge*.92);
    gloss=.34;bump=.037;shine=74.;
   }else if(m==9.){
    col*=.96+.108*n;gloss=.38;bump=.11;
    if(glazed){
     float drips=noise(plane.xz*2.1)*.47+noise(plane.xz*10.)*.24+coarse*.15+.14*fine;
     col=mix(col,vec3(.73,.355,.104),smoothstep(.39,.79,drips)*.69);
    }
   }else if(m==11.||m==12.){
    col*=.73+.33*coarse+.15*n;gloss=.88;bump=.085;
   }else if(m==14.){
    float fibres=noise(vec2(st.x*78.+1.85*coarse,st.y*9.));
    col*=.81+.34*fibres+.12*n;gloss=.53;bump=.29;
    if(glazed){
     col=mix(col,vec3(.53,.14,.008),.64*smoothstep(.3,.68,toast));gloss=.87;
    }
   }else if(m==15.){
    float crown=noise(q*63.);
    col*=.32+.86*crown+.45*fine+.22*coarse;gloss=.32;bump=.92;
   }else if(m==16.){
    col*=.85+.17*n+.13*coarse;gloss=.71;bump=.23;shine=60.;
   }else if(m==17.){
    float curve=st.y+.027*cos(st.x*6.283)+.014*n+.02*coarse;
    float stripe=pow(.5+.5*cos(43.98*curve+.75*coarse),2.);
    col=mix(col,vec3(1.,.28,.047),.09+.55*stripe);
    col*=.86+.16*n+.088*coarse+.055*fine;gloss=.64;bump=.35;
   }else if(m==19.){
    col=mix(col,vec3(1.,.88,.51),.21*n+.2*coarse);
    col*=.91+.12*coarse+.084*fine+.034*n;gloss=.51;bump=.32;
   }else if(m==20.){
    col=mix(col,vec3(.67,.105,.014),.62*smoothstep(.39,.74,toast));
    col*=.76+.28*n+.13*fine;gloss=.78;bump=.36;
   }else if(m==18.){
    col*=.8+.25*n+.15*coarse-.29*smoothstep(.77,.91,n);bump=.42;gloss=.17;
   }else{
    col*=.94+.085*n+.055*coarse;gloss=.53;
   }
   vec3 view=normalize(eye-world);
   vec3 normal=normalize(N);
   if(dot(normal,view)<0.)normal=-normal;
   vec3 norm=normalize(normal+vec3(n-.5,fine-.5,noise(q*97.)-.5)*bump);
   vec3 key=normalize(vec3(-.68,1.,-.52));
   vec3 bounce=normalize(vec3(.77,.46,.82));
   vec2 sh=shade(normal,fine);
   float d=max(0.,dot(key,norm));
   float fill=max(0.,dot(norm,bounce));
   float reflected=max(0.,dot(norm,normalize(key+view)));
   float spec=pow(reflected,shine)*.48+pow(reflected,shine*.26)*.12;
   float edge=pow(clamp(1.-dot(view,norm),0.,1.),4.);
   if(m==9.&&glazed)col=mix(col,vec3(.63,.27,.065),.46*(1.-sh.x));
   float ambient=.557+.12*max(norm.y,0.)+.092*fill;
   if(m==7.)ambient+=.026;
   vec3 diff=col*(ambient+(.34*d+.047)*sh.y)*mix(vec3(1.),vec3(sh.x),vec3(.82,.96,1.09));
   vec3 rgb=diff+(spec*sh.y+.1*edge)*gloss*vec3(1.,.94,.84)*sh.x;
   rgb=mix(rgb,1.-.115*exp((.885-rgb)*8.7),step(vec3(.885),rgb));
   gl_FragColor=vec4(clamp(rgb,0.,1.),1.);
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
  const gl=canvas.getContext('webgl',{alpha:true,premultipliedAlpha:true,antialias:true,preserveDrawingBuffer:true});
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
  const buffer=gl.createBuffer(),indexBuffer=gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,indexBuffer);
  const attributes=[['position',3,0],['normal',3,3],['colour',3,6],['material',1,9],['uv',2,10]].map(([name,size,offset])=>{
   const id=gl.getAttribLocation(program,name);gl.enableVertexAttribArray(id);return {id,size,offset};
  });
  const uniforms=Object.fromEntries(['camera','projection','spin','eye','bake','heights','sun','radius','glazed'].map(key=>[key,gl.getUniformLocation(program,key)]));
  const dimension=512;
  function texture(size){
   const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,size,size,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
   return t;
  }
  const heights=texture(dimension),blank=texture(1),bake=gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER,bake);
  gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,heights,0);
  const depth=gl.createRenderbuffer();gl.bindRenderbuffer(gl.RENDERBUFFER,depth);
  gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,dimension,dimension);
  gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,depth);
  const ready=gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE;
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);
  gl.enable(gl.DEPTH_TEST);
  gl.uniform1i(uniforms.heights,0);
  function drawBatches(mesh){
   for(const {start,offset,size} of mesh.batches){
    for(const attr of attributes)gl.vertexAttribPointer(attr.id,attr.size,gl.FLOAT,false,48,48*start+attr.offset*4);
    gl.drawElements(gl.TRIANGLES,size,gl.UNSIGNED_SHORT,2*offset);
   }
  }
  function upload(mesh){
   gl.bufferData(gl.ARRAY_BUFFER,mesh.vertices,gl.STATIC_DRAW);
   gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,mesh.indices,gl.STATIC_DRAW);
   if(!ready)return;
   gl.bindTexture(gl.TEXTURE_2D,blank);
   gl.bindFramebuffer(gl.FRAMEBUFFER,bake);
   gl.uniform1i(uniforms.bake,1);
   gl.viewport(0,0,dimension,dimension);
   gl.clearColor(0,0,0,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
   drawBatches(mesh);
   gl.bindFramebuffer(gl.FRAMEBUFFER,null);
   gl.uniform1i(uniforms.bake,0);
   gl.bindTexture(gl.TEXTURE_2D,heights);
  }
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();renderer=null});
  renderer={canvas,gl,uniforms,upload,drawBatches,lastKey:null};
  return renderer;
 }
 function draw(canvas,scene,{angle=0,elevation=43,zoom=1}={}){
  if(!scene.parts.length)return false;
  const engine=webRenderer();
  const image=canvas.getContext('2d');
  if(!engine||!image||engine.gl.isContextLost())return false;
  const mini=canvas.width<=256;
  const {gl,uniforms}=engine,key=(mini?'thumb:':'full:')+JSON.stringify(scene);
  if(engine.canvas.width!==canvas.width)engine.canvas.width=canvas.width;
  if(engine.canvas.height!==canvas.height)engine.canvas.height=canvas.height;
  let mesh=baked.get(key);
  if(!mesh){
   mesh=makeMesh(scene,mini);
   if(!mini){
    if(baked.size>=3)baked.delete(baked.keys().next().value);
    baked.set(key,mesh);
   }
  }
  if(engine.lastKey!==key){engine.upload(mesh);engine.lastKey=key}
  const a=angle*Math.PI/180,c=Math.cos(a),s=Math.sin(a),pitch=elevation*Math.PI/180;
  const glass=scene.mode==='glass',bowl=['bowl','salad','soup','pasta'].includes(scene.mode);
  const radius=glass?.83:bowl?2.045:2.465;
  const target=[0,glass?.93:bowl?.46:.21,0];
  const aspect=canvas.width/canvas.height;
  const span=glass?2.88:2*radius*Math.max(1.41/aspect,Math.sin(pitch)*1.19);
  const distance=span/(.405*zoom);
  const eye=[0,target[1]+Math.sin(pitch)*distance,Math.cos(pitch)*distance];
  gl.viewport(0,0,canvas.width,canvas.height);
  gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  gl.uniformMatrix4fv(uniforms.camera,false,camera(eye,target));
  gl.uniformMatrix4fv(uniforms.projection,false,projection(.4,aspect));
  gl.uniformMatrix3fv(uniforms.spin,false,[c,0,s,0,1,0,-s,0,c]);
  gl.uniform2f(uniforms.sun,-.68*c-.52*s,.68*s-.52*c);
  gl.uniform1f(uniforms.radius,radius);
  gl.uniform1i(uniforms.glazed,scene.glaze?1:0);
  gl.uniform3fv(uniforms.eye,eye);
  engine.drawBatches(mesh);
  image.clearRect(0,0,canvas.width,canvas.height);
  image.drawImage(engine.canvas,0,0);
  return true;
 }
 function moveView(canvas,angle,elevation,zoom){
  const state=canvasStates.get(canvas);
  if(!state)return;
  cancelAnimationFrame(state.frame);
  const from=state.angle,low=state.elevation,initialZoom=state.zoom,start=performance.now();
  state.targetZoom=zoom??state.targetZoom;
  state.targetAngle=angle;state.targetElevation=elevation;
  const step=now=>{
   if(!canvas.isConnected||!canvas.getClientRects().length)return;
   const t=Math.min(1,(now-start)/320),progress=1-(1-t)**3;
   state.angle=from+(angle-from)*progress;
   state.elevation=low+(elevation-low)*progress;
   state.zoom=initialZoom+(state.targetZoom-initialZoom)*progress;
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
  if(state)moveView(canvas,state.targetAngle,above?82:43);
 }
 function zoom(canvas,close){
  const state=canvasStates.get(canvas);
  if(state)moveView(canvas,state.targetAngle,state.targetElevation,close?1.39:1);
 }
 function attach(canvas,scene){
  if(canvasStates.has(canvas))return;
  const state={scene,angle:0,targetAngle:0,elevation:43,targetElevation:43,zoom:1,targetZoom:1,frame:0};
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
    state.elevation=state.targetElevation;state.zoom=state.targetZoom;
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
 globalThis.CookPlate3D={recipeScene,draw,attach,turn,view,zoom};
})();
