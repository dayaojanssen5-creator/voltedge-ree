export default async function handler(req,res){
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