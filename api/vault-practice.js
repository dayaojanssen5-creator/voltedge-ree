let cached;
function bank(loadPracticeBank){if(!cached)cached=loadPracticeBank().catch(e=>{cached=null;throw e;});return cached;}
module.exports = async function handler(req,res){
  res.setHeader('Cache-Control','private, no-store, max-age=0');
  res.setHeader('Vary','Authorization');
  if(req.method!=='POST'){res.setHeader('Allow','POST');return res.status(405).json({error:'Method not allowed'});}
  const quotaUrl=(process.env.SUPABASE_URL||process.env.NEXT_PUBLIC_SUPABASE_URL||'https://lfiujwlvkwmydpvusvxa.supabase.co').trim().replace(/\/$/,'');
  const quotaKey=(process.env.SUPABASE_SERVICE_ROLE_KEY||'').trim();
  const bearer=String(req.headers?.authorization||'');
  if(!/^Bearer\s+\S+$/i.test(bearer))return res.status(401).json({error:'Sign in required'});
  if(!quotaUrl||!quotaKey)return res.status(503).json({error:'Owner preview unavailable'});
  try{
    // Fetch identity and load local modules concurrently. No practice data is returned before the role check.
    const [identity,{requireScanOwner},practice]=await Promise.all([
      fetch(quotaUrl+'/auth/v1/user',{headers:{apikey:quotaKey,Authorization:bearer},signal:AbortSignal.timeout(5000)}),
      import('./_knowledge/scan-access.mjs'),
      import('./_knowledge/vault-practice.mjs')
    ]);
    if(!identity.ok)return res.status(401).json({error:'Sign in required'});
    const account=await identity.json();
    // Begin local bank loading during the independent role lookup, only for an authenticated, confirmed account.
    const eligible=!!account?.id&&!!account.email_confirmed_at&&!account.is_anonymous;
    const pendingBank=eligible?bank(practice.loadPracticeBank).then(value=>({value}),error=>({error})):null;
    if(!await requireScanOwner({quotaUrl,quotaKey,account}))return res.status(403).json({error:'Owner preview only'});
    const body=typeof req.body==='string'?JSON.parse(req.body):req.body||{};
    if(!['EE','ESAS','MATH'].includes(body.cat)||typeof body.title!=='string'||body.title.length>250)return res.status(400).json({error:'Invalid formula entry'});
    const {loadPracticeBank,KEY,questionForStudent,answerForStudent}=practice;
    const loaded=pendingBank?await pendingBank:{value:await bank(loadPracticeBank)};
    if(loaded.error)throw loaded.error;
    const {groups}=loaded.value;
    const list=groups.get(KEY(body.cat,body.title));
    if(!list)return res.status(404).json({error:'No reviewed practice for this entry'});
    if(body.action==='start')return res.status(200).json({title:body.title,questions:list.map(questionForStudent)});
    if(body.action==='answer'){
      if(!['A','B','C','D'].includes(body.choice))return res.status(400).json({error:'Invalid choice'});
      const q=list.find(q=>q.id===body.id);
      if(!q)return res.status(404).json({error:'Question not found'});
      return res.status(200).json(answerForStudent(q,body.choice));
    }
    return res.status(400).json({error:'Invalid action'});
  }catch(error){console.warn('Vault practice preview:',error?.message);return res.status(503).json({error:'Practice preview unavailable'});}
}
