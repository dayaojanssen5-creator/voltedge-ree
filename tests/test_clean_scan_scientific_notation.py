import importlib.util, pathlib, unittest
p=pathlib.Path(__file__).resolve().parents[1]/"api/_scan/solver.py"
spec=importlib.util.spec_from_file_location("scientific_solver",p)
m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
class ScientificNotation(unittest.TestCase):
    def test_notation(self):
        for notation in ["3e-6","3E−6","3×10⁻⁶","3 x 10^-6","3*10^−6","0.000003"]:
            with self.subTest(notation=notation):
                self.assertEqual(m.parse_number(notation),m.s.Rational(3,1000000))
                self.assertEqual(m.convert(notation,"F","µF"),3)
        for bad in ["1+2","1/0","NaN","1e999","3×10^","sqrt(4)","3^2"]:
            with self.subTest(bad=bad):
                with self.assertRaises(ValueError):m.parse_number(bad)
    def test_choice_precision_and_units(self):
        for text in ["3×10⁻⁶ F","3E-6 F","3 μF","0.003 mF","3 x 10^-6 F"]:
            with self.subTest(text=text):
                self.assertEqual(m.reconcile(m.s.Integer(3),[{"letter":"B","text":text}],"µF")["letter"],"B")
        self.assertEqual(m.reconcile(m.s.Rational("3.04"),[{"letter":"A","text":"3.0e-6 F"}],"µF")["status"],"rounding-match")
        self.assertEqual(m.reconcile(m.s.Integer(3),[{"letter":"A","text":"3×10⁻³ F"}],"µF")["status"],"no-match")
        self.assertEqual(m.reconcile(m.s.Integer(3),[{"letter":"A","text":"3×10⁻⁶ H"}],"µF")["status"],"no-match")
    def test_constants(self):
        self.assertAlmostEqual(float(m.physical_constant("vacuum_permittivity","pF/m")["value"]),8.8541878188)
        self.assertAlmostEqual(float(m.physical_constant("vacuum_permeability","µH/m")["value"]),1.25663706127)
        self.assertFalse(m.physical_constant("vacuum_permeability")["exact"])
        self.assertTrue(m.physical_constant("speed_of_light")["exact"])
        self.assertEqual(m.convert(1,"N/A²","H/m"),1)
        with self.assertRaises(KeyError):m.physical_constant("invented_constant")
        with self.assertRaises(ValueError):m.convert(1,"F/m","H/m")
