from test_symbolic_v3 import solve, q, m
import unittest, math

class ExpandedIntegration(unittest.TestCase):
    def test_bjt_chain(self):
        self.assertAlmostEqual(solve(['bjt_kcl','bjt_gain'],'emitter_current',{'base_current':q(40,'µA'),'beta_gain':q(125,'1')},'mA')['value'],5.04)
    def test_reverse_boost(self):
        self.assertAlmostEqual(solve(['boost_ideal'],'duty_cycle',{'input_voltage':q(24,'V'),'output_voltage':q(60,'V')},'%')['value'],60)
    def test_axial_chain(self):
        self.assertAlmostEqual(solve(['axial_stress','hooke_axial','axial_strain'],'extension',{'force':q(10,'kN'),'area':q(200,'mm²'),'young_modulus':q(200,'GPa'),'original_length':q(2,'m')},'mm')['value'],.5)
    def test_ap_chain(self):
        self.assertAlmostEqual(solve(['ap_sum','ap_nth'],'series_sum',{'first_term':q(4,'1'),'common_difference':q(3,'1'),'term_count':q(9,'terms')},'1')['value'],144)
    def test_rotary_current(self):
        p={'model':'rotary_line_current_ratio','givens':{'phase_count':q(6,'phases'),'efficiency':q(100,'%'),'power_factor':q(1,'1')},'output_unit':'1'}
        self.assertAlmostEqual(m.calculate(p)['value'],math.sqrt(2)/3)
    def test_missing_fields(self):
        with self.assertRaises(m.MissingData) as error:
            solve(['dc_ohm'],'voltage',{'current':q(2,'A')},'V')
        self.assertIn('resistance',error.exception.missing)
    def test_invalid_duty_cycle(self):
        with self.assertRaises(ValueError):
            solve(['buck_ideal'],'output_voltage',{'input_voltage':q(48,'V'),'duty_cycle':q(120,'%')},'V')
if __name__=='__main__':unittest.main()
