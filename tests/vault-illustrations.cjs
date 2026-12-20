const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const illustrations=require('../js/vault-illustrations.js');
const ctx=vm.createContext({});vm.runInContext(fs.readFileSync(path.join(__dirname,'../data/vault.js'),'utf8')+';globalThis.items=vaultData;',ctx);
assert.equal(illustrations.titles.length,7);
const cases=[
 [[24,6],[4,96]],
 [[6,3],[9,2]],
 [[30,2,8],[6,24]],
 [[9,3,6],[6,3]],
 [[8,2,3],[7]],
 [[3,4],[5,Math.atan2(4,3)*180/Math.PI,.8,.6,4/3]],
 [[20,30],[400*Math.sin(Math.PI/3)/9.81,100/(2*9.81),20/9.81]]
];
const close=(a,b)=>assert(Math.abs(a-b)<=1e-9*Math.max(1,Math.abs(b)),a+' != '+b);
function node(tag){
 const e={tag,children:[],attrs:{},listeners:{},classList:{add(){}},append(...xs){this.children.push(...xs)},replaceChildren(...xs){this.children=xs},setAttribute(k,v){this.attrs[k]=v},addEventListener(k,v){this.listeners[k]=v},querySelector(){return null}};
 Object.defineProperty(e,'valueAsNumber',{get(){return this.value===''?NaN:Number(this.value)}});
 return e;
}
global.document={createElement:node,createElementNS:(_,tag)=>node(tag)};
function all(root,tag){return (root.tag===tag?[root]:[]).concat(root.children.flatMap(x=>all(x,tag)));}
for(const [i,title] of illustrations.titles.entries()){
 const item=ctx.items.find(x=>x.type==='FORMULA'&&x.title.toLowerCase()===title);
 assert(item,title+' not in Vault');
 const [inputs,want]=cases[i];illustrations.evaluate(title,inputs).values.forEach((v,j)=>close(v,want[j]));
 assert.equal(illustrations.evaluate(title,[NaN,...inputs.slice(1)]),null);
 const config=illustrations.getModel(title);
 const low=config.fields.map(f=>f.min),high=config.fields.map(f=>f.max);
 for(const x of [low,high])assert(illustrations.evaluate(title,x).values.every(Number.isFinite));
 assert.equal(illustrations.evaluate(title,[config.fields[0].max+1,...inputs.slice(1)]),null);
 const card=node('article');assert(illustrations.attach(item,card));const graphic=all(card,'svg')[0],fields=all(card,'input'),result=all(card,'p').at(-1);
 assert(graphic.children.length>0);assert.equal(fields.length,inputs.length);
 const initial=result.textContent;
 fields[0].value=String(config.fields[0].min);fields[0].listeners.input();
 assert.notEqual(result.textContent,initial);assert(graphic.children.length>0);
 fields[0].value='';fields[0].listeners.input();assert.match(result.textContent,/allowed ranges/);assert.equal(graphic.children.length,0);
 all(card,'button')[0].listeners.click();assert.equal(result.textContent,initial);assert(graphic.children.length>0);
}
assert.equal(illustrations.evaluate("ohm's law and basic dc power",[24,0]),null);
assert.equal(illustrations.evaluate("kirchhoff's current and voltage laws",[1,2,9]).values[0],-6);
assert.equal(illustrations.getModel('__proto__'),null);
console.log('PASS: 7 real formula entries, independent numerical expectations, boundary/invalid values, diagrams redraw on input, reset restores values; synthetic DOM, not browser.');
