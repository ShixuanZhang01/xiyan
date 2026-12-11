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

 function drawPlate(canvas, scene, rotation = 0) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return false;
  const {width, height} = canvas;
  const angle = rotation * Math.PI / 180, sin = Math.sin(angle), cos = Math.cos(angle);
  const random = randomFor(scene.title + scene.ingredients.join('|'));
  const project = (x, y, z = 0) => [x*cos-y*sin, (x*sin+y*cos)*.65-z];
  const pieces = scene.ingredients.map(ingredientForm).filter(Boolean).slice(0,10);
  if (!pieces.length) return false;
  const bowl = /bowl|soup|stew|porridge/i.test(scene.title);
  ctx.clearRect(0,0,width,height);
  ctx.save();
  const scale = Math.min(width/400,height/230);
  ctx.translate(width/2,height*.56);
  ctx.scale(scale,scale);
  const shadow = ctx.createRadialGradient(12,22,27,12,22,157);
  shadow.addColorStop(0,'#70533e80'); shadow.addColorStop(1,'#70533e00');
  ellipse(ctx,12,19,160,94,0,shadow);
  ellipse(ctx,0,bowl?17:8,bowl?116:140,bowl?72:89,0,clay(ctx,-32,-8,138,'#c7b98c'));
  ellipse(ctx,0,0,142,93,0,clay(ctx,-18,-25,148,'#f3ead3'));
  ellipse(ctx,0,-1,136,88,0,'#e8d6af');
  ellipse(ctx,0,-2,134,86,0,'#f8efd9');
  ellipse(ctx,0,0,bowl?119:108,bowl?77:70,0,clay(ctx,-20,-23,103,bowl?'#dbc695':'#e9dac0'));
  ellipse(ctx,0,1,bowl?112:104,bowl?72:68,0,clay(ctx,-5,-7,97,'#f1e5cb'));
  const parts = pieces.flatMap(([shape,color],i) => {
   const turn = i * (TAU/pieces.length) - Math.PI*.76;
   const offset = pieces.length === 1 ? 0 : pieces.length < 4 ? 44 : 50;
   const spread = shape==='grain'?7:0;
   return pile(shape,color,Math.cos(turn)*offset,Math.sin(turn)*offset,spread+9+60/Math.sqrt(pieces.length),random);
  });
  parts.sort((a,b) => project(a.x,a.y)[1] - project(b.x,b.y)[1]);
  parts.forEach(part => drawPart(ctx,project,part,angle));
  ctx.restore();
  return true;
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

 globalThis.CookVisuals = { drawPlate, ingredientArt };
})();
