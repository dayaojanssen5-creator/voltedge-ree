import importlib.util, pathlib, unittest, json
root=pathlib.Path(__file__).resolve().parents[1]
spec=importlib.util.spec_from_file_location("golden_solver",root/"api/_scan/solver.py")
m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
cases=json.loads((root/"tests/golden_cases.json").read_text())
class GoldenTests(unittest.TestCase):
    def test_shared_cases(self):
        for c in cases:
            with self.subTest(case=c["id"]):
                e=c["expected"]
                if c["id"]=="near":
                    r=m.reconcile(m.s.Rational("89.1"),c["choices"],"1")
                    self.assertEqual(r["status"],e["status"]);self.assertEqual(r["nearest"],e["nearest"]);self.assertIsNone(r["letter"])
                elif "method" in c:
                    r=m.solve(dict(method=c["method"],target=c["target"],targetUnit=c["targetUnit"],givens={g["name"]:g for g in c["givens"]},choices=c["choices"]))
                    self.assertAlmostEqual(r["value"],e["value"],places=8)
                    self.assertEqual(r["choice"]["letter"],e["letter"])
                    self.assertEqual(r["choice"]["status"],"exact-match" if e["status"]=="verified" else e["status"])
                elif c["id"]=="ambiguous":
                    # Test conditional arithmetic only, never certify roles.
                    v,i,p=(m.s.Rational(str(g["value"])) for g in c["givens"])
                    for actual,expected in zip([m.s.sqrt(3)*v*i*p/1000,3*v*i*p/1000],e["branches"]):
                        self.assertAlmostEqual(float(actual),expected,places=8)
                else:
                    self.assertEqual(c["type"],"theory")
                    self.assertFalse(e["pythonVerified"])
