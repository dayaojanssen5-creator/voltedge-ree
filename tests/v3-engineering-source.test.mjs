import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {engineeringSourcePlan as source} from '../api/_knowledge/v3-engineering-source.mjs';
import {checkPlanEvidence,screenPythonPlans} from '../api/_knowledge/python-v3-evidence.mjs';
import {pythonRequests,directPlanSubject} from '../api/_knowledge/python-v3-bridge.mjs';
const read=(set,type)=>JSON.parse(readFileSync(new URL('./fixtures/v3-stage2-'+set+'-'+type+'.json',import.meta.url)));
const all=[...'ABC'].flatMap(s=>read(s,'questions')).filter(q=>q.kind==='FORMULA'&&q.subject!=='MATH').map(q=>({...q,needsImage:false}));
const keys=new Map([...'ABC'].flatMap(s=>read(s,'key')).map(q=>[q.id,q.key]));
const choices=q=>[...q.matchAll(/\n([A-D])\. (.+)/g)].map(m=>({letter:m[1],text:m[2]}));
const records=batch=>screenPythonPlans(pythonRequests(batch.flatMap(q=>{const p=source(q);return p?[{batchId:q.id,itemType:'FORMULA',pythonPlan:p}]:[]}),batch,choices),batch).accepted;
const solve=rows=>{
 const code="import json,sys\nfrom api._knowledge.v3_engine import calculate,match_choices\nfrom api._knowledge.vault_v3 import lookup_for_plan\nout=[]\nfor r in json.load(sys.stdin):\n try:\n  a=calculate(r['plan']);a.update(match_choices(a,r['choices']));a['vault']=lookup_for_plan(r['plan']);out.append(dict(id=r['id'],**a))\n except (ValueError,KeyError,TypeError,ZeroDivisionError,OverflowError):out.append(dict(id=r['id'],status='unsupported-or-invalid'))\nprint(json.dumps(out))";
 const r=spawnSync('python',['-c',code],{input:JSON.stringify(rows),encoding:'utf8',env:{...process.env,PYTHONUTF8:'1'},timeout:15000});
 assert.equal(r.status,0,r.stderr);return JSON.parse(r.stdout);
};
test('all 90 EE/ESAS benchmark numerical stems reach real local Python and match independent keys',()=>{
 assert.equal(all.length,90);const rows=records(all);assert.equal(rows.length,90);
 for(const r of rows)assert.equal(directPlanSubject(r.plan),all.find(q=>q.id===r.id).subject);
 const out=solve(rows);for(const r of out){assert.equal(r.status,'unique-match',r.id);assert.equal(r.letter,keys.get(r.id),r.id);assert.equal(r.vault.referenceOnly,true);}
});
test('unfamiliar values covering every EE/ESAS question format; independent closed form references and rotating choices',()=>{
 const variants=[
 // [question, replace source fragment, replacement, unrounded reference]
 ['A-01','111 V','222 V',10],['A-02','32 A','40 A',Math.sqrt(3)*415*40*.86/1000],
 ['A-03','24 kW','36 kW',36*(Math.sqrt(1-.72**2)/.72-Math.sqrt(1-.95**2)/.95)],
 ['A-04','75%','50%',100*16000/(16000+240+160)],
 ['A-05','1164 rpm','1110 rpm',4.5],['A-06','750 rpm','900 rpm',60],
 ['A-07','28 A','40 A',226],['A-08','180 V','200 V',10],
 ['A-09','90 V','100 V',235],['A-10','1.8 MW','2.4 MW',(.85*2400**2)/(13.8**2)/1000],
 ['A-11','25 MVA','50 MVA',34.5**2/50],['A-12','42 microamperes','50 microamperes',4.3],
 ['A-13','12 V','20 V',20*(1-1/Math.E)],['A-14','0–10 V','0–20 V',19920],
 ['A-15','14 ms','7 ms',35],
 ['A-21','₱180,000','₱210,000',30000],['A-22','₱46,000','₱50,000',50000*1.05**4],
 ['A-23','1.6 m/s','2 m/s',4.5],['A-24','120 N','144 N',6-.25*9.81],
 ['A-25','520 K','620 K',50],['A-26','60°C','65°C',800],
 ['A-27','15 kN','30 kN',30000/(81*Math.PI)],['A-28','7 seconds','10 seconds',120],
 ['A-29','450 mL','600 mL',.6],['A-30','12 m/s','20 m/s',70],
 ['A-31','2.6 m','3 m',101+830*9.81*3/1000],['A-32','2 m from','3 m from',54/7],
 ['A-33','420 K','450 K',270],['A-34','30 cm','24 cm',24],
 ['A-35','₱110,000','₱88,000',-10000],
 ['B-01','14 A','21 A',15],['B-02','12 A RMS','20 A RMS',20*Math.sqrt(3)],
 ['B-03','16 Ω','25 Ω',400],['B-04','1440 rpm','1350 rpm',10],
 ['B-05','six-pole','eight-pole',900],['B-06','40 A','60 A',235],
 ['B-07','0.4 H','0.8 H',.1],['B-08','100 µF','200 µF',1/(.0002*2*Math.PI*50)],
 ['B-09','252 V','264 V',10],['B-10','10 Ω','15 Ω',.3],
 ['B-11','4.8 mA','6 mA',150],['B-12','5 mA','8 mA',12],
 ['B-13','35 mH','50 mH',10],['B-14','−2 kW','−3 kW',5],
 ['B-15','40 N·m','50 N·m',2*Math.PI*1500*50/60000],
 ['B-21','₱80,000','₱98,000',15000],['B-22','₱15,000','₱20,000',4800],
 ['B-23','4 m/s','6 m/s',90],['B-24','30 N','42 N',3.5],
 ['B-25','540 kJ','630 kJ',30],['B-26','15 K','20 K',168],
 ['B-27','1 mm','3 mm',.0015],['B-28','8 s','10 s',150],
 ['B-29','250 mL','400 mL',1.5],['B-30','6 m/s','8 m/s',160],
 ['B-31','5 m below','8 m below',78.48],['B-32','9 kN','15 kN',7.5],
 ['B-33','375 K','450 K',180],['B-34','60 cm','40 cm',40],['B-35','₱9,000','₱12,000',200000],
 ['C-01','36 V','52 V',5],['C-02','10 A RMS','15 A RMS',8280],
 ['C-03','150-turn','200-turn',160],['C-04','3 Hz','6 Hz',810],
 ['C-05','25 A','35 A',Math.sqrt(3)*400*35/1000],['C-06','2.4 kW','3.6 kW',80],
 ['C-07','R=20 Ω','R=28 Ω',35],['C-08','5 A','10 A',4],
 ['C-09','35 A','45 A',90],['C-10','6.6 MVA','7.7 MVA',7700/(11*Math.sqrt(3))],
 ['C-11','6.06 mA','8.06 mA',8],['C-12','20 V','30 V',10],
 ['C-13','18 V','24 V',24/Math.E**2],['C-14','11 mA','21 mA',5],
 ['C-15','200-turn','300-turn',2*Math.PI*50*300*.002/Math.sqrt(2)],
 ['C-21','₱48,000','₱60,000',1500],['C-22','₱20,000','₱40,000',44100],
 ['C-23','2 m/s','3 m/s',12],['C-24','15 kg','20 kg',40],
 ['C-25','600 J','720 J',3],['C-26','20 K','30 K',360],
 ['C-27','24 kN','32 kN',80],['C-28','30 m/s','40 m/s',80],
 ['C-29','18 g','36 g',.4],['C-30','0.15 m','0.25 m',25],
 ['C-31','12 m head','15 m head',2943],['C-32','2 m from','4 m from',8],
 ['C-33','5 L','8 L',75],['C-34','1.5','2',1.5e8],
 ['C-35','₱24,000','₱32,000',160000],
 ];
 const batch=variants.map(([id,old,replacement,value],i)=>{
  const orig=all.find(q=>q.id==='S2'+id);assert.ok(orig,id);
  const stem=orig.question.split('\n')[0];assert.ok(stem.includes(old),id);
  const newStem=stem.replace(old,replacement);const probe={...orig,id:'F'+id,question:newStem+'\nA. 1\nB. 2\nC. 3\nD. 4'};
  const p=source(probe);assert.ok(p,id);
  // Use the question-specified rounding precision to generate the printed answer;
  // expected numeric value is independently established above, not Python output.
  const precision=Number(p.givens.precision||0);
  const shown=precision?Math.round(value/precision)*precision:value;
  const text=x=>(precision?x.toFixed(Math.max(0,Math.ceil(-Math.log10(precision)))):Number(x.toPrecision(10)).toString())+(p.output_unit==='1'?'':' '+p.output_unit);
  const good=i%4,delta=Math.max(Math.abs(shown)*.25,precision*4,.00001);
  const opts=Array.from({length:4},(_,k)=>text(k===good?shown:shown+(k+1)*delta));
  return {...probe,question:newStem+'\n'+opts.map((o,k)=>'ABCD'[k]+'. '+o).join('\n'),expected:value,expectedLetter:'ABCD'[good]};
 });
 assert.equal(batch.length,90);const plans=records(batch);assert.equal(plans.length,batch.length);
 const result=solve(plans);
 for(const r of result){const q=batch.find(q=>q.id===r.id);assert.equal(r.status,'unique-match',r.id+' '+JSON.stringify(r));assert.equal(r.letter,q.expectedLetter,r.id);assert.ok(Math.abs(r.value-q.expected)<=1e-8*Math.max(1,Math.abs(q.expected)),r.id+' '+r.value+' expected '+q.expected);}
});
test('reject fabricated givens, altered assumptions, unsafe unit prefixes and invalid domains',()=>{
 const row=all.find(q=>q.id==='S2A-03'),p=source(row);
 assert.equal(checkPlanEvidence(p,row.question).status,'source-matched');
 assert.equal(source({...row,needsImage:true}),null);
 assert.equal(source({...row,question:row.question.replace('24 kW','24 mW')}),null);
 assert.equal(source({...row,question:row.question.replace('0.72','0.72 or 0.82')}),null);
 assert.equal(checkPlanEvidence({...p,givens:{...p.givens,pf1:'0.8'}},row.question).status,'source-unconfirmed');
 assert.deepEqual(source({...row,question:row.question.replace('A. 5.52 kvar','A. 99999 kvar')}),p);
 const invalid=[
 [row,'0.95 lagging','0.5 lagging'],
 [all.find(q=>q.id==='S2A-25'),'310 K','620 K'],
 [all.find(q=>q.id==='S2B-12'),'5 mA','50 mA'],
 [all.find(q=>q.id==='S2C-14'),'11 mA','0.5 mA'],
 [all.find(q=>q.id==='S2B-34'),'60 cm','5 cm'],
 [all.find(q=>q.id==='S2C-21'),'₱140','₱80'],
 [all.find(q=>q.id==='S2B-04'),'1440 rpm','1800 rpm'],
 ];
 const batch=invalid.map(([q,a,b],i)=>({...q,id:'bad'+i,question:q.question.replace(a,b)}));
 const rows=records(batch);assert.equal(rows.length,7);assert.ok(solve(rows).every(r=>r.status==='unsupported-or-invalid'));
});

