import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {sourceFallbackPlan} from '../api/_knowledge/v3-source-fallback.mjs';
import {checkPlanEvidence} from '../api/_knowledge/python-v3-evidence.mjs';
const s=readFileSync(new URL('../js/app.js',import.meta.url),'utf8');
const [risk,check]=Function(s.slice(s.indexOf('    async function veV3DigitEvidence('),s.indexOf('    async function veV3ReadSpread('))+s.slice(s.indexOf('    function veV3CameraIssues('),s.indexOf('function veV3SymbolCanonical('))+'return [veV3CameraIssues,veV3DigitEvidence]')();
for(const [a,b,label] of [
 ['C. 400 Amp and 60 Volts','C. 100 Amp and 60 Volts','quantity-conflict'],
 ['B. 3556','B. 35.56','choice-value-conflict'],
 ['1 dB, 3 dB','1 dB, 2 dB, 3 dB','quantity-conflict'],
 ['A. 20\nB. 50','A. 50\nB. 20','choice-value-conflict'],
 ['A. −5 mA','A. 5 mA','choice-value-conflict'],
 ['A. 5 mA','A. 5 MA','choice-value-conflict']
])test('review '+a,()=>assert.ok(risk(a,b).includes(label)));
test('equal numeric formatting and aliases',()=>assert.deepEqual(risk('A. 3.00 µA','A. 3 μA'),[]));
test('OCR repetition is not proof',async()=>{
 const data={tsv:['8.','1005'].map((v,i)=>[5,1,1,1,1,i+1,12,12,30,18,75,v].join('\t')).join('\n')};
 const out=await check(data,[8],new Uint8Array(10000),100,100,async()=> '1005',()=>false);
 assert.equal(out[0].reviewRequired,true);assert.equal(out[0].reread,'1005');
});
test('BJT input checks reject swapped roles, nonpositive base current, mixed units and ambiguity',()=>{
 const question='A BJT has collector current of 5 mA and emitter current of 5.1 mA. Find the current gain.\nA. 1\nB. 2\nC. 3\nD. 4';
 const get=q=>sourceFallbackPlan({question:q,needsImage:false});
 for(const v of ['5 mA','4 mA','5.1 MA','5.1 A','5.1 mA or 6 mA'])assert.equal(get(question.replace('5.1 mA',v)),null);
 const p=get(question);
 assert.equal(checkPlanEvidence(p,question).status,'source-matched');
 assert.notEqual(checkPlanEvidence(p,question.replace('5.1 mA','51 mA')).status,'source-matched');
 assert.notEqual(checkPlanEvidence(p,question.replace('collector','emitter')).status,'source-matched');
});
test('flattened two-column value with trailing noise',()=>assert.ok(risk('B. 3215 D. 40.00 xx','A. 0\nB. 32.15\nC. 10\nD. 40.00').includes('choice-value-conflict')));
for(const token of ['−456','-456','.456','+456','“456','4567']){
 test('preserve original OCR and hold '+token,async()=>{
  const data={tsv:['8.',token].map((v,i)=>[5,1,1,1,1,i+1,12,12,76,18,30,v].join('\t')).join('\n')};
  const pixels=new Uint8Array(10000).fill(255);
  pixels[2819]=219;
  const [item]=await check(data,[8],pixels,100,100,async crop=>{
    return crop.pixels.includes(0)?'456.7':'456';
  },()=>false);
  assert.equal(item.value,token);
  assert.equal(item.reviewRequired,true);
  assert.equal(item.reread,token==='4567'?'456.7':'456');
  assert.equal(pixels[2819],219);
 });
}
