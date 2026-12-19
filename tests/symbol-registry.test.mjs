import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {veV3OcrSignature as sig,veV3SymbolRisks as risks,veV3MarkSymbols as mark,veV3Registry} from '../api/_knowledge/v3-ocr-symbols.mjs';
import {loadSets} from './v3-stage2-fixtures.mjs';
const ui=readFileSync(new URL('../js/app.js',import.meta.url),'utf8');
const client=Function(ui.slice(ui.indexOf('function veV3SymbolCanonical('),ui.indexOf('    function veV3CompareTokenLists('))+';return {sig:veV3OcrSignature,mark:veV3MarkSymbols}')();
for(const [a,b] of [['f(a)','f′(a)'],['f′(a)','f″(a)'],['x+y','x-y'],['a/b','b/a'],['sin(x)','cos(x)'],['A∩B','A∪B'],['xⁿ','x²'],['10⁻³','10³'],['Xₙ','Xₘ'],['x≤4','x≥4'],['5 kΩ','5 kQ'],['5 mA','5 MA'],['(4+3j)/(2-j)','(4+3j)(2-j)'],['∫x dx','∮x dx'],['x+y','x+z'],['(x+y)/z','x+y/z']]){
 test('preserve '+a+' vs '+b,()=>{assert.notEqual(sig(a),sig(b));assert.equal(client.sig(a),sig(a));assert.equal(client.sig(b),sig(b))});
}
for(const [a,b] of [['xⁿ','x^{n}'],["f'(x)",'f′(x)'],["f''(x)",'f″(x)'],['5 uF','5 μF'],['5 Ω','5 Ω'],['x!=2','x≠2'],['x<=4','x≤4'],['aₙ','a_{n}']])test('equivalent '+a,()=>assert.equal(sig(a),sig(b)));
for(const question of ['220 iF','15 kQ','2,34 kvar','f(a) = 0 is differentiable','j? = −1','e~(−x)','m?/s','A8']){
 test('retain uncertain '+question,()=>{const q={question,scanStatus:'OK'};const out=mark(q);assert.equal(out.scanStatus,'UNREADABLE');assert.equal(out.question,question);assert.equal(q.scanStatus,'OK');assert.deepEqual(client.mark(q),out)});
}
test('registry scripts all have a braced TeX token',()=>{for(const [k,v] of Object.entries(veV3Registry().scripts))assert.equal(veV3Registry().tex[k],v[0]+'{'+v[1]+'}')});
test('no suspect readings in clean Stage 2 fixtures',()=>{for(const set of Object.values(loadSets()))for(const q of set.rows)assert.deepEqual(risks(q.question),[],q.id)});
