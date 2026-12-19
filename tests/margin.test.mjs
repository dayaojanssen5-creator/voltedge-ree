import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const src=readFileSync(new URL('../js/app.js',import.meta.url),'utf8');
const margin=Function(src.slice(src.indexOf('    function veV3MarginTargets('),src.indexOf('    async function veV3ReadSpread('))+'return veV3MarginEvidence')();
function trial(values,rows=['30.','3*','32.'],stop=false){
 const tsv=rows.map((word,i)=>[5,1,1,1,i+1,1,10,10+i*30,24,12,80,word].join('\t')).join('\n');
 return margin({tsv},[30,32],new Uint8Array(10000),100,100,async c=>{assert.equal(c.pixels[0],255);return values.shift()},()=>stop);
}
test('observed number kept only as review evidence',async()=>assert.deepEqual(await trial(['31','37']),[{before:30,after:32,observed:[31,37],candidate:31,reviewRequired:true}]));
test('no interpolation of missing number',async()=>assert.equal((await trial(['37','3']))[0].candidate,null));
test('do not infer a target when margin is absent or duplicated',async()=>{
 assert.deepEqual(await trial([],['30.','32.']),[]);
 assert.deepEqual(await trial([],['30.','31','31','32.']),[]);
});
test('expired worker cannot create evidence',async()=>assert.deepEqual(await trial(['31','31'],undefined,true),[]));
