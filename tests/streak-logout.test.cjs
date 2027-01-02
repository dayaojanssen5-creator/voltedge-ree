const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const read=p=>fs.readFileSync(require('node:path').join(__dirname,'..',p),'utf8');
const context={};vm.runInNewContext(read('js/login-streak.js'),context);
const e=context.veLoginStreak,D=e.DAY,T=Date.parse('2027-01-02T14:00:00Z');
const plain=x=>JSON.parse(JSON.stringify(x));
test('new account starts at zero, midnight or reload does not award; first return after 24h awards one',()=>{
 const initial=e.next(null,T);assert.deepEqual(plain(initial),{count:0,anchor:T,broken:false});
 for(const t of [T,T+7200000,T+D-1])assert.deepEqual(plain(e.next(initial,t)),plain(initial));
 assert.deepEqual(plain(e.next(initial,T+D)),{count:1,anchor:T+D,broken:false});
});
test('a full 24h between earned days; missed full return window resets to zero and notifies',()=>{
 const one=e.next(e.next(null,T),T+D);
 assert.equal(e.next(one,T+2*D-1).count,1);
 assert.equal(e.next(one,T+2*D).count,2);
 const two=e.next(one,T+2*D);
 const broken=e.next(two,T+4*D);
 assert.deepEqual(plain(broken),{count:0,anchor:T+4*D,broken:true});
 assert.deepEqual(plain(e.next(broken,T+4*D+1)),plain(broken));
 assert.deepEqual(plain(e.next(broken,T+5*D)),{count:1,anchor:T+5*D,broken:false});
});
test('pending state can return later without inventing multiple days; clock rollback earns nothing',()=>{
 const initial=e.next(null,T);assert.equal(e.next(initial,T+10*D).count,1);
 assert.deepEqual(plain(e.next(initial,T-1)),plain(initial));
 assert.equal(e.read({count:1,anchor:-1,broken:false}),null);
});
test('legacy migration preserves recent established streak, flags stale streak, and does not award brand-new accounts',()=>{
 const dates=(prev,curr)=>(Date.parse(curr)-Date.parse(prev))/D;
 assert.equal(e.migrate({streak:1,lastStreakAwardDate:'2027-01-02'},{created_at:new Date(T-1000).toISOString()},T,'2027-01-02',dates).count,0);
 assert.deepEqual(plain(e.migrate({streak:8,lastStreakAwardDate:'2027-01-01'},{},T,'2027-01-02',dates)),{count:8,anchor:T,broken:false});
 assert.equal(e.migrate({streak:8,lastStreakAwardDate:'2026-12-29'},{},T,'2027-01-02',dates).broken,true);
});
test('login metadata is versioned; sync fetches current account, writes transition only, and handles returns',()=>{
 const app=read('js/app.js'),loader=read('js/portal-loader.js');
 assert.match(loader,/login-streak\.js[\s\S]*?app\.js/);
 assert.match(app,/supabaseClient\.auth\.getUser\(\)[\s\S]*?engine\.equal\(prior,next\)[\s\S]*?auth\.updateUser\(\{data:\{\[engine\.KEY\]:next\}\}\)/);
 assert.match(app,/currentAuthUser\?\.id!==id\|\|veLogoutBusy/);
 assert.match(app,/document\.addEventListener\('visibilitychange',\(\)=>\{if\(!document\.hidden\)veStreakOnReturn/);
});
function logoutHarness(signOut){
 const nodes=new Map(),el=id=>{if(!nodes.has(id))nodes.set(id,{id,open:false,disabled:false,textContent:'',hidden:false,classes:new Set(),showModal(){this.open=true;},close(){this.open=false;},addEventListener(){},focus(){this.focused=true;},replaceChildren(){},classList:{add(k){nodes.get(id).classes.add(k)},remove(k){nodes.get(id).classes.delete(k)}}});return nodes.get(id);};
 const app=read('js/app.js'),snippet=app.slice(app.indexOf('    let veLogoutBusy=false;'),app.indexOf('    function veRouteTab()'));
 const ctx={document:{getElementById:el},supabaseClient:{auth:{signOut}},currentAuthUser:{id:'account'},currentUserProfile:{id:'account'},veStreakSession:{id:'account'},veStreakFlight:null,veStreakDismissed:false,lastSolvedDrafts:[1],currentBatchSavedIds:new Set([1]),pendingRegSignup:{},exerciseDeckOpened:true,activeExerciseSubject:'EE',selectedGateSubject:'EE',selectedQuizMode:'MIXED',veRunPortalSection:(_label,fn)=>{try{fn()}catch{}},veResetRole(){throw Error('optional role cleanup failure')},veIntro:{reset(){}},switchAuthMode(){},restoreLastLoginEmail(){}};
 vm.createContext(ctx);vm.runInContext(snippet,ctx);
 return {ctx,el};
}
test('logout control opens native modal, cancel leaves session, sign-out failure leaves portal and allows retry',async()=>{
 const {ctx,el}=logoutHarness(async()=>({error:Error('network')}));
 ctx.requestLogout();assert.equal(el('logout-modal').open,true);
 ctx.closeLogoutModal();assert.equal(el('logout-modal').open,false);
 ctx.requestLogout();await ctx.confirmLogout();
 assert.equal(el('logout-modal').open,true);assert.match(el('logout-feedback').textContent,/Could not log out/);assert.equal(el('logout-confirm').disabled,false);assert.equal(ctx.currentAuthUser.id,'account');
});
test('successful logout clears account and returns to login even if optional cleanup throws',async()=>{
 const {ctx,el}=logoutHarness(async()=>({error:null}));
 ctx.requestLogout();await ctx.confirmLogout();
 assert.equal(ctx.currentAuthUser,null);assert.equal(ctx.currentUserProfile,null);
 assert.equal(el('logout-modal').open,false);assert(el('main-app-shell').classes.has('hidden'));assert.equal(el('login-email').focused,true);
 assert.equal(ctx.veStreakSession,null);
});
test('header and settings logout buttons target accessible native confirmation and notice is dismissible',()=>{
 const html=read('index.html'),css=read('css/study-interface.css');
 assert.match(html,/id="ve-header-logout" type="button" onclick="requestLogout\(\)"[\s\S]*?aria-controls="logout-modal"/);
 assert.match(html,/<dialog id="logout-modal" aria-labelledby="logout-title"/);
 assert.match(html,/id="ve-streak-notice" hidden[\s\S]*?veDismissStreakNotice/);
 assert.match(css,/#ve-header-logout \{[^}]*pointer-events:auto[^}]*-webkit-app-region:no-drag/);
});
test('cloud streak sync writes once per transition, avoids duplicate same-day awards, and handles broken notice',async()=>{
 const app=read('js/app.js'),snippet=app.slice(app.indexOf('    let veStreakSession=null'),app.indexOf('    async function touchActiveDay('));
 let time=T,writes=0,auth={id:'account',created_at:new Date(T).toISOString(),user_metadata:{}};
 const nodes=new Map(),el=id=>{if(!nodes.has(id))nodes.set(id,{id,hidden:true,dataset:{},setAttribute(){}});return nodes.get(id);};
 const profile={id:'account',streak:0};
 const ctx={Date:{now:()=>time},console,veLoginStreak:e,currentAuthUser:auth,veLogoutBusy:false,veStreakTier:n=>n?1:0,getLocalDateKey:()=>new Date(time).toISOString().slice(0,10),getDayDifference:(a,b)=>(Date.parse(b)-Date.parse(a))/D,getActiveUser:()=>profile,document:{getElementById:el,addEventListener(){},hidden:false},window:{addEventListener(){}},supabaseClient:{auth:{getUser:async()=>({data:{user:auth}}),updateUser:async({data})=>{writes++;auth={...auth,user_metadata:{...auth.user_metadata,...data}};return {data:{user:auth}};}}}};
 vm.createContext(ctx);vm.runInContext(snippet,ctx);
 await Promise.all([ctx.syncUserStreakOnLogin(profile),ctx.syncUserStreakOnLogin(profile)]);ctx.veRenderStreak(profile);
 assert.equal(writes,1);assert.equal(el('header-streak').textContent,'0d');
 time=T+D-1;await ctx.syncUserStreakOnLogin(profile);assert.equal(writes,1);
 time=T+D;await ctx.syncUserStreakOnLogin(profile);ctx.veRenderStreak(profile);assert.equal(writes,2);assert.equal(el('header-streak').textContent,'1d');
 time=T+3*D;await ctx.syncUserStreakOnLogin(profile);ctx.veRenderStreak(profile);assert.equal(writes,3);assert.equal(el('header-streak').textContent,'0d');assert.equal(el('ve-streak-notice').hidden,false);assert.equal(el('ve-home-streak-status').textContent,'Streak ended');
 ctx.veDismissStreakNotice();assert.equal(el('ve-streak-notice').hidden,true);
 time=T+4*D;await ctx.syncUserStreakOnLogin(profile);ctx.veRenderStreak(profile);assert.equal(writes,4);assert.equal(el('header-streak').textContent,'1d');assert.equal(el('ve-streak-notice').hidden,true);
});
