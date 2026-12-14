import {createHmac} from "node:crypto";
export function createPythonClient({env=process.env,fetcher=fetch,timeoutMs=4000}={}){
 const host=env.VERCEL_URL,secret=env.CLEAN_SCAN_SECRET;
 if(env.VERCEL_ENV!=="preview"||env.VERCEL_GIT_COMMIT_REF!=="scan-clean-rebuild"||env.CLEAN_SCAN_ENABLED!=="true"||!secret||secret.length<32||!host||!/^[a-z0-9-]+\.vercel\.app$/i.test(host))return null;
 return async function calculate(plan){
 const body=JSON.stringify({plans:[{id:"item",plan}]});
 const stamp=String(Math.floor(Date.now()/1000));
 const signature=createHmac("sha256",secret).update(stamp+"."+body).digest("hex");
 const response=await fetcher("https://"+host+"/api/python-clean",{method:"POST",redirect:"error",headers:{"Content-Type":"application/json","X-Clean-Time":stamp,"X-Clean-Signature":signature},body,signal:AbortSignal.timeout(timeoutMs)});
 if(response.status!==200)throw Error("python-http-"+response.status);
 const data=await response.json();
 if(!Array.isArray(data.results)||data.results.length!==1||data.results[0].id!=="item"||!data.results[0].result)throw Error("invalid-python-response");
 return data.results[0].result;
 };
}
