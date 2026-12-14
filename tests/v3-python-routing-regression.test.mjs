import test from 'node:test';
import assert from 'node:assert/strict';
import {buildV3Prompt} from '../api/_knowledge/scan-v3.mjs';
import {directTransformerPlan} from '../api/_knowledge/v3-direct-transformer.mjs';
import {pythonRequests} from '../api/_knowledge/python-v3-bridge.mjs';
import {screenPythonPlans} from '../api/_knowledge/python-v3-evidence.mjs';
const q=(value,unit)=>({value,unit});
const plan=(relations,target,givens,output_unit)=>({model:'symbolic',relations,target,givens,output_unit});
const choices=()=>[];
function route(question,p,needsImage=false){
 const batch=[{id:'synthetic',question,needsImage}];
 const proposed=pythonRequests([{batchId:'synthetic',itemType:'FORMULA',pythonPlan:p}],batch,choices);
 return screenPythonPlans(proposed,batch).accepted;
}
test('quick and detailed prompt explicitly require pythonPlan',()=>{
 for(const quick of [true,false]){
  const prompt=buildV3Prompt(quick,'auto');
  assert.ok(prompt.includes('"pythonPlan":null'));
  assert.ok(prompt.includes('Every item MUST contain pythonPlan'));
 }
});
test('grouped winding counts pass direct plan and source check',()=>{
 const question='An ideal transformer has 2,400 primary turns and 600 secondary turns. The primary voltage is 360 V RMS. Determine secondary voltage.';
 const p=directTransformerPlan({question,needsImage:false},choices);
 assert.equal(p.givens.primary_turns.value,2400);
 assert.equal(route(question,p).length,1);
});
const cases=[
 ['An ideal boost converter in continuous conduction mode supplies 48 V from a 16 V DC input. Determine duty cycle.',plan(['boost_ideal'],'duty_cycle',{input_voltage:q(16,'V'),output_voltage:q(48,'V')},'%')],
 ['A balanced three-phase load draws 12 A from a 415 V line-to-line supply at 0.85 power factor. Find real power.',plan(['three_phase_va','ac_real_power'],'real_power',{line_voltage:q(415,'V'),line_current:q(12,'A'),power_factor:q(.85,'1')},'kW')],
 ['A six-pole, 50 Hz induction motor runs at 960 rpm. Find percentage slip.',plan(['synchronous_speed','motor_slip'],'slip',{poles:q(6,'poles'),frequency:q(50,'Hz'),rotor_rpm:q(960,'rpm')},'%')],
 ['A lossless transmission line has inductance 0.8 mH/km and capacitance 8 nF/km. Find characteristic impedance.',plan(['lossless_impedance'],'characteristic_impedance',{inductance_per_length:q(.8,'mH/km'),capacitance_per_length:q(8,'nF/km')},'Ω')],
 ['A 75 kVA transformer has core loss 500 W and full-load copper loss 900 W. Determine efficiency at half load and 0.9 power factor.',plan(['transformer_output','transformer_copper_loss','transformer_efficiency'],'efficiency',{rated_va:q(75,'kVA'),load_fraction:q(.5,'1'),power_factor:q(.9,'1'),core_loss:q(500,'W'),full_load_copper_loss:q(900,'W')},'%')]
];
for(const [question,p] of cases)test('source route '+p.target,()=>assert.equal(route(question,p).length,1));
test('source guard refuses diagram, wrong unit, invented value, incompatible condition, and swapped directional voltage',()=>{
 const [question,p]=cases[0];
 assert.equal(route(question,p,true).length,0);
 assert.equal(route(question,{...p,givens:{...p.givens,input_voltage:q(16,'mV')}}).length,0);
 assert.equal(route(question,{...p,givens:{...p.givens,input_voltage:q(99,'V')}}).length,0);
 assert.equal(route(question.replace('continuous','discontinuous'),p).length,0);
 assert.equal(route(question,{...p,givens:{input_voltage:q(48,'V'),output_voltage:q(16,'V')}}).length,0);
 assert.equal(route(cases[3][0].replace('lossless','lossy'),cases[3][1]).length,0);
});
