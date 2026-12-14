import test from 'node:test';
import assert from 'node:assert/strict';
import {directTransformerPlan,directTransformerResult} from '../api/_knowledge/v3-direct-transformer.mjs';
import {screenPythonPlans} from '../api/_knowledge/python-v3-evidence.mjs';

const stem='An ideal single-phase transformer has 800 primary turns and 160 secondary turns. The primary voltage is 120 V RMS. What is the secondary RMS voltage?';
const options='\nA. 12 V\nB. 20 V\nC. 24 V\nD. 600 V';
const choices=t=>[...t.matchAll(/^([A-D])[.)]\s*(.+)$/gm)].map(x=>({letter:x[1],text:x[2]}));
const make=(question,needsImage=false)=>({id:'q1',question,needsImage});
const planOf=s=>directTransformerPlan(make(s),choices);
test('exact photo and numbered equivalent pass the original evidence guard',()=>{
 for(const q of [make(stem+options),make('12. '+stem+options)]){
  const plan=directTransformerPlan(q,choices);
  assert.equal(plan.target,'secondary_voltage');
  assert.deepEqual(plan.givens.secondary_turns,{value:160,unit:'turns'});
  assert.equal(screenPythonPlans([{id:q.id,plan,choices:choices(q.question)}],[q]).accepted.length,1);
 }
});
test('different ratio, winding order, direction, and voltage units are preserved',()=>{
 const q=make('An ideal transformer has 200 secondary turns and 1000 primary turns. The secondary RMS voltage is 0.24 kV. Find the primary RMS voltage in V.');
 const plan=directTransformerPlan(q,choices);
 assert.equal(plan.target,'primary_voltage');
 assert.equal(plan.givens.primary_turns.value,1000);
 assert.deepEqual(plan.givens.secondary_voltage,{value:0.24,unit:'kV'});
 assert.equal(plan.output_unit,'V');
 assert.equal(screenPythonPlans([{id:q.id,plan,choices:[]}],[q]).accepted.length,1);
});
for(const [label,s] of Object.entries({
 'nonideal':stem.replace('ideal','nonideal'),
 'three phase':stem.replace('single-phase','three-phase'),
 'current target':stem.replace('secondary RMS voltage','secondary RMS current'),
 'no RMS source':stem.replace(' V RMS',' V'),
 'peak requested':stem.replace('secondary RMS','secondary peak'),
 'contradictory primary':stem.replace('160 secondary','160 primary'),
 'zero turns':stem.replace('160 secondary','0 secondary'),
 'extra givens':stem.replace('160 secondary turns','160 secondary turns with an impedance drop of 15 V'),
 'voltage on target side':stem.replace('primary voltage','secondary voltage'),
 'multiple questions':stem+' What is the output current?',
 'unsupported output unit':stem.replace(' voltage?',' voltage in mV?'),
 'incomplete options':stem+'\nA. 12 V\nB. 20 V'
}))test('declines direct: '+label,()=>assert.equal(planOf(s),null));
test('diagram-dependent item never takes direct route',()=>{
 assert.equal(directTransformerPlan(make(stem+options,true),choices),null);
});
test('no option is invented for an unmatched choice',()=>{
 const q=make(stem+options),plan=planOf(q.question),record={plan,choices:choices(q.question)};
 const r=directTransformerResult(q,record,{}, {value:23.4,unit:'V',status:'no-matching-choice'});
 assert.equal(r.answer,'23.4 V (no unique matching choice)');
 assert.equal(r.calculationChecked,false);
 assert.equal(r.reviewRequired,true);
});
