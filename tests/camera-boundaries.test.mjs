import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const s=readFileSync(new URL('../js/app.js',import.meta.url),'utf8');
const [blocks,risks]=Function(s.slice(s.indexOf('    function veV3LocalBlocks('),s.indexOf('function veV3SymbolCanonical('))+'return [veV3LocalBlocks,veV3CameraIssues]')();
test('missing spaces and punctuation require printed IDs',()=>{
 const text='7.What is the voltage?\n8 An unloaded generator\n10. Open circuit';
 assert.deepEqual([...blocks(text,[7,8,9,10]).keys()],[7,8,10]);
 assert.equal(blocks('8 An isolated line',[8]).size,0);
});
test('no decimal or voltage as ID',()=>assert.deepEqual([...blocks('3. Calculate\n4.75 A\n4 Volts\n5. Explain',[3,4,5]).keys()],[3,5]));
test('reject duplicate IDs',()=>assert.equal(blocks('7.One\n7.Two',[7]).get(7),null));
test('order disagreement retained',()=>assert.deepEqual(risks('A. low C. high\nB. off D. open',''),['choice-order']));
test('decimal loss and displacement',()=>{
 for(const [a,b] of [['1005 mA','100.5 mA'],['0.25 kW','02.5 kW'],['3.4 V','34 V']])assert.deepEqual(risks(a,b),['decimal-disagreement']);
 assert.deepEqual(risks('5 A and 0.5 A','5 A and 0.5 A'),[]);
});
test('rejected markers never truncate the current stem',()=>{
 const q=blocks('3. Calculate\n4 Volts across the load\n5. Explain',[3,4,5]);
 assert.match(q.get(3),/4 Volts across the load/);
});
