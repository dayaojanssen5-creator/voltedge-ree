const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path');
class E{
 constructor(t){this.tag=t;this.children=[];this.dataset={};this._txt='';this.className='';this.classList={contains:k=>this.className.split(' ').includes(k),add:k=>this.className+=' '+k};}
 set textContent(t){this._txt=t;this.children=[];} get textContent(){return this._txt+this.children.map(x=>x.textContent).join(' ');}
 append(...x){this.children.push(...x);} replaceChildren(...x){this.children=x;this._txt='';}
 setAttribute(k,v){this[k]=v;} querySelector(s){return this.all().find(e=>e.className.split(' ').includes(s.slice(1)))||null;}
 all(){return [this,...this.children.flatMap(x=>x.all())];}
}
const root=new E('root'),shell=new E('shell'),store=new Map();let clock=0,account='student',authCallback;
const variant=Number(process.env.VE_TEST_VARIANT||0);assert(Number.isInteger(variant)&&variant>=0&&variant<9);const fixtureMath=Object.create(Math);fixtureMath.random=()=> (variant+.5)/9;
const ctx={console,Date,Intl,Math:fixtureMath,performance:{now:()=>++clock},setInterval:()=>1,clearInterval(){},setTimeout:f=>f(),AbortSignal,
 document:{hidden:false,getElementById:id=>id==='ve-train-root'?root:shell,createElement:t=>new E(t),createElementNS:(ns,t)=>Object.assign(new E(t),{namespaceURI:ns}),addEventListener(){}},
 getActiveUser:()=>({id:account}),supabaseClient:{auth:{onAuthStateChange:f=>authCallback=f,getSession:async()=>({data:{session:{access_token:'test',user:{id:account}}}})}},
 fetch:async url=>({ok:true,json:async()=>({mode:url.endsWith('mock')?'mock':'quiz',priorities:[{subject:'EE',kind:'theory',topic:'Circuits',wrong:2},{subject:'MATH',kind:'solving',topic:'Unknown Topic',wrong:1}]})}),
 localStorage:{getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)},MutationObserver:class{observe(){}},showToast(){},switchTab(){}};
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname,'../experimental/js/knowledge-index.js'),'utf8'),ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname,'../experimental/js/volt-train-bank.js'),'utf8'),ctx);
store.set('ve-train-v1:student',JSON.stringify({cards:{ohm:{level:1,due:Date.now()-10000},power:{level:1,due:Date.now()+100000}},missed:{ohm:2}}));
vm.runInContext(fs.readFileSync(path.join(__dirname,'../experimental/js/volt-train.js'),'utf8'),ctx);
const click=(text)=>{const x=root.all().find(e=>e.tag==='button'&&e.textContent.includes(text));assert(x,text);assert(!x.disabled,text);x.onclick();};
const wait=()=>new Promise(r=>setImmediate(r));
(async()=>{
assert.match(root.textContent,/126 Not yet in review/);assert.match(root.textContent,/1 Due for review/);
click('Due for review');assert.match(root.textContent,/Electric Circuits 1 · 1 formula/);click('Electric Circuits 1 · 1 formula');assert.match(root.textContent,/Memory Retention/);assert.match(root.textContent,/1 available · 1 in this session/);click('All training');
click('Topics to improve');await wait();assert.match(root.textContent,/Circuits/);assert.match(root.textContent,/Unknown Topic/);assert.match(root.textContent,/Review in Vault/);assert.match(root.textContent,/Theory/);assert.match(root.textContent,/Solving/);
click('Practice ›');assert.match(root.textContent,/Reviewing: Circuits · Theory/);click('Start drill');assert(root.textContent.includes(ctx.veTrainBank.make(ctx.veTrainBank.concepts.find(x=>x.id==='kcl'),'concept',variant).prompt),'Exact KCL variant');click('All training');await wait();
const train=root.all().find(e=>e.tag==='button'&&e.textContent==='Train');assert(train);train.onclick();await wait();assert.match(root.textContent,/Electric Circuits 1/);click('Practice ›');assert.match(root.textContent,/1 available · 1 in this session/);click('Start drill');assert(root.textContent.includes(ctx.veTrainBank.make(ctx.veTrainBank.methods.find(x=>x.id==='ohm'),'calc',variant).prompt),'Exact Ohm variant');
account='other';authCallback();assert.match(root.textContent,/128 Not yet in review/);assert.match(root.textContent,/0 Due for review/);assert.doesNotMatch(root.textContent,/Reviewing:/);
console.log('PASS: due grouping and direct retention, assessment misses, unsupported-topic fallback, local Train misses and exact drill, account isolation.');
})().catch(e=>{console.error(e);process.exitCode=1;});
