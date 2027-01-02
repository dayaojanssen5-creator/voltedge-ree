import test from 'node:test';
import assert from 'node:assert/strict';
import {requireScanOwner,scanRoleAllowed} from '../api/_knowledge/scan-access.mjs';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const src=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const ctx=vm.createContext({});vm.runInContext(src('js/scan-access.js')+'\nthis.allowed=veRoleCanScan;',ctx);

test('retired Scan denies every role including owner on client and server',async()=>{
  for(const role of ['owner','beta','regular','admin',null]){
    assert.equal(ctx.allowed(role,'uid'),false);
    assert.equal(await requireScanOwner({
      account:{id:'uid',email_confirmed_at:'date'},
      fetcher:async()=>{throw Error('Retired Scan must not query providers or accounts');}
    }),false);
    assert.equal(scanRoleAllowed([{role}]),false);
  }
  assert.equal(ctx.allowed('owner',null),false);
  assert.equal(scanRoleAllowed([]),false);
});
test('retired solve endpoint returns 410 without inspecting requests or calling providers',()=>{
  const handler=new Function(src('api/solve.js').replace('export default','return'))();
  const headers={};let code,body;
  const request=new Proxy({}, {get(){throw Error('Retired endpoint must not read request');}});
  handler(request,{setHeader(k,v){headers[k]=v;},status(c){code=c;return this;},json(b){body=b;}});
  assert.equal(code,410);assert.equal(body.code,'SCAN_RETIRED');
  assert.match(headers['Cache-Control'],/no-store/);
});
test('Scan is excluded from navigation; calculator and route safeguards stay separate',()=>{
  const client=src('js/app.js');
  assert.match(client,/function veCanUseEngineering\(\)\{return !!currentAuthUser\?\.id&&\['owner','beta'\]\.includes\(veAccountRole\);\}/);
  assert.match(client,/if\(tabName==='guide'&&!veCanScan\(\)\)/);
  for(const name of ['solveCurrentText','handleImageScanAndSolve']){
    const body=client.slice(client.indexOf('async function '+name));
    assert.match(body.slice(0,600),/if\(!veCanScan\(\)\)/);
  }
  const nav=src('index.html').match(/<nav\b[\s\S]*?<\/nav>/)[0];
  assert.doesNotMatch(nav,/data-tab="(?:guide|scan)"/);
});
