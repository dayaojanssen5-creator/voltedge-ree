import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mathSourcePlan} from '../api/_knowledge/v3-math-source.mjs';
import {checkPlanEvidence} from '../api/_knowledge/python-v3-evidence.mjs';
const cases=[
 ['How many distinct unordered groups of 4 can be selected from 15 people?','1,365','combination'],
 ['Two sides of a triangle are 4 m and 8 m with included angle 60°. Determine the opposite side.','6.9282 m','cosine_rule'],
 ['Evaluate the definite integral of 3x² + 2 from x = -2 to x = 1.','15','integral'],
 ['A bag has 3 red balls and 7 blue balls. Draw two without replacement. Find the probability that both are blue.','0.4667','two_blue'],
 ['Find the determinant of the 2×2 matrix with rows (-2, 5) and (3, 4).','-23','determinant'],
 ['Apply one Newton–Raphson iteration from x₀ = 3 to f(x) = x² - 5. Find x₁.','2.3333','newton_step'],
 ['Find the larger root of -2x² − 6x + 8 = 0.','1','larger_root'],
 ['A geometric series begins with 4 and common ratio -2. Determine the sum of its first 4 terms.','-20','gp_sum'],
 ['Solve dy/dx = 0.4y with y(0) = 3. Find y at x = 2.','6.6766','exponential_ode'],
 ['Determine the modulus of the complex number -9 + 12j.','15','complex_magnitude'],
 ['For the data 1, 3, 5, 7, 9, compute the sample variance using denominator n−1.','10','sample_variance'],
 ["For f(x) = 2x³ + 3x² - 4x, evaluate f′(-3).",'32','derivative'],
 ['Find the distance between (-4, 5) and (4, -10).','17','point_distance'],
 ['An arithmetic sequence has first term 18 and common difference -3. Find term number 8.','-3','ap_term'],
 ['Find the perpendicular distance from point (-3, 5) to the line 3x + 4y - 1 = 0.','2','point_line_distance'],
];
const q=(s,opts=['1','2','3','4'])=>({needsImage:false,question:s+'\n'+opts.map((v,i)=>'ABCD'[i]+'. '+v).join('\n')});
test('15 new Mathematics variants use source-bound Python methods regardless of choice order',()=>{
 const rows=cases.map(([stem,correct,method],i)=>{
  const [num,...unitParts]=correct.split(' '),unit=unitParts.join(' ');
  const v=Number(num.replaceAll(',','')), choices=[2,3,4].map(n=>Number((v*n).toFixed(4))+(unit?' '+unit:''));
  const pos=i%4;choices.splice(pos,0,correct);
  const source=q(stem,choices),plan=mathSourcePlan(source);
  assert.ok(plan,stem);assert.equal(plan.method,method);assert.equal(checkPlanEvidence(plan,source.question).status,'source-matched');
  assert.deepEqual(mathSourcePlan(q(stem,[...choices].reverse())),plan);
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
test('math source rules reject altered target, assumptions, ambiguous choices and image dependency',()=>{
 for(const stem of [
  cases[0][0].replace('unordered','ordered'),
  cases[3][0].replace('without replacement','with replacement'),
  cases[5][0].replace('one Newton','two Newton'),
  cases[10][0].replace('sample variance','sample standard deviation'),
  cases[10][0].replace('n−1','n'),
  cases[11][0].replace('f′','f'),
  cases[13][0].replace('Find term number','Find sum up to term number'),
 ]) assert.equal(mathSourcePlan(q(stem)),null,stem);
 assert.equal(mathSourcePlan(q(cases[0][0],['1','2','3'])),null);
 assert.equal(mathSourcePlan({...q(cases[0][0]),needsImage:true}),null);
});