test('24 alternative wordings across EE and ESAS also calculate independently',()=>{
 const examples=[
 ['Find total DC current when a 60 V source feeds 5 Ω in series with 10 Ω and 10 Ω in parallel',6],
 ['A balanced three-phase load has line voltage 400 V, line current 10 A and lagging power factor 0.8. Calculate total real power in kW',3.2*Math.sqrt(3)],
 ['Determine the capacitor bank rating in kvar to improve a 60 kW load from 0.6 lagging to 0.8 lagging power factor',35],
 ['Calculate the synchronous speed of a 6-pole motor supplied at 50 Hz',1000],
 ['An ideal transformer has turns ratio 4:1 (primary:secondary) and secondary resistance 10 Ω. Find the reflected primary resistance',160],
 ['Find the magnitude of the impedance of a series RLC circuit with R=12 Ω, X_L=20 Ω, X_C=11 Ω',15],
 ['For a 50 µF capacitor at 60 Hz, calculate capacitive reactance to the nearest 0.01 Ω',1/(.00005*2*Math.PI*60)],
 ['For a balanced three-phase load the two wattmeter readings are +10 kW and -4 kW. Calculate total active power',6],
 ['Find the resistance of a parallel shunt to extend a 2 mA movement of 50 Ω to 12 mA full-scale current',10],
 ['Find the terminal voltage of a DC generator with generated emf 120 V and armature current 10 A, armature resistance 0.5 Ω, neglecting brush drop',115],
 ['Calculate three-phase base impedance using 10 MVA base power and 20 kV line-to-line base voltage',40],
 ['Calculate magnetic energy stored in an ideal 100 mH inductor carrying 4 A',.8],
 ['Find yearly straight-line depreciation for an asset with first cost ₱100,000, salvage value ₱10,000 and life 9 years',10000],
 ['Calculate the future worth of ₱10,000 invested for 2 years at 10% compounded annually',12100],
 ['For steady incompressible flow in a pipe of diameter 10 cm carrying liquid at 3 m/s, calculate speed where the diameter is 5 cm',12],
 ['Find the Carnot efficiency of an engine between a hot reservoir of 600 K and a cold reservoir of 300 K',50],
 ['Calculate molarity when 0.4 mol of solute is present in 200 mL of solution',2],
 ['Find tensile stress in a bar carrying 60 kN over a cross-sectional area of 600 mm²',100],
 ['A converging thin lens has focal length 10 cm and object distance 15 cm. Determine real image distance',30],
 ['Find hydraulic power for steady flow 0.03 m³/s, net head 10 m, density 1000 kg/m³ and gravity 10 m/s²',3000],
 ['Calculate the displacement of an object initially at rest with constant acceleration 4 m/s² over 5 s',50],
 ['Calculate the kinetic energy of a mass of 4 kg traveling at 3 m/s',18],
 ['Find the simple interest on ₱20,000 for 2 years at an annual interest rate of 5%',2000],
 ['A refrigerator extracts 500 J of heat from the cold reservoir per cycle using 125 J of work. Calculate COP',4],
 ];
 const batch=examples.map(([stem,value],i)=>{
  const q={id:'paraphrase'+i,needsImage:false,question:stem+'?\nA. 1\nB. 2\nC. 3\nD. 4'};
  const plan=source(q);assert.ok(plan,stem);
  const precision=Number(plan.givens.precision||0),shown=precision?Math.round(value/precision)*precision:value;
  const formatted=x=>(precision?x.toFixed(2):Number(x.toPrecision(10)).toString())+(plan.output_unit==='1'?'':' '+plan.output_unit);
  q.question=stem+'?\nA. '+formatted(shown+5)+'\nB. '+formatted(shown)+'\nC. '+formatted(shown+10)+'\nD. '+formatted(shown+15);
  return {...q,expected:value};
 });
 const rows=records(batch);assert.equal(rows.length,24);
 for(const r of solve(rows)){const q=batch.find(x=>x.id===r.id);assert.equal(r.status,'unique-match',r.id);assert.equal(r.letter,'B',r.id);assert.ok(Math.abs(r.value-q.expected)<=1e-8*Math.max(1,Math.abs(q.expected)),r.id);}
});
