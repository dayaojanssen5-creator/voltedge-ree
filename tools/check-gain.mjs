import {sourceFallbackPlan} from '../api/_knowledge/v3-source-fallback.mjs';
import {checkPlanEvidence} from '../api/_knowledge/python-v3-evidence.mjs';
import {spawnSync} from 'node:child_process';
import assert from 'node:assert/strict';
const rows=[];
for(const unit of ['A','mA','µA'])for(const gain of [12,47,82,100,155,200,250,310])for(let pos=0;pos<4;pos++){
 const ic=gain*7/100,ie=(gain+1)*7/100;
 const values=[gain+4,gain-2,gain*2];values.splice(pos,0,gain);
 const choices=values.map((value,i)=>({letter:'ABCD'[i],text:String(value)}));
 const question='A BJT has collector current of '+ic+' '+unit+' and emitter current of '+ie+' '+unit+'. Find the current gain.\n'+choices.map(c=>c.letter+'. '+c.text).join('\n');
 const plan=sourceFallbackPlan({question,needsImage:false});
 assert.equal(checkPlanEvidence(plan,question).status,'source-matched');
 rows.push({plan,choices});
}
const proc=spawnSync('python3',['-c',`import json,sys
from api._knowledge.v3_engine import calculate,match_choices
for i,r in enumerate(json.load(sys.stdin)):
 x=calculate(r['plan'])
 assert abs(x['value']-[12,47,82,100,155,200,250,310][(i//4)%8])<1e-7
 assert match_choices(x,r['choices'])['letter']=='ABCD'[i%4]
 assert match_choices(x,[{'letter':l,'text':'999'} for l in 'ABCD'])['status']=='no-matching-choice'
 assert match_choices(x,[{'letter':l,'text':str(round(x['value']))} for l in 'ABCD'])['status']=='ambiguous-choices'
`],{input:JSON.stringify(rows),encoding:'utf8',timeout:60000});
assert.equal(proc.status,0,proc.stderr);console.log(rows.length+' gain calculations, 192 invalid choice checks passed');
