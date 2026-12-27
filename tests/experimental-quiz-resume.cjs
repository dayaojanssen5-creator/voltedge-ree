const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
class Element {
 constructor(tag='div'){this.tag=tag;this.children=[];this.className='';this.attrs={};this.disabled=false;this.hidden=false;this.style={};this._text='';this.classList={contains:c=>this.className.split(' ').includes(c),add:(...cs)=>this.className=[...new Set([...this.className.split(' '),...cs])].join(' '),remove:(...cs)=>this.className=this.className.split(' ').filter(c=>!cs.includes(c)).join(' '),toggle:(c,y)=>{const b=y??!this.classList.contains(c);b?this.classList.add(c):this.classList.remove(c);return b;}};}
 append(...xs){for(const x of xs){if(typeof x==='object')x.parentElement=this;this.children.push(x);}}
 replaceChildren(...xs){this.children=[];this._text='';this.append(...xs);}
 get textContent(){return this._text+this.children.map(x=>typeof x==='string'?x:x.textContent).join('');}
 set textContent(t){this._text=String(t);this.children=[];}
 querySelectorAll(s){return this.children.flatMap(x=>typeof x==='object'?[...(s.split(',').includes(x.tag)?[x]:[]),...x.querySelectorAll(s)]:[]);}
 contains(x){return this===x||this.children.some(c=>c===x||(typeof c==='object'&&c.contains(x)));}
 setAttribute(k,v){this.attrs[k]=v;} hasAttribute(k){return k in this.attrs;} removeAttribute(k){delete this.attrs[k];}
 getClientRects(){return [1];} focus(){} scrollIntoView(){}
}
const elements=new Map(),get=id=>{if(!elements.has(id))elements.set(id,new Element());return elements.get(id);};
const document={getElementById:get,createElement:t=>new Element(t),createDocumentFragment:()=>new Element(),body:new Element()};
const pending=[],timers=new Map(),toasts=[];let time=0,serial=0;
const ctx={console,document,currentAuthUser:{id:'A'},AbortSignal,selectedGateSubject:'EE',selectedQuizMode:'MIXED',veHasUnfinishedCloudQuiz:()=>false,getActiveUser:()=>ctx.currentAuthUser,supabaseClient:{auth:{getSession:async()=>({data:{session:{user:{...ctx.currentAuthUser},access_token:'fixture'}}})}},fetch:(_url,opts)=>new Promise(resolve=>pending.push({body:JSON.parse(opts.body),reply:(data,status=200)=>resolve({ok:status<400,json:async()=>data})})),showToast:x=>toasts.push(x),typesetMath:()=>{},veReadHistory:()=>[],veSaveVaultRecord:async()=>{},veSyncQuizModes:()=>{},syncGatePickerUI:()=>{},syncRatingDisplay:()=>{},setTimeout:(fn,ms)=>{const i=++serial;timers.set(i,{fn,at:time+ms});return i;},clearTimeout:i=>timers.delete(i)};
vm.createContext(ctx);vm.runInContext(fs.readFileSync(path.join(__dirname,'../experimental/js/secure-quiz.js'),'utf8'),ctx);
const q=ctx.veSecureQuiz,flush=()=>new Promise(r=>setImmediate(r)),next=async action=>{await flush();assert(pending.length);const p=pending.shift();assert.equal(p.body.action,action);return p;};
const hide=id=>get(id).classList.contains('hidden'),gate=()=>hide('exercise-level-gate'),deck=()=>!hide('exercise-questions-list'),loading=()=>!hide('ve-quiz-restore'),start=()=>get('open-selected-exercise-btn'),list=get('exercise-questions-list');
const active=(id='a',expiresInMs=60000)=>({attempt:id,subject:'MATH',type:'MIXED',page:1,pages:10,completed:false,answered:0,expiresInMs,items:[{position:1,topic:'Algebra',kind:'THEORY',difficulty:'easy',prompt:'Fixture '+id,choices:['0','1','2','3'],selected:null}]});
const empty={attempt:null,items:[]};
function tick(ms){time+=ms;for(const [i,t] of [...timers])if(t.at<=time){timers.delete(i);t.fn();}}
(async()=>{
 let t=q.enter(),p=await next('resume');assert(loading()&&gate()&&!deck()&&start().disabled);await q.start('EE','MIXED');assert.equal(pending.length,0);p.reply(active());await t;assert(deck()&&gate()&&!loading()&&q.locked());assert.match(list.textContent,/Fixture a/);assert(!list.textContent.includes('Final answer'));
 // Fresh account begins check while an old response is still in flight.
 t=q.enter();p=await next('resume');q.reset();ctx.currentAuthUser={id:'B'};const t2=q.enter(),p2=await next('resume');assert(loading()&&gate()&&!deck()&&!list.textContent.includes('Fixture a'));
 p.reply(active('stale-A'));await t;assert(loading()&&!deck()&&!list.textContent.includes('stale-A'));
 p2.reply({error:'Network down'},503);await t2;assert(loading()&&gate()&&!deck()&&!hide('ve-quiz-restore-retry')&&start().disabled);await q.start('MATH','MIXED');assert.equal(pending.length,0);
 t=q.enter();p=await next('resume');p.reply(empty);await t;assert(!loading()&&!gate()&&!deck()&&!q.locked());assert.equal(get("ve-quiz-eval-note").textContent,"Choose a subject and question type.");
 // Start then expiry. The picker cannot unlock early and stale timers are discarded.
 t=q.start('MATH','MIXED');p=await next('start');p.reply(active('B',1000));await t;assert(q.locked()&&deck());tick(999);assert(q.locked());tick(1);assert(!q.locked()&&!gate()&&!deck());
 // Existing deck remains visible during a background resume outage.
 t=q.start('MATH','MIXED');p=await next('start');p.reply(active('B2',5000));await t;assert(q.locked());
 t=q.enter();p=await next('resume');assert(deck()&&q.locked());p.reply({error:'Temporary outage'},503);await t;assert(deck()&&q.locked());
 // Timer is canceled by account reset; old account response cannot overwrite C.
 q.reset();ctx.currentAuthUser={id:'C'};t=q.enter();p=await next('resume');p.reply(active('C',10000));await t;tick(5000);assert(q.locked()&&list.textContent.includes('Fixture C'));tick(5000);assert(!q.locked()&&!deck());
 console.log('PASS: initial mask, blocked start, server-deck lock, no pre-answer solution, in-flight account switch, stale response isolation, failure retry-only, empty state, timer boundary, background resume failure, reset cancels old timers.');
})().catch(e=>{console.error(e);process.exitCode=1});
