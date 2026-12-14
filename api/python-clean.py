"""Preview-only internal calculation endpoint."""
from http.server import BaseHTTPRequestHandler
import os, sys, json, hmac, hashlib, time, math
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "_scan"))
from solver import solve

def authorized(env, stamp, signature, raw, now):
    secret=env.get("CLEAN_SCAN_SECRET","")
    if env.get("VERCEL_ENV")!="preview" or env.get("VERCEL_GIT_COMMIT_REF")!="scan-clean-rebuild" or env.get("CLEAN_SCAN_ENABLED")!="true" or len(secret)<32:
        return False
    if not isinstance(stamp,str) or not stamp.isascii() or not stamp.isdigit() or len(stamp)>12 or abs(now-int(stamp))>30:
        return False
    expected=hmac.new(secret.encode(),stamp.encode()+b"."+raw,hashlib.sha256).hexdigest()
    return isinstance(signature,str) and signature.isascii() and hmac.compare_digest(signature,expected)

def calculate_batch(body):
    rows=body.get("plans") if isinstance(body,dict) else None
    if not isinstance(rows,list) or not 1<=len(rows)<=20:
        raise ValueError("invalid-batch")
    results=[]
    for row in rows:
        try:
            if not isinstance(row,dict) or not isinstance(row.get("id"),str) or len(row["id"])>64:raise ValueError()
            p=row["plan"]
            if len(p["givens"])>8 or len(p.get("choices",[]))>4:raise ValueError()
            for g in p["givens"].values():
                v=g["value"]
                if isinstance(v,bool) or not isinstance(v,(int,float)) or not math.isfinite(v) or abs(v)>1e15:raise ValueError()
            result=solve(p)
            if result.get("conditional") is True:
                if len(result["branches"])!=2 or not all(math.isfinite(b["value"]) for b in result["branches"]):raise ValueError()
            elif not math.isfinite(result["value"]):raise ValueError()
            results.append({"id":row["id"],"result":result})
        except Exception:
            results.append({"id":row.get("id") if isinstance(row,dict) else None,"error":"calculation-rejected"})
    return {"results":results}

class handler(BaseHTTPRequestHandler):
    def log_message(self,*args):pass
    def reply(self,status,body):
        data=json.dumps(body,allow_nan=False).encode()
        self.send_response(status)
        self.send_header("Content-Type","application/json")
        self.send_header("Cache-Control","no-store")
        self.end_headers()
        self.wfile.write(data)
    def do_POST(self):
        try:n=int(self.headers.get("Content-Length","0"))
        except ValueError:return self.reply(400,{"error":"invalid-length"})
        if not 0<n<=65536:return self.reply(413,{"error":"invalid-size"})
        raw=self.rfile.read(n)
        if not authorized(os.environ,self.headers.get("X-Clean-Time"),self.headers.get("X-Clean-Signature"),raw,time.time()):
            return self.reply(403,{"error":"forbidden"})
        try:return self.reply(200,calculate_batch(json.loads(raw)))
        except Exception:return self.reply(400,{"error":"invalid-request"})
