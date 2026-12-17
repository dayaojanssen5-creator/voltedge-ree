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
   let b;try{b=typeof req.body==='string'?JSON.parse(req.body):req.body;}catch{return res.status(400).json({error:'Invalid request'});}
   const action=b?.action;
   if(!['start','resume','page','answer','stats','coach'].includes(action))return res.status(400).json({error:'Invalid action'});
   if(action==='start'&&(!['EE','ESAS','MATH'].includes(b.subject)||!['MIXED','SOLVING','THEORY'].includes(b.type)))return res.status(400).json({error:'Choose a subject and type'});
   if(action==='coach'&&(!['EE','ESAS','MATH'].includes(b.subject)||typeof b.topic!=='string'||!b.topic.trim()||b.topic.length>200))return res.status(400).json({error:'Invalid topic'});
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
   const r=await fetch(base+'/rest/v1/rpc/ve_secure_regular_quiz',{method:'POST',headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json'},signal:AbortSignal.timeout(8000),body:JSON.stringify({p_user:user.id,p_action:action,p_subject:['start','coach'].includes(action)?b.subject:null,p_type:action==='start'?b.type:action==='coach'?b.topic:null,p_attempt:['page','answer'].includes(action)?b.attempt:null,p_page:page,p_position:action==='answer'?b.position:null,p_choice:action==='answer'?b.choice:null})});
   if(!r.ok){const e=await r.json().catch(()=>({}));const safe=e.code==='23514'&&['Finish your current quiz','A full approved 50-item quiz is not available','Answer locked','Attempt complete'].includes(e.message)?e.message:'Quiz action could not be completed. Resume to refresh.';return res.status(e.code==='42501'?403:e.code==='22023'?400:e.code==='23514'?409:503).json({error:safe});}
   return res.status(200).json(await r.json());
 }catch{return res.status(503).json({error:'Quiz service temporarily unavailable. Retry or resume.'});}
}
