const analytics=(()=>{
const PROJECT_URL = 'https://lfiujwlvkwmydpvusvxa.supabase.co';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const subjects = new Set(['EE','ESAS','MATH']);
const kinds = new Set(['solving','theory']);
const types = new Set(['THEORY','SOLVING','MIXED','MOCK']);
const integer = n => Number.isSafeInteger(n) && n >= 0;
const percent = n => Number.isFinite(n) && n >= 0 && n <= 100 ? n : null;
const datetime = s => typeof s === 'string' && Number.isFinite(Date.parse(s));
function score(row) {
  if (!row || typeof row.id !== 'string' || !UUID.test(row.id) || !datetime(row.date) ||
      !integer(row.correct) || !integer(row.total) || row.total <= 0 || row.correct > row.total) return null;
  return {
    id:row.id,date:row.date,subject:subjects.has(row.subject) ? row.subject : null,
    type:types.has(row.type) ? row.type : null,correct:row.correct,total:row.total,
    durationSeconds:integer(row.durationSeconds) ? row.durationSeconds : null
  };
}
function counts(rows, priority=false) {
  if (!Array.isArray(rows)) return [];
  return rows.flatMap(row => {
    if (!row || !subjects.has(row.subject) || !kinds.has(row.kind) ||
        !integer(row.correct) || !integer(row.answered) || !integer(row.blank) || row.correct > row.answered) return [];
    const topic = typeof row.topic === 'string' && row.topic.length <= 240 ? row.topic : null;
    const wrong = row.answered-row.correct;
    if (priority && (!topic || !wrong)) return [];
    return [{subject:row.subject,kind:row.kind,topic,correct:row.correct,answered:row.answered,blank:row.blank,...(priority?{wrong}:{})}];
  });
}
async function handler(req,res) {
  res.setHeader('Cache-Control','no-store, private');
  res.setHeader('Vary','Authorization');
  res.setHeader('X-Content-Type-Options','nosniff');
  if (req.method !== 'GET') {
    res.setHeader('Allow','GET');
    return res.status(405).json({error:'Method not allowed'});
  }
  const mode = req.query?.mode;
  if ((mode !== 'quiz' && mode !== 'mock') || Object.keys(req.query ?? {}).some(k=>k!=='mode')) {
    return res.status(400).json({error:'Choose Quiz or Mock Exam'});
  }
  const header=req.headers?.authorization;
  const token=typeof header==='string' && header.length<8192 ? /^Bearer ([^\s]+)$/i.exec(header)?.[1] : null;
  if (!token) return res.status(401).json({error:'Sign in required'});
  const key=process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) return res.status(503).json({error:'Analytics is not available right now'});
  const base=(process.env.SUPABASE_URL||PROJECT_URL).replace(/\/+$/,'');
  try {
    const identity=await fetch(base+'/auth/v1/user',{
      headers:{apikey:key,Authorization:'Bearer '+token},signal:AbortSignal.timeout(5000)
    });
    if (!identity.ok) return res.status(identity.status>=500?503:401).json({
      error:identity.status>=500?'Analytics sign-in check is unavailable':'Sign in again'
    });
    const user=await identity.json();
    if (typeof user?.id!=='string'||!UUID.test(user.id)||!datetime(user.email_confirmed_at)||
        user.is_anonymous===true||Date.parse(user.banned_until||'')>Date.now()) {
      return res.status(403).json({error:'Verified account required'});
    }
    if(mode==='quiz' && process.env.VE_SECURE_QUIZ_RELEASE==='false'){
      const role=await fetch(base+'/rest/v1/ve_account_roles?select=role&user_id=eq.'+encodeURIComponent(user.id),{
        headers:{apikey:key,Authorization:'Bearer '+key},signal:AbortSignal.timeout(3500)
      });
      if(!role.ok||!(await role.json()).some(r=>r.role==='owner')) return res.status(503).json({error:'Quiz analytics is temporarily unavailable'});
    }
    const rsp=await fetch(base+'/rest/v1/rpc/ve_analytics_summary',{
      method:'POST',headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json'},
      body:JSON.stringify({p_user:user.id,p_mode:mode}),signal:AbortSignal.timeout(8000)
    });
    if(!rsp.ok){
      const err=await rsp.json().catch(()=>null);
      if(err?.code==='42501') return res.status(403).json({error:'Verified account required'});
      return res.status(503).json({error:'Analytics is temporarily unavailable'});
    }
    const data=await rsp.json();
    if(data?.mode!==mode||!integer(data.finishedCount)||!Array.isArray(data.attempts)) {
      return res.status(503).json({error:'Analytics is temporarily unavailable'});
    }
    const attempts=data.attempts.slice(0,20).map(score).filter(Boolean);
    // Project allowed fields; the response must never forward unrecognized upstream fields.
    return res.status(200).json({
      mode,attempts,latest:attempts[0]??null,finishedCount:data.finishedCount,
      averagePercent:percent(data.averagePercent),highestPercent:percent(data.highestPercent),
      estimatedPercent:mode==='quiz'?percent(data.estimatedPercent):null,
      groups:counts(data.groups),latestGroups:counts(data.latestGroups),priorities:counts(data.priorities,true),studySeconds:null
    });
  } catch {
    return res.status(503).json({error:'Analytics is temporarily unavailable'});
  }
}

return handler;
})();
const quiz=(()=>{
async function handler(req,res){
 res.setHeader('Cache-Control','no-store, private');
 res.setHeader('X-Content-Type-Options','nosniff');
 if(req.method!=='POST')return res.status(405).json({error:'Method not allowed'});
 const token=/^Bearer ([^\s]+)$/.exec(req.headers.authorization||'')?.[1];
 if(!token)return res.status(401).json({error:'Sign in required'});
 const key=process.env.SUPABASE_SERVICE_ROLE_KEY;
 if(!key)return res.status(503).json({error:'Quiz service unavailable'});
 const base=(process.env.SUPABASE_URL||'https://lfiujwlvkwmydpvusvxa.supabase.co').replace(/\/$/,'');
 try{
   let b;try{b=typeof req.body==='string'?JSON.parse(req.body):req.body;}catch{return res.status(400).json({error:'Invalid request'});}
   const action=b?.action;
   if(action==='coach')return res.status(410).json({error:'Review Coach retired. Use VoltEdge Train for fresh practice.'});
   if(!['start','resume','page','answer','stats'].includes(action))return res.status(400).json({error:'Invalid action'});
   if(action==='start'&&(!['EE','ESAS','MATH'].includes(b.subject)||!['MIXED','SOLVING','THEORY'].includes(b.type)))return res.status(400).json({error:'Choose a subject and type'});

   const page=b.page??1;
   if(!Number.isInteger(page)||page<1||page>10)return res.status(400).json({error:'Invalid page'});
   if(['page','answer'].includes(action)&&!(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(b.attempt||'')))return res.status(400).json({error:'Invalid attempt'});
   if(action==='answer'&&(!Number.isInteger(b.position)||b.position<1||b.position>50||!Number.isInteger(b.choice)||b.choice<0||b.choice>3))return res.status(400).json({error:'Invalid answer'});
   const identity=await fetch(base+'/auth/v1/user',{headers:{apikey:key,Authorization:'Bearer '+token},signal:AbortSignal.timeout(5000)});
   if(!identity.ok)return res.status(401).json({error:'Sign in again'});
   const user=await identity.json();
   if(!user.id||!user.email_confirmed_at||user.is_anonymous===true||Date.parse(user.banned_until||'')>Date.now())return res.status(403).json({error:'Verified account required'});
   // Stable Quiz is released to all verified accounts. Explicit false retains emergency owner-only mode.
   if(process.env.VE_SECURE_QUIZ_RELEASE==='false'){
     const role=await fetch(base+'/rest/v1/ve_account_roles?select=role&user_id=eq.'+encodeURIComponent(user.id),{headers:{apikey:key,Authorization:'Bearer '+key},signal:AbortSignal.timeout(3500)});
     if(!role.ok)return res.status(503).json({error:'Quiz role check unavailable'});
     if(!(await role.json()).some(r=>r.role==='owner'))return res.status(503).json({error:'Quiz is temporarily under maintenance.'});
   }
   const r=await fetch(base+'/rest/v1/rpc/ve_secure_regular_quiz',{method:'POST',headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json'},signal:AbortSignal.timeout(8000),body:JSON.stringify({p_user:user.id,p_action:action,p_subject:action==='start'?b.subject:null,p_type:action==='start'?b.type:null,p_attempt:['page','answer'].includes(action)?b.attempt:null,p_page:page,p_position:action==='answer'?b.position:null,p_choice:action==='answer'?b.choice:null})});
   if(!r.ok){const e=await r.json().catch(()=>({}));const safe=e.code==='23514'&&['Finish your current quiz','A full approved 50-item quiz is not available','Answer locked','Attempt complete'].includes(e.message)?e.message:'Quiz action could not be completed. Resume to refresh.';return res.status(e.code==='42501'?403:e.code==='22023'?400:e.code==='23514'?409:503).json({error:safe});}
   return res.status(200).json(await r.json());
 }catch{return res.status(503).json({error:'Quiz service temporarily unavailable. Retry or resume.'});}
}

return handler;
})();
const vaultPractice=(()=>{
async function handler(req,res){
 res.setHeader('Cache-Control','no-store, private');res.setHeader('X-Content-Type-Options','nosniff');
 if(req.method!=='POST')return res.status(405).json({error:'Method not allowed'});
 const token=/^Bearer ([^\s]+)$/.exec(req.headers.authorization||'')?.[1];
 if(!token)return res.status(401).json({error:'Sign in required'});
 const key=process.env.SUPABASE_SERVICE_ROLE_KEY;
 if(!key)return res.status(503).json({error:'Practice unavailable'});
 const base=(process.env.SUPABASE_URL||'https://lfiujwlvkwmydpvusvxa.supabase.co').replace(/\/$/,'');
 try{
 let b;try{b=typeof req.body==='string'?JSON.parse(req.body):req.body;}catch{return res.status(400).json({error:'Invalid request'});}
 const a=b?.action;if(!['sample','start','resume','answer'].includes(a))return res.status(400).json({error:'Invalid action'});
 if(a!=='answer'&&!['EE','ESAS','MATH'].includes(b.subject))return res.status(400).json({error:'Invalid subject'});
 if(a==='sample'&&(typeof b.title!=='string'||!b.title.trim()||b.title.length>300))return res.status(400).json({error:'Invalid title'});
 if(['start','resume'].includes(a)&&(typeof b.topic!=='string'||!b.topic.trim()||b.topic.length>200))return res.status(400).json({error:'Invalid topic'});
 if(a==='answer'&&(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(b.attempt||'')||!Number.isInteger(b.choice)||b.choice<0||b.choice>3))return res.status(400).json({error:'Invalid answer'});
 const ident=await fetch(base+'/auth/v1/user',{headers:{apikey:key,Authorization:'Bearer '+token},signal:AbortSignal.timeout(5000)});
 if(!ident.ok)return res.status(401).json({error:'Sign in again'});
 const user=await ident.json();if(!user.id||!user.email_confirmed_at||user.is_anonymous===true||Date.parse(user.banned_until||'')>Date.now())return res.status(403).json({error:'Verified account required'});
 const rpc=a==='sample'?'ve_protected_vault_sample_phase2':'ve_vault_practice_run';
 const args=a==='sample'?{p_user:user.id,p_subject:b.subject,p_title:b.title}:{p_user:user.id,p_action:a,p_subject:a==='answer'?null:b.subject,p_topic:a==='answer'?null:b.topic,p_attempt:a==='answer'?b.attempt:null,p_choice:a==='answer'?b.choice:null};
 const r=await fetch(base+'/rest/v1/rpc/'+rpc,{method:'POST',headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json'},signal:AbortSignal.timeout(8000),body:JSON.stringify(args)});
 if(!r.ok){const e=await r.json().catch(()=>({}));return res.status(e.code==='42501'?403:e.code==='22023'?400:e.code==='23514'?409:503).json({error:e.code==='42501'?'Beta or Owner access required':e.code==='23514'?'Answer locked. Resume your attempt.':'Practice could not be loaded. Retry.'});}
 return res.status(200).json(await r.json());
 }catch{return res.status(503).json({error:'Practice temporarily unavailable'});}
}
return handler;
})();

// ROLE GATE
const operations={analytics,quiz,'vault-practice':vaultPractice};
export default async function handler(req,res){
  res.setHeader('Cache-Control','no-store, private');
  res.setHeader('X-Content-Type-Options','nosniff');
  const {operation,...query}=req.query||{};
  if(typeof operation!=='string'||!Object.hasOwn(operations,operation))return res.status(404).json({error:'Unknown operation'});
  const token=/^Bearer ([^\s]+)$/.exec(req.headers.authorization||'')?.[1];
  if(!token)return res.status(401).json({error:'Sign in required'});
  const key=process.env.SUPABASE_SERVICE_ROLE_KEY;
  if(!key)return res.status(503).json({error:'Experimental service unavailable'});
  const base=(process.env.SUPABASE_URL||'https://lfiujwlvkwmydpvusvxa.supabase.co').replace(/\/$/,'');
  try{
    const identity=await fetch(base+'/auth/v1/user',{headers:{apikey:key,Authorization:'Bearer '+token},signal:AbortSignal.timeout(5000)});
    if(!identity.ok)return res.status(401).json({error:'Sign in again'});
    const user=await identity.json();
    if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(user.id||'')||!user.email_confirmed_at||user.is_anonymous===true||Date.parse(user.banned_until||'')>Date.now())return res.status(403).json({error:'Verified account required'});
    const roleResponse=await fetch(base+'/rest/v1/ve_account_roles?select=role&user_id=eq.'+encodeURIComponent(user.id),{headers:{apikey:key,Authorization:'Bearer '+key},signal:AbortSignal.timeout(5000)});
    if(!roleResponse.ok)return res.status(503).json({error:'Role unavailable'});
    const rows=await roleResponse.json();
    if(!Array.isArray(rows)||rows.length!==1||!['owner','beta'].includes(rows[0]?.role))return res.status(403).json({error:'Owner or Beta access required'});
    req.query=query;
    return await operations[operation](req,res);
  }catch{return res.status(503).json({error:'Experimental service unavailable'});}
}
