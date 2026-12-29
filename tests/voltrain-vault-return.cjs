const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path');
class E{
 constructor(t){this.tag=t;this.children=[];this.dataset={};this._txt='';this.className='';this.classList={contains:k=>this.className.split(' ').includes(k),add:k=>this.className+=' '+k};}
 set textContent(t){this._txt=t;this.children=[];} get textContent(){return this._txt+this.children.map(x=>x.textContent).join(' ');}
 append(...x){this.children.push(...x);} replaceChildren(...x){this.children=x;this._txt='';}
 setAttribute(k,v){this[k]=v;} querySelector(s){return this.all().find(e=>e.className.split(' ').includes(s.slice(1)))||null;}
 all(){return [this,...this.children.flatMap(x=>x.all())];}
}
const root=new E('root'),shell=new E('shell'),store=new Map();let clock=0,account='student',authCallback,visibilityCallback,observer;
let vaultArgs;const random=Object.create(Math);random.random=()=>.2;
const doc={hidden:false,getElementById:id=>id==='ve-train-root'?root:shell,createElement:t=>new E(t),createElementNS:(ns,t)=>Object.assign(new E(t),{namespaceURI:ns}),addEventListener(name,f){if(name==='visibilitychange')visibilityCallback=f;}};
const ctx={console,Date,Intl,Math:random,performance:{now:()=>clock},setInterval:()=>1,clearInterval(){},setTimeout:f=>f(),AbortSignal,document:doc,
 getActiveUser:()=>({id:account}),supabaseClient:{auth:{onAuthStateChange:f=>authCallback=f,getSession:async()=>({data:{session:{access_token:'test',user:{id:account}}}})}},
 fetch:async url=>({ok:true,json:async()=>({mode:url.endsWith('mock')?'mock':'quiz',priorities:[]})}),
 localStorage:{getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)},MutationObserver:class{constructor(f){observer=f;}observe(){}},showToast(){},switchTab(){},veOpenAnalyticsVault:async(...args)=>{vaultArgs=args;return true;}};
vm.createContext(ctx);for(const f of ['knowledge-index.js','volt-train-bank.js'])vm.runInContext(fs.readFileSync(path.join(__dirname,'../experimental/js',f),'utf8'),ctx);
store.set('ve-train-v1:student',JSON.stringify({cards:{power:{level:9,due:Date.now()+100000}},missed:{ohm:2},completed:0}));
// Count expensive reference-index scans and allow a before/after fixture run.
let entryLookups=0;
const originalEntryLookup=ctx.veTrainBank.methodsForEntry;
ctx.veTrainBank.methodsForEntry=id=>{entryLookups++;return originalEntryLookup(id);};
let source=fs.readFileSync(process.env.VE_TRAIN_TEST_SOURCE||path.join(__dirname,'../experimental/js/volt-train.js'),'utf8');source=source.replace(/\}\)\(\);\s*$/,'globalThis.testTrain={read,active:()=>session,screen:()=>screen};})();');vm.runInContext(source,ctx);
const state=()=>ctx.testTrain.read(),session=()=>ctx.testTrain.active(),btn=txt=>{const x=root.all().find(e=>e.tag==='button'&&e.textContent.includes(txt));assert(x,txt);assert(!x.disabled,txt);return x;},click=txt=>btn(txt).onclick();
const wait=()=>new Promise(r=>setImmediate(r));
const focus=(mode,id='ohm')=>{const m=ctx.veTrainBank.methods.find(x=>x.id===id);ctx.vePendingTrainTarget={uid:account,subject:m.subject,mode,entry:ctx.veTrainBank.reference(m).row.id};ctx.veTrainApplyTarget();};
const answer=(correct)=>{const q=session().questions[session().index];if(!session().revealed)click('Show choices');const value=correct?q.answer:q.choices.find(x=>x!==q.answer);const b=root.all().find(e=>e.tag==='button'&&e.textContent.slice(3)===value);assert(b,value);b.onclick();return b;};
function finishCurrent(){const b=btn(session().index+1===session().questions.length?'Finish drill':'Next question');b.onclick();return b;}
function drill(mode,wrongId){focus(mode);click(mode==='retention'?'Start review':'Start drill');while(ctx.testTrain.screen()==='session'){const q=session().questions[session().index];const old=answer(q.id!==wrongId);const n=session().responses.length;old.onclick();assert.equal(session().responses.length,n,'stale answer must not double count');const next=finishCurrent();const index=session().index;const completed=state().completed;next.onclick();assert.equal(session().index,index);assert.equal(state().completed,completed,'stale advance must not duplicate completion');}assert.equal(ctx.testTrain.screen(),'done');click('Back to Train');}

