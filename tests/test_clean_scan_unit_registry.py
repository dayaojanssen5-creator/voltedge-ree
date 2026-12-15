import importlib.util, pathlib, unittest
p=pathlib.Path(__file__).resolve().parents[1]/"api/_scan/solver.py"
spec=importlib.util.spec_from_file_location("unit_audit",p)
m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
class UnitAudit(unittest.TestCase):
    def test_all_registry_roundtrips(self):
        for symbol,(kind,scale) in m.UNITS.items():
            with self.subTest(symbol=symbol):
                self.assertTrue(scale>0)
                self.assertEqual(m.s.simplify(m.convert("12.5",symbol,symbol)),m.s.Rational(25,2))
    def test_reference_values(self):
        cases=[(1,"GΩ","Ω",1e9),(10,"µF","F",1e-5),(2,"kJ","J",2000),(1,"Wb","V·s",1),(1,"Wb","T·m²",1),(1,"kWh","J",3600000),(1,"hp","W",745.69987158227),(1,"hp_metric","W",735.49875),(1,"hp_boiler","W",9809.5),(1,"ton_ref","W",3516.85284206667),(1,"psi","Pa",6894.757293168),(1,"atm","kPa",101.325),(1,"ft","m",.3048),(1,"ft²","m²",.09290304),(1,"ft³","m³",.028316846592),(1,"cmil","mm²",.0005067074791),(60,"rpm","rad/s",2*m.s.pi),(180,"deg","rad",m.s.pi),(1,"gpm_US","L/min",3.785411784),(1,"cP","Pa·s",.001),(1,"cSt","m²/s",1e-6),(1,"fc","lx",10.7639104167),(1,"Btu","J",1055.05585262),(1,"kJ/kg","J/kg",1000),(1,"kcal","J",4184),(1,"mAh","C",3.6),(1,"MiB","bit",8388608),(1,"MB","bit",8000000),(32,"°F","°C",0),(212,"°F","°C",100),(0,"°C","K",273.15),(18,"Δ°F","Δ°C",10)]
        for value,source,target,expected in cases:
            with self.subTest(source=source,target=target):self.assertAlmostEqual(float(m.convert(value,source,target)),float(expected),delta=max(abs(float(expected))*1e-9,1e-12))
    def test_incompatible_or_ambiguous(self):
        for a,b in [("W","VA"),("Wb","T"),("N·m","J"),("rpm","Hz"),("°C","Δ°C"),("lm","lx"),("PHP","USD")]:
            with self.subTest(a=a,b=b):
                with self.assertRaises(ValueError):m.convert(1,a,b)
        for a in ["db","dB","psig","AWG","wb","Mpa","gal"]:
            with self.subTest(a=a):
                with self.assertRaises(KeyError):m.convert(1,a,"1")
        with self.assertRaises(ValueError):m.convert(-274,"°C","K")
    def test_temperature_choice_matching(self):
        self.assertEqual(m.reconcile(m.s.Integer(100),[{"letter":"C","text":"212 °F"}],"°C")["letter"],"C")
    def test_registry_coverage(self):
        self.assertGreaterEqual(len(m.UNITS),250)
        self.assertGreaterEqual(len({kind for kind,_ in m.UNITS.values()}),45)
