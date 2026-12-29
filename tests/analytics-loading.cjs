const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const flush=()=>new Promise(resolve=>setImmediate(resolve));
async function run(prefix){
 const html=read(prefix+'index.html'),loader=read(prefix+'js/portal-loader.js');
 assert.match(html,/<div id="ve-analytics-legacy" hidden style="display:none!important">/);
 assert.match(html,/<div id="ve-analytics-panel"[^>]*><p[^>]*role="status">Loading assessment analytics…<\/p>/);
 assert.match(html,/portal-loader\.js\?v=analytics-loading-1/);
 function element(tag='div'){
  const classes=new Set();
  return {tag,children:[],attrs:{},classList:{contains:k=>classes.has(k),add:k=>classes.add(k),remove:k=>classes.delete(k)},setAttribute(k,v){this.attrs[k]=v},replaceChildren(...nodes){this.children=nodes},append(...nodes){this.children.push(...nodes)},addEventListener(k,v){this[k]=v},remove(){},textContent:''};
 }
 const tab=element(),panel=element(),train=element(),observers=[],requests=[];
 tab.classList.add('hidden');train.classList.add('hidden');
 let vaultFailures=0,scriptAttempts=0, reloads=0;
 const document={getElementById:id=>({'tab-analytics':tab,'ve-analytics-panel':panel,'tab-train':train})[id]||null,createElement:element,body:{append(tag){
  if(tag.src.includes('/analytics-panel.js')){requests.push(tag);scriptAttempts++;return;}
  if(tag.src.includes('/analytics-vault.js')){vaultFailures++;queueMicrotask(()=>tag.onerror());return;}
  queueMicrotask(()=>tag.onload());
 }}};
 const context={document,MutationObserver:class{constructor(fn){this.fn=fn;}observe(el){this.el=el;observers.push(this);}disconnect(){this.el=null;}},console:{warn(){},error(e){throw e}},setInterval(){},location:{reload(){reloads++}}};
 vm.createContext(context);await vm.runInContext(loader,context);await flush();
 assert.equal(scriptAttempts,0,'lazy loading');
 const change=()=>observers.filter(o=>o.el===tab).forEach(o=>o.fn());
 tab.classList.remove('hidden');change();change();await flush();
 assert.equal(scriptAttempts,1,'duplicate observer notifications do not duplicate request');
 assert.equal(panel.children[0].textContent,'Loading assessment analytics…');
 assert.equal(panel.children[0].attrs.role,'status');
 requests[0].onerror();await flush();
 assert.match(panel.children[0].textContent,/could not load/);assert.equal(panel.children[1].textContent,'Try again');
 panel.children[1].click();await flush();assert.equal(scriptAttempts,2);
 assert.equal(panel.children[0].textContent,'Loading assessment analytics…');
 tab.classList.add('vea-enhanced');panel.replaceChildren({textContent:'Verified results'});requests[1].onload();await flush();
 assert.equal(panel.children[0].textContent,'Verified results','optional Vault failure does not overwrite verified results');
 assert(vaultFailures>0);
 tab.classList.add('hidden');change();tab.classList.remove('hidden');change();await flush();assert.equal(scriptAttempts,2);
 // A script can load over HTTP but fail initialization; it must fail closed.
 tab.classList.remove('vea-enhanced');panel.replaceChildren();
 const context2={...context,globalThis:undefined}; // reuse VM with a fresh loader instance
 delete context2.globalThis;
 vm.createContext(context2);await vm.runInContext(loader,context2);await flush();
 assert.equal(scriptAttempts,3);requests[2].onload();await flush();
 assert.match(panel.children[0].textContent,/could not initialize/);panel.children[1].click();assert.equal(reloads,1);
 console.log('PASS '+(prefix||'stable')+' initial hidden legacy, lazy load, delayed load, failure, retry, optional failure, verified result, init failure');
}
(async()=>{for(const p of ['', 'experimental/'])await run(p)})().catch(e=>{console.error(e);process.exitCode=1});
