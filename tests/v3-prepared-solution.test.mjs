import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {preparedV3Explanation,groqV3QuickSchema,geminiV3QuickSchema} from '../api/_knowledge/scan-v3.mjs';
const f=readFileSync(new URL('../js/app.js',import.meta.url),'utf8');
const seg=(a,z)=>f.slice(f.indexOf(a),f.indexOf(z,f.indexOf(a)));
const source=seg('function veScanChoices(','function veAnswersAgree(')+seg('    function veV3OcrOrientationReady(','    async function veSaveDetail(')+seg('    function veV3LocalBlocks(','function veV3SymbolCanonical(');
const question='1. Which conductor is best?\nA. Copper\nB. Wood\nC. Glass\nD. Rubber';
const base={draftId:'x',actualScanVersion:'v3',quickOnly:true,question,answer:'A. Copper',reviewRequired:true,verificationStatus:'choice-consistent'};
const details=preparedV3Explanation(base,'Copper has high electrical conductivity, unlike the other materials.');
test('prepared AI explanations are provisional and never replace contradictory or missing evidence',()=>{
 assert.equal(details.preparedAiSolution,true);assert.match(details.steps,/not independently verified/);
 for(const status of ['choice-unconfirmed','python-disagreement','python-primary-disagreement','interpretation-incomplete','choice-format-recovered'])assert.deepEqual(preparedV3Explanation({...base,verificationStatus:status},'Long enough explanation.'),{});
 assert.deepEqual(preparedV3Explanation({...base,interpretationRepairStatus:'disagreement'},'Long enough explanation.'),{});
 assert.deepEqual(preparedV3Explanation(base,''),{});
 assert.ok(groqV3QuickSchema().json_schema.schema.properties.problems.items.required.includes('explanation'));
 assert.ok(geminiV3QuickSchema().properties.problems.items.required.includes('explanation'));
});
test('tap opens prepared notes locally without API, consent, save or cooldown; unavailable does not dispatch',async()=>{
 const run=new Function('entry','context',source+`
 let veResults=[entry],veQuickContext=new Map([['x',context]]),currentAuthUser={id:'owner'},scanBatchInProgress=false,textSolveInProgress=false,veDetailBusy=false,scanCooldownUntil=Infinity;
 let renders=[],toasts=[],requests=0,consents=0;
 const showToast=x=>toasts.push(x),veV3PreviewRequested=()=>true,veHybridStat=()=>{},document={getElementById:()=>null};
 const veAskScanPermission=()=>{consents++;throw Error('unexpected consent');},callSolveApi=()=>{requests++;throw Error('unexpected request');};
 const renderAutoResultCards=async (rows,opts)=>renders.push({rows,opts});
 return {open:()=>veOpenSolution('x'),stats:()=>({renders,toasts,requests,consents}),canReuse:()=>veV3CanReuseDetail(entry,context)};
 `);
 const ctx={question,image:null,owner:'owner'};
 for(const [entry,context,ready] of [[{...base,...details},ctx,true],[base,ctx,false],[{...base,...details,answer:'B. Copper'},ctx,false],[{...base,...details},{...ctx,question:'changed'},false]]){
  const app=run(entry,context);assert.equal(app.canReuse(),ready);await app.open();const stats=app.stats();
  assert.equal(stats.requests,0);assert.equal(stats.consents,0);assert.equal(stats.renders.length,ready?1:0);
  if(ready){assert.equal(stats.renders[0].rows[0].veOpen,true);assert.equal(stats.renders[0].rows[0].quickOnly,false);assert.equal(stats.renders[0].rows[0].reviewRequired,true);assert.equal(stats.renders[0].opts.save,false);}
  else assert.match(stats.toasts[0],/unavailable/);
 }
});
