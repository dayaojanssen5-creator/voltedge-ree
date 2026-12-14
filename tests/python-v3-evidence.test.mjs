import test from 'node:test';
import assert from 'node:assert/strict';
import {checkPlanEvidence,screenPythonPlans,applyInputEvidence} from '../api/_knowledge/python-v3-evidence.mjs';
const u=(value,unit)=>({value,unit});
const sym=(target,givens,output_unit)=>({model:'symbolic',target,givens,output_unit});
const electron={model:'electron_escape_speed',givens:{work_function:u(4.52,'eV')},output_unit:'cm/s'};
const piv={model:'center_tap_rectifier_piv',givens:{half_secondary_rms:u(120,'V')},output_unit:'V'};
const rect={model:'center_tap_rectifier_dc_current',givens:{half_secondary_rms:u(120,'V'),load_resistance:u(50,'Ω')},output_unit:'A'};
const dc=sym('power',{voltage:u(100,'V'),current:u(2,'A')},'W');
const cases=[
 ['requested electron unit',electron,'Tungsten has work function 4.52 eV. What is the electron velocity in cm/sec?',true],
 ['wrong output unit',{...electron,output_unit:'m/s'},'Tungsten work function is 4.52 eV. Find electron velocity in cm/sec.',false],
 ['choice leakage',sym('voltage',{current:u(2,'A'),resistance:u(6,'Ω')},'V'),'A 2 A current flows. Find voltage.\nA. 6 Ω\nB. 12 V\nC. 14 V\nD. 15 V',false],
 ['inline choice leakage',sym('voltage',{current:u(2,'A'),resistance:u(6,'Ω')},'V'),'A 2 A current flows. Find voltage. A. 6 Ω B. 12 V C. 13 V D. 14 V',false],
 ['invented value',sym('voltage',{current:u(3,'A'),resistance:u(6,'Ω')},'V'),'A 2 A current flows through 6 Ω. Find voltage.',false],
 ['wrong input unit',sym('voltage',{current:u(2,'mA'),resistance:u(6,'Ω')},'V'),'A 2 A current flows through 6 Ω. Find voltage.',false],
 ['unit alias',sym('voltage',{current:u(2,'A'),resistance:u(6,'Ω')},'V'),'A 2 A current flows through 6 ohms. Find voltage.',true],
 ['wrong target',sym('resistance',{voltage:u(12,'V'),current:u(2,'A')},'Ω'),'A 12 V source supplies 2 A. Find power.',false],
 ['rectifier half voltage',piv,'A center-tapped rectifier delivers 120 Vrms on each side of the secondary center tap. What is the peak inverse voltage across each diode in volts?',true],
 ['end to end not per half',piv,'A center-tapped secondary delivers 120 V end to end. Find PIV.',false],
 ['correct transformer role',sym('full_load_copper_loss',{core_loss:u(500,'W'),efficiency:u(98,'%')},'W'),'The core loss is 500 W, efficiency is 98%. Determine full-load copper loss.',true],
 ['wrong transformer role',sym('full_load_copper_loss',{core_loss:u(700,'W'),efficiency:u(98,'%')},'W'),'The core loss is 500 W, copper loss is 700 W, efficiency is 98%. Determine full-load copper loss.',false],
 ['wrong copper target',sym('copper_loss',{core_loss:u(500,'W')},'W'),'Core loss is 500 W. Determine full-load copper loss.',false],
 ['fraction power factor',sym('real_power',{power_factor:u(.8,'1'),apparent_power:u(10,'kVA')},'kW'),'A load has 10 kVA at 0.8 power factor. Find real power.',true],
 ['half load fraction',sym('copper_loss',{load_fraction:u(.5,'1'),full_load_copper_loss:u(2000,'W')},'W'),'Full-load copper loss is 2000 W, transformer operates at half load. Find copper loss.',true],
 ['scientific notation and comma',sym('voltage',{current:u(.002,'A'),resistance:u(2000,'Ω')},'V'),'A 2 × 10⁻³ A current flows in a 2,000 Ω resistor. Calculate voltage.',true],
 ['generic current not rotor current',sym('current',{voltage:u(100,'V'),resistance:u(20,'Ω')},'A'),'A 100 V source supplies 20 Ω. Find rotor current.',false],
 ['no request',dc,'A 100 V source supplies 2 A.',false],
 ['ampere before sentence period',dc,'A 100 V source supplies 2 A. Find power.',true],
 ['given after question cue',dc,'A 100 V source. Find power if the current is 2 A.',true],
 ['multiple possible same-unit givens',dc,'A 100 V supply drives a 2 A load and a 3 A load. Find power.',false],
 ['hyphenated resistor and requested clause',rect,'A transformer supplies a full wave rectifier with 120 Vrms on each side of the secondary center tap. What is the direct current through a 50-ohm resistor in amperes?',true],
 ['target role not given',sym('full_load_copper_loss',{core_loss:u(700,'W')},'W'),'Copper loss is 700 W. Find full-load copper loss.',false]
];
for(const [name,plan,question,expected] of cases)test(name,()=>assert.equal(checkPlanEvidence(plan,question).status==='source-matched',expected));
test('only matched source plans are dispatched; ambiguous answers remain reviewable',()=>{
 const records=[{id:'a',plan:electron},{id:'b',plan:{...electron,output_unit:'m/s'}},{id:'c',plan:electron}];
 const question='Tungsten has work function 4.52 eV. Find electron velocity in cm/sec.';
 const screened=screenPythonPlans(records,[{id:'a',question,needsImage:false},{id:'b',question,needsImage:false},{id:'c',question,needsImage:true}]);
 assert.deepEqual(screened.accepted.map(r=>r.id),['a']);
 const result=applyInputEvidence({answer:'A. 1.26e6 cm/s'},screened.evidence.get('b'));
 assert.equal(result.answer,'A. 1.26e6 cm/s');assert.equal(result.reviewRequired,true);assert.equal(result.calculationChecked,false);assert.equal(result.verificationStatus,'python-input-unconfirmed');
});

