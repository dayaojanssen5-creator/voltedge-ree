import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {finishV3Candidate} from '../api/_knowledge/scan-v3.mjs';
import {veV3OcrSignature} from '../api/_knowledge/v3-ocr-symbols.mjs';
import {checkPlanEvidence} from '../api/_knowledge/python-v3-evidence.mjs';
const f=readFileSync(new URL('../js/app.js',import.meta.url),'utf8'),b=readFileSync(new URL('../api/solve.js',import.meta.url),'utf8');
function seg(s,a,b){const i=s.indexOf(a),j=s.indexOf(b,i);assert.ok(i>=0&&j>i);return s.slice(i,j);}
const F=new Function(seg(f,'function veScanChoices(q)','function veAnswersAgree(')+'\nreturn {veScanChoices,veChoiceConflict,veAnswerIdentity};')();
const B=new Function(seg(b,'function printedChoices(q)','// Narrow, deterministic review calculations.')+'\n'+seg(b,'function veV3ChoiceMatch(','function attachChoiceLetterIfMissing(')+'\nreturn {veScanQuickChoice};')();
const O=new Function(seg(f,'function veV3SymbolCanonical(','    function veV3CanRecoverOcr(')+'\nreturn {veV3CompareOcrPart,veV3OcrSignature};')();
const cases=[
  [
    "1. Find impedance.\nA. 12 Ω B. 15 Ω C. 21 Ω D. 37 Ω",
    "B (15 Ω)",
    false
  ],
  [
    "1. Find impedance.\nA. 12 Ω B. 15 Ω C. 21 Ω D. 37 Ω",
    "B. 15 Ω",
    false
  ],
  [
    "1. Find impedance.\nA. 12 Ω B. 15 Ω C. 21 Ω D. 37 Ω",
    "B) 15 Ω",
    false
  ],
  [
    "1. Find impedance.\nA. 12 Ω B. 15 Ω C. 21 Ω D. 37 Ω",
    "B 15 Ω",
    false
  ],
  [
    "1. Find impedance.\nA. 12 Ω B. 15 Ω C. 21 Ω D. 37 Ω",
    "B (15 Ω) (calculated 15 Ω)",
    false
  ],
  [
    "1. Find impedance.\nA. 12 Ω B. 15 Ω C. 21 Ω D. 37 Ω",
    "B. 15 Ω (calculated 15 ohms)",
    false
  ],
  [
    "1. Find impedance.\nA. 12 Ω B. 15 Ω C. 21 Ω D. 37 Ω",
    "B (15 Ω) (calculated 21 Ω)",
    true
  ],
  [
    "1. Find impedance.\nA. 12 Ω B. 15 Ω C. 21 Ω D. 37 Ω",
    "B. 15 Ω (calculated 21 Ω)",
    true
  ],
  [
    "1. Find impedance.\nA. 12 Ω B. 15 Ω C. 21 Ω D. 37 Ω",
    "B (15 Ω) (calculated nonsense)",
    true
  ],
  [
    "1. Find impedance.\nA. 12 Ω B. 15 Ω C. 21 Ω D. 37 Ω",
    "B (15 Ω) (calculated 15 V)",
    true
  ],
  [
    "1. Find impedance.\nA. 12 Ω B. 15 Ω C. 21 Ω D. 37 Ω",
    "B (12 Ω)",
    true
  ],
  [
    "1. Find impedance.\nA. 12 Ω B. 15 Ω C. 21 Ω D. 37 Ω",
    "B (15 V)",
    true
  ],
  [
    "1. Find impedance.\nA. 12 Ω B. 15 Ω C. 21 Ω D. 37 Ω",
    "B",
    true
  ],
  [
    "1. Find impedance.\nA. 12 Ω B. 15 Ω C. 21 Ω D. 37 Ω",
    "B (15 Ω",
    true
  ],
  [
    "1. Find impedance.\nA. 12 Ω B. 15 Ω C. 21 Ω D. 37 Ω",
    "B (15 Ω) extra",
    true
  ],
  [
    "1. Find impedance.\nA. 12 Ω B. 15 Ω C. 21 Ω D. 37 Ω",
    "B. 15 Ω (calculated 1e-999 Ω)",
    true
  ],
  [
    "A. 8.00 kW B. 13.86 kW C. 17.32 kW D. 24.00 kW",
    "B (13.86 kW) (calculated 13.8564 kW)",
    false
  ],
  [
    "A. 8.00 kW B. 13.86 kW C. 17.32 kW D. 24.00 kW",
    "B (13.86 kW) (calculated 13.84 kW)",
    true
  ],
  [
    "A. Ohm's Law B. Faraday's Law C. Kirchhoff's Current Law D. Lenz's Law",
    "C (Kirchhoff's Current Law)",
    false
  ],
  [
    "A. 12 Ω B. 15 Ω C. (15 Ω) D. 37 Ω",
    "B (15 Ω)",
    true
  ],
  [
    "A. 12 Ω B. 15 Ω C. 15 Ω D. 37 Ω",
    "B (15 Ω)",
    true
  ],
  [
    "A. 12 Ω B. 15 Ω C. 21 Ω",
    "B (15 Ω)",
    true
  ],
  [
    "A. sin(x) B. cos(x) C. tan(x) D. cot(x)",
    "B (cos(x))",
    false
  ],
  [
    "A. (x) + (y) B. x + y C. x-y D. xy",
    "A. (x) + (y)",
    false
  ]
];
for(const [question,answer,expected] of cases)test('choice: '+answer,()=>{assert.equal(F.veChoiceConflict(question,answer),expected);assert.equal(B.veScanQuickChoice({question,answer}).reviewRequired===true,expected);assert.equal(finishV3Candidate({answer,required:'target',givens:'source'},{question,needsImage:true},{choices:F.veScanChoices}).verificationStatus==='choice-unconfirmed',/^[A-D][.)]?$/.test(answer.trim())?false:expected);});
const ocr=[
  [
    "-5 A",
    "5 A",
    "conflict"
  ],
  [
    "35 µA",
    "36 µA",
    "conflict"
  ],
  [
    "1e3 W",
    "3 W",
    "conflict"
  ],
  [
    "9 Ω",
    "9 ohm",
    "agree"
  ],
  [
    "9 kΩ",
    "9 kohms",
    "agree"
  ],
  [
    "9 kΩ",
    "9 Mohm",
    "conflict"
  ],
  [
    "1.2 X 10 ^ -3 A",
    "1.2e-3 A",
    "agree"
  ],
  [
    "1e-999 A",
    "0 A",
    "conflict"
  ],
  [
    "1e+ A",
    "1 A",
    "conflict"
  ],
  [
    "1e3 W",
    "1000 W",
    "agree"
  ],
  [
    "0.8 leading",
    "0.8 lagging",
    "conflict"
  ],
  [
    "primary voltage 240 V",
    "secondary voltage 240 V",
    "conflict"
  ],
  [
    "5 V not",
    "5 V",
    "incomplete"
  ],
  [
    "25 °C",
    "25 °F",
    "conflict"
  ]
];
for(const [a,b,want] of ocr)test('OCR: '+a+' / '+b,()=>{assert.equal(O.veV3CompareOcrPart(a,b),want);for(const x of [a,b])assert.equal(O.veV3OcrSignature(x),veV3OcrSignature(x));});
test('preserve prior reviews and reject contradictory legacy calculation',()=>{const question=cases[0][0];assert.equal(B.veScanQuickChoice({question,answer:'B (15 Ω)',reviewRequired:true}).reviewRequired,true);assert.equal(finishV3Candidate({answer:'B (15 Ω)',required:'target',givens:'source'},{question,needsImage:false},{choices:F.veScanChoices,check:()=>({answer:'B. 15 Ω (calculated 21 Ω)',calculationChecked:true})}).verificationStatus,'legacy-disagreement');});

const sourceFixtures=[["2 X 10 ^ -3",0.002,true],["2 X 10 ^ -3",-3,false],["1e-999",0,false],["1e-310",0,false],["2 × 10 ^ -3",0.002,true],["2 × 10 ^ -3",-3,false],["2e+",2,false],["2e+",0,false],["2 × 10 ^ - 3",3,false],["2 * 10^-3",0.002,true],["-2e-3",-0.002,true]];
for(const [literal,value,expected] of sourceFixtures)test('source literal '+literal+' vs '+value,()=>{const plan={model:'symbolic',target:'voltage',givens:{current:{value,unit:'A'},resistance:{value:6,unit:'Ω'}},output_unit:'V'};assert.equal(checkPlanEvidence(plan,'A '+literal+' A current flows through 6 Ω. Find voltage.').status==='source-matched',expected);});
for(const [a,b] of [['0.8 leading','0.8 lagging'],['primary voltage 240 V','secondary voltage 240 V']])test('server critical qualifier '+a,()=>{assert.notEqual(veV3OcrSignature(a),veV3OcrSignature(b));assert.equal(O.veV3OcrSignature(a),veV3OcrSignature(a));assert.equal(O.veV3OcrSignature(b),veV3OcrSignature(b));});
