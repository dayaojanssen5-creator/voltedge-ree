// Offline holdout: 20 per subject, six narrowly scoped forward/reverse templates.
// Not live AI or OCR accuracy and not a broad REE coverage benchmark.
import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {sourceFallbackPlan,directStudyDetails} from '../api/_knowledge/v3-source-fallback.mjs';
import {checkPlanEvidence} from '../api/_knowledge/python-v3-evidence.mjs';
import {pythonRequests} from '../api/_knowledge/python-v3-bridge.mjs';
import {veV3OcrSignature} from '../api/_knowledge/v3-ocr-symbols.mjs';
const rows=[];
for(let i=1;i<=10;i++){
 const L=20+5*i,C=2+i,f=1/(2*Math.PI*Math.sqrt(L*.001*C*1e-6));
 rows.push(['EE','An ideal series RLC circuit has an inductance of '+L+' mH and a capacitance of '+C+' µF. Find the resonant frequency in Hz.',f,'Hz']);
 const freq=100+25*i;
 rows.push(['EE','An ideal series RLC circuit resonates at '+freq+' Hz with a capacitance of '+C+' µF. Find the inductance in mH.',1000/(4*Math.PI**2*freq**2*C*1e-6),'mH']);
 const a=13*i,b=5*i,c=12*i;
 rows.push(['MATH','An ellipse has a semimajor axis of '+a+' cm and a semiminor axis of '+b+' cm. Find the distance from its center to one focus in cm.',c,'cm']);
 rows.push(['MATH','An ellipse has a semimajor axis of '+a+' cm and a center-to-focus distance of '+c+' cm. Find the semiminor axis in cm.',b,'cm']);
 const density=900+10*i,depth=i+.5,gravity=9.8,pressure=density*depth*gravity;
 rows.push(['ESAS','A static liquid has a density of '+density+' kg/m³. Find the gauge pressure at a depth of '+depth+' m below its atmospheric free surface using gravity of 9.8 m/s² in kPa.',pressure/1000,'kPa']);
 const p=20+i;
 rows.push(['ESAS','A static liquid has a density of '+density+' kg/m³. Its gauge pressure below its atmospheric free surface is '+p+' kPa. Find the depth using gravity of 9.8 m/s² in m.',p*1000/density/gravity,'m']);
}
test('60 offline numerical items independently checked, 20 per subject',()=>{
 const records=rows.map(([subject,stem,value,unit],i)=>{
  const index=i%4,vals=[value*.65,value*1.4,value*2];vals.splice(index,0,value);
  const choices=vals.map((v,j)=>({letter:'ABCD'[j],text:v.toFixed(6)+' '+unit}));
  const q={id:'offline'+i,needsImage:false,question:stem+'\n'+choices.map(c=>c.letter+'. '+c.text).join('\n')};
  const plan=sourceFallbackPlan(q);assert.ok(plan,q.question);
  assert.equal(checkPlanEvidence(plan,q.question).status,'source-matched');
  const requests=pythonRequests([{batchId:q.id,itemType:'FORMULA',pythonPlan:plan}],[q],()=>choices);
  assert.equal(requests.length,1,q.question);return requests[0];
 });
 const script="import json,sys\nfrom api._knowledge.v3_engine import calculate,match_choices\nout=[]\nfor r in json.load(sys.stdin):\n a=calculate(r['plan']);a.update(match_choices(a,r['choices']));out.append(a)\nprint(json.dumps(out))";
 const run=spawnSync('python',['-c',script],{input:JSON.stringify(records),encoding:'utf8',timeout:60000});
 assert.equal(run.status,0,run.stderr);
 const score={EE:0,MATH:0,ESAS:0};
 JSON.parse(run.stdout).forEach((r,i)=>{
  const [subject,,value,unit]=rows[i];
  assert.ok(Math.abs(r.value-value)<=1e-7*Math.max(1,value),JSON.stringify({i,r,value}));
  assert.equal(r.unit,unit);assert.equal(r.status,'unique-match');assert.equal(r.letter,'ABCD'[i%4]);
  assert.ok(directStudyDetails(records[i],r,{status:'source-matched'}).steps.includes('Substitution'));
  score[subject]++;
 });
 assert.deepEqual(score,{EE:20,MATH:20,ESAS:20});
});
test('OCR ampere punctuation cannot become option A; semantic qualifiers remain distinct',()=>{
 const q='The current is 5 A. Find voltage.\nA. 1 V\nB. 2 V\nC. 3 V\nD. 4 V';
 assert.equal(JSON.parse(veV3OcrSignature(q)).length,5);
 assert.notEqual(veV3OcrSignature(q),veV3OcrSignature(q.replace('5 A.','6 A.')));
 assert.notEqual(veV3OcrSignature('Gauge pressure is 5 kPa.'),veV3OcrSignature('Absolute pressure is 5 kPa.'));
 const app=readFileSync(new URL('../js/app.js',import.meta.url),'utf8');
 const f=new Function(app.slice(app.indexOf('function veV3SymbolCanonical('),app.indexOf('    function veV3CompareTokenLists('))+'return veV3OcrSignature;')();
 assert.equal(f(q),veV3OcrSignature(q));
});
test('account role lookup is request-local and missing role fails closed',()=>{
 const src=readFileSync(new URL('../api/solve.js',import.meta.url),'utf8');
 assert.ok(src.includes('let accountRolePromise;'));
 assert.ok(src.includes("ownerMethodBank=(await getAccountRole())==='owner'"));
 assert.ok(src.includes("if(requestedV3&&(!ownerMethodBank||!['extract','batch'].includes(operation)))"));
});