for(const [name,plan,question,expected] of [["BJT valid",{"model":"symbolic","target":"collector_current","givens":{"base_current":{"value":40,"unit":"µA"},"beta_gain":{"value":125,"unit":"1"}},"output_unit":"mA"},"A forward-active BJT has base current 40 µA and beta 125. Find collector current.",true],["BJT swapped",{"model":"symbolic","target":"collector_current","givens":{"base_current":{"value":40,"unit":"µA"},"beta_gain":{"value":125,"unit":"1"}},"output_unit":"mA"},"A BJT has emitter current 40 µA and beta 125. Find collector current.",false],["buck",{"model":"symbolic","target":"output_voltage","givens":{"input_voltage":{"value":48,"unit":"V"},"duty_cycle":{"value":25,"unit":"%"}},"output_unit":"V"},"An ideal buck converter in CCM has input voltage 48 V and duty cycle 25%. Find output voltage.",true],["boost",{"model":"symbolic","target":"duty_cycle","givens":{"input_voltage":{"value":24,"unit":"V"},"output_voltage":{"value":60,"unit":"V"}},"output_unit":"%"},"An ideal boost converter in CCM has input voltage 24 V and output voltage 60 V. Find duty cycle.",true],["RC",{"model":"symbolic","target":"time_constant","givens":{"resistance":{"value":12,"unit":"kΩ"},"capacitance":{"value":5,"unit":"µF"}},"output_unit":"ms"},"An RC circuit contains 12 kΩ and 5 µF. Find the time constant in ms.",true],["stress",{"model":"symbolic","target":"stress","givens":{"force":{"value":10,"unit":"kN"},"area":{"value":200,"unit":"mm²"}},"output_unit":"MPa"},"An axial tensile force of 10 kN acts on area 200 mm². Find stress in MPa.",true],["AP",{"model":"symbolic","target":"nth_term","givens":{"first_term":{"value":4,"unit":"1"},"common_difference":{"value":3,"unit":"1"},"term_count":{"value":9,"unit":"terms"}},"output_unit":"1"},"An arithmetic progression has first term 4 and common difference 3. Find the 9th term.",true],["rotary voltage",{"model":"rotary_adjacent_voltage_ratio","givens":{"phase_count":{"value":3,"unit":"phases"}},"output_unit":"1"},"A 3-phase 3-ring rotary converter has equally spaced rings. Find the ratio of AC voltage between adjacent rings to DC voltage.",true],["rotary current",{"model":"rotary_line_current_ratio","givens":{"phase_count":{"value":6,"unit":"phases"},"efficiency":{"value":100,"unit":"%"},"power_factor":{"value":1,"unit":"1"}},"output_unit":"1"},"A six-phase six-ring rotary converter operates at 100% efficiency and unity power factor. Find the ratio of AC line current to DC current.",true],["rotary mismatched",{"model":"rotary_adjacent_voltage_ratio","givens":{"phase_count":{"value":3,"unit":"phases"}},"output_unit":"1"},"A 3-phase 6-ring rotary converter. Find ratio of AC voltage to DC voltage.",false],["halfwave",{"model":"halfwave_nonideal_avg","givens":{"secondary_rms":{"value":18,"unit":"V"},"forward_voltage":{"value":0.8,"unit":"V"},"series_resistance":{"value":0.3,"unit":"Ω"},"diode_resistance":{"value":0.1,"unit":"Ω"},"load_resistance":{"value":22,"unit":"Ω"}},"output_unit":"V"},"A half-wave rectifier has secondary RMS voltage 18 V, forward voltage 0.8 V, series resistance 0.3 Ω, diode resistance 0.1 Ω, load resistance 22 Ω. Find average output voltage.",true]])test('expanded '+name,()=>assert.equal(checkPlanEvidence(plan,question).status==='source-matched',expected));

