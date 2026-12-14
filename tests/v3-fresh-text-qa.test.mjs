// Fresh text holdout: gold plans are independent of AI, so this tests routing,
// source evidence, real Python arithmetic and answer matching, NOT live OCR/AI.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {pythonRequests} from '../api/_knowledge/python-v3-bridge.mjs';
import {screenPythonPlans} from '../api/_knowledge/python-v3-evidence.mjs';
import {identifyOwnerMethodCandidates,isOwnerStudyReference} from '../api/_knowledge/method-bank.js';
const cases=[], q=(value,unit)=>({value,unit});
function add(subject,stem,relations,target,givens,unit,value,title){
 const id='fresh-'+(cases.length+1),n=cases.length%4;
 const vals=[value*.6,value*1.4,value*2];vals.splice(n,0,value);
 const choices=vals.map((v,i)=>({letter:'ABCD'[i],text:v.toFixed(6)+(unit==='1'?'':' '+unit)}));
 cases.push({id,subject,question:stem+'\n'+choices.map(c=>c.letter+'. '+c.text).join('\n'),needsImage:false,plan:{model:'symbolic',relations,target,givens,output_unit:unit},value,letter:'ABCD'[n],title});
}
const xf='Transformer EMF Equation & Turns Ratio', motor='Synchronous Speed & Induction Motor Slip', ac='Balanced Three-Phase Power (Line Values)', ce='Energy Stored in Inductor & Capacitor', bj='BJT Transistor Bias & Current Gain', sm='Strength of Materials: Axial Stress, Strain & Hooke\'s Law', fl='Fluid Mechanics: Continuity & Bernoulli Equation', ke='Work, Kinetic Energy & Impulse-Momentum', ap='Arithmetic & Geometric Progressions (AP & GP)', tr='Right Triangle and Fundamental Trigonometric Identities', ta='Law of Sines, Law of Cosines & Triangle Area';
for(let i=0;i<4;i++){
 const p=1800+150*i,s=450+50*i,v=270+30*i;
 add('EE','An ideal transformer has '+p+' primary turns and '+s+' secondary turns. The primary voltage is '+v+' V RMS. Find secondary voltage.',['ideal_transformer_voltage'],'secondary_voltage',{primary_turns:q(p,'turns'),secondary_turns:q(s,'turns'),primary_voltage:q(v,'V')},'V',v*s/p,xf);
 const f=50, poles=4+2*(i%2), rpm=120*f/poles-30-5*i;
 add('EE','A '+poles+'-pole, '+f+' Hz induction motor runs at '+rpm+' rpm. Find percentage slip.',['synchronous_speed','motor_slip'],'slip',{frequency:q(f,'Hz'),poles:q(poles,'poles'),rotor_rpm:q(rpm,'rpm')},'%',100*(1-rpm/(120*f/poles)),motor);
 const I=17+3*i,pf=(75+5*i)/100;
 add('EE','A balanced three-phase load draws '+I+' A from a 380 V line-to-line supply at '+pf+' power factor. Find real power.',['three_phase_va','ac_real_power'],'real_power',{line_voltage:q(380,'V'),line_current:q(I,'A'),power_factor:q(pf,'1')},'kW',Math.sqrt(3)*380*I*pf/1000,ac);
 const C=180+20*i,V=35+10*i;
 add('EE','A '+C+' µF capacitor is charged to '+V+' V. Find stored energy.',['capacitor_energy'],'energy',{capacitance:q(C,'µF'),voltage:q(V,'V')},'J',.5*C*1e-6*V*V,ce);
 const ib=25+5*i,beta=90+20*i;
 add('EE','A forward-active BJT has base current '+ib+' µA and beta '+beta+'. Find collector current.',['bjt_gain'],'collector_current',{base_current:q(ib,'µA'),beta_gain:q(beta,'1')},'mA',ib*beta/1000,bj);
 const F=12+3*i,A=180+20*i;
 add('ESAS','A rod carries an axial tensile force of '+F+' kN over an area of '+A+' mm². Find normal stress.',['axial_stress'],'stress',{force:q(F,'kN'),area:q(A,'mm²')},'MPa',F*1000/A,sm);
 const E=190+5*i,stress=60+10*i;
 add('ESAS','A rod in axial tension has stress '+stress+' MPa and Young’s modulus '+E+' GPa. Determine strain.',['hooke_axial'],'strain',{stress:q(stress,'MPa'),young_modulus:q(E,'GPa')},'1',stress/E/1000,sm);
 const area=60+10*i,spd=1.5+i*.5;
 add('ESAS','Incompressible water flows through a pipe of area '+area+' cm² at speed '+spd+' m/s. Find volumetric flow.',['incompressible_flow'],'flow',{area:q(area,'cm²'),speed:q(spd,'m/s')},'L/s',area*.1*spd,fl);
 const mass=8+2*i,speed=5+i;
 add('ESAS','A body of mass '+mass+' kg moves at '+speed+' m/s. Find kinetic energy.',['kinetic_energy'],'energy',{mass:q(mass,'kg'),speed:q(speed,'m/s')},'J',.5*mass*speed*speed,ke);
 const kN=20+4*i,mm2=200+20*i,Y=200;
 add('ESAS','A rod under axial tensile force '+kN+' kN has area '+mm2+' mm² and Young’s modulus '+Y+' GPa. Determine axial strain.',['axial_stress','hooke_axial'],'strain',{force:q(kN,'kN'),area:q(mm2,'mm²'),young_modulus:q(Y,'GPa')},'1',kN/mm2/Y,sm);
 const a=4+i,d=3+i,n=12+i;
 add('MATH','An arithmetic progression has first term '+a+' and common difference '+d+'. Find the '+n+'th term.',['ap_nth'],'nth_term',{first_term:q(a,'1'),common_difference:q(d,'1'),term_count:q(n,'terms')},'1',a+(n-1)*d,ap);
 add('MATH','An arithmetic progression has first term '+a+' and common difference '+d+'. Find the sum of the first '+n+' terms.',['ap_nth','ap_sum'],'series_sum',{first_term:q(a,'1'),common_difference:q(d,'1'),term_count:q(n,'terms')},'1',n*(2*a+(n-1)*d)/2,ap);
 const base=9+i,ht=6+2*i;
 add('MATH','A triangle has base '+base+' cm and height '+ht+' cm. Find area.',['triangle_area'],'area',{base:q(base,'cm'),height:q(ht,'cm')},'cm²',base*ht/2,ta);
 const leg=6+i,other=8+i;
 add('MATH','A right triangle has leg a '+leg+' cm and leg b '+other+' cm. Find hypotenuse.',['right_triangle'],'hypotenuse',{leg_a:q(leg,'cm'),leg_b:q(other,'cm')},'cm',Math.hypot(leg,other),tr);
 const length=18+i,width=7+i;
 add('MATH','A rectangle has area '+length*width+' cm² and length '+length+' cm. Find width.',['rectangle_area'],'width',{area:q(length*width,'cm²'),length:q(length,'cm')},'cm',width,null);
}
const readChoices=question=>[...question.matchAll(/^([A-D])\.\s*(.+)$/gm)].map(m=>({letter:m[1],text:m[2]}));
const raw=readFileSync(new URL('../data/vault.js',import.meta.url),'utf8'),tag='const vaultData = ';
const refs=JSON.parse(raw.slice(raw.indexOf(tag)+tag.length).trim().replace(/;$/,'')).filter(e=>e.type==='FORMULA').map(e=>({title:e.title,topic:e.topic,formula:e.formula,condition:e.condition||e.note,verification:e.formulaVerification,trap:e.trap})).filter(isOwnerStudyReference);
test('fresh EE/ESAS/MATH gold-plan pipeline, with stage and Vault retrieval diagnostics',()=>{
 assert.equal(cases.length,60);
 const supplied=cases.map(c=>({batchId:c.id,itemType:'FORMULA',pythonPlan:c.plan}));
 const proposed=pythonRequests(supplied,cases,readChoices),screened=screenPythonPlans(proposed,cases);
 // Compute all independently specified plans even if source screening declines;
 // this isolates arithmetic from front-end or plan-routing defects.
 const input=cases.map(c=>({id:c.id,plan:c.plan,choices:readChoices(c.question)}));
 const code="import json,sys,importlib.util,pathlib\np=pathlib.Path('api/python-v3.py');s=importlib.util.spec_from_file_location('solver',p);m=importlib.util.module_from_spec(s);s.loader.exec_module(m)\nout=[]\nfor r in json.load(sys.stdin):\n try:\n  a=m.calculate(r['plan']);a.update(m.match_choices(a,r['choices']));a['vault']=m.calculation_vault_metadata(r['plan']);out.append(dict(id=r['id'],**a))\n except Exception as e:out.append(dict(id=r['id'],error=type(e).__name__))\nprint(json.dumps(out))";
 const result=spawnSync('python',['-c',code],{env:{...process.env,PYTHONUTF8:'1'},input:JSON.stringify(input),encoding:'utf8',maxBuffer:1000000});
 assert.equal(result.status,0,result.stderr);
 const solved=new Map(JSON.parse(result.stdout).map(x=>[x.id,x]));
 const stats={};
 for(const c of cases){
  const st=stats[c.subject]??=( {total:0,planAccepted:0,sourceAccepted:0,computedCorrect:0,choiceMatched:0,endToEndGold:0,referenceEligible:0,withoutVaultHit:0,withVaultHit:0,failures:[]} );
  st.total++;
  const p=proposed.some(x=>x.id===c.id),e=screened.accepted.some(x=>x.id===c.id),r=solved.get(c.id);
  const good=Number.isFinite(r?.value)&&Math.abs(r.value-c.value)<=1e-8*Math.max(1,Math.abs(c.value)),match=r?.status==='unique-match'&&r.letter===c.letter;
  st.planAccepted+=+p;st.sourceAccepted+=+e;st.computedCorrect+=+good;st.choiceMatched+=+match;st.endToEndGold+=+(p&&e&&good&&match);
  if(!p||!e||!good||!match)st.failures.push({id:c.id,target:c.plan.target,stage:!p?'plan-validation':!e?'source-evidence':!good?'python-calculation':'choice-matching',issues:screened.evidence.get(c.id)?.issues||[],result:good?undefined:r});
  if(c.title){st.referenceEligible++;for(const [key,available] of [['withoutVaultHit',[]],['withVaultHit',refs]])st[key]+=+identifyOwnerMethodCandidates(c.question,available).candidates.some(x=>x.title===c.title);}
 }
 console.log('V3_FRESH_QA '+JSON.stringify(stats));
 assert.equal(Object.values(stats).reduce((n,s)=>n+s.computedCorrect,0),60,'Python arithmetic regression');
 assert.equal(Object.values(stats).reduce((n,s)=>n+s.choiceMatched,0),60,'choice matching regression');
 assert.equal([...solved.values()].filter(r=>r.vault?.status==='available').length,60,'Python can read the deployed-style Vault and guides');
 assert.equal([...solved.values()].filter(r=>r.vault?.linkedFormulaCount>0).length,56,'known registered models link to study formulas; rectangle remains unlinked');
 assert.equal(Object.values(stats).reduce((n,s)=>n+s.endToEndGold,0),60,'gold plan routing, calculation and choice matching');
 // Source rejection and retrieval misses are explicitly measured, not bypassed.
});
