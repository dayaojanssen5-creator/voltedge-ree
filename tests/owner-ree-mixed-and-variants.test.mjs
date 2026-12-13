import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {solveOwnerReasoning} from '../api/_knowledge/reasoning-engine.mjs';
import {identifyOwnerMethodCandidates,isOwnerStudyReference,ownerMethodCandidateContext} from '../api/_knowledge/method-bank.js';

const load=name=>JSON.parse(readFileSync(new URL(name,import.meta.url),'utf8')).cases;
const raw=readFileSync(new URL('../data/vault.js',import.meta.url),'utf8');
const vault=JSON.parse(raw.slice(raw.indexOf('['),raw.lastIndexOf(']')+1));
const references=vault.filter(isOwnerStudyReference).map(e=>({title:e.title,topic:e.topic,formula:e.type==='FORMULA'?e.formula:'',condition:e.condition||e.note,trap:e.trap,verification:e.formulaVerification}));
const mixed=load('./owner-ree-mixed-benchmark.json');
const expanded=load('./owner-ree-novel-benchmark.json');
const variants=load('./owner-ree-holdout-variants.json');
const question=(stem,opts)=>stem+'\n'+opts.split('|').map((x,i)=>'ABCD'[i]+'. '+x).join('\n');

for(const [set,cases,hasMethod] of [['mixed',mixed,false],['expanded',expanded,true],['variants',variants,true]]){
 for(const c of cases){
  const [subject,difficulty,topic]=c;
  const [stem,opts,letter]=c.slice(hasMethod?4:3);
  const q=question(stem,opts);
  test(set+' '+subject+' '+difficulty+' '+topic,()=>{
   const r=solveOwnerReasoning({question:q,answer:''});
   if(set==='mixed'&&topic==='thermodynamic process'){
    assert.equal(r,null);
    assert.equal(identifyOwnerMethodCandidates(q,references).candidates[0]?.title,'Polytropic, Isothermal & Adiabatic Processes');
    return;
   }
   assert.ok(r);
   assert.equal(r.subject,subject);
   assert.ok(r.calculationChecked===true||r.conceptChecked===true);
   assert.equal(r.reviewRequired,false);
   assert.equal(r.answer,letter+'. '+opts.split('|')['ABCD'.indexOf(letter)]);
   if(hasMethod){
    const m=identifyOwnerMethodCandidates(q,references);
    if(c[3]==='reference-required')assert.equal(m.state,'reference-required');
    else assert.equal(m.candidates[0]?.title,c[3]);
   }
  });
 }
}
test('retain ordinary scientific laws without using unverified PEC tables',()=>{
 assert.ok(isOwnerStudyReference({topic:'Thermodynamics',title:'Ideal Gas Law & First Law of Thermodynamics'}));
 assert.ok(isOwnerStudyReference({topic:'Project management',title:'PERT expected activity duration and variance'}));
 assert.equal(isOwnerStudyReference({topic:'PEC formulas',title:'Motor branch circuit'}),false);
});
test('all twenty question IDs get their own method-selection context',()=>{
 const ctx=ownerMethodCandidateContext(expanded.slice(0,20).map((c,i)=>({id:'q'+(i+1),question:question(c[4],c[5])})),references);
 for(let i=1;i<=20;i++)assert.ok(ctx.includes('Question q'+i+' ['));
 assert.ok(ctx.length<=14000);
});
test('unknown or image-dependent prompts do not receive a forced formula',()=>{
 assert.equal(identifyOwnerMethodCandidates('What is the value? A. 2 B. 3 C. 4 D. 5',references).state,'unmatched');
 assert.equal(identifyOwnerMethodCandidates('Calculate the current from the diagram shown below.',references).state,'image-required');
});