const transformerLiveStem = 'An ideal single-phase transformer has 800 primary turns and 160 secondary turns. The primary voltage is 120 V RMS. What is the secondary RMS voltage?';
const transformerOptions = '\nA. 12 V\nB. 20 V\nC. 24 V\nD. 600 V';
const transformerPlan = sym('secondary_voltage', {
 primary_turns:u(800,'turns'),secondary_turns:u(160,'turns'),primary_voltage:u(120,'V')
},'V');
test('live transformer image transcription sends the printed turn counts to Python',()=>{
 const input=[{id:'q1',plan:transformerPlan}];
 const out=screenPythonPlans(input,[{id:'q1',needsImage:false,question:transformerLiveStem+transformerOptions}]);
 assert.deepEqual(out.accepted,input);
 assert.equal(out.evidence.get('q1').status,'source-matched');
});
for(const [name,plan,stem] of [
 ['swapped counts',{...transformerPlan,givens:{...transformerPlan.givens,primary_turns:u(160,'turns'),secondary_turns:u(800,'turns')}},transformerLiveStem],
 ['contradictory counts',transformerPlan,transformerLiveStem.replace('800 primary turns','800 primary turns and 900 primary turns')],
 ['negated count',transformerPlan,transformerLiveStem.replace('800 primary turns','not 800 primary turns')],
 ['different voltage target',transformerPlan,transformerLiveStem.replace('the secondary RMS voltage?','the primary RMS voltage?')],
 ['turns exist only inside a choice',transformerPlan,transformerLiveStem.replace(' and 160 secondary turns','')+'\nA. 160 secondary turns\nB. 20 V\nC. 24 V\nD. 600 V']
]){
 test('transformer still rejects '+name,()=>assert.equal(checkPlanEvidence(plan,stem).status,'source-unconfirmed'));
}

test('first N terms and percent load are grounded, not invented',()=>{
 const ap={model:'symbolic',target:'series_sum',givens:{first_term:{value:12,unit:'1'},common_difference:{value:5,unit:'1'},term_count:{value:20,unit:'terms'}},output_unit:'1'};
 const stem='An arithmetic progression has a first term of 12 and a common difference of 5. Determine the sum of its first 20 terms.';
 assert.equal(checkPlanEvidence(ap,stem).status,'source-matched');
 assert.equal(checkPlanEvidence({...ap,givens:{...ap.givens,term_count:{value:21,unit:'terms'}}},stem).status,'source-unconfirmed');
 const tf={model:'symbolic',target:'efficiency',givens:{rated_va:{value:200,unit:'kVA'},core_loss:{value:1200,unit:'W'},full_load_copper_loss:{value:2400,unit:'W'},load_fraction:{value:75,unit:'%'},power_factor:{value:.8,unit:'1'}},output_unit:'%'};
 const q='A 200 kVA transformer has a core loss of 1,200 W and a full-load copper loss of 2,400 W. Determine its efficiency at 75% load and 0.8 power factor.';
 assert.equal(checkPlanEvidence(tf,q).status,'source-matched');
 const wrong={...tf,givens:{...tf.givens,copper_loss:tf.givens.full_load_copper_loss}};delete wrong.givens.full_load_copper_loss;
 assert.equal(checkPlanEvidence(wrong,q).status,'source-unconfirmed');
 assert.equal(checkPlanEvidence({...tf,givens:{...tf.givens,load_fraction:{value:70,unit:'%'}}},q).status,'source-unconfirmed');
});
