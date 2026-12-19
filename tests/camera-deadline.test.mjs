import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const src=readFileSync(new URL('../js/app.js',import.meta.url),'utf8');
const remember=Function(src.slice(src.indexOf('    function veV3OcrNumbers('),src.indexOf('    function veV3PageMaps('))+'return veV3RememberOcr')();
const canvas={};
const result=(text,confidence=90,extra={})=>({data:{text,confidence,...extra}});
test('first read survives refinement timeout',()=>{
 const saved=remember({score:0},result('9. Calculate current\n10. Calculate power'),canvas,0);
 assert.deepEqual(saved.numbers,[9,10]);assert.match(saved.localText,/power/);assert.equal(saved.canvas,canvas);
 const loop=src.slice(src.indexOf('let result=await worker.recognize(canvas)'),src.indexOf('best=veV3RememberOcr(best,result,canvas,angle,Boolean'));
 assert.ok(loop.indexOf('best=veV3RememberOcr')<loop.indexOf('await veV3ReadSpread'));
});
test('inferior refinement does not erase the first read',()=>{
 const saved=remember({score:0},result('9. Calculate current\n10. Calculate power'),canvas,0);
 assert.equal(remember(saved,result('noise',10),canvas,0),saved);
});
test('equal scoring spread retains its review evidence',()=>{
 const text='9. Calculate current\n10. Calculate power';
 const saved=remember({score:0},result(text),canvas,0);
 const evidence=[{id:9,reviewRequired:true}];
 const next=remember(saved,result(text,90,{spreadNumbers:[9,10],digitEvidence:evidence}),canvas,0);
 assert.deepEqual(next.digitEvidence,evidence);
});

const prefer=Function(src.slice(src.indexOf('    function veV3PreferSpread('),src.indexOf('    function veV3RememberOcr('))+src.slice(src.indexOf('    function veV3PageAnchors('),src.indexOf('    function veV3MarginTargets('))+'return veV3PreferSpread')();
test('complete ordered columns can replace a full but interleaved first read',()=>{
 const numbers=[31,32,33,34,35,36];
 const raw=result(numbers.map(n=>n+'. Calculate current').join('\n'));
 const spread=result('columns',75,{spreadNumbers:numbers});
 assert.equal(prefer(raw,spread),true);
 assert.equal(prefer(raw,result('columns',75,{spreadNumbers:[31,32,33,34,35,37]})),false);
 assert.equal(prefer(raw,null),false);
 assert.equal(prefer(raw,result('columns',75,{spreadNumbers:[31,32,33,34,35]})),false);
 const saved=remember({score:1000},spread,canvas,0,true);
 assert.deepEqual(saved.numbers,numbers);
});
