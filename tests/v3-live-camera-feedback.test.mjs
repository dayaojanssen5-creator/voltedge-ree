import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {sourceFallbackPlan} from '../api/_knowledge/v3-source-fallback.mjs';
import {engineeringSourcePlan} from '../api/_knowledge/v3-engineering-source.mjs';
import {mathSourcePlan} from '../api/_knowledge/v3-math-source.mjs';
import {checkPlanEvidence} from '../api/_knowledge/python-v3-evidence.mjs';
const src=readFileSync(new URL('../js/app.js',import.meta.url),'utf8');
const segment=(a,b)=>src.slice(src.indexOf(a),src.indexOf(b));
const [review,aliases]=Function(segment('    function veScanChoices(','// Answer formatting')+segment('    function veV3LocalLabelAliases(','    function veV3CameraIssues(')+segment('function veV3SymbolRisks(','function veV3MarkSymbols(')+'function getScannedQuestionNumber(q){return Number(q.question.match(/^\\d+/)?.[0])||null};return [veV3LocalReview,veV3LocalLabelAliases]')();
const question='5. A 25 µF capacitor is charged to 200 V. Calculate the stored energy.\nA. 5 J\nB. 0.5 J\nC. 2.5 J\nD. 0.25 J';
const primary={question,scanStatus:'OK',needsImage:false};
test('primary text is retained, local digit and unit uncertainty stay visible',()=>{
 const local=question.replace('µF','pF');
 const q=review(primary,{local,comparison:'numeric disagreement',cameraIssues:['quantity-conflict'],suspect:[{id:5,value:'200'}]});
 assert.equal(q.scanStatus,'OK');assert.equal(q.ocrReviewRequired,true);assert.equal(q.question,question);assert.equal(q.localTranscription,local);assert.match(q.ocrEvidence,/provisional/);
});
test('hard holds cannot become provisional',()=>{
 for(const q of [{...primary,scanStatus:'UNREADABLE'},{...primary,marginEvidence:{candidate:5}},{...primary,ocrEvidence:'reader disagreement'},{...primary,question:question.replace('µF','iF')}]){
  assert.equal(review(q,{comparison:'numeric disagreement'}),q);
 }
 for(const q of [{...primary,needsImage:true},{...primary,question:question.replace('D. 0.25 J','')},{...primary,question:question.replace('D. 0.25 J','D. 5 J')}]){
  assert.equal(review(q,{comparison:'numeric disagreement'}).scanStatus,'UNREADABLE');
 }
});
test('unavailable OCR stays review-required and aliases only affect labels',()=>{
 assert.equal(review(primary,{comparison:'unavailable'}).ocrReviewRequired,true);
 assert.equal(aliases('Β. 4 µF; V = Β + Ρ'), 'B. 4 µF; V = Β + Ρ');
});
const fixtures=[
 ['A 230 V source supplies a 46 Ω resistor. Find the current.',['4 A','5 A','6 A','8 A'],'B'],
 ['A series RLC circuit has R = 8 Ω, X_L = 15 Ω and X_C = 9 Ω. Determine its impedance magnitude.',['14 Ω','17 Ω','10 Ω','12 Ω'],'C'],
 ['A four-pole, 60 Hz induction motor operates at 1,746 rpm. Determine its percentage slip.',['2%','4%','5%','3%'],'D'],
 ['A 25 µF capacitor is charged to 200 V. Calculate the stored energy.',['5 J','0.5 J','2.5 J','0.25 J'],'B'],
 ['A balanced three-phase load draws 20 A at 400 V line voltage and 0.85 power factor. Find the real power.',['13.86 kW','6.80 kW','11.78 kW','8.00 kW'],'C'],
 ['A BJT operates in the forward-active region with collector current 4.00 mA and emitter current 4.05 mA. Determine its DC current gain.',['80','81','100','50'],'A'],
 ['An investment of ₱20,000 earns 5% annual compound interest. Determine its future value after three years.',['₱23,000','₱23,152.50','₱24,000','₱22,050'],'B'],
 ['A heat engine operates between reservoirs at 600 K and 300 K. Find its maximum theoretical efficiency.',['25%','75%','40%','50%'],'D'],
 ['Water flows at 2.5 m/s through a pipe with a cross-sectional area of 40 cm². Find the volumetric flow rate.',['10 L/s','100 L/s','1 L/s','0.1 L/s'],'A'],
 ['A steel rod with a cross-sectional area of 200 mm² carries an axial tensile force of 30 kN. Determine the tensile stress.',['60 MPa','100 MPa','150 MPa','200 MPa'],'C'],
 ['Determine the kinetic energy of a 12 kg object moving at 5 m/s.',['60 J','150 J','300 J','120 J'],'B'],
 ['Equipment costing ₱120,000 has a salvage value of ₱20,000 and a useful life of 10 years. Determine its annual straight-line depreciation.',['₱10,000','₱12,000','₱14,000','₱8,000'],'A'],
 ['Find the magnitude of the complex number z = -5 + 12j.',['17','13','7','12'],'B'],
 ['Evaluate the derivative of f(x) = 3x² - 4x + 5 at x = 2.',['4','12','16','8'],'D'],
 ['Two fair dice are rolled. What is the probability that their sum is 7?',['1/12','1/8','1/6','1/4'],'C'],
 ['Evaluate ∫₀² (3x² + 2) dx.',['8','12','16','10'],'B'],
 // Fresh numbers and shuffled distractors, same mathematical methods
 ['A balanced three-phase load draws 15 A at 380 V line voltage and 0.9 power factor. Calculate the real power.',['8.89 kW','9.87 kW','5.13 kW','10.00 kW'],'A'],
 ['Two fair dice are rolled. What is the probability that their sum is 10?',['1/6','1/9','1/12','1/36'],'C'],
 ['Find the magnitude of the complex number w = -8 + 15j.',['15','23','17','8'],'C'],
 ['Evaluate the derivative of f(x) = 2x² + 3x - 1 at x = 4.',['19','20','16','11'],'A'],
 ['A 120 V source supplies a 30 Ω resistor. Find the current.',['2 A','4 A','3 A','6 A'],'B'],
];
const planFor=q=>mathSourcePlan(q)||engineeringSourcePlan(q)||sourceFallbackPlan(q);
test('replay new registered source patterns through actual Python, not answer memorization',()=>{
 const rows=[];
 for(const [stem,opts,expected] of fixtures){
  const choices=opts.map((text,i)=>({letter:'ABCD'[i],text}));
  const question=stem+'\n'+choices.map(c=>c.letter+'. '+c.text).join('\n');
  const plan=planFor({question,needsImage:false});
  assert.ok(plan,stem);assert.equal(checkPlanEvidence(plan,question).status,'source-matched',stem);
  rows.push({stem,plan,choices,expected});
 }
 const py=spawnSync('python3',['-c',`import json,sys
from api._knowledge.v3_engine import calculate,match_choices
for row in json.load(sys.stdin):
 x=calculate(row['plan'])
 m=match_choices(x,row['choices'])
 assert m.get('letter')==row['expected'],(row['stem'],x,m)
`],{input:JSON.stringify(rows),encoding:'utf8',timeout:60000});
 assert.equal(py.status,0,py.stderr);
});
test('three-phase direct plan refuses phase quantities and added ambiguity',()=>{
 const [stem,opts]=fixtures[4];const suffix='\n'+opts.map((text,i)=>'ABCD'[i]+'. '+text).join('\n');
 for(const bad of [stem.replace('line voltage','phase voltage'),stem.replace('balanced','unbalanced'),stem.replace('20 A','20 A per phase'),stem.replace('real power','apparent power')])assert.equal(planFor({question:bad+suffix,needsImage:false}),null,bad);
});
