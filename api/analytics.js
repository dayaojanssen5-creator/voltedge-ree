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
export default async function handler(req,res) {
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
