// Owner-only candidate staging. No automatic approval or execution.
const norm=s=>s.normalize('NFKC').trim().replace(/\s+/g,' ').toLowerCase();
const field=(s,n)=>typeof s==='string'&&s.trim().length>0&&s.trim().length<=n?s.trim():null;
export function stageMethodProposal(raw,{subject,references=[],existing=[]}={}){
 if(!raw||raw.gap!=='missing'||!['EE','ESAS','MATH'].includes(subject))return null;
 const p=raw.method;
 if(!p||typeof p!=='object'||Array.isArray(p))return null;
 const title=field(p.title,100),formula=field(p.formula,500),conditions=field(p.conditions,500),procedure=field(p.procedure,1000),variables=field(p.variables,500);
 if(!title||!formula||!conditions||!procedure||!variables)return null;
 // Explicit allowlist; never persist question, choices, final answer, account, or AI approval.
 if(Object.keys(p).some(k=>!['title','formula','conditions','procedure','variables'].includes(k)))return null;
 if([title,formula,conditions,procedure,variables].some(s=>/\b(?:answer key|correct option|question \d+)\b|https?:\/\/|(?:^|\n)\s*[A-D][.)]\s+/i.test(s)))return null;
 const sameMethod=r=>r&&(!r.subject||r.subject===subject)&&(typeof r.title==='string'&&norm(r.title)===norm(title)||typeof r.formula==='string'&&typeof r.conditions==='string'&&norm(r.formula)===norm(formula)&&norm(r.conditions)===norm(conditions));
 if(references.some(sameMethod))return null;
 const fingerprint=[subject,norm(title),norm(formula),norm(conditions)].join('|');
 if(existing.some(r=>r&&(r.fingerprint===fingerprint||sameMethod(r))))return null;
 return {subject,title,formula,conditions,procedure,variables,fingerprint,status:'pending',verification:'not-verified'};
}
