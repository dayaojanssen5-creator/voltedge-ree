import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {mathSourcePlan} from '../api/_knowledge/v3-math-source.mjs';
import {sourceFallbackPlan} from '../api/_knowledge/v3-source-fallback.mjs';
import {checkPlanEvidence} from '../api/_knowledge/python-v3-evidence.mjs';
import {computedValueAvailable,computedDisplay,applyPythonPrimary} from '../api/_knowledge/python-v3-bridge.mjs';
const make=(stem,opts)=>stem+'\n'+opts.map((x,i)=>'ABCD'[i]+'. '+x).join('\n');
const fixtures=[
 ['An ideal transformer has 800 primary turns and 200 secondary turns. If the primary voltage is 240 V, find the secondary voltage.',['60 V','120 V','480 V','960 V'],'A'],
 ['An ideal transformer has 250 primary turns and 1000 secondary turns. If the secondary voltage is 480 V, find the primary voltage.',['240 V','60 V','120 V','960 V'],'C'],
 ['Find the roots of x² - 7x + 12 = 0.',['2, 6','-3, -4','3, 4','1, 12'],'C'],
 ['Find the real roots of 2x² + 2x - 12 = 0.',['2, -3','3, -2','1, 6','-2, -3'],'A'],
 ['Find the sum of the first 12 terms of an arithmetic progression with first term 5 and common difference 3.',['258','246','228','264'],'A'],
 ['Find the sum of the first 7 terms of an arithmetic progression with first term 8 and common difference 4.',['120','140','112','84'],'B'],
 ['Evaluate ∫₀² (3x² + 2) dx.',['8','12','16','10'],'B'],
 ['Evaluate ∫₁³ (2x + 1) dx.',['10','12','8','6'],'A']
];
test('remaining source gaps and fresh variants solve through real Python',()=>{
 const rows=fixtures.map(([stem,opts,expected])=>{
  const question=make(stem,opts),q={question,needsImage:false},plan=mathSourcePlan(q)||sourceFallbackPlan(q);
  assert.ok(plan,stem); assert.equal(checkPlanEvidence(plan,question).status,'source-matched',stem);
  return {stem,plan,choices:opts.map((text,i)=>({letter:'ABCD'[i],text})),expected};
 });
 const py=spawnSync('python3',['-c',`import json,sys
from api._knowledge.v3_engine import calculate,match_choices
out=[]
for r in json.load(sys.stdin):
 x=calculate(r['plan']); m=match_choices(x,r['choices'])
 assert m.get('letter')==r['expected'],(r['stem'],x,m)
 out.append(dict(x,**m))
print(json.dumps(out))`],{input:JSON.stringify(rows),encoding:'utf8',timeout:60000});
 assert.equal(py.status,0,py.stderr);
 const results=JSON.parse(py.stdout);
 for(let i=0;i<results.length;i++){
  const x=results[i];assert.ok(computedValueAvailable(x));
  const out=applyPythonPrimary({answer:'',pythonInputEvidence:{status:'source-matched'}},x,{question:rows[i].stem},()=>rows[i].choices);
  assert.equal(out.answer,rows[i].expected+'. '+rows[i].choices.find(c=>c.letter===rows[i].expected).text);
 }
 assert.equal(computedDisplay(results[2]),'3, 4');
});
test('distinct real roots require valid quadratic and unique whole-pair choice',()=>{
 const question=make('Find the roots of x² - 7x + 12 = 0.',['3, 4','4, 3','3, 5','1, 12']);
 const plan=mathSourcePlan({question,needsImage:false});
 const py=spawnSync('python3',['-c',`import json,sys
from api._knowledge.v3_engine import calculate,match_choices
p=json.load(sys.stdin); x=calculate(p)
cases=[[{'letter':a,'text':v} for a,v in zip('ABCD',opts)] for opts in [['3, 4','4, 3','3, 5','1, 12'],['3','4','7','12']]]
assert match_choices(x,cases[0])['status']=='ambiguous-choices'
assert match_choices(x,cases[1])['status']=='unparseable-choices'
for e in ['x²+1','x²-2x+1','x-3','x^3-8']:
 p['givens']['expression']=e.replace('²','^2')
 try: calculate(p)
 except ValueError: pass
 else: raise AssertionError(e)
`],{input:JSON.stringify(plan),encoding:'utf8'});assert.equal(py.status,0,py.stderr);
});
const src=readFileSync(new URL('../js/app.js',import.meta.url),'utf8');
const seg=(a,b)=>src.slice(src.indexOf(a),src.indexOf(b));
const recover=Function(seg('    function veScanChoices(','// Answer formatting')+seg('function veV3SymbolCanonical(','function veV3OcrEvidencePart(')+seg('function veV3Registry(','    function veV3CompareTokenLists(')+seg('    function veV3ReaderText(','    function veV3CanRecoverOcr(')+'function getScannedQuestionNumber(q){return Number(q.question.match(/^\\d+/)?.[0])||null};return veV3RecoverBoundedIntegral')();
test('integral recovery requires distinct independent reader, exact text and explicit text-only match',()=>{
 const question=make('20. Evaluate ∫₀² (3x² + 2) dx.',['8','12','16','10']);
 const q={question,scanStatus:'UNREADABLE',needsImage:true,ocrEvidence:'uncertain symbols — review original'};
 const match={question,scanStatus:'OK',needsImage:false};
 assert.equal(recover(q,match,'gemini','groq'),true);
 for(const bad of [{...q,marginEvidence:{}},{...q,digitEvidence:[{}]},{...q,numberConflict:true},{...q,ocrEvidence:'reader disagreement'}])assert.equal(recover(bad,match,'gemini','groq'),false);
 for(const bad of [{...match,needsImage:true},{...match,scanStatus:'UNREADABLE'},{...match,question:question.replace('₀²','₀³')},{...match,question:question.replace('B. 12','B. 13')},{...match,question:question.replace('dx.','dx using the diagram.')}])assert.equal(recover(q,bad,'gemini','groq'),false);
 assert.equal(recover(q,match,'gemini','gemini'),false);
});
test('exact independent text comparison recognizes complete theory strings, never changes transcription',()=>{
 const compare=Function(seg('    function veScanChoices(','// Answer formatting')+seg('function veV3SymbolCanonical(','    function veV3RecoverBoundedIntegral(')+'return veV3CompareLocalOcr')();
 const remote='13. Which process involves the loss of electrons?\nA. Reduction\nB. Neutralization\nC. Condensation\nD. Oxidation';
 const local='13. Which process involves the loss of electrons?\nA. Reduction B. Neutralization\nC. Condensation D. Oxidation';
 assert.equal(compare(local,remote),'full-text comparison');
 assert.notEqual(compare(local.replace('loss','gain'),remote),'full-text comparison');
 assert.notEqual(compare(local.replace('D. Oxidation','D. Corrosion'),remote),'full-text comparison');
});
