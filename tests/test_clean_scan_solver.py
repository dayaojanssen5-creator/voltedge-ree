import importlib.util
import pathlib
import unittest
p=pathlib.Path(__file__).resolve().parents[1]/"api/_scan/solver.py"
spec=importlib.util.spec_from_file_location("clean_solver",p)
m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
def q(v,u):return {"value":v,"unit":u}
class CleanSolver(unittest.TestCase):
    def test_rlc(self):
        r=m.solve(dict(method="series_rlc",target="impedance",targetUnit="Ω",givens=dict(resistance=q(9,"Ω"),inductive_reactance=q(20,"Ω"),capacitive_reactance=q(8,"Ω")),choices=[dict(letter="B",text="15 Ω")]))
        self.assertEqual(r["value"],15);self.assertEqual(r["choice"]["letter"],"B")
    def test_three_phase(self):
        r=m.solve(dict(method="three_phase_line_power",target="real_power",targetUnit="kW",givens=dict(line_voltage=q(400,"V"),line_current=q(25,"A"),power_factor=q(.8,"1")),choices=[dict(letter="B",text="13.86 kW")]))
        self.assertAlmostEqual(r["value"],13.85640646);self.assertEqual(r["choice"]["status"],"rounding-match")
    def test_transformer(self):
        r=m.solve(dict(method="ideal_transformer_voltage",target="secondary_voltage",targetUnit="V",givens=dict(primary_voltage=q(240,"V"),primary_turns=q(900,"turns"),secondary_turns=q(150,"turns"))))
        self.assertEqual(r["value"],40)
    def test_bjt(self):
        r=m.solve(dict(method="bjt_emitter_current",target="emitter_current",targetUnit="mA",givens=dict(base_current=q(35,"µA"),beta_gain=q(120,"1"))))
        self.assertEqual(r["value"],4.235)
    def test_near(self):
        r=m.reconcile(m.s.Integer(89),[dict(letter="A",text="90 V")],"V")
        self.assertEqual(r["status"],"near-match");self.assertIsNone(r["letter"])
    def test_no_match(self):
        self.assertEqual(m.reconcile(m.s.Integer(89),[dict(letter="A",text="70 V")],"V")["status"],"no-match")
    def test_economy(self):
        r=m.solve(dict(method="compound_future",target="future_value",targetUnit="PHP",givens=dict(principal=q(1000,"PHP"),interest_rate=q(10,"%"),periods=q(2,"periods"))))
        self.assertEqual(r["value"],1210)
    def test_wrong_unit(self):
        with self.assertRaises(ValueError):m.quantity(q(10,"A"),"voltage")
    def test_si_prefixes_and_unicode(self):
        cases=[(10,"µF","capacitance",m.s.Rational(1,100000)),
               (10,"μF","capacitance",m.s.Rational(1,100000)),
               (10,"uF","capacitance",m.s.Rational(1,100000)),
               (2,"kJ","energy",2000),(2,"mJ","energy",m.s.Rational(1,500)),
               (2,"MJ","energy",2000000),(5,"mWb","magnetic_flux",m.s.Rational(1,200)),
               (5,"μWb","magnetic_flux",m.s.Rational(1,200000)),
               (1,"kWh","energy",3600000),(70,"cm","length",m.s.Rational(7,10))]
        for v,u,d,want in cases:
            with self.subTest(unit=u):self.assertEqual(m.quantity(q(v,u),d),want)
    def test_distinct_quantity_kinds_and_case(self):
        for u,d in [("Wb","magnetic_flux_density"),("kJ","power"),("lm","illuminance"),("mF","inductance")]:
            with self.subTest(unit=u): 
                with self.assertRaises(ValueError):m.quantity(q(1,u),d)
        with self.assertRaises(KeyError):m.quantity(q(1,"wb"),"magnetic_flux")
    def test_capacitive_reactance_microfarads(self):
        r=m.solve(dict(method="capacitive_reactance",target="capacitive_reactance",targetUnit="Ω",givens=dict(frequency=q(60,"Hz"),capacitance=q(10,"µF"))))
        self.assertAlmostEqual(r["value"],265.258238486,places=7)
    def test_equivalent_choice_units(self):
        for value,out,choice in [(2,"kJ","2000 J"),(5,"mWb","0.005 Wb"),(10,"µF","0.01 mF")]:
            with self.subTest(unit=out):
                r=m.reconcile(m.s.Integer(value),[dict(letter="B",text=choice)],out)
                self.assertEqual(r,{"status":"exact-match","letter":"B"})
if __name__=="__main__":unittest.main()
