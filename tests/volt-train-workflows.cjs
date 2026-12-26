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
vm.createContext(ctx);for(const f of ['knowledge-index.js','volt-train-bank.js'])vm.runInContext(fs.readFileSync(path.join(__dirname,'../js',f),'utf8'),ctx);
store.set('ve-train-v1:student',JSON.stringify({cards:{power:{level:9,due:Date.now()+100000}},missed:{ohm:2},completed:0}));
// Count expensive reference-index scans and allow a before/after fixture run.
let entryLookups=0;
const originalEntryLookup=ctx.veTrainBank.methodsForEntry;
ctx.veTrainBank.methodsForEntry=id=>{entryLookups++;return originalEntryLookup(id);};
let source=fs.readFileSync(process.env.VE_TRAIN_TEST_SOURCE||path.join(__dirname,'../js/volt-train.js'),'utf8');source=source.replace(/\}\)\(\);\s*$/,'globalThis.testTrain={read,active:()=>session,screen:()=>screen};})();');vm.runInContext(source,ctx);
const state=()=>ctx.testTrain.read(),session=()=>ctx.testTrain.active(),btn=txt=>{const x=root.all().find(e=>e.tag==='button'&&e.textContent.includes(txt));assert(x,txt);assert(!x.disabled,txt);return x;},click=txt=>btn(txt).onclick();
const wait=()=>new Promise(r=>setImmediate(r));
const focus=(mode,id='ohm')=>{const m=ctx.veTrainBank.methods.find(x=>x.id===id);ctx.vePendingTrainTarget={uid:account,subject:m.subject,mode,entry:ctx.veTrainBank.reference(m).row.id};ctx.veTrainApplyTarget();};
const answer=(correct)=>{const q=session().questions[session().index];if(!session().revealed)click('Show choices');const value=correct?q.answer:q.choices.find(x=>x!==q.answer);const b=root.all().find(e=>e.tag==='button'&&e.textContent.slice(3)===value);assert(b,value);b.onclick();return b;};
function finishCurrent(){const b=btn(session().index+1===session().questions.length?'Finish drill':'Next question');b.onclick();return b;}
function drill(mode,wrongId){focus(mode);click(mode==='retention'?'Start review':'Start drill');while(ctx.testTrain.screen()==='session'){const q=session().questions[session().index];const old=answer(q.id!==wrongId);const n=session().responses.length;old.onclick();assert.equal(session().responses.length,n,'stale answer must not double count');const next=finishCurrent();const index=session().index;const completed=state().completed;next.onclick();assert.equal(session().index,index);assert.equal(state().completed,completed,'stale advance must not duplicate completion');}assert.equal(ctx.testTrain.screen(),'done');click('Back to Train');}
(async()=>{
 const lookupStart=entryLookups;
 focus('recall');const focusLookups=entryLookups-lookupStart;
 console.log('Vault-linked Train setup reference lookups:',focusLookups);
 if(!process.env.VE_TRAIN_TEST_SOURCE)assert(focusLookups<=2,'one validation and one setup lookup');
 assert.equal(state().missedSkills.ohm.calc,2);assert.equal(Object.keys(state().cards).length,0);
 drill('recall','ohm');assert.equal(state().missedSkills.ohm.recall,1);assert.equal(state().missedSkills.ohm.calc,2);
 drill('setup','ohm');assert.equal(state().missedSkills.ohm.setup,1);assert.equal(state().missedSkills.ohm.recall,1);
 // Good setup performance resolves setup only; cannot erase separate recall and calculation misses.
 drill('setup',null);assert.equal(state().missedSkills.ohm.setup,undefined);assert.equal(state().missedSkills.ohm.recall,1);assert.equal(state().missedSkills.ohm.calc,2);
 // Local adaptive selects the actual failed skill rather than blindly repeating multiplication.
 click('Topics to improve');await wait();click('Train');await wait();assert.match(root.textContent,/Formula Recall/);assert.match(root.textContent,/Solving/);click('Practice ›');click('Start drill');
 assert.equal(session().questions.length,2);assert.deepEqual([...session().questions.map(q=>q.drillKind)].sort(),['calc','recall']);
 while(ctx.testTrain.screen()==='session'){answer(true);finishCurrent();}
 assert.equal(state().missedSkills.ohm,undefined);assert(state().cards.ohm);click('Back to Train');
 // Speed training measures only active time; inactive time and repeated completion do not inflate it.
 focus('speed');clock=0;click('Start drill');clock=1000;doc.hidden=true;visibilityCallback();clock=13000;doc.hidden=false;visibilityCallback();clock=15000;answer(true);assert.equal(session().responses[0].seconds,3);
 const next=finishCurrent();const count=session().responses.length;next.onclick();assert.equal(session().responses.length,count);clock+=2000;answer(true);const finish=finishCurrent();const completed=state().completed;finish.onclick();assert.equal(state().completed,completed);
 assert.match(root.textContent,/Average active response time/);
 // A missed formula opens the canonical Vault entry, with Train as the return origin.
 focus('speed');click('Start drill');while(ctx.testTrain.screen()==='session'){answer(false);finishCurrent();}
 const q=session().responses[0].q,m=ctx.veTrainBank.methods.find(x=>x.id===q.id),ref=ctx.veTrainBank.reference(m);
 await click('Open Vault');assert.deepEqual(vaultArgs,[ref.row.title,m.subject,'solving','train']);
 account='other';authCallback();assert.equal(state().completed,0);assert.equal(Object.keys(state().missedSkills).length,0);assert.match(root.textContent,new RegExp(ctx.veTrainBank.methods.length+" Not yet in review"));
 // Invalid stored state has no associated account history and cannot crash the module.
 store.set('ve-train-v1:other',JSON.stringify({cards:[null],missedSkills:[],completed:'junk',modules:[]}));
 shell.classList.add('hidden');observer();shell.className='';observer();assert.match(root.textContent,new RegExp(ctx.veTrainBank.methods.length+" Not yet in review"));assert.equal(state().completed,0);
 console.log('PASS: legacy state, separate recall/setup/solving misses, skill-specific recovery, stale click rejection, active-time pause, Vault return origin, account isolation, corrupt storage recovery.');
})().catch(e=>{console.error(e);process.exitCode=1;});