const key=ctx.veTrainBank.reference(ctx.veTrainBank.methods.find(x=>x.id==='ohm')).row.id;
const origin={uid:account,key,title:"Ohm’s law",cat:'EE',view:'FORMULA',topic:'DC circuits',search:'ohm',expanded:[true,false],scroll:420};
let returned=null;ctx.veReturnToVaultTrainOrigin=o=>{returned=o;shell.className='hidden';observer();return true;};
ctx.vePendingTrainTarget={uid:account,subject:'EE',mode:'setup',entry:key,origin};ctx.veTrainApplyTarget();
assert.equal(btn('Back to Vault topic')['aria-label'],'Back to Vault topic: '+origin.title);
click('Back to Vault topic');assert.equal(returned,origin);assert.equal(ctx.testTrain.screen(),'setup');
shell.className='';observer();click('Start drill');assert.equal(ctx.testTrain.screen(),'session');const activeSession=session();
click('Back to Vault topic');assert.equal(session(),activeSession);
shell.className='';observer();assert.equal(session(),activeSession);
// An in-flight drill must not replace the saved origin.
ctx.vePendingTrainTarget={uid:account,subject:'EE',mode:'setup',entry:key,origin:{...origin,title:'Wrong topic'}};ctx.veTrainApplyTarget();
assert.equal(btn('Back to Vault topic')['aria-label'],'Back to Vault topic: '+origin.title);
while(ctx.testTrain.screen()==='session'){answer(true);finishCurrent();}
assert.equal(ctx.testTrain.screen(),'done');click('Back to Vault topic');assert.equal(returned,origin);
shell.className='';observer();account='other';authCallback();assert(!root.all().some(e=>e.tag==='button'&&e.textContent.includes('Back to Vault topic')));
console.log('PASS: Vault-origin setup, paused drill/resume, result return, active-target guard and account isolation.');
// Test actual restore helpers with duplicate titles and different keys.
const file=fs.readFileSync(path.join(__dirname,'../experimental/js/app.js'),'utf8');
const nodes={'vault-topic':{value:'AC'},'vault-search':{value:'resonance'},'ve-handbook-topics':{scrollTop:65},'ve-vault-related-back':{}};
const a={cat:'EE',title:'Resonance',type:'FORMULA',topic:'AC',key:'EE|AC|resonance'},b={...a,topic:'DC',key:'EE|DC|resonance'};const detail=[{open:true},{open:false}];let selected,scrolled,switched=0,allow=true,active='owner';
const c=vm.createContext({veVaultResults:[b,a],veVaultRendered:1,veVaultData:[b,a],veLabsFormulaItems:new Set(),activeVaultCat:'EE',currentAuthUser:{id:'owner'},getActiveUser:()=>({id:active}),veCanUsePractice:()=>allow,veVaultLibraryVisible:()=>true,veHandbookKey:x=>x.key,veHandbookGroup:x=>x.topic,document:{getElementById:id=>nodes[id],querySelectorAll:()=>detail},window:{scrollY:777,scrollTo:x=>scrolled=x.top},requestAnimationFrame:f=>f(),veVaultView:()=>{},setVaultCategory:()=>{},filterVault(){},veHandbookShow:i=>{selected=c.veVaultResults[i]},switchTab(){switched++},showToast(){}});
vm.runInContext(file.slice(file.indexOf('    const veVaultRelatedTrail=[]'),file.indexOf('    function veOpenVaultRelated')),c);
const snapshot=c.veCaptureVaultTrainOrigin(a);assert.equal(snapshot.key,a.key);assert.equal(snapshot.scroll,777);
detail[0].open=false;nodes['vault-topic'].value='different';assert.equal(c.veReturnToVaultTrainOrigin(snapshot),true);assert.equal(selected,a);assert.equal(nodes['vault-topic'].value,'AC');assert.equal(nodes['vault-search'].value,'resonance');assert.equal(detail[0].open,true);assert.equal(scrolled,777);
active='other';assert.equal(c.veReturnToVaultTrainOrigin(snapshot),false);assert.equal(switched,1);active='owner';allow=false;assert.equal(c.veReturnToVaultTrainOrigin(snapshot),false);
console.log('PASS: exact Vault key, filters, accordions, scroll and role guards.');
