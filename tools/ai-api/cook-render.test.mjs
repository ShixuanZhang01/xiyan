import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const read=file=>readFileSync(new URL('../../'+file,import.meta.url),'utf8');
const ctx=vm.createContext({Math});
vm.runInContext(read('cook-visuals.js'),ctx);
vm.runInContext(read('cook-plate-3d.js').replace('globalThis.CookPlate3D={','globalThis.CookPlate3D={makeMesh,MATERIAL,'),ctx);
const {recipeScene,makeMesh,MATERIAL}=ctx.CookPlate3D;
const html=read('index.html');
const start=html.indexOf('const BASKET_DISHES=['),end=html.indexOf('const RECIPE_PANTRY',start);
assert.ok(start>=0&&end>start);
const dishes=vm.runInContext(html.slice(start,end)+'\nBASKET_DISHES',ctx);
const scenes=new Map(dishes.map(d=>[d.title,recipeScene({...d,servings:2,
  ingredients:d.ingredients.map(([name,amount])=>({name,amount}))})]));
const valid=new Set(Object.values(MATERIAL));

function checkMesh({vertices,indices,batches},title){
  const count=vertices.length/12;
  assert.ok(Number.isInteger(count)&&count>0&&indices.length>0,title);
  assert.equal(indices.BYTES_PER_ELEMENT,2);
  assert.ok(vertices.every(Number.isFinite),title);
  const used=new Set();
  for(let i=9;i<vertices.length;i+=12)used.add(vertices[i]);
  for(const material of used)assert.ok(valid.has(material),title+' material '+material);
  assert.ok(used.has(MATERIAL.table)&&used.size>=3,title);
  let cursor=0;
  assert.equal(batches[0].start,0);
  for(const [i,{start,offset,size}] of batches.entries()){
    const span=(batches[i+1]?.start??count)-start;
    assert.ok(span>0&&span<=65535&&size>0&&size%3===0,title);
    assert.equal(offset,cursor,title);
    let highest=0;
    for(let j=offset;j<offset+size;j++)if(indices[j]>highest)highest=indices[j];
    assert.equal(highest,span-1,title+' local index range');
    cursor+=size;
  }
  assert.equal(cursor,indices.length,title);
  return used;
}

test('every basket thumbnail has finite indexed geometry and dish-specific materials',()=>{
  assert.equal(scenes.size,dishes.length);
  const materials=new Map();
  for(const [title,scene] of scenes){
    assert.ok(scene.parts.length,title);
    materials.set(title,checkMesh(makeMesh(scene,true),title));
  }
  const prawns='Prawns with soft scrambled eggs',soup='Tomato egg drop soup';
  assert.deepEqual(Array.from(scenes.get(prawns).parts,p=>p.shape),['curl','scramble','ring']);
  assert.ok(materials.get(prawns).has(MATERIAL.prawn)&&materials.get(prawns).has(MATERIAL.curd));
  assert.equal(scenes.get(soup).mode,'soup');
  assert.deepEqual(Array.from(scenes.get(soup).parts,p=>p.shape),['slice','scramble','ring']);
  assert.ok(materials.get(soup).has(MATERIAL.liquid)&&materials.get(soup).has(MATERIAL.curd));
  const chicken='Soy chicken and spinach rice bowls',rice=scenes.get(chicken);
  assert.equal(rice.method,'seared');
  assert.ok(rice.glaze);
  assert.equal(rice.parts.find(p=>p.shape==='chicken').cut,'sliced');
  assert.equal(rice.parts.find(p=>p.shape==='grain').placement,'base');
  assert.ok(materials.get(chicken).has(MATERIAL.meat)&&materials.get(chicken).has(MATERIAL.grain));
  const pasta='Tuna and tomato wholemeal pasta';
  assert.ok(scenes.get(pasta).tomatoSauce);
  assert.equal(scenes.get(pasta).parts.find(p=>p.name==='Canned tomatoes').shape,'sauce');
  assert.ok(materials.get(pasta).has(MATERIAL.saucedPasta));
});

test('full-size rice bowl crosses the WebGL 16-bit boundary without wrapping indices',()=>{
  const scene=recipeScene({title:'Chicken rice bowl',servings:2,steps:['Slice the chicken and sear.'],
    ingredients:['Jasmine rice','Chicken breast','Broccoli','Carrots','Avocado','Mushrooms','Edamame',
      'Baby spinach','Prawns','Sesame seeds','Soy sauce','Chicken stock'].map(name=>({name,amount:'200 g'}))});
  assert.ok(scene.glaze&&scene.parts.filter(p=>p.shape==='chicken').length===1);
  const mesh=makeMesh(scene);
  assert.ok(mesh.batches.length>1);
  const materials=checkMesh(mesh,scene.title);
  assert.ok(materials.has(MATERIAL.floret)&&materials.has(MATERIAL.prawn));
});
