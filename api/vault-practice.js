// Qualification branch only. No production credentials or environment variable fallback.
const base="https://ezwirhcqcfkslyorvewj.supabase.co/functions/v1/qualification-api/vault-practice";
const publishable="sb_publishable_3HYCmz22fJfvJmKNhAsRXA_FXGBokPI";
export default async function handler(req,res){
 res.setHeader('Cache-Control','no-store, private');res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Vary','Authorization');
 const method="POST";
 if(req.method!==method){res.setHeader('Allow',method);return res.status(405).json({error:'Method not allowed'});}
 const auth=req.headers?.authorization;
 if(typeof auth!=='string'||auth.length>8192||!/^Bearer [^\s]+$/.test(auth))return res.status(401).json({error:'Sign in required'});
 try{
   const u=new URL(base);
   for(const [k,v] of Object.entries(req.query||{})){if(typeof v!=='string')return res.status(400).json({error:'Invalid query'});u.searchParams.set(k,v);}
   const body=method==='POST'?(typeof req.body==='string'?req.body:JSON.stringify(req.body??{})):undefined;
   if(body&&body.length>32768)return res.status(413).json({error:'Request too large'});
   const r=await fetch(u,{method,body,headers:{apikey:publishable,Authorization:auth,'Content-Type':'application/json'},redirect:'error',signal:AbortSignal.timeout(15000)});
   const out=await r.json().catch(()=>null);
   return res.status(out?r.status:503).json(out??{error:'Qualification service unavailable'});
 }catch{return res.status(503).json({error:'Qualification service unavailable'});}
}
