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
test('quick prompt requires unified interpretation; detailed prompt requires pythonPlan',()=>{
 const quick=buildV3Prompt(true,'auto'),detail=buildV3Prompt(false,'auto');
 assert.ok(quick.includes('"interpretation":'));
 assert.ok(quick.includes('Do not return pythonPlan'));
 assert.ok(quick.includes('write interpretation FIRST'));
 assert.ok(detail.includes('"pythonPlan":null'));
 assert.ok(detail.includes('Every item MUST contain pythonPlan'));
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

import {sourceFallbackPlan} from '../api/_knowledge/v3-source-fallback.mjs';
const examples=[
 ['An ideal boost converter operating in continuous conduction mode has an input voltage of 24 V and a duty cycle of 40%. Determine output voltage.','output_voltage'],
 ['A lossless transmission line has an inductance of 1.2 mH/km and a capacitance of 12 nF/km. Find characteristic impedance.','characteristic_impedance'],
 ['A 150 kVA transformer has core loss 800 W and full-load copper loss 1,600 W. Determine efficiency at 60% load and 0.85 power factor.','efficiency'],
 ['A four-pole, 60 Hz induction motor runs at 1,710 rpm. Determine rotor frequency.','rotor_frequency'],
 ['A balanced three-phase load draws 20 A from a 380 V line-to-line supply at 0.9 lagging power factor. Determine real power.','real_power']
];
for(const [stem,target] of examples)test('source fallback '+target,()=>{
 const question=stem+'\nA. 1\nB. 2\nC. 3\nD. 4';
 const p=sourceFallbackPlan({question,needsImage:false});
 assert.equal(p?.target,target);
 assert.equal(route(question,p).length,1);
 assert.equal(sourceFallbackPlan({question,needsImage:true}),null);
 const mutated=question.replace('A. 1','A. 9999');
 assert.deepEqual(sourceFallbackPlan({question:mutated,needsImage:false}),p);
 assert.equal(sourceFallbackPlan({question:question.replace('Determine','Do not determine').replace('Find','Do not find'),needsImage:false}),null);
});
test('BJT emitter and beta complete a coupled equation chain',()=>{
 const p=plan(['bjt_gain'],'base_current',{emitter_current:q(4.04,'mA'),beta_gain:q(100,'1')},'µA');
 const r=route('A forward-active BJT has emitter current 4.04 mA and beta 100. Find base current.',p);
 assert.equal(r.length,1);
 assert.deepEqual(r[0].plan.relations,['bjt_gain','bjt_kcl']);
});
test('written pole count alias and scaled power factor',()=>{
 const motor=plan(['synchronous_speed','motor_slip','rotor_frequency'],'rotor_frequency',{poles:q(8,'count'),frequency:q(60,'Hz'),rotor_rpm:q(870,'rpm')},'Hz');
 assert.equal(route('An eight-pole, 60 Hz induction motor runs at 870 rpm. Find rotor frequency.',motor).length,1);
 const ac=plan(['three_phase_va','ac_real_power'],'real_power',{line_current:q(20,'A'),line_voltage:q(380,'V'),power_factor:q(90,'%')},'kW');
 const question='A balanced three-phase load draws 20 A from a 380 V line-to-line supply at 0.9 lagging power factor. Determine real power.';
 assert.equal(route(question,ac).length,1);
 assert.equal(route(question,{...ac,givens:{...ac.givens,power_factor:q(80,'%')}}).length,0);
});


test('work function is not sufficient to solve photon-driven photoelectron velocity',()=>{
 const p={model:'electron_escape_speed',givens:{work_function:q(4,'eV')},output_unit:'m/s'};
 assert.equal(route('An electron has a work function of 4 eV. Determine its escape speed.',p).length,1);
 assert.equal(route('A photoelectron is emitted when a photon strikes a metal. The electron has a work function of 4 eV. Find the speed of the electron.',p).length,0);
});
