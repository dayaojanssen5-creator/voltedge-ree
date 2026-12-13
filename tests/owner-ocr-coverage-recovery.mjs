import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {ownerQuantityGuard} from '../api/_knowledge/owner-quantity-guard.mjs';

const source = readFileSync(process.env.VE_SCAN_APP || new URL('../js/app.js',import.meta.url),'utf8');
const integrity = source.slice(source.indexOf('// OWNER OCR INTEGRITY START'),source.indexOf('// OWNER CROP RECOVERY END'));
const runStart = source.indexOf('        // Try the normal solve path provisionally');
const runEnd = source.indexOf('        await display(false);',runStart);
assert.ok(runStart >= 0 && runEnd > runStart,'Scan must re-evaluate recovered questions before queuing providers');
const route = source.slice(runStart,runEnd);
const original = '1. A 72-kW load operates at 0.80 lagging power factor. What capacitor-bank rating raises the power factor to 0.96 lagging?\nA. 21.00 kvar\nB. 33.00 kvar\nC. 54.00 kvar\nD. 73.22 kvar';
const recovered = original.replace('73.22','75.00');
const q = (extra={}) => ({id:'p1q1',question:original,needsImage:false,scanStatus:'UNREADABLE',ocrReadFailed:false,ocrIntegrityHold:true,ocrEvidence:'independent OCR unavailable',...extra});
const page = (questions,extra={}) => ({photo:1,questions,extracted:true,extractionCoverageHold:false,...extra});
const test = (p, strictIntegrity=true, recover=false) => {
  const attempts=[];
  const ctx=vm.createContext({
    pages:[p], strictIntegrity, ownerId:'test',uploadId:'test',quickScan:true,veQuickContext:new Map(),solved:new Map(),questionErrors:new Map(),
    veHybridTry:(text)=>{attempts.push(text);return {answer:'B. 33.00 kvar'};}, // stub: this asserts routing, not the formula
    getScannedQuestionNumber:x=>Number(x.question.match(/^\s*(\d+)[.)]/)?.[1]??NaN)
  });
  vm.runInContext(integrity,ctx);
  p.questions.forEach(item => ctx.questionErrors.set(item.id,'held'));
  ctx.veRefreshScanCoverage(p);
  const target=p.questions[0];
  if (recover) {
    assert.equal(p.partial,true,'starts held');
    const chosen=ctx.veRecoveryCandidate(original,recovered,{question:recovered,scanStatus:'OK',needsImage:false},95,1);
    assert.equal(chosen,recovered);
    assert.equal(ctx.veIntegrityLock(target,chosen,'recovered — isolated question and local OCR agree'),true);
    target.ocrIntegrityHold=false;
    ctx.veRefreshScanCoverage(p);
  }
  vm.runInContext(route,ctx);
  return {attempts,solved:ctx.solved,target,p};
};
const checks=[];
const check=(name,fn)=>{fn();checks.push(name);};
check('existing calculation method independently matches both Q1 readings',()=>{
 for (const question of [original,recovered]) {
  const result=ownerQuantityGuard({question});
  assert.match(result?.answer??'',/^B\. 33(?:\.00)? kvar$/);
 }
});
check('recovered exact Q1 reaches local calculation',()=>{
 const t=test(page([q()]),true,true);
 assert.deepEqual(t.attempts,[recovered]); assert.equal(t.p.partial,false);
 assert.equal(t.solved.get('p1q1').answer,'B. 33.00 kvar');
});
check('verified item is not blocked by an unrelated held item',()=>{
 const sibling=q({id:'p1q2',question:original.replace(/^1/,'2'),ocrEvidence:'independent OCR disagreement'});
 const t=test(page([q(),sibling]),true,true);
 assert.deepEqual(t.attempts,[recovered]); assert.equal(t.p.partial,true);
 assert.equal(t.p.verificationHeldCount,1); assert.equal(t.p.unreadableCount,0);
});
for (const field of ['extractionCoverageHold','numberingWarning','overLimit','limitUncertain']){
 check(field+' still blocks local and provisional routes',()=>{
  const t=test(page([q()],{[field]:true}),true,true); assert.equal(t.attempts.length,0);
  assert.notEqual(test(page([q()],{[field]:true})).target.scanStatus,'OK');
 });
}
check('complete question without verification enters normal solve route as provisional',()=>{
 const t=test(page([q()]));assert.equal(t.target.scanStatus,'OK');assert.equal(t.target.ocrProvisional,true);
 assert.equal(t.target.ocrIntegrityHold,true);assert.match(t.target.ocrEvidence,/confirm against photo/);
 assert.equal(t.attempts.length,0); // no automatic local acceptance or hybrid cache write
});
for(const [name,change] of [
 ['known numerical conflict',{ocrEvidence:'independent OCR disagreement'}],
 ['low-confidence reading that disagrees',{localTranscription:recovered}],
 ['crop conflicts despite missing local OCR',{ocrRecovery:recovered}],
 ['unreadable from the extractor',{ocrReadFailed:true}],
 ['image required',{needsImage:true}],
 ['missing choice',{question:original.split('\nD.')[0]}],
 ['duplicated choice',{question:original.replace('73.22','33.00')}],
 ['invalid number',{question:original.slice(3)}]
]){
 check(name+' stays held',()=>{const t=test(page([q(change)]));assert.notEqual(t.target.scanStatus,'OK');assert.equal(t.attempts.length,0);});
}
check('duplicate question number stays held',()=>{
 const t=test(page([q(),q({id:'p1q2'})]));assert.notEqual(t.target.scanStatus,'OK');
});
check('regular scan does not enter owner provisional route',()=>{
 const t=test(page([q()]),false);assert.notEqual(t.target.scanStatus,'OK');
});
check('provisional AI result already has explicit review and cannot go into Method Bank',()=>{
 assert.match(source,/reviewRequired:!!q\.ocrProvisional \|\| !!item\.reviewRequired/);
 assert.match(source,/filter\(x=>!x\.reviewRequired&&\(veAccountRole/);
});
console.log(checks.length+'/'+checks.length+' Scan coverage and provisional routing checks passed');
