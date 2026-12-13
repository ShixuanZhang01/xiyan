/* Local, orthographic illustrations for the Cook tab. */
(() => {
 const TAU = Math.PI * 2;
 const forms = [
  [/salmon|ocean trout/, 'fillet', '#e07b53'],
  [/barramundi|tuna|cod|snapper|hake|trout|sardine|mackerel|fish|basa|flathead/, 'fillet', '#c79771'],
  [/chicken|turkey|duck|quail|beef|pork|lamb|kangaroo|veal|venison|steak/, 'roast', '#a85e3d'],
  [/prawn|shrimp|crab|lobster/, 'curl', '#e4976d'],
  [/tofu|tempeh|halloumi|feta|paneer/, 'cube', '#e4c187'],
  [/rice noodles|noodles|pasta|spaghetti|linguine|udon|soba|ramen|fettuccine|vermicelli/, 'noodles', '#e2b663'],
  [/brown rice|quinoa|bulgur|farro|barley|oats|freekeh/, 'grain', '#bb9166'],
  [/\brice\b|couscous|millet/, 'grain', '#e8d6a6'],
  [/broccol|romanesco/, 'floret', '#456d29'],
  [/cauliflower/, 'floret', '#d7c99d'],
  [/radicchio|beetroot|red cabbage/, 'leaf', '#973746'],
  [/spinach|lettuce|kale|choy|silverbeet|greens|rocket|watercress|endive|wombok|mesclun|basil/, 'leaf', '#5d883e'],
  [/green beans|snow peas|asparagus|choy sum/, 'pod', '#608c37'],
  [/cucumber|zucchini|courgette|avocado/, 'slice', '#80a24e'],
  [/tomato|red capsicum|red pepper/, 'slice', '#cb4c34'],
  [/eggplant|aubergine/, 'slice', '#654255'],
  [/carrot|pumpkin|sweet potato|squash/, 'cube', '#e28a41'],
  [/potato|turnip|parsnip|swede/, 'cube', '#d1ad6d'],
  [/lemon|lime|orange|grapefruit/, 'wedge', '#e4b640'],
  [/black beans/, 'bean', '#523945'],
  [/chickpea|lentil|bean|peas|edamame/, 'bean', '#9b794b'],
  [/mushroom/, 'slice', '#a08060'],
  [/egg|omelette/, 'oval', '#f3ce63'],
  [/frozen mixed vegetables/, 'cube', '#92a24c'],
  [/walnut|almond|cashew|pistachio|hazelnut|peanut|sunflower seed|pepita/, 'bean', '#af8757'],
  [/olives?\b/, 'bean', '#737b43'],
  [/yogh?urt|ricotta|cottage cheese|hummus/, 'oval', '#e2d0a9'],
  [/cheddar|parmesan|mozzarella|gouda|cheese/, 'cube', '#ddba72'],
  [/blueberr|blackberr|grape/, 'bean', '#646086'],
  [/strawberr|raspberr|cherr|watermelon/, 'slice', '#d95f5c'],
  [/apple|pear|peach|plum|mango|banana|kiwi|pineapple/, 'slice', '#d6ad62'],
  [/bread|wrap|tortilla|pita|sourdough|toast/, 'wedge', '#c68f51'],
 ];
 const ignore = /oil|vinegar|sauce|stock|broth|salt|peppercorn|spice|paste|powder|dried herbs/;
 function ingredientForm(name) {
  const label = String(name).toLowerCase();
  return ignore.test(label) ? null : forms.find(([match]) => match.test(label))?.slice(1) || null;
 }
 const shade = (hex, amount) => '#' + [1, 3, 5].map(i =>
  Math.min(255, Math.max(0, parseInt(hex.slice(i, i + 2), 16) + amount)).toString(16).padStart(2, '0')
 ).join('');

 function randomFor(text) {
  let state = 2166136261;
  for (const char of text) state = Math.imul(state ^ char.codePointAt(0), 16777619);
  return () => { state = (Math.imul(state, 1664525) + 1013904223) >>> 0; return state / 4294967296; };
 }

 function ellipse(ctx, x, y, rx, ry, angle, fill) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, angle, 0, TAU);
  ctx.fillStyle = fill;
  ctx.fill();
 }
 function clay(ctx, x, y, radius, base) {
  const fill = ctx.createLinearGradient(x - radius, y - radius * .6, x + radius * .5, y + radius * .65);
  fill.addColorStop(0, shade(base, 36));
  fill.addColorStop(.57, base);
  fill.addColorStop(1, shade(base, -54));
  return fill;
 }
 function polygon(ctx, points, fill) {
  ctx.beginPath();
  points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
 }

 function drawPart(ctx, project, part, angle) {
  const {x, y, z, rx, ry, shape, color, turn} = part;
  const [u, v] = project(x, y, z);
  const tint = clay(ctx, u, v, rx, color);
  if (['fillet', 'roast', 'cube', 'wedge'].includes(shape)) {
   const corner = shape === 'wedge' ? [[-.75,-.9],[.25,-.88],[1,0],[.25,.88],[-.75,.9],[-.24,0]]
    : [[-1,-.58],[-.78,-.8],[.65,-1],[.9,-.75],[1,.53],[.74,.73],[-.66,1],[-.9,.73]];
   const height = shape === 'fillet' ? 13 : Math.min(9, rx * .56);
   const top = corner.map(([i, j]) => {
    const a = i * rx, b = j * ry * 1.5;
    return [x + a * Math.cos(turn) - b * Math.sin(turn), y + a * Math.sin(turn) + b * Math.cos(turn)];
   });
   const bottom = top.map(([a, b]) => project(a, b, z - height));
   const surface = top.map(([a, b]) => project(a, b, z));
   const sides = surface.map((p, i) => [p, surface[(i + 1) % top.length], bottom[(i + 1) % top.length], bottom[i]]);
   sides.sort((a,b) => (a[2][1] + a[3][1]) - (b[2][1] + b[3][1]));
   sides.slice(-Math.ceil(top.length/2)).forEach((side,i) => polygon(ctx, side, shade(color, -24 - i * 7)));
   polygon(ctx, surface, tint);
   if (shape === 'fillet' || shape === 'roast') {
    const [a,b,c,d] = [surface[1],surface[2],surface[5],surface[6]];
    ctx.strokeStyle = shape === 'fillet' ? shade(color, 62) : shade(color, -40);
    ctx.globalAlpha = .62;
    for (const t of [.2,.38,.56,.74]) {
     ctx.beginPath();
     ctx.moveTo(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t);
     ctx.lineTo(d[0]+(c[0]-d[0])*(t+.12),d[1]+(c[1]-d[1])*(t+.12));
     ctx.lineWidth = Math.max(1, rx / 15);
     ctx.stroke();
    }
    ctx.globalAlpha = 1;
   }
   if (shape === 'wedge') polygon(ctx, surface.map(([p,q])=>[u+(p-u)*.8,v+(q-v)*.8]),shade(color,27));
   return;
  }
  ctx.save();
  ctx.translate(u, v);
  ctx.rotate(Math.atan2(.65 * Math.sin(turn + angle), Math.cos(turn + angle)));
  if (shape === 'leaf') {
   ctx.beginPath();
   ctx.moveTo(-rx, 0);
   ctx.bezierCurveTo(-rx*.37,-ry*1.45,rx*.7,-ry,rx,0);
   ctx.bezierCurveTo(rx*.42,ry*1.36,-rx*.7,ry,-rx,0);
   ctx.fillStyle = clay(ctx, 0, 0, rx, color);
   ctx.fill();
   ctx.strokeStyle = shade(color, 45);
   ctx.lineWidth = 1;
   ctx.beginPath();
   ctx.moveTo(-rx,0);
   ctx.quadraticCurveTo(0,-ry*.3,rx*.8,0);
   ctx.stroke();
  } else if (shape === 'noodles' || shape === 'curl') {
   ctx.lineCap = 'round';
   ctx.beginPath();
   ctx.moveTo(-rx,-ry*.1);
   ctx.bezierCurveTo(-rx*.6,-ry*1.5,rx*1.9,-ry,rx*.62,ry*.45);
   if (shape === 'noodles') ctx.bezierCurveTo(-rx*.5,ry*1.6,-rx*.3,0,rx,ry*.9);
   ctx.lineWidth = shape === 'noodles' ? 3.5 : 8;
   ctx.strokeStyle = shade(color,-23);
   ctx.stroke();
   ctx.lineWidth *= .7;
   ctx.strokeStyle = shade(color,23);
   ctx.stroke();
  } else {
   ellipse(ctx, 0, 2, rx, ry, 0, shade(color,-39));
   ellipse(ctx, 0, 0, rx, ry, 0, clay(ctx, 0, 0, rx, color));
   if (shape === 'slice' || shape === 'oval') ellipse(ctx, 0, -1, rx*.62, ry*.61, 0, shade(color,45));
   if (shape === 'floret') {
    ellipse(ctx, -rx*.45, -ry*.35, rx*.52, ry*.71, 0, shade(color,10));
    ellipse(ctx, rx*.2, -ry*.46, rx*.57, ry*.72, 0, shade(color,26));
   }
  }
  ctx.restore();
 }

 function pile(shape, color, x, y, spread, random) {
  const specs = {grain:[155,4,1.6],noodles:[46,14,6],bean:[37,5,3],leaf:[23,16,7],floret:[19,8,6],pod:[17,11,3],
   slice:[12,8,5],cube:[12,8,5],wedge:[3,13,6],oval:[3,13,8],curl:[8,11,8],fillet:[1,38,20],roast:[4,17,8]};
  const [count, width, depth] = specs[shape];
  return Array.from({length:count}, () => {
   const direction = random()*TAU, distance = count === 1 ? 0 : Math.sqrt(random());
   const size = .75 + random()*.51;
   return {x:x+Math.cos(direction)*spread*distance, y:y+Math.sin(direction)*spread*distance,
    z:5+(1-distance)*11+random()*5, rx:width*size, ry:depth*size,
    shape, color:shade(color,Math.round(random()*37)-18), turn:direction};
  });
 }

 function ingredientArt(name) {
  const form = ingredientForm(name);
  if (!form) return '';
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 96;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  const [shape,color] = form;
  const random = randomFor(name);
  const parts = pile(shape,color,0,0,shape==='fillet'?0:21,random);
  ellipse(ctx,48,66,37,15,0,'#75604723');
  parts.sort((a,b) => a.y-b.y).forEach(part => drawPart(ctx,(x,y,z=0)=>[48+x,61+y*.68-z],part,0));
  return canvas.toDataURL('image/png');
 }

 globalThis.CookVisuals = { ingredientForm, ingredientArt };
})();

