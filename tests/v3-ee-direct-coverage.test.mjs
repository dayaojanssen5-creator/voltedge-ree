import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {engineeringSourcePlan} from '../api/_knowledge/v3-engineering-source.mjs';
import {checkPlanEvidence} from '../api/_knowledge/python-v3-evidence.mjs';
import {directStudyDetails} from '../api/_knowledge/v3-source-fallback.mjs';
const cases=[
 ['A two-wire DC feeder is 250 m long one-way. Each conductor has resistance 0.4 Ω/km. The load draws 30 A. Find voltage drop across the complete loop.',6,'V'],
 ['A 30 V source is connected across 2 kΩ and 4 kΩ in series. Find the voltage across the 2 kΩ resistor.',10,'V'],
 ['At a junction, 7 A and 8 A enter; 4 A leaves through one branch. Determine the current leaving through the other branch.',11,'A'],
 ['A six-pole induction motor is supplied at 60 Hz and runs at 1140 rpm. Determine its rotor current frequency.',3,'Hz'],
 ['A balanced wye load has phase resistance 10 Ω, supplied at 200 V line-to-line. Determine line current to the nearest 0.01 A.',11.55,'A'],
 ['A 24 V DC supply feeds three 12 Ω resistors connected in parallel. Determine the total source current.',6,'A'],
 ['A lossless transformer has a 240 V primary and a 48 V secondary. A 15 A secondary current flows. Find primary current.',3,'A'],
 ['A silicon diode with constant 0.7 V forward drop is in series with 430 Ω and a 5 V DC source. Find forward current.',10,'mA'],
 ['A 50 V RMS source supplies a series circuit with resistance 6 Ω and inductive reactance 8 Ω. Find the RMS current.',5,'A'],
 ['A single-phase load absorbs 12 kW and 9 kvar inductive. Find its power factor.',0.8,'1'],
 ['A DC generator delivers 30 A through its armature resistance of 0.2 Ω. Terminal voltage is 100 V; neglect brush drop. Find generated emf.',106,'V'],
 ['A 4 kW motor runs for 45 minutes at its stated electrical input power. Find consumed energy.',3,'kWh'],
 ['A 400-turn coil carries 2.5 A. Find its magnetomotive force.',1000,'A-turns'],
 ['An ideal inverting op-amp has 10 kΩ feedback resistance and 5 kΩ input resistance. With 3 V input and no saturation, find output voltage.',-6,'V'],
 ['For a series RLC circuit with L = 0.1 H and C = 10 µF, find resonant frequency.',159.1549,'Hz'],
 ['On a three-phase base of 50 MVA and 10 kV line-to-line, determine base impedance.',2,'Ω'],
 ['A balanced three-phase load draws 20 A at 400 V line-to-line and 0.8 lagging power factor. Find reactive power.',8.3138,'kvar'],
 ['A cable carries 15 A and has total loop resistance 0.4 Ω. Find power dissipated in the cable.',90,'W'],
 ['A six-pole synchronous generator rotates at 1000 rpm. Determine generated electrical frequency.',50,'Hz'],
 ['A motor delivers 9 kW shaft power while drawing 10 kW electrical power. Find efficiency.',90,'%'],
 ['A Wheatstone bridge is balanced when R1/R2=R3/R4. If R1=20 Ω, R2=30 Ω and R3=40 Ω, find R4.',60,'Ω'],
 ['A transistor has β=120 and base current 50 µA in forward-active operation. Find collector current.',6,'mA'],
 ['An initially uncharged 50 µF capacitor charges through 4 kΩ. Determine the time constant.',0.2,'s'],
 ['Two capacitors of 6 µF and 3 µF are connected in series. Determine equivalent capacitance.',2,'µF'],
 ['A sinusoidal signal completes 240 cycles in 4 s. Determine frequency.',60,'Hz'],
 ['A transformer secondary has 500 turns, frequency 50 Hz and maximum sinusoidal core flux 2 mWb. Determine RMS induced emf using 4.44 factor.',222,'V'],
 ['A six-pole motor operates at 60 Hz with 4% slip. Determine rotor speed.',1152,'rpm'],
 ['An ideal current transformer is rated 200:5 A. If primary current is 80 A, find secondary current.',2,'A'],
 ['A uniform electric field of 500 V/m exists between parallel plates 20 mm apart. Find voltage difference magnitude.',10,'V'],
 ['A three-phase 10 kV load draws 100 A at unity power factor. Find active power in MW.',1.7321,'MW'],
 ['A 100 nF capacitor is charged to 50 V. Find its charge.',5,'µC'],
 ['A sinusoidal voltage has 100 V peak. Determine RMS voltage.',70.7107,'V'],
 ['A copper conductor has cross section 4 mm² and carries 20 A. Find average current density in A/mm².',5,'A/mm²'],
 ['An ideal continuous-conduction buck converter has 24 V DC input and duty ratio 0.25. Find steady-state output voltage.',6,'V'],
 ['A motor develops 20 N·m shaft torque at 1500 rpm. Determine mechanical power.',3.1416,'kW'],
 ['A 24 V battery bank supplies a steady 3 A for 5 hours. Determine charge removed.',15,'Ah'],
 ['A resistor has resistance 4 kΩ. Find its conductance.',0.25,'mS'],
 ['A 60 MVA source has 15% reactance on its own base. Neglect resistance; find three-phase short-circuit MVA at its terminals.',400,'MVA']
];
const q=(stem,opts)=>({needsImage:false,question:stem+'\n'+opts.map((text,i)=>'ABCD'[i]+'. '+text).join('\n')});
test('38 additional EE methods compute unfamiliar values, independent of choice order',()=>{
 const rows=cases.map(([stem,value,unit],i)=>{
 const fmt=n=>String(n)+(unit==='1'?'':' '+unit), opts=[2,3,4].map(x=>fmt(value*x));const pos=i%4;opts.splice(pos,0,fmt(value));
 const row=q(stem,opts),plan=engineeringSourcePlan(row);
 assert.ok(plan,stem);assert.equal(checkPlanEvidence(plan,row.question).status,'source-matched');assert.deepEqual(engineeringSourcePlan(q(stem,[...opts].reverse())),plan);
 return {plan,letter:'ABCD'[pos],choices:opts.map((text,i)=>({letter:'ABCD'[i],text}))};
 });
 const py=spawnSync('python3',['-c',`import json,sys
from api._knowledge.v3_engine import calculate,match_choices
out=[]
for row in json.load(sys.stdin):
 result=calculate(row['plan']); match=match_choices(result,row['choices'])
 assert match.get('letter')==row['letter'],(row,result,match)
 out.append(dict(result,**match))
print(json.dumps(out))
`],{input:JSON.stringify(rows),encoding:'utf8'});
 assert.equal(py.status,0,py.stderr);
 const results=JSON.parse(py.stdout);
 rows.forEach((row,i)=>assert.ok(directStudyDetails(row,results[i],{status:'source-matched'}).steps,row.plan.method));
});
test('extra conditions or changed target do not select a narrow EE formula',()=>{
 for(const stem of [cases[0][0].replace('complete loop','single conductor'),cases[3][0].replace('induction','synchronous'),cases[7][0].replace('constant','variable'),cases[14][0].replace('series','parallel'),cases[22][0].replace('time constant','initial current'),cases[33][0].replace('continuous-conduction','discontinuous-conduction'),cases[37][0].replace('Neglect resistance','Include resistance')])assert.equal(engineeringSourcePlan(q(stem,['1','2','3','4'])),null,stem);
});
