import analytics from '../lib/experimental/analytics.mjs';
import quiz from '../lib/experimental/quiz.mjs';
import vaultPractice from '../lib/experimental/vault-practice.mjs';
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
