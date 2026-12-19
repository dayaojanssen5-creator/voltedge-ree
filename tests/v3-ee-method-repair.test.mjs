import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {engineeringSourcePlan} from '../api/_knowledge/v3-engineering-source.mjs';
import {checkPlanEvidence} from '../api/_knowledge/python-v3-evidence.mjs';

const items=[
 ['A balanced three-phase feeder carries 20 A; resistance is 0.5 Ω per conductor. Calculate total resistive loss.', ['200 W','600 W','300 W','100 W'],'B'],
 ['The balanced three-phase line has 0.4 Ω resistance per phase conductor and carries 25 A line current. Determine its total copper loss.', ['750 W','250 W','500 W','1000 W'],'A'],
 ['At full load, a transformer has 800 W copper loss. Find copper loss at 25% rated current.', ['200 W','50 W','800 W','400 W'],'B'],
 ['A transformer has full-load copper loss of 1200 W. Determine its copper loss when operating at 75% of rated current.', ['450 W','900 W','1200 W','675 W'],'D'],
 ['A 15 kW load operates at 0.6 lagging power factor. Compute reactive power before correction.', ['9 kvar','20 kvar','25 kvar','12 kvar'],'B'],
 ['The load absorbs 8 kW of real power at a lagging power factor of 0.8. Determine its reactive power.', ['10 kvar','8 kvar','6 kvar','4 kvar'],'C'],
 ['An ideal 0.4 H inductor carries 5 A DC. Find its stored magnetic energy.', ['2 J','5 J','10 J','1 J'],'B'],
 ['A linear inductor of 0.5 H carries a current of 6 A. Find magnetic energy stored.', ['9 J','3 J','18 J','6 J'],'A'],
 ['A DC motor draws 3 A from a 60 V supply. Find its electrical input power.', ['20 W','180 W','63 W','360 W'],'B'],
 ['Find inductive reactance of a 25 mH inductor at 60 Hz.', ['9.4248 Ω','1.5 Ω','9424.8 Ω','0.025 Ω'],'A'],
 ['A 20 µF capacitor is connected to a 100 Hz sinusoidal supply. Determine its capacitive reactance.', ['0.0126 Ω','79.5775 Ω','79577.5 Ω','2000 Ω'],'B'],
];
const q=(s,o)=>({needsImage:false,question:s+'\n'+o.map((v,i)=>'ABCD'[i]+'. '+v).join('\n')});
test('fresh EE formula cases match independently computed values, not option letters',()=>{
 const rows=items.map(([stem,opts,letter])=>{
  const item=q(stem,opts),plan=engineeringSourcePlan(item);
  assert.ok(plan,stem);
  assert.equal(checkPlanEvidence(plan,item.question).status,'source-matched');
  const shuffled=q(stem,[opts[3],opts[1],opts[0],opts[2]]);
  assert.deepEqual(engineeringSourcePlan(shuffled),plan);
  return {plan,letter,choices:opts.map((text,i)=>({letter:'ABCD'[i],text}))};
 });
 const py=spawnSync('python3',['-c',`import json,sys
from api._knowledge.v3_engine import calculate,match_choices
for row in json.load(sys.stdin):
 result=calculate(row['plan'])
 m=match_choices(result,row['choices'])
 assert m.get('letter')==row['letter'],(row,result,m)
`],{input:JSON.stringify(rows),encoding:'utf8'});
 assert.equal(py.status,0,py.stderr);
});
test('ambiguous conductor loss, wrong target, extra conditions, and incomplete choices fail closed',()=>{
 for(const stem of [
 'A balanced three-phase line carries 20 A; resistance is 0.5 Ω. Determine total copper loss.',
 'A balanced three-phase line carries 20 A; resistance is 0.5 Ω for the complete loop. Determine total copper loss.',
 'A 15 kW load operates at 0.6 leading power factor. Find reactive power before correction.',
 'At full load, a transformer has 800 W iron loss. Find copper loss at 25% rated current.',
 'A 0.4 H inductor carries 5 A peak sinusoidal current. Find its stored magnetic energy.',
 'A 15 kW load operates at 0.6 lagging power factor. Find the apparent power.',
 ])assert.equal(engineeringSourcePlan(q(stem,['1','2','3','4'])),null,stem);
 assert.equal(engineeringSourcePlan(q(items[0][0],['1','2','3'])),null);
});
