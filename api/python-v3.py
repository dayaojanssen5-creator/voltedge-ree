"""Signed V3 preview endpoint; all calculation logic lives in v3_engine."""
import json, os, hmac, hashlib, re, time
from http.server import BaseHTTPRequestHandler
try:
    from api._knowledge.v3_engine import (
        UNITS, ALIASES, MODELS, RELATIONS, MissingData, unit, quantity,
        valid_symbolic_value, calculate_symbolic, calculate, match_choices,
    )
except ModuleNotFoundError as exc:
    if exc.name != 'api':
        raise
    # Existing direct-script tests import this endpoint by path.
    import sys
    from pathlib import Path
    sys.path.insert(0, str(Path(__file__).resolve().parent))
    from _knowledge.v3_engine import (
        UNITS, ALIASES, MODELS, RELATIONS, MissingData, unit, quantity,
        valid_symbolic_value, calculate_symbolic, calculate, match_choices,
    )

def calculation_vault_metadata(plan):
    try:
        try:
            from api._knowledge.vault_v3 import lookup_for_plan
        except ModuleNotFoundError:
            from _knowledge.vault_v3 import lookup_for_plan
        return lookup_for_plan(plan)
    except (ImportError, OSError, ValueError, TypeError, KeyError):
        return {'status':'unavailable','referenceOnly':True}

def preview_enabled(env):
    return (env.get('V3_PREVIEW_ENABLED') == 'true' and
            env.get('VERCEL_ENV') == 'preview' and
            env.get('VERCEL_GIT_COMMIT_REF') == 'scan-v3' and
            len(env.get('V3_PYTHON_SECRET', '')) >= 32 and
            re.fullmatch(r'[a-zA-Z0-9-]+\.vercel\.app', env.get('VERCEL_URL', '')) is not None)

class handler(BaseHTTPRequestHandler):
    def do_POST(self):
        if not preview_enabled(os.environ):
            self.send_error(403); return
        secret=os.environ.get('V3_PYTHON_SECRET','')
        try:
            size=int(self.headers.get('Content-Length','0'))
            if not 0<size<=64000: raise ValueError('size')
            raw=self.rfile.read(size)
            stamp=self.headers.get('X-V3-Time','')
            sig=self.headers.get('X-V3-Signature','')
            if not secret or not stamp.isdigit() or abs(time.time()-int(stamp))>60 or not hmac.compare_digest(sig,hmac.new(secret.encode(),stamp.encode()+b'.'+raw,hashlib.sha256).hexdigest()):
                self.send_error(403); return
            items=json.loads(raw)
            if not isinstance(items,list) or not 1<=len(items)<=10: raise ValueError('batch')
            results=[]; seen=set()
            for item in items:
                if not isinstance(item,dict) or not isinstance(item.get('id'),str) or not 1<=len(item['id'])<=100 or item['id'] in seen: raise ValueError('id')
                seen.add(item['id'])
                try:
                    r=calculate(item['plan']); r.update(match_choices(r,item.get('choices'))); r['vault']=calculation_vault_metadata(item['plan']); results.append({'id':item['id'],**r})
                except MissingData as exc: results.append({'id':item['id'],'status':'missing-information','missing':exc.missing})
                except (ValueError,KeyError,TypeError,OverflowError,ZeroDivisionError): results.append({'id':item['id'],'status':'unsupported-or-invalid'})
            body=json.dumps({'results':results},allow_nan=False).encode()
        except (ValueError,TypeError,OverflowError): self.send_error(400); return
        self.send_response(200); self.send_header('Content-Type','application/json'); self.end_headers(); self.wfile.write(body)
