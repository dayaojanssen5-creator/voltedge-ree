const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const root=path.resolve(__dirname,'..'),loader=fs.readFileSync(path.join(root,'js/portal-loader.js'),'utf8'),html=fs.readFileSync(path.join(root,'index.html'),'utf8');
const flush=()=>new Promise(r=>setImmediate(r));
const initialize=()=>{
 const requests=new Map(),events=[],errors=[];
 const ctx={console:{warn:()=>{},error:e=>errors.push(e.message)},setInterval:()=>0,document:{getElementById:()=>null,querySelector:()=>null,createElement:()=>({remove(){}}),body:{append(tag){events.push(tag.src);requests.set(tag.src,tag);}}}};
 vm.createContext(ctx);const done=vm.runInContext(loader,ctx);
 const app='/js/app.js?v=qa7-2';
 const critical=['/js/scan-access.js?v=retired-1','/js/study-solution.js?v=study-format-1','/js/secure-quiz.js?v=qa7-2','/js/knowledge-index.js?v=2'];
 const complete=(src,error=false)=>{assert(requests.has(src),src);const t=requests.get(src);requests.delete(src);(error?t.onerror:t.onload)();};
 return {requests,events,errors,done,app,critical,complete};
};
(async()=>{
 const a=initialize();
 assert.deepEqual(a.events,a.critical);
 assert(!a.requests.has(a.app));
 for(const src of a.critical.slice(0,3))a.complete(src);
 await flush();assert(!a.requests.has(a.app),'app must wait for every critical dependency');
 a.complete(a.critical[3]);await flush();assert(a.requests.has(a.app));
 a.complete(a.app);await flush();a.complete('/js/progress-sync.js?v=phase5-sync-1');await a.done;
 assert.equal(a.errors.length,0);
 const b=initialize();
 b.complete(b.critical[1],true); // optional study presentation may fail without blocking startup
 for(const src of [b.critical[0],b.critical[2],b.critical[3]])b.complete(src);
 await flush();assert(b.requests.has(b.app));
 b.complete(b.app);await flush();b.complete('/js/progress-sync.js?v=phase5-sync-1');await b.done;assert.equal(b.errors.length,0);
 const c=initialize();c.complete(c.critical[2],true);await c.done;assert(!c.requests.has(c.app));assert.equal(c.errors.length,1);
 assert(html.includes('<link rel="preload" as="script" href="'+a.app+'">'));
 assert(html.indexOf('rel="preload" as="script"')<html.indexOf('cdn.tailwindcss.com/3.4.17'));
 assert(html.includes('/js/portal-loader.js?v=qa7-perf-1'));
 console.log('PASS: four prerequisite modules requested together; app execution waits for all; optional vs required failures handled; exact app preload and loader version verified.');
})().catch(e=>{console.error(e);process.exitCode=1});
