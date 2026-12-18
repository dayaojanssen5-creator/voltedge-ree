import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {mathSourcePlan} from '../api/_knowledge/v3-math-source.mjs';
import {checkPlanEvidence,screenPythonPlans} from '../api/_knowledge/python-v3-evidence.mjs';
import {pythonRequests,directPlanSubject,pythonBatch} from '../api/_knowledge/python-v3-bridge.mjs';
const choices=s=>[...s.matchAll(/\n([A-D])\. (.+)/g)].map(m=>({letter:m[1],text:m[2]}));
const q=(id,stem,options=['1','2','3','4'])=>({id,needsImage:false,question:stem+'\n'+options.map((o,i)=>'ABCD'[i]+'. '+o).join('\n')});
const calc=rows=>{
 const code="import json,sys\nfrom api._knowledge.v3_engine import calculate,match_choices\nfrom api._knowledge.vault_v3 import lookup_for_plan\nout=[]\nfor r in json.load(sys.stdin):\n try:\n  a=calculate(r['plan']);a.update(match_choices(a,r['choices']));a['vault']=lookup_for_plan(r['plan']);out.append(dict(id=r['id'],**a))\n except (ValueError,KeyError,TypeError,ZeroDivisionError,OverflowError):out.append(dict(id=r['id'],status='unsupported-or-invalid'))\nprint(json.dumps(out))";
 const r=spawnSync('python',['-c',code],{env:{...process.env,PYTHONUTF8:'1'},encoding:'utf8',input:JSON.stringify(rows),timeout:15000});
 assert.equal(r.status,0,r.stderr);return JSON.parse(r.stdout);
};
const records=batch=>screenPythonPlans(pythonRequests(batch.flatMap(x=>{const p=mathSourcePlan(x);return p?[{batchId:x.id,itemType:'FORMULA',pythonPlan:p}]:[]}),batch,choices),batch).accepted;
test('existing 45 Mathematics numerical questions: 45 source-matched scalar and complex calculations, independent answer keys',()=>{
 const batch=[],key=new Map();
 for(const s of 'ABC'){
  const rows=JSON.parse(readFileSync(new URL('./fixtures/v3-stage2-'+s+'-questions.json',import.meta.url)));
  const answers=JSON.parse(readFileSync(new URL('./fixtures/v3-stage2-'+s+'-key.json',import.meta.url)));
  for(const row of rows.filter(r=>r.subject==='MATH'&&r.kind==='FORMULA'))batch.push({...row,needsImage:false});
  for(const a of answers)key.set(a.id,a.key);
 }
 assert.equal(batch.length,45);
 const plans=records(batch);assert.equal(plans.length,45);
 assert.deepEqual(batch.filter(q=>!plans.some(p=>p.id===q.id)).map(q=>q.id),[]);
 for(const r of plans)assert.equal(directPlanSubject(r.plan),'MATH');
 for(const r of calc(plans)){assert.equal(r.status,'unique-match',r.id);assert.equal(r.letter,key.get(r.id),r.id);}
});
test('unfamiliar inputs: exact values, sign, fractions, units and reordered choices',()=>{
 const variants=[
 ['If f(x)=-2x³+4x, find f′(-2).',['-20','20','-16','0'],'A'],
 ['Evaluate the derivative of ln(5x+2) at x=1.',['1/7','5/7','7/5','5'],'B'],
 ['Evaluate the definite integral of 2x² from x=-1 to x=2.',['3','4','6','9'],'C'],
 ['Evaluate the definite integral of 2e^(2x) from 0 to ln(3)/2.',['3','1','6','2'],'D'],
 ['Find the determinant of the matrix with rows (0,2) and (3,1).',['-6','6','1','0'],'A'],
 ['Find the larger eigenvalue of the matrix with rows (5,0) and (0,-1).',['-1','5','4','6'],'B'],
 ['The square matrix has rows (1,0), and (0,-1). Determine its trace.',['-1','2','0','1'],'C'],
 ['Two fair six-sided dice are rolled independently. What is the probability their sum equals 7?',['1/36','1/12','1/3','1/6'],'D'],
 ['A fair die is rolled twice independently. What is the probability of getting a 2 on exactly one roll?',['5/18','1/36','1/6','1/3'],'A'],
 ['A bag contains 3 red and 5 blue balls. Two balls are drawn without replacement. Find the probability that both are red.',['1/8','3/28','3/8','9/64'],'B'],
 ['Compute the population variance of the data -2,0,2.',['4','2','8/3','1'],'C'],
 ['Compute the population standard deviation of the values -1,1.',['0','2','4','1'],'D'],
 ['A sample consists of -3, 0, and 3. Find the sample variance, using denominator n−1.',['9','6','3','0'],'A'],
 ['Find the magnitude of (6+8i)/(2i).',['10','5','4','2'],'B'],
 ['Determine (6+9i)/(2+3i).',['3i','2','3','9'],'C'],
 ['Find the product (2-3i)(4+5i).',['23-2i','-7+22i','23+2i','8-15i'],'A'],
 ['Find the perpendicular distance from point (0,0) to line 5x+12y−26=0.',['26','13','1','2'],'D'],
 ['Find the distance between points (-1,-2) and (2,2).',['5','7','3','4'],'A'],
 ['Find the slope of a line perpendicular to the line 2x+3y=1.',['-2/3','3/2','2/3','-3/2'],'B'],
 ['An arithmetic progression has first term 5 and common difference -2. Find the sum of its first 6 terms.',['-6','6','0','12'],'C'],
 ['An arithmetic sequence has first term -4 and common difference 3. Find the 5th term.',['4','5','7','8'],'D'],
 ['A geometric series has first term 2 and ratio -2. Find the sum of its first four terms.',['-10','10','-16','16'],'A'],
 ['Solve y′+3y=0, y(0)=20. Find y at x=ln(2)/3.',['40','10','20','5'],'B'],
 ['Two sides of a triangle are 3 and 4 cm, enclosing an angle of 90 degrees. Find the length of the opposite side.',['7 cm','1 cm','5 cm','6 cm'],'C'],
 ['A right triangle has hypotenuse 17 cm and one leg 8 cm. Determine the other leg.',['9 cm','7 cm','16 cm','15 cm'],'D'],
 ['How many distinct committees of 2 can be selected from 7 people if order does not matter?',['21','42','14','7'],'A'],
 ['How many ordered 2-position arrangements can be formed from 6 distinct objects without repetition?',['12','30','15','36'],'B'],
 ['Solve log base 2 of (x+1)=5.',['32','33','31','16'],'C'],
 ['Find the positive root of x²−3x−10=0.',['2','-2','10','5'],'D'],
 ['A rectangle has perimeter 28 m. What is its maximum possible area?',['49 m²','28 m²','196 m²','98 m²'],'A'],
 ['Using one Newton-Raphson iteration for f(x)=x²−5 from x₀=2, find x₁.',['5/2','9/4','2','7/4'],'B'],
 ['For f(x)=x²+4x+1 over all real x, find the minimum value.',['-2','3','-3','1'],'C'],
 ['Apply one bisection step to f(x)=x³−10 on [2,3]. What is the midpoint evaluated in that first step?',['2','3','2.25','2.5'],'D'],
 ['Solve 3x+2y=7 and x−y=4. Find x.',['3','2','1','4'],'A'],
 ];
 const batch=variants.map(([stem,opts],i)=>q('fresh'+i,stem,opts));const plans=records(batch);
 assert.equal(plans.length,batch.length,batch.filter(x=>!plans.some(p=>p.id===x.id)).map(x=>x.id+':'+x.question).join('\n'));
 const actual=calc(plans);for(let i=0;i<actual.length;i++){const r=actual[i];assert.equal(r.status,'unique-match',r.id);assert.equal(r.letter,variants[i][2],r.id);assert.equal(r.vault.referenceOnly,true);}
});
test('source gate rejects altered operands, image dependencies, added assumptions, and dimensions',()=>{
 const row=q('q','If f(x)=4x³, find f′(2).');
 const p=mathSourcePlan(row);assert.equal(checkPlanEvidence(p,row.question).status,'source-matched');
 assert.equal(checkPlanEvidence({...p,givens:{...p.givens,at:'3'}},row.question).status,'source-unconfirmed');
 assert.equal(pythonRequests([{batchId:'q',itemType:'FORMULA',pythonPlan:{...p,givens:{...p.givens,at:'3'}}}],[row],choices).length,0);
 assert.equal(mathSourcePlan({...row,needsImage:true}),null);
 assert.equal(mathSourcePlan(q('bad','If f(x)=4x³, find f′(2) using the graph.')),null);
 assert.equal(mathSourcePlan(q('bad','Find the determinant of the 3×3 matrix with rows (1,2) and (3,4).')),null);
 assert.deepEqual(mathSourcePlan(q('q','If f(x)=4x³, find f′(2).',['9','12','24','48'])),p);
});
test('domain checks and strict exact-choice handling',()=>{
 const plans=records([
 q('none','If f(x)=x³, find f′(2).',['1','2','3','4']),
 q('ambiguous','If f(x)=x³, find f′(2).',['12','12.0','3','4']),
 q('fraction','Evaluate the derivative of ln(2x+1) at x=2.',['0','1','2/5','1/2']),
 q('zero','If f(x)=x², find f′(0).',['0','0i','1','2']),
 q('singular','Solve 2x+2y=4 and x+y=2. Find x.'),
 q('negative','Find the positive root of x²+5x+6=0.'),
 q('unbracketed','Apply one bisection step to f(x)=x³+10 on [2,3]. What is the midpoint evaluated in that first step?'),
 q('invalid','A right triangle has hypotenuse 3 cm and one leg 5 cm. Determine the other leg.'),
 ]);
 assert.equal(plans.length,8);
 assert.deepEqual(calc(plans).map(x=>x.status),['no-matching-choice','ambiguous-choices','unique-match','ambiguous-choices','unsupported-or-invalid','unsupported-or-invalid','unsupported-or-invalid','unsupported-or-invalid']);
});
test('transport ignores an incorrect math method and rejects wrong source',async()=>{
 const rows=records([q('a','If f(x)=x³, find f′(2).',['12','3','6','9'])]);
 const fetcher=async()=>({ok:true,json:async()=>({results:[{id:'a',model:'math_registered',method:'integral',value:12,unit:'1',status:'unique-match',letter:'A'}]})});
 const result=await pythonBatch(rows,{url:'https://test.vercel.app/api/python-v3',secret:'s'.repeat(36),fetcher});assert.equal(result.results.size,0);
});

