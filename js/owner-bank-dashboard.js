'use strict';
function veOwnerBankCoverage(){
const panel=document.getElementById('ve-owner-coverage');if(!panel)return;const ok=veCanScan();panel.hidden=!ok;const body=panel.querySelector('[data-coverage-body]');body.replaceChildren();if(!ok){panel.open=false;return;}
const add=(parent,tag,text,cls)=>{const el=document.createElement(tag);el.textContent=text;el.className=cls||'';parent.append(el);return el;};
for(const [subject,spec] of Object.entries(vePRCCoverage)){const rows=EXERCISE_QUESTION_BANK[subject]||[],section=add(body,'section','','ve-coverage-section');add(section,'h4',subject+' · '+rows.length+' / 500 items (target 1,000)','font-bold text-amber-300');const mapped=new Map();for(const q of rows){const t=vePRCTopic(q);if(t)mapped.set(t[0],(mapped.get(t[0])||0)+1);}
add(section,'p','Theory: '+rows.filter(q=>classifyExerciseItem(q)==='THEORY').length+' · Solving: '+rows.filter(q=>classifyExerciseItem(q)==='SOLVING').length+' · Needs topic mapping: '+(rows.length-[...mapped.values()].reduce((x,y)=>x+y,0)),'text-xs text-slate-300');
for(const [topic,items] of spec.topics){const line=add(section,'div','','ve-coverage-row');add(line,'span',topic,'text-xs text-slate-200');const count=mapped.get(topic)||0;add(line,'span',count+' / '+items*5,'text-xs '+(count>=items*5?'text-emerald-300':'text-amber-300'));}
}
add(body,'p','Inventory counts do not certify answer accuracy. Topic aliases are provisional; unmapped records require review. The PRC cognitive split is 30 remembering/understanding, 50 applying, 20 analyzing per 100. It is not a fixed theory/solving split.','text-xs text-slate-400');const link=add(body,'a','Official PRC Annex A','text-xs text-sky-300 underline');link.href='https://www.prc.gov.ph/sites/default/files/2024-40%20Annex%20A.pdf';link.target='_blank';link.rel='noopener noreferrer';
}
