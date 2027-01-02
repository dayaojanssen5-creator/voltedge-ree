const {test}=require('node:test');const assert=require('node:assert/strict');const vm=require('node:vm');const fs=require('node:fs');const path=require('node:path');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
function fixture(){
  let focused=false; const nodes=new Map(),dialogs=[],stored=new Map();
  function el(){return {style:{setProperty(){}},getBoundingClientRect:()=>({left:10,top:70,bottom:126,width:100}),scrollHeight:200,dataset:{},attrs:{},children:[],isConnected:true,textContent:'',classList:{contains:()=>false},append(...xs){this.children.push(...xs);},setAttribute(k,v){this.attrs[k]=v;},removeAttribute(k){delete this.attrs[k];},addEventListener(k,fn){this[k]=fn;},focus(){focused=true;},close(){this.open=false;},remove(){this.isConnected=false;},showModal(){this.open=true;},querySelector(k){if(!this.map)this.map=new Map();if(!this.map.has(k))this.map.set(k,el());return this.map.get(k);},querySelectorAll(k){return k==='[data-intro-tab]'?this.querySelector('.ve-intro-tabs').children:[];}};}
  const active=el(), nav=el(), document={activeElement:active,body:{append(d){dialogs.push(d);}},getElementById(id){if(!nodes.has(id))nodes.set(id,el());return nodes.get(id);},querySelector(q){if(q==='dialog[open]')return dialogs.find(x=>x.open);if(q.startsWith('nav['))return nav;return null;},createElement:el};
  const context={document,window:{innerWidth:934,innerHeight:900,addEventListener(){},removeEventListener(){}},localStorage:{getItem:k=>stored.get(k),setItem:(k,v)=>stored.set(k,v)}};vm.runInNewContext(read('js/onboarding.js'),context);
  const latest=()=>dialogs.at(-1);return {api:context.veIntro,latest,document,nav,stored,focused:()=>focused};
}
test('new accounts get five steps; completed or skipped tour stays dismissed per account',async()=>{
  const f=fixture(),saves=[];let user={id:'a',user_metadata:{ve_intro_v1:'pending'}};
  const ctx={getUser:()=>user,canAuto:()=>true,save:async id=>{saves.push(id);return true;}};
  f.api.bind(ctx);const d=f.latest();assert.equal(d.open,true);assert.equal(d.querySelector('[data-intro-title]').textContent,'Home');
  assert.equal(d.querySelector('[data-intro-back]').disabled,true);
  for(const title of ['Vault','Train','Quiz','Analytics']){d.querySelector('[data-intro-next]').onclick();assert.equal(d.querySelector('[data-intro-title]').textContent,title);}
  d.querySelector('[data-intro-back]').onclick();assert.equal(d.querySelector('[data-intro-title]').textContent,'Quiz');
  d.querySelector('[data-intro-next]').onclick();assert.equal(d.querySelector('[data-intro-next]').textContent,'Finish');
  assert.equal(f.nav.querySelector('[data-tab="analytics"]').attrs['data-ve-intro-highlight'],'');
  assert.equal(f.nav.querySelector('[data-tab="quiz"]').attrs['data-ve-intro-highlight'],undefined);
  d.querySelector('[data-intro-next]').onclick();await new Promise(setImmediate);assert.deepEqual(saves,['a']);assert.equal(f.stored.get('ve-intro-v1:a'),'done');assert.equal(f.focused(),true);assert.equal(f.nav.querySelector('[data-tab="analytics"]').attrs['data-ve-intro-highlight'],undefined);
  f.api.bind(ctx);assert.equal(f.latest(),d);assert.equal(d.open,false);
  user={id:'b',user_metadata:{ve_intro_v1:'pending'}};f.api.bind(ctx);assert.equal(f.latest().open,true);f.latest().querySelector('[data-intro-skip]').onclick();await new Promise(setImmediate);assert.deepEqual(saves,['a','b']);
  user={id:'c',user_metadata:{ve_intro_v1:'done'}};f.api.bind(ctx);assert.equal(f.latest().open,false);f.api.open();assert.equal(f.latest().open,true);f.api.reset();assert.equal(f.latest().open,false);
});
test('existing accounts can replay and auto-onboarding does not interrupt other routes',()=>{
  const f=fixture();let user={id:'a',user_metadata:{}};const ctx={getUser:()=>user,canAuto:()=>false,save:async()=>true};
  f.api.bind(ctx);assert.equal(f.latest(),undefined);
  f.api.open();assert.equal(f.latest().open,true);f.api.reset();user={id:'b',user_metadata:{ve_intro_v1:'pending'}};f.api.bind(ctx);assert.equal(f.latest().open,false);
});
test('account and owner controls remain grouped and owner panel starts hidden',()=>{
 const html=read('index.html'),app=read('js/app.js'),css=read('css/study-interface.css');
 assert.match(html,/id="ve-owner-center" hidden/);assert.match(html,/id="ve-tour-replay"/);
 for(const id of ['ve-user-directory','ve-beta-management','ve-owner-usage','ve-owner-notifications','ve-privacy-settings'])assert.match(html,new RegExp('<details id="'+id+'"'));
 for(const id of ['ve-users-list','ve-beta-email','ve-notify-events','ve-owner-stats','ve-account-role'])assert.equal((html.match(new RegExp('id="'+id+'"','g'))||[]).length,1);
 assert.match(app,/ve_intro_v1: "pending"/);assert.match(app,/updateUser\(\{data:\{ve_intro_v1:'done'\}\}\)/);assert.match(css,/#ve-account-settings #ve-users-list \{[^}]*max-height:360px/);
});

test('tour displays each real page in sequence and returns to its original page without starting a quiz',()=>{const f=fixture(),visits=[];let tab='analytics';const user={id:'owner',user_metadata:{ve_intro_v1:'done'}};f.api.bind({getUser:()=>user,canAuto:()=>false,getTab:()=>tab,navigate:next=>{tab=next;visits.push(next);return true;},save:async()=>true});f.api.open();assert.equal(tab,'home');const d=f.latest();for(const page of ['vault','train','quiz','analytics']){d.querySelector('[data-intro-next]').onclick();assert.equal(tab,page);}d.querySelector('[data-intro-back]').onclick();assert.equal(tab,'quiz');d.querySelector('[data-intro-skip]').onclick();assert.equal(tab,'analytics');assert.deepEqual(visits,['home','vault','train','quiz','analytics','quiz','analytics']);assert.match(read('js/app.js'),/navigate:tab=>veRunPortalSection\('Tour navigation',\(\)=>switchTab\(tab,false\)\)/);});
