export default async function handler(req,res){
  res.setHeader('Cache-Control','no-store');
  const secret=process.env.CRON_SECRET;
  if(req.method!=='GET'||!secret||req.headers.authorization!=='Bearer '+secret)return res.status(401).json({error:'Unauthorized'});
  const key=process.env.SUPABASE_SERVICE_ROLE_KEY, mail=process.env.RESEND_API_KEY,to=process.env.VE_NOTIFICATION_EMAIL;
  if(!key||!mail||!to)return res.status(503).json({error:'Notification configuration incomplete'});
  const base='https://lfiujwlvkwmydpvusvxa.supabase.co/rest/v1/';
  const day=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Manila',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
  const headers={apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json'};
  async function db(path,opts={}){const r=await fetch(base+path,{...opts,headers:{...headers,...opts.headers},signal:AbortSignal.timeout(6000)});if(!r.ok)throw Error('Database request failed');const raw=await r.text();return raw?JSON.parse(raw):null;}
  try{
    // Separate per-request idempotency from daily digest; retry unsent requests on the next cron.
    const betaRequests=await db('ve_beta_requests?notified_at=is.null&status=eq.pending&select=user_id,requested_at&order=requested_at.asc&limit=10');
    let betaSent=0;
    for(const b of betaRequests){
      try{
        const response=await fetch('https://api.resend.com/emails',{method:'POST',headers:{Authorization:'Bearer '+mail,'Content-Type':'application/json','Idempotency-Key':'voltedge-beta-'+b.user_id},body:JSON.stringify({from:process.env.VE_NOTIFICATION_FROM||'VoltEdge <onboarding@resend.dev>',to:[to],subject:'VoltEdge REE — New Beta Request',text:'A verified user has requested beta access. Sign in to your Owner Control Center to approve or decline the request.'}),signal:AbortSignal.timeout(5000)});
        if(response.ok){await db('ve_beta_requests?user_id=eq.'+encodeURIComponent(b.user_id)+'&notified_at=is.null',{method:'PATCH',headers:{Prefer:'return=minimal'},body:JSON.stringify({notified_at:new Date().toISOString()})});betaSent++;}
      }catch{}
    }
    const [settings]=await db('ve_notification_settings?id=eq.1&select=*');
    const events=await db('ve_notification_events?day=eq.'+day+'&select=kind,source,occurrences,sent_at&limit=100');
    const labels={usage80:'AI usage reached 80%',usage100:'AI usage reached 100%',provider:'Repeated provider failures',security:'Security event',website:'Website service error'};
    const flags={usage80:'usage',usage100:'usage',provider:'provider',security:'security',website:'website'};
    const pending=events.filter(e=>flags[e.kind]&&settings[flags[e.kind]]&&!e.sent_at&&(e.kind!=='provider'||e.occurrences>=3));
    const summary=settings.summary&&!events.some(e=>e.kind==='summary'&&e.sent_at);
    if(!summary&&!pending.length)return res.status(200).json({sent:betaSent>0,betaSent});
    const lines=pending.map(e=>labels[e.kind]+(e.source?' ('+e.source+')':'')+': '+e.occurrences);
    if(summary){
      const [global]=await db('ve_ai_daily_global?day=eq.'+day+'&select=attempts');
      lines.unshift('AI attempts: '+(global?.attempts||0)+' / 300');
      await db('ve_notification_events?on_conflict=day,kind,source',{method:'POST',headers:{Prefer:'resolution=ignore-duplicates,return=minimal'},body:JSON.stringify({day,kind:'summary',source:''})});
    }
    const response=await fetch('https://api.resend.com/emails',{method:'POST',headers:{Authorization:'Bearer '+mail,'Content-Type':'application/json','Idempotency-Key':'voltedge-daily-'+day},body:JSON.stringify({from:process.env.VE_NOTIFICATION_FROM||'VoltEdge <onboarding@resend.dev>',to:[to],subject:'VoltEdge daily notifications — '+day,text:lines.join('\n')}),signal:AbortSignal.timeout(10000)});
    if(!response.ok)return res.status(502).json({error:'Email provider rejected delivery',providerStatus:response.status});
    for(const e of [...pending,...(summary?[{kind:'summary',source:''}]:[])])await db('ve_notification_events?day=eq.'+day+'&kind=eq.'+encodeURIComponent(e.kind)+'&source=eq.'+encodeURIComponent(e.source),{method:'PATCH',headers:{Prefer:'return=minimal'},body:JSON.stringify({sent_at:new Date().toISOString()})});
    return res.status(200).json({sent:true,betaSent});
  }catch{return res.status(503).json({error:'Notification processing failed'});}
}