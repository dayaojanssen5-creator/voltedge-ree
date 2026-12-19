import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {engineeringSourcePlan} from '../api/_knowledge/v3-engineering-source.mjs';
import {checkPlanEvidence} from '../api/_knowledge/python-v3-evidence.mjs';

const cases=[
 ['A machine costs ₱80,000 and has a salvage value of ₱8,000 after 6 years. Using straight-line depreciation, determine its book value after 2 years.','56000 PHP','book_value_sl'],
 ['A refrigerator extracts 15 kJ of heat per cycle from its cold space and requires 5 kJ of work per cycle. Find its coefficient of performance.','3','refrigerator_cop'],
 ['A static liquid has density 1000 kg/m³ and an open surface. Use g=10 m/s². Determine the gauge pressure at a depth of 2 m.','20 kPa','hydrostatic_gauge'],
 ['A body is displaced 3 m in the direction of a constant 25 N force. Determine the work done by that force.','75 J','work_aligned'],
 ['A 2 kg cart moving right at 3 m/s strikes a 4 kg cart moving left at 6 m/s. The carts stick together. Determine the final signed velocity (right positive).','-3 m/s','inelastic_opposed'],
 ['A reversible heat engine operates between a hot reservoir at 600 K and a cold reservoir at 240 K. Find its thermal efficiency.','60 %','carnot_efficiency'],
 ['A weightless simply supported beam of span 8 m carries a downward point load of 1000 N at 2 m from its left support. Determine the right support reaction.','250 N','beam_reaction_n'],
 ['Find the net force on a 9 kg object accelerating at 3 m/s².','27 N','net_force'],
 ['A 3 kg sample of water is heated by 20 °C without phase change. Its specific heat is 4.2 kJ/(kg·°C). Determine the heat absorbed.','252 kJ','sensible_heat'],
 ['A full circular pipe of internal diameter 20 cm carries incompressible liquid at mean speed 2 m/s. Determine volumetric flow in L/s.','62.8319 L/s','pipe_flow_cm'],
 ['A body of mass 10 kg moves at 4 m/s. Determine its translational kinetic energy.','80 J','kinetic_energy'],
 ['An unrestrained rod has length 3 m and linear expansion coefficient 15×10⁻⁶ /°C. Its temperature increases by 20 °C. Determine its extension.','0.9 mm','thermal_extension_micro'],
 ['A prismatic bar under uniform axial tension carries 48 kN on cross-sectional area 240 mm². Calculate normal stress.','200 MPa','axial_stress'],
 ['A sealed rigid tank of volume 0.1 m³ contains ideal gas at 120 kPa absolute and 300 K. The gas is heated to 450 K. Determine the final absolute pressure.','180 kPa','rigid_tank_pressure'],
 ['A single investment of ₱10,000 earns 10% nominal annual interest compounded twice per year. Determine its future value after 2 years.','12155.06 PHP','semiannual_interest'],
];
const q=(s,opts=['1','2','3','4'])=>({needsImage:false,question:s+'\n'+opts.map((v,i)=>'ABCD'[i]+'. '+v).join('\n')});
test('15 unseen ESAS variants are source matched and computed by Python',()=>{
 const rows=cases.map(([stem,correct,method],i)=>{
  const [num,...unitParts]=correct.split(' '),unit=unitParts.join(' ');
  const v=Number(num), wrong=[v*2,v*3,v*4].map(n=>n+(unit?' '+unit:''));
  const choices=[...wrong];const pos=i%4;choices.splice(pos,0,correct);
  const source=q(stem,choices),plan=engineeringSourcePlan(source);
  assert.ok(plan,stem);assert.equal(plan.method,method);assert.equal(checkPlanEvidence(plan,source.question).status,'source-matched');
  assert.deepEqual(engineeringSourcePlan(q(stem,[...choices].reverse())),plan);
  return {plan,letter:'ABCD'[pos],choices:choices.map((text,i)=>({letter:'ABCD'[i],text}))};
 });
 const py=spawnSync('python3',['-c',`import json,sys
from api._knowledge.v3_engine import calculate,match_choices
for row in json.load(sys.stdin):
 result=calculate(row['plan']); match=match_choices(result,row['choices'])
 assert match.get('letter')==row['letter'],(row,result,match)
`],{input:JSON.stringify(rows),encoding:'utf8'});
 assert.equal(py.status,0,py.stderr);
});
test('ESAS safeguards reject incompatible physical assumptions and source ambiguity',()=>{
 for(const stem of [
  cases[2][0].replace('gauge pressure','absolute pressure'),
  cases[4][0].replace('The carts stick together.','The carts rebound.'),
  cases[5][0].replace('reversible','irreversible'),
  cases[6][0].replace('weightless','heavy'),
  cases[8][0].replace('without phase change','including a phase change'),
  cases[9][0].replace('full circular','partially filled circular'),
  cases[11][0].replace('unrestrained','restrained'),
  cases[13][0].replace('sealed rigid tank','flexible tank'),
  cases[14][0].replace('nominal annual','effective annual'),
 ]) assert.equal(engineeringSourcePlan(q(stem)),null,stem);
 assert.equal(engineeringSourcePlan(q(cases[0][0],['1','2','3'])),null);
});