test('eleven unfamiliar math wording variants preserve source evidence and answer accuracy',()=>{
 const variants=[
 ['Differentiate f(x)=2x³−x and evaluate the result at x=-1',['4','5','6','-5'],'B'],
 ['Find the definite integral of x² between x=0 and x=3',['3','6','9','12'],'C'],
 ['Calculate the determinant for matrix rows (2,5) and (4,1)',['22','18','-8','-18'],'D'],
 ['Find the population variance for the numbers 0,2,4',['8/3','4','2','1'],'A'],
 ['Calculate the distance from (0,0) to (5,12)',['12','13','17','5'],'B'],
 ['Find term 9 of an arithmetic sequence with initial term 2 and difference -2',['-18','-16','-14','14'],'C'],
 ['Find the number of unordered selections of 3 distinct members from 6 people',['120','15','18','20'],'D'],
 ['From a rectangle of perimeter 36 m, find the largest possible area',['81 m²','36 m²','72 m²','144 m²'],'A'],
 ['Compute a single Newton-Raphson step from x0=4 for f(x)=x²−20',['5','4.5','3.5','4'],'B'],
 ['Compute the minimum over real x of x²+8x+10',['10','-4','-6','6'],'C'],
 ['Calculate the product of (1+2i)(3−4i)',['11−2i','-5+2i','-5−2i','11+2i'],'D'],
 ];
 const batch=variants.map(([stem,opts],i)=>q('word'+i,stem+'.',opts));const plans=records(batch);
 assert.equal(plans.length,batch.length,batch.filter(x=>!plans.some(p=>p.id===x.id)).map(x=>x.question).join('\n'));
 for(const [i,r] of calc(plans).entries()){assert.equal(r.status,'unique-match',r.id);assert.equal(r.letter,variants[i][2],r.id);}
});
