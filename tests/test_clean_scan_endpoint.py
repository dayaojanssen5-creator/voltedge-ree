import importlib.util, pathlib, unittest, hmac, hashlib
p=pathlib.Path(__file__).resolve().parents[1]/"api/python-clean.py"
spec=importlib.util.spec_from_file_location("clean_endpoint",p)
m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
class EndpointTests(unittest.TestCase):
    def test_auth(self):
        env=dict(VERCEL_ENV="preview",VERCEL_GIT_COMMIT_REF="scan-clean-rebuild",CLEAN_SCAN_ENABLED="true",CLEAN_SCAN_SECRET="x"*32)
        raw=b"{}";stamp="1000";sig=hmac.new(b"x"*32,b"1000."+raw,hashlib.sha256).hexdigest()
        self.assertTrue(m.authorized(env,stamp,sig,raw,1001))
        self.assertFalse(m.authorized(env,stamp,sig,b"changed",1001))
        self.assertFalse(m.authorized(env,stamp,sig,raw,1031))
        self.assertFalse(m.authorized(dict(env,VERCEL_ENV="production"),stamp,sig,raw,1001))
    def test_batch_isolation(self):
        p=dict(method="series_rlc",target="impedance",targetUnit="Ω",givens={k:dict(value=v,unit="Ω") for k,v in zip(("resistance","inductive_reactance","capacitive_reactance"),(9,20,8))})
        r=m.calculate_batch({"plans":[{"id":"bad","plan":{}},{"id":"good","plan":p}]})["results"]
        self.assertIn("error",r[0]);self.assertEqual(r[1]["result"]["value"],15)
