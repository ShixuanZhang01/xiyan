import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const ctx=vm.createContext({});
vm.runInContext(readFileSync(new URL('../../cook-servings.js',import.meta.url),'utf8'),ctx);
const {amount,adjust}=ctx.CookServings;

test('scale package counts without changing unit weight or prep notes',()=>{
 assert.equal(amount('2 × 150 g fillets',2,1),'1 × 150 g fillet');
 assert.equal(amount('1 × 400 g tin, drained',2,1),'½ × 400 g tin, drained');
 assert.equal(amount('1 × 400 g tin',2,4),'2 × 400 g tins');
 assert.equal(amount('2 x 100g',2,5),'5 x 100g');
 assert.equal(amount('250 g dry',2,3),'375 g dry');
 assert.equal(amount('1 tsp grated',2,3),'1½ tsp grated');
 assert.equal(amount('2 cm piece',2,4),'4 cm piece');
});

test('scale fractional quantities and both ends of ranges',()=>{
 assert.equal(amount('½',2,1),'¼');
 assert.equal(amount('1 1/2 cups',2,1),'¾ cup');
 assert.equal(amount('1½ cups',2,4),'3 cups');
 assert.equal(amount('1/3 cup',2,4),'⅔ cup');
 assert.equal(amount('1–2 cloves',2,1),'½–1 clove');
 assert.equal(amount('1/2 to 1 cup',2,4),'1 to 2 cups');
 assert.equal(amount('150 - 200 g',2,3),'225 - 300 g');
 assert.equal(amount('0.5 kg',2,5),'1¼ kg');
 assert.equal(amount('3',2,1),'1½');
});

test('leave qualitative, malformed and original amounts unchanged',()=>{
 for(const raw of ['to taste','small handful','1/0 tsp','','a pinch'])assert.equal(amount(raw,2,5),raw);
 assert.equal(amount(' 1 1/2 cups',2,2),' 1 1/2 cups');
 assert.equal(amount('30 g',0,2),'30 g');
});

test('adjust only the current recipe, using original values even after rounding',()=>{
 const rows=['100 g','1/2 tsp'].map(amount=>({dataset:{amount},textContent:amount}));
 const output={textContent:'3'},less={},more={};
 const nodes={'[data-portions]':output,'[data-act="lessserve"]':less,'[data-act="moreserve"]':more};
 const recipe={dataset:{serves:'3'},querySelector:q=>nodes[q],querySelectorAll:q=>q==='[data-amount]'?rows:[]};
 const button={closest:q=>q==='[data-recipe]'?recipe:null};
 adjust(button,-1);
 assert.deepEqual(rows.map(r=>r.textContent),['66⅔ g','⅓ tsp']);
 adjust(button,-1);
 adjust(button,-1);
 assert.equal(output.textContent,'1');
 assert.equal(less.disabled,true);
 assert.equal(more.disabled,false);
 for(let i=0;i<8;i++)adjust(button,1);
 assert.equal(output.textContent,'8');
 assert.equal(less.disabled,false);
 assert.equal(more.disabled,true);
 for(let i=0;i<5;i++)adjust(button,-1);
 assert.deepEqual(rows.map(r=>r.textContent),['100 g','1/2 tsp']);
 assert.equal(recipe.dataset.serves,'3');
});
