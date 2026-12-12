/* Scale the leading quantity, keeping package sizes and preparation notes intact. */
(() => {
 const fractions={'⅛':1/8,'⅙':1/6,'⅕':1/5,'¼':1/4,'⅓':1/3,'⅜':3/8,'⅖':2/5,'½':1/2,'⅗':3/5,'⅝':5/8,'⅔':2/3,'¾':3/4,'⅘':4/5,'⅚':5/6,'⅞':7/8};
 const number='(?:(?:\\d+\\s+)?\\d+\\/\\d+|(?:\\d+\\s*)?['+Object.keys(fractions).join('')+']|\\d*\\.\\d+|\\d+)';
 const leading=new RegExp('^('+number+')(?:([ \\t]*(?:[-–—]|\\bto\\b)[ \\t]*)('+number+'))?(?![\\d./]|,\\d)','i');
 function read(value){
  const glyph=value.slice(-1);
  if(fractions[glyph])return Number(value.slice(0,-1))+fractions[glyph];
  if(!value.includes('/'))return Number(value);
  const [den,num,whole=0]=value.split(/[\s/]+/).map(Number).reverse();
  return whole+num/den;
 }
 function display(n){
  const whole=Math.floor(n),rest=n-whole;
  const glyph=Object.keys(fractions).find(key=>Math.abs(rest-fractions[key])<1e-7);
  if(glyph)return (whole||'')+glyph;
  return String(Number(n.toFixed(n<1?3:2)));
 }
 function amount(originalAmount,baseServings,newServings){
  const raw=String(originalAmount??'');
  const ratio=Number(newServings)/Number(baseServings);
  if(!Number.isFinite(ratio)||ratio<=0||ratio===1)return raw;
  const text=raw.trim(),match=text.match(leading);
  if(!match)return raw;
  const [,first,join,last]=match,lower=read(first)*ratio,upper=last?read(last)*ratio:lower;
  if(!Number.isFinite(lower)||!Number.isFinite(upper))return raw;
  const quantity=display(lower)+(last?join+display(upper):'');
  const suffix=text.slice(match[0].length);
  const unit=/^(\s*(?:[×x]\s*\d+(?:\.\d+)?\s*(?:g|kg|ml|l|oz)\s+)?)(cup|clove|head|slice|fillet|tin|can|packet|sprig|egg|piece|bunch)(?:s|es)?\b/i;
  return quantity+suffix.replace(unit,(_,prefix,noun)=>prefix+noun+(upper<=1?'':/ch$/i.test(noun)?'es':'s'));
 }
 function adjust(button,delta){
  const recipe=button.closest('[data-recipe]'),output=recipe?.querySelector('[data-portions]');
  if(!output)return;
  const base=Number(recipe.dataset.serves),current=Number(output.textContent);
  if(!Number.isInteger(base)||base<1||!Number.isInteger(current)||!Number.isInteger(delta))return;
  const servings=Math.min(8,Math.max(1,current+delta));
  output.textContent=String(servings);
  for(const row of recipe.querySelectorAll('[data-amount]')){
   row.textContent=amount(row.dataset.amount,base,servings);
  }
  recipe.querySelector('[data-act="lessserve"]').disabled=servings===1;
  recipe.querySelector('[data-act="moreserve"]').disabled=servings===8;
 }
 globalThis.CookServings={amount,adjust};
})();
