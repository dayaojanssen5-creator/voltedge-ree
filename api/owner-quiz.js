export default async function handler(req,res){
  res.setHeader('Cache-Control','no-store, private');
  res.setHeader('X-Content-Type-Options','nosniff');
  if(req.method!=='POST')return res.status(405).json({error:'Method not allowed'});
  const token=/^Bearer ([^\s]+)$/.exec(req.headers.authorization||'')?.[1];
  if(!token)return res.status(401).json({error:'Sign in required'});
  const key=process.env.SUPABASE_SERVICE_ROLE_KEY;
  if(!key)return res.status(503).json({error:'Quiz service unavailable'});
  const base=(process.env.SUPABASE_URL||'https://lfiujwlvkwmydpvusvxa.supabase.co').replace(/\/$/,'');
  try{
    const u=await fetch(base+'/auth/v1/user',{headers:{apikey:key,Authorization:'Bearer '+token},signal:AbortSignal.timeout(6000)});
    if(!u.ok)return res.status(401).json({error:'Sign in required'});
    const user=await u.json();
    if(!user.id||!user.email_confirmed_at||user.is_anonymous===true||Date.parse(user.banned_until||'')>Date.now())return res.status(403).json({error:'Verified account required'});
    let body;try{body=typeof req.body==='string'?JSON.parse(req.body):req.body;}catch{return res.status(400).json({error:'Invalid JSON'});}
    const action=body?.action;
    if(!['start','resume','answer'].includes(action))return res.status(400).json({error:'Invalid action'});
    if(action==='start'&&!['EE','ESAS','Math'].includes(body.subject))return res.status(400).json({error:'Invalid subject'});
    if(action==='answer'&&(!Number.isInteger(body.position)||body.position<1||body.position>10||!Number.isInteger(body.choice)||body.choice<0||body.choice>3))return res.status(400).json({error:'Invalid answer'});
    const r=await fetch(base+'/rest/v1/rpc/ve_owner_quiz_run',{method:'POST',headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify({p_user:user.id,p_action:action,p_subject:action==='start'?body.subject:null,p_position:action==='answer'?body.position:null,p_choice:action==='answer'?body.choice:null}),signal:AbortSignal.timeout(8000)});
    if(!r.ok){const e=await r.json().catch(()=>({}));return res.status(e.code==='42501'?403:r.status>=500?503:409).json({error:e.code==='42501'?'Owner access required':'Quiz action could not be completed. Resume to refresh.'});}
    return res.status(200).json(await r.json());
  }catch{return res.status(503).json({error:'Quiz service unavailable'});}
}
