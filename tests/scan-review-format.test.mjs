import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {test} from 'node:test';
import vm from 'node:vm';
const front=readFileSync(new URL('../js/app.js',import.meta.url),'utf8');
const server=readFileSync(new URL('../api/solve.js',import.meta.url),'utf8');
function segment(source,start,end){const a=source.indexOf(start),b=source.indexOf(end,a);assert.ok(a>=0&&b>a);return source.slice(a,b);}
const browserCode=segment(front,'function veScanChoices(q)','function veAnswersAgree(');
const backendCode=segment(server,'function printedChoices(q)','// Narrow, deterministic review calculations.')+'\n'+segment(server,'function veMatchingChoices(','function attachChoiceLetterIfMissing(');
const browser=vm.runInNewContext(browserCode+'\n({veChoiceConflict,veAnswerIdentity})');
const backend=vm.runInNewContext(backendCode+'\n({veScanQuickChoice})');
const cases=[
  [
    "A. 12 Ω B. 15 Ω C. 21 Ω D. 37 Ω",
    "B (15 Ω)",
    false
  ],
  [
    "A. 30 V B. 40 V C. 60 V D. 1440 V",
    "B (40 V)",
    false
  ],
  [
    "A. 8.00 kW B. 13.86 kW C. 17.32 kW D. 24.00 kW",
    "B (13.86 kW)",
    false
  ],
  [
    "A. 4.200 mA B. 4.235 mA C. 0.420 mA D. 4.350 mA",
    "B (4.235 mA)",
    false
  ],
  [
    "A. Ohm's Law B. Faraday's Law C. Kirchhoff's Current Law D. Lenz's Law",
    "C (Kirchhoff's Current Law)",
    false
  ],
  [
    "A. 12 Ω B. 15 Ω C. 21 Ω D. 37 Ω",
    "B. 15 Ω",
    false
  ],
  [
    "A. 12 Ω B. 15 Ω C. 21 Ω D. 37 Ω",
    "B 15 Ω",
    false
  ],
  [
    "A. 12 Ω B. 15 Ω C. 21 Ω D. 37 Ω",
    "B) 15 Ω",
    false
  ],
  [
    "A. 12 Ω B. 15 Ω C. 21 Ω D. 37 Ω",
    "B (15 Ω) (calculated 15 Ω)",
    false
  ],
  [
    "A. 12 Ω B. 15 Ω C. 21 Ω D. 37 Ω",
    "B (12 Ω)",
    true
  ],
  [
    "A. 12 Ω B. 15 Ω C. 21 Ω D. 37 Ω",
    "B. 12 Ω",
    true
  ],
  [
    "A. 12 Ω B. 15 Ω C. 21 Ω D. 37 Ω",
    "B (15 V)",
    true
  ],
  [
    "A. 12 Ω B. 15 Ω C. 21 Ω D. 37 Ω",
    "B (16 Ω)",
    true
  ],
  [
    "A. 12 Ω B. 15 Ω C. 21 Ω D. 37 Ω",
    "B (15 Ω",
    true
  ],
  [
    "A. 12 Ω B. 15 Ω C. 21 Ω D. 37 Ω",
    "B (15 Ω) extra",
    true
  ],
  [
    "A. 12 Ω B. 15 Ω C. 21 Ω D. 37 Ω",
    "B",
    true
  ],
  [
    "A. 12 Ω B. 15 Ω C. 21 Ω D. 37 Ω",
    "Insufficient information",
    true
  ],
  [
    "A. 12 Ω B. 15 Ω C. 15 Ω D. 37 Ω",
    "B (15 Ω)",
    true
  ],
  [
    "A. 12 Ω B. 15 Ω C. (15 Ω) D. 37 Ω",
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
  ],
  [
    "A. 12 Ω B. 15 Ω C. 21 Ω D. 37 Ω",
    "B (15 Ω)",
    true,
    true
  ]
];
for(const [i,[q,a,expected,prior=false]] of cases.entries())test('choice format case '+(i+1)+': '+a,()=>{const p=backend.veScanQuickChoice({question:q,answer:a,reviewRequired:prior});assert.equal(p.reviewRequired===true||browser.veChoiceConflict(q,p.answer),expected);if(!prior){assert.equal(browser.veChoiceConflict(q,a),expected);assert.equal(p.reviewRequired===true,expected);}if(!expected)assert.equal(browser.veChoiceConflict(q,browser.veAnswerIdentity(q,a).display),false);});
