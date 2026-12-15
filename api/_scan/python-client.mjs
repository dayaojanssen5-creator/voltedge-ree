import {createHmac} from "node:crypto";
// One client per orchestration. Coalesce independently validated plans arriving
// in the same turn; keep each result isolated by its unique request-local ID.
export function createPythonClient({env=process.env,fetcher=fetch,timeoutMs=4000}={}){
 const host=env.VERCEL_URL,secret=env.CLEAN_SCAN_SECRET;
 if(env.VERCEL_ENV!=="preview"||env.VERCEL_GIT_COMMIT_REF!=="scan-clean-rebuild"||env.CLEAN_SCAN_ENABLED!=="true"||!secret||secret.length<32||!host||!/^[a-z0-9-]+\.vercel\.app$/i.test(host))return null;
 let pending=[],scheduled=false,sequence=0;
 async function send(rows){
  const body=JSON.stringify({plans:rows.map(({id,plan})=>({id,plan}))});
  const stamp=String(Math.floor(Date.now()/1000));
  const signature=createHmac("sha256",secret).update(stamp+"."+body).digest("hex");
  const controller=new AbortController();
  let timer;
  try{
   const request=async()=>{
    const response=await fetcher("https://"+host+"/api/python-clean",{method:"POST",redirect:"error",headers:{"Content-Type":"application/json","X-Clean-Time":stamp,"X-Clean-Signature":signature},body,signal:controller.signal});
    if(response.status!==200)throw Error("python-http-"+response.status);
    return await response.json();
   };
   const timeout=new Promise((_,reject)=>{timer=setTimeout(()=>{controller.abort();reject(Error("python-timeout"));},timeoutMs);});
   const data=await Promise.race([request(),timeout]);
   if(!Array.isArray(data?.results))throw Error("invalid-python-response");
   const wanted=new Set(rows.map(r=>r.id));
   if(data.results.some(r=>!r||!wanted.has(r.id)))throw Error("invalid-python-response");
   for(const row of rows){
    const matches=data.results.filter(r=>r.id===row.id);
    if(matches.length!==1){row.reject(Error("invalid-python-response"));continue;}
    const result=matches[0];
    if(!result.result||result.error){row.reject(Error(result.error==="calculation-rejected"?"python-calculation-rejected":"invalid-python-response"));continue;}
    row.resolve(result.result);
   }
  }catch(error){for(const row of rows)row.reject(error);}
  finally{clearTimeout(timer);}
 }
 function flush(){
  scheduled=false;
  const rows=pending;pending=[];
  // The public scan limit is ten. Retain a bounded chunk size for direct callers.
  for(let i=0;i<rows.length;i+=10)void send(rows.slice(i,i+10));
 }
 return function calculate(plan){
  return new Promise((resolve,reject)=>{
   pending.push({id:sequence++===0?"item":"item-"+sequence,plan,resolve,reject});
   if(!scheduled){scheduled=true;queueMicrotask(flush);}
  });
 };
}
