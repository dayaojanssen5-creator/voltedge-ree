import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runPythonCalculation,solvePythonOffline} from '../tools/scan-python-bridge.mjs';
import {interpretStructuredScan} from '../api/_knowledge/structured-scan.mjs';
const rows=JSON.parse(readFileSync(new URL('./scan-unfamiliar-wording.json',import.meta.url),'utf8')).cases;
const expectedSupported=13; // 12 structured cases + one preexisting determinant = 13 combined; structured alone 12.
const supported=rows.filter(c=>interpretStructuredScan(c[1]));
test('structured set contains 12 supported problems',()=>assert.equal(supported.length,12));
for(const [sub,stem,opts,letter] of supported)test('Python: '+stem,()=>{
 const q=stem+'\n'+opts.split('|').map((v,i)=>'ABCD'[i]+'. '+v).join('\n');
 const out=solvePythonOffline({question:q,answer:''});
 assert.equal(out.status,'solved',JSON.stringify(out));
 assert.equal(out.result.answer,letter+'. '+opts.split('|')['ABCD'.indexOf(letter)]);
 assert.equal(out.result.pythonVerified,true);
});
const guards=[
 {model:'dc',target:'r',given:{v:24,p:0}},
 {model:'dc',target:'r',given:{v:24,p:288,extra:1}},
 {model:'solar',target:'eta',given:{g:800,a:1,p:900}},
 {model:'induction',target:'pc',given:{ns:1800,nr:1900,pg:10000}},
 {model:'carnot',target:'eta',given:{th:200,tc:600}},
 {model:'threePhase',target:'p',given:{v:400,i:10,pf:1.2}},
 {model:'unknown',target:'x',given:{x:1}}
];
for(const g of guards)test('worker rejects '+JSON.stringify(g),()=>assert.notEqual(runPythonCalculation(g).status,'solved'));
test('duplicate equivalent answers require review',()=>{
 const q='A single ideal DC resistor has a resistance of 20 Ω and a power dissipation of 180 W. Determine the current.\nA. 3 A\nB. 3000 mA\nC. 6 A\nD. 9 A';
 assert.equal(solvePythonOffline({question:q}).status,'review');
});
test('missing values never enter worker',()=>assert.equal(solvePythonOffline({question:'An ideal DC resistor dissipates 288 W. Determine its resistance.\nA. 2 Ω\nB. 4 Ω\nC. 6 Ω\nD. 8 Ω'}).status,'unresolved'));
