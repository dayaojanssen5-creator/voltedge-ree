import hashlib, hmac, importlib.util, json, os, pathlib, threading, time, unittest
from http.server import HTTPServer
from urllib.request import Request, urlopen
from urllib.error import HTTPError
from unittest.mock import patch

p=pathlib.Path(__file__).resolve().parents[1]/'api'/'python-v3.py'
spec=importlib.util.spec_from_file_location('preview_solver',p)
m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
ENV={'V3_PREVIEW_ENABLED':'true','VERCEL_ENV':'preview','VERCEL_GIT_COMMIT_REF':'scan-v3','V3_PYTHON_SECRET':'test-only-secret-'*3,'VERCEL_URL':'test-preview.vercel.app'}

class PreviewTests(unittest.TestCase):
    def test_preview_gate(self):
        self.assertTrue(m.preview_enabled(ENV))
        for key,value in [('VERCEL_ENV','production'),('VERCEL_GIT_COMMIT_REF','main'),('V3_PREVIEW_ENABLED','false'),('V3_PYTHON_SECRET','short'),('VERCEL_URL','test-previewXvercelXapp'),('VERCEL_URL','external.example')]:
            self.assertFalse(m.preview_enabled(dict(ENV,**{key:value})))
    def send(self,env,sign=True,stale=False):
        class Quiet(m.handler):
            def log_message(self,*args): pass
        server=HTTPServer(('127.0.0.1',0),Quiet)
        thread=threading.Thread(target=server.serve_forever,daemon=True);thread.start()
        try:
            body=json.dumps([{'id':'q1','plan':{'model':'ohm_voltage','givens':{'current':{'value':2,'unit':'A'},'resistance':{'value':6,'unit':'Ω'}},'output_unit':'V'},'choices':[{'letter':l,'text':v} for l,v in zip('ABCD',['12 V','8 V','4 V','6 V'])]}]).encode()
            stamp=str(int(time.time())-(180 if stale else 0))
            sig=hmac.new(ENV['V3_PYTHON_SECRET'].encode(),stamp.encode()+b'.'+body,hashlib.sha256).hexdigest() if sign else 'invalid'
            req=Request('http://127.0.0.1:'+str(server.server_port),data=body,headers={'Content-Type':'application/json','X-V3-Time':stamp,'X-V3-Signature':sig})
            with patch.dict(os.environ,env,clear=True):
                try:
                    with urlopen(req,timeout=3) as r: return r.status,json.load(r)
                except HTTPError as e: return e.code,None
        finally:
            server.shutdown();server.server_close();thread.join()
    def test_signed_preview_calculates(self):
        code,result=self.send(ENV);self.assertEqual(code,200);self.assertEqual(result['results'][0]['value'],12);self.assertEqual(result['results'][0]['letter'],'A')
    def test_invalid_signature_denied(self): self.assertEqual(self.send(ENV,sign=False)[0],403)
    def test_expired_signature_denied(self): self.assertEqual(self.send(ENV,stale=True)[0],403)
    def test_production_denied_even_signed(self): self.assertEqual(self.send(dict(ENV,VERCEL_ENV='production'))[0],403)
    def test_disabled_denied_even_signed(self): self.assertEqual(self.send(dict(ENV,V3_PREVIEW_ENABLED='false'))[0],403)
if __name__=='__main__':unittest.main()