// A very small drawing language lets a text model design icons. Only approved
// shapes, colours and counts are rendered, never model-supplied SVG or code.
(() => {
 const shapes='bacon ham salami link fish shell corn peas sticks disks bulb leaves berry citrus fruit pod bread pasta grains cheese jar bottle bowl carton'.split(' ');
 const hints=[
  [/bacon|pancetta/,'bacon','bc4d36','ffdbba',3],[/prosciutto|^ham$/,'ham','da817c','ffe0c3',3],
  [/salami/,'salami','9b362a','ffe1be',4],[/chorizo|sausage/,'link','aa4223','e38752',2],
  [/anchov|whiting|hoki|^ling$|grenadier|sardine|mackerel/,'fish','718b93','e8dbc4',2],
  [/clam|mussel|oyster|scallop/,'shell','657d93','f9c179',2],
  [/corn\b/,'corn','f2b323','ffe67a',17],[/artichoke/,'bulb','9ba155','eee5af',2],
  [/bamboo shoot/,'sticks','d5a452','ffebac',7],[/water chestnut/,'disks','dcbb87','fff3ce',5],
  [/capers|green olive/,'peas','66772b','b2bb64',11],[/kalamata/,'peas','422139','784156',9],
  [/jalape/,'disks','568432','b8c653',5],[/gherkin|pickle.*cucumb/,'pod','527129','96ac42',3],
  [/pickled ginger/,'ham','f59a94','ffddd0',4],[/pineapple/,'disks','e6ad2a','ffe579',4],
  [/peach/,'fruit','ee942d','ffcc54',2],[/pear/,'fruit','c0ba55','f2db83',2],
  [/salmon/,'fish','718e94','ff997c',2],[/beetroot/,'disks','751638','b23360',4],
  [/oils?|vinegar|sauce|syrup|wine|juice/,'bottle','8d5825','eec952',1],
  [/milk|cream|stock|broth/,'carton','89a9ae','fff7df',1],
  [/pasta|penne|fusilli|rigatoni|macaroni|gnocchi|orzo/,'pasta','c18b33','ffdd8c',7],
  [/flour|powder|salt|sugar|spice|herb|powder|soda/,'bowl','d8bd8e','fff4da',1],
  [/cabbage|choy|sprout|tat soi|nero/,'leaves','5d883e','afcc6b',5],
  [/bean|lentil|nut|seed/,'grains','a8754a','e1bb8c',12],
  [/canned|paste|pickled|jam|salsa|mustard/,'jar','bf6f36','ffd797',1],
  [/orange|lemon|mandarin|tangelo|lime|pomelo/,'citrus','e49222','ffca53',2],
  [/berr|currant/,'berry','973347','cc6780',7],
  [/bread|roll|brioche|muffin|bagel|bun|focaccia|ciabatta/,'bread','ad602d','edb76a',2],
  [/onion|shallot|leek|garlic/,'bulb','c18c47','f6e0b4',2],
  [/capsicum|papaya|chilli/,'fruit','d44929','fc9653',2],
 ];
 const defaults={Fruit:['fruit','cb6133','ffa25a',2],Vegetables:['leaves','548341','a2bd65',4],
  Protein:['disks','ac7053','efc19f',4],Flavour:['jar','b97839','ebc482',1]};
 function fallback(name,aisle){
  return hints.find(r=>r[0].test(name.toLowerCase()))?.slice(1)||defaults[aisle]||['bowl','b9864c','ead4a1',1];
 }
 const valid=s=>Array.isArray(s)&&s.length===4&&shapes.includes(s[0])&&s.slice(1,3).every(c=>typeof c==='string'&&/^[0-9a-f]{6}$/i.test(c))&&Number.isInteger(s[3])&&s[3]>=1&&s[3]<=20;
 function draw(name,spec){
  const [kind,base,light,count]=spec;
  const c=document.createElement('canvas');c.width=c.height=160;
  const g=c.getContext('2d');if(!g)return '';
  g.scale(1.6,1.6);g.lineCap=g.lineJoin='round';
  const a='#'+base,b='#'+light;
  function grad(top=b,bot=a){const r=g.createLinearGradient(-10,-16,7,14);r.addColorStop(0,top);r.addColorStop(.8,bot);r.addColorStop(1,bot);return r}
  function paint(p,fill,line='#5e301128',w=.75){if(fill){g.fillStyle=fill;g.fill(p)}if(line){g.strokeStyle=line;g.lineWidth=w;g.stroke(p)}}
  function oval(x,y,w,h,fill,angle=0,line){const p=new Path2D();p.ellipse(x,y,w,h,angle,0,Math.PI*2);paint(p,fill,line)}
  const path=(d,...args)=>paint(new Path2D(d),...args);
  function part(x,y,r,scale,f){g.save();g.translate(x,y);g.rotate(r);g.scale(scale,scale);f();g.restore()}
  function scatter(n,spread,f){
   const pos=Array.from({length:n},(_,i)=>{const dist=Math.sqrt(i/n)*spread;return [Math.cos(2.4*i)*dist,Math.sin(2.4*i)*dist*.57,i]});
   for(const [x,y,i] of pos.sort((p,q)=>p[1]-q[1]))part(50+x,53+y,Math.sin(i*7)*.82,1-(i%3)*.07,()=>f(i));
  }
  const cap=n=>Math.min(count,n);
  const sheen=()=>path('M-10 -6Q-5 -10 3 -9',null,'#fff8dc80',2);
  oval(50,78,34,7,'#77562a15',0,null);oval(50,76,26,5,'#77562a1a',0,null);
  if(['bacon','ham','salami','link','fish','bread','pod'].includes(kind)){
   const n=cap(kind==='salami'?5:3);
   for(let i=0;i<n;i++)part(50+(i-(n-1)/2)*(kind==='salami'?12:3),51+(i-(n-1)/2)*12,-.37+i*.095,1,()=>{
    if(kind==='bacon'){
     path('M-34 -7Q-25 -13 -13 -9T10 -8T34 -9L33 7Q22 4 13 9T-11 8T-34 9Z',grad());
     for(const y of [-5,2,7])path('M-32 '+y+'q9 -4 20 0t24 0t19 -2',null,b,y===2?3:1.6);
    }else if(kind==='ham'){
     path('M-31 1Q-26 -16 -8 -15L15 -13Q32 -10 30 1T8 14L-16 12Q-31 10 -31 1Z',grad(),b,2.8);sheen();
    }else if(kind==='salami'){
     oval(0,0,19,16,grad(a,'#80291d'),0,'#712f1f');
     for(let j=0;j<21;j++)oval(14*Math.cos(4*j)*Math.sqrt(j/21),13*Math.sin(4*j)*Math.sqrt(j/21),1+j%3*.4,1.2,b,j,null);
    }else if(kind==='fish'){
     path('M-24 0L-38 -10Q-35 0 -38 9Z',a);
     path('M-28 0Q5 -23 34 -1Q13 21 -28 0Z',grad(a,b));oval(23,-2,2.4,2.4,'#303a3d');oval(24,-3,.8,.8,'#ffffff');
     path('M16 -7Q9 0 16 7 M-5 -3L-10 2L4 0',null,a,1.7);
    }else if(kind==='bread'){
     oval(0,0,33,16,grad());for(let x=-18;x<=18;x+=12)oval(x,-2,3,8,b,.58);
    }else{
     const line='M-24 -3Q-5 9 25 -3';
     path(line,null,'#63361877',20);path(line,null,grad(),18);path('M-24 -7Q-6 4 19 -7',null,'#fffbe04d',2.6);
     if(kind==='pod')for(let j=-20;j<25;j+=5)oval(j,3*Math.sin(j),1,1,b);
    }
   });
  }else if(['corn','peas','berry','grains','pasta','sticks','disks'].includes(kind)){
   scatter(Math.max(count,kind==='disks'?3:6),28,i=>{
    if(kind==='corn')path('M-6 -5Q0 -9 6 -6L5 4Q3 9 -4 5Z',grad(b,i%2?a:'#efa122'));
    else if(kind==='sticks'||kind==='pasta'){
     path('M-14 -6L14 -4L13 5L-14 6Z',grad());path('M-12 -3L11 -2',null,b,2);
     if(kind==='pasta')oval(13,0,3,4,'#894720');
    }else if(kind==='disks'){
     oval(0,4,15,11,a);oval(0,0,15,11,grad(b,b),0,a);
     if(/jalape|pineapple/i.test(name)){oval(0,0,8,6,'#fff2ce');for(let j=0;j<5;j++)oval(Math.cos(j*1.25)*9,Math.sin(j*1.25)*7,1.7,1,b,j)}
     sheen();
    }else{oval(0,0,9,kind==='grains'?5:8,grad());oval(-3,-3,2.5,1.3,'#ffffff75',-.3)}
   });
  }else if(['bottle','jar','carton','bowl','cheese'].includes(kind)){
   part(50,52,.07,1,()=>{
    if(kind==='bowl'){path('M-34 0Q-26 33 0 29Q26 33 34 0Z',grad('#fff9ee','#b8aea2'));oval(0,0,34,13,'#fffbee');oval(0,-1,30,11,grad());}
    else if(kind==='cheese'){path('M-30 -7L16 -26L32 -6V19L-30 23Z',grad());for(let i=0;i<4;i++)oval(i*13-18,6+5*Math.cos(i*3),4,4,a)}
    else{
     const k=kind==='bottle'?.7:1;g.scale(k,1);
     path('M-10 -28H10V-17Q22 -13 22 -3V24Q20 32 0 32T-22 24V-3Q-22 -13 -10 -17Z',grad());
     path('M-13 -33H13V-24H-13Z','#64644d');path('M-21 -3Q0 0 21 -3V16Q0 21 -21 16Z','#fff6e4');
     oval(0,7,8,7,a);path('M-16 -6V20',null,'#ffffff55',4);
    }
   });
  }else{
   const n=cap(kind==='leaves'?6:3);
   for(let i=0;i<n;i++)part(50+(i-(n-1)/2)*(n>3?8:18),53+(i%2?6:-2),.47*(i-(n-1)/2),n===1?1.2:.92,()=>{
    if(kind==='shell'){path('M-16 18Q-42 -21 0 -24Q42 -21 16 18Z',grad(a,'#443d44'));oval(0,-2,14,13,b);sheen()}
    else if(kind==='leaves'||kind==='bulb'){
     path('M0 26Q-28 6 -12 -16L0 -29L12 -16Q28 6 0 26Z',grad());
     path('M0 25V-17 M0 17Q-11 7 -13 -5 M0 10Q10 3 11 -11',null,b,2);
    }else{oval(0,0,21,23,grad());path('M0 -20Q1 -36 19 -29Q13 -20 0 -20Z','#688445');sheen()}
   });
  }
  return c.toDataURL('image/png');
 }
 const saved='cook-art-v1',attempted=new Set();
 let cache,observer,timer,busy=false,requests=0,latestQueue;
 function watch({root,aiNow,aiJSON,LS}){
  if(!root?.querySelectorAll||typeof IntersectionObserver==='undefined')return;
  if(!cache)cache=new Map(Object.entries(LS.get(saved)||{}).filter(([,s])=>valid(s)).slice(-220));
  observer?.disconnect();clearTimeout(timer);
  const nodes=()=>Array.from(root.querySelectorAll('img[data-ingredient-art]'));
  const paint=()=>{
   for(const item of nodes()){
    const key=item.dataset.ingredientArt,spec=cache.get(key);
    if(spec&&item.dataset.generated!=='1'){item.src=draw(key,spec);item.dataset.generated='1'}
   }
  };
  paint();
  const visible=new Set();
  const queue=()=>{clearTimeout(timer);timer=setTimeout(run,850)};
  latestQueue=queue;
  async function run(){
   if(busy||requests>=4||document.hidden||navigator.onLine===false||!root.offsetParent||LS.get('cook-ai-icons')===false)return;
   const ai=aiNow();if(!ai||ai.cc)return;
   const names=[...new Set([...visible].filter(i=>i.isConnected).map(i=>i.dataset.ingredientArt))].filter(n=>!cache.has(n)&&!attempted.has(n)).slice(0,8);
   if(!names.length)return;
   busy=true;requests++;names.forEach(n=>attempted.add(n));
   try{
    const v=await aiJSON('Design small realistic ingredient illustrations. Reply as JSON {"icons":[["shape","base","highlight",count]]} one in input order for each ingredient. Choose shape from '+shapes.join(' ')+'. Use two contrasting natural six-digit RGB hex colours without # and 1–20 pieces. Depict the edible food, not packaging. Ingredients: '+JSON.stringify(names),[],null,ai);
    names.forEach((n,i)=>{const s=v?.icons?.[i];if(valid(s))cache.set(n,s)});
    while(cache.size>220)cache.delete(cache.keys().next().value);
    LS.set(saved,Object.fromEntries(cache));paint();
   }catch{/* The local drawing stays in place when the provider is unavailable. */}
   finally{busy=false;latestQueue()}
  }
  observer=new IntersectionObserver(entries=>{
   if(latestQueue!==queue)return;
   for(const e of entries)e.isIntersecting?visible.add(e.target):visible.delete(e.target);
   queue();
  });
  for(const item of nodes())if(!cache.has(item.dataset.ingredientArt))observer.observe(item);
 }
 function local(name,aisle){
  const override=/^canned |prosciutto|salami|chorizo|sausage|bacon|^ham$|pancetta|capers|anchovies|pickled|gherkin|olives$/i.test(name);
  const existing=override?'':CookVisuals.ingredientArt(name);
  return {src:existing||draw(name,fallback(name,aisle)),enhance:!existing};
 }
 globalThis.IngredientIcons={valid,draw,watch,local};
})();
