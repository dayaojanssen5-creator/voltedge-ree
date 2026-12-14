import importlib.util, pathlib, unittest, math
root=pathlib.Path(__file__).resolve().parents[1]
spec=importlib.util.spec_from_file_location("audit_solver",root/"api/_scan/solver.py")
m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
def q(v,u):return {"value":v,"unit":u}
class RegistryAudit(unittest.TestCase):
    def test_registered_methods(self):
        cases=[
            ("series_rlc","impedance","Ω",{"resistance":q(.009,"kΩ"),"inductive_reactance":q(20,"Ω"),"capacitive_reactance":q(8,"Ω")},15),
            ("three_phase_line_power","real_power","kW",{"line_voltage":q(.4,"kV"),"line_current":q(25,"A"),"power_factor":q(80,"%")},math.sqrt(3)*8),
            ("ideal_transformer_voltage","secondary_voltage","V",{"primary_voltage":q(.24,"kV"),"primary_turns":q(900,"turns"),"secondary_turns":q(150,"turns")},40),
            ("bjt_emitter_current","emitter_current","mA",{"base_current":q(35,"µA"),"beta_gain":q(120,"1")},4.235),
            ("inductive_reactance","inductive_reactance","Ω",{"frequency":q(50,"Hz"),"inductance":q(100,"mH")},10*math.pi),
            ("capacitive_reactance","capacitive_reactance","Ω",{"frequency":q(50,"Hz"),"capacitance":q(100,"µF")},100/math.pi),
            ("resonant_frequency","resonant_frequency","Hz",{"inductance":q(10,"mH"),"capacitance":q(100,"µF")},500/math.pi),
            ("ohms_law_current","current","mA",{"voltage":q(12,"V"),"resistance":q(3,"kΩ")},4),
            ("three_phase_apparent_power","apparent_power","kVA",{"line_voltage":q(400,"V"),"line_current":q(25,"A")},10*math.sqrt(3)),
            ("bjt_collector_current","collector_current","mA",{"base_current":q(35,"µA"),"beta_gain":q(120,"1")},4.2),
            ("voltage_divider","output_voltage","V",{"input_voltage":q(12,"V"),"upper_resistance":q(2,"kΩ"),"lower_resistance":q(1000,"Ω")},4),
            ("noninverting_gain","voltage_gain","1",{"feedback_resistance":q(9,"kΩ"),"ground_resistance":q(1000,"Ω")},10),
            ("pf_correction","capacitor_reactive_power","kvar",{"real_power":q(72,"kW"),"pf_initial":q(.8,"1"),"pf_target":q(.96,"1")},33),
            ("compound_future","future_value","PHP",{"principal":q(1000,"PHP"),"interest_rate":q(10,"%"),"periods":q(2,"periods")},1210),
            ("compound_present","present_value","PHP",{"future_value":q(1210,"PHP"),"interest_rate":q(10,"%"),"periods":q(2,"periods")},1000),
            ("annuity_future","future_value","PHP",{"payment":q(100,"PHP"),"interest_rate":q(10,"%"),"periods":q(2,"periods")},210),
            ("annuity_present","present_value","PHP",{"payment":q(121,"PHP"),"interest_rate":q(10,"%"),"periods":q(2,"periods")},210),
            ("simple_interest","interest","PHP",{"principal":q(1000,"PHP"),"interest_rate":q(5,"%"),"periods":q(3,"periods")},150)
        ]
        self.assertEqual(len(cases),18)
        for method,target,u,g,expected in cases:
            with self.subTest(method=method):
                r=m.solve({"method":method,"target":target,"targetUnit":u,"givens":g})
                self.assertAlmostEqual(r["value"],expected,places=7)
                self.assertEqual(r["unit"],u)
                self.assertIsNone(r["choice"]["letter"])
    def test_incompatible_dimensions(self):
        with self.assertRaises(ValueError):
            m.solve({"method":"three_phase_apparent_power","target":"apparent_power","targetUnit":"kW","givens":{"line_voltage":q(400,"V"),"line_current":q(25,"A")}})
        with self.assertRaises(ValueError):
            m.solve({"method":"ohms_law_current","target":"current","targetUnit":"A","givens":{"voltage":q(12,"V"),"resistance":q(0,"Ω")}})
    def test_missing_input_not_defaulted(self):
        with self.assertRaises(KeyError):
            m.solve({"method":"three_phase_line_power","target":"real_power","targetUnit":"W","givens":{"line_voltage":q(400,"V"),"line_current":q(25,"A")}})
    def test_conditional_roles(self):
        r=m.solve({"method":"three_phase_conditional","target":"real_power","targetUnit":"kW","givens":{"voltage":q(400,"V"),"current":q(25,"A"),"power_factor":q(.8,"1")}})
        self.assertTrue(r["conditional"]);self.assertIsNone(r["choice"]["letter"])
        self.assertAlmostEqual(r["branches"][0]["value"],8*math.sqrt(3))
        self.assertEqual(r["branches"][1]["value"],24)
