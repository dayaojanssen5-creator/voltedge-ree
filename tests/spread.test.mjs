import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {conceptContext} from '../api/_knowledge/scan-v3.mjs';
const s=readFileSync(new URL('../js/app.js',import.meta.url),'utf8');
const [maps,flatten,anchors]=Function(s.slice(s.indexOf('    function veV3PageMaps('),s.indexOf('    async function veV3ReadSpread('))+';return [veV3PageMaps,veV3FlattenPage,veV3PageAnchors]')();
test('chemistry context from stem',()=>{
 for(const stem of ['Explain the oxidation-reduction reaction in a cell','In a redox reaction what is reduced?','Which oxidation states are possible?'])assert.equal(conceptContext(stem).subject,'ESAS');
 assert.equal(conceptContext('What is the probability? A. redox reaction').subject,'MATH');
});
test('no interpolation of gaps or acceptance of a stray large number',()=>{
 assert.deepEqual(anchors('40.Which item\n41 Some item\n98. Another\n43. Next\n44. Last'),[40,41,43,44]);
});
test('no split for blank or portrait sheets',()=>{
 assert.deepEqual(maps(new Uint8Array(800*600).fill(235),800,600),[]);
 assert.deepEqual(maps(new Uint8Array(700*1200),700,1200),[]);
});
test('automatic gutter and opposite slopes',()=>{
 const w=960,h=640,gray=new Uint8Array(w*h).fill(230);
 for(let x=45;x<920;x++)if((x<430||x>520)&&x%9<6)
 for(let y=50;y<590;y+=24)for(let j=0;j<6;j++)gray[(y+j+Math.round((x%480-240)*(x<430?.06:-.06)))*w+x]=30;
 const parts=maps(gray,w,h);assert.equal(parts.length,2);
 assert.ok(parts[0].a>430&&parts[0].a<520);
 assert.ok(parts[0].maps[3][0]>0&&parts[1].maps[3][0]<0);
 for(const p of parts){const out=flatten(p,w,h);assert.equal(out.pixels.length,out.W*out.H)}
});
import {conjugateProductIdentity as identity} from '../api/_knowledge/scan-v3.mjs';
test('conjugate product uses the supplied variable, rejects ambiguity',()=>{
 const stem='For any complex number w, find the product of w and its conjugate.';
 const choices=arr=>()=>arr.map((text,i)=>({letter:'ABCD'[i],text}));
 for(let i=0;i<4;i++){
 const a=['w','0','w^2'];a.splice(i,0,'|w|²');
 assert.equal(identity(stem,choices(a)).answer[0],'ABCD'[i]);
 }
 assert.equal(identity(stem,choices(['|w|²','|w|^2','0','w'])),null);
 assert.equal(identity(stem.replace('and','divided by'),choices(['|w|²','w','0','1'])),null);
 assert.equal(identity(stem.replace('number w','number z'),choices(['|w|²','w','0','1'])),null);
});
