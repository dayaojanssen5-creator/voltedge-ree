import unittest,math,sys,pathlib
import sympy as sp
sys.path.insert(0,str(pathlib.Path(__file__).resolve().parents[1]/'api/_knowledge'))
from v3_extra import EXTRA_RELATIONS as R, EXTRA_MODELS as M, extra_domain, EXTRA_UNITS

def solve(name,target,**given):
    _,fields,fn=R[name]
    assert set(given)==set(fields)-{target}
    t=sp.Symbol(target,real=True)
    roots=sp.solve(fn({**given,target:t}),t)
    valid=[float(x) for x in roots if x.is_real and float(x)>0 and extra_domain(target,float(x))]
    if len(valid)!=1: raise ValueError('not unique')
    return valid[0]

class Test(unittest.TestCase):
    def test_bjt(self): self.assertAlmostEqual(solve('bjt_gain','collector_current',base_current=.00004,beta_gain=125),.005)
    def test_bjt_reverse(self): self.assertAlmostEqual(solve('bjt_gain','beta_gain',base_current=.00003,collector_current=.006),200)
    def test_emitter(self): self.assertAlmostEqual(solve('bjt_kcl','emitter_current',base_current=.00005,collector_current=.004),.00405)
    def test_buck(self): self.assertAlmostEqual(solve('buck_ideal','output_voltage',input_voltage=48,duty_cycle=.25),12)
    def test_boost_reverse(self): self.assertAlmostEqual(solve('boost_ideal','duty_cycle',input_voltage=24,output_voltage=60),.6)
    def test_boost_invalid(self):
        with self.assertRaises(ValueError): solve('boost_ideal','duty_cycle',input_voltage=48,output_voltage=24)
    def test_opamp(self): self.assertAlmostEqual(solve('noninverting_gain','voltage_gain',feedback_resistance=18000,ground_resistance=2000),10)
    def test_cap_energy(self): self.assertAlmostEqual(solve('capacitor_energy','energy',voltage=30,capacitance=.002),.9)
    def test_cap_reverse(self): self.assertAlmostEqual(solve('capacitor_energy','voltage',energy=.16,capacitance=.0005),math.sqrt(640))
    def test_rc(self): self.assertAlmostEqual(solve('rc_time_constant','time_constant',resistance=12000,capacitance=5e-6),.06)
    def test_bridge(self): self.assertAlmostEqual(solve('bridge_average_ideal','dc_voltage',secondary_rms=80),160*math.sqrt(2)/math.pi)
    def test_axial(self): self.assertAlmostEqual(solve('axial_stress','stress',force=10000,area=.0002),50e6)
    def test_strain(self): self.assertAlmostEqual(solve('axial_strain','extension',strain=.0002,original_length=4),.0008)
    def test_hooke(self): self.assertAlmostEqual(solve('hooke_axial','strain',stress=60e6,young_modulus=200e9),.0003)
    def test_kinetic(self): self.assertAlmostEqual(solve('kinetic_energy','speed',energy=1000,mass=20),10)
    def test_right_triangle(self): self.assertAlmostEqual(solve('right_triangle','leg_a',hypotenuse=13,leg_b=5),12)
    def test_impossible_triangle(self):
        with self.assertRaises(ValueError): solve('right_triangle','leg_a',hypotenuse=5,leg_b=13)
    def test_triangle_area(self): self.assertAlmostEqual(solve('triangle_area','height',base=14,area=49),7)
    def test_ap(self): self.assertAlmostEqual(solve('ap_nth','nth_term',first_term=4,term_count=9,common_difference=3),28)
    def test_ap_reverse(self): self.assertAlmostEqual(solve('ap_sum','term_count',first_term=5,nth_term=35,series_sum=160),8)
    def test_ap_invalid_count(self):
        with self.assertRaises(ValueError): solve('ap_sum','term_count',first_term=5,nth_term=35,series_sum=150)
    def test_halfwave(self):
        g=dict(secondary_rms=18,forward_voltage=.8,series_resistance=.3,diode_resistance=.1,load_resistance=22)
        peak=math.sqrt(2)*18
        n=100000
        numeric=sum(max(0,peak*math.sin(2*math.pi*(i+.5)/n)-.8) for i in range(n))/n*22/22.4
        self.assertAlmostEqual(M['halfwave_nonideal_avg'][2](g),numeric,places=7)
    def test_halfwave_blocked(self):
        with self.assertRaises(ValueError): M['halfwave_nonideal_avg'][2](dict(secondary_rms=.2,forward_voltage=.8,series_resistance=.3,diode_resistance=.1,load_resistance=22))
    def test_rotary_voltage(self): self.assertAlmostEqual(M['rotary_adjacent_voltage_ratio'][2]({'phase_count':3}),math.sqrt(3)/(2*math.sqrt(2)))
    def test_rotary_current(self): self.assertAlmostEqual(M['rotary_line_current_ratio'][2]({'phase_count':6,'efficiency':1,'power_factor':1}),math.sqrt(2)/3)
    def test_rotary_bad_phase(self):
        with self.assertRaises(ValueError): M['rotary_adjacent_voltage_ratio'][2]({'phase_count':5})
    def test_rotary_bad_pf(self):
        with self.assertRaises(ValueError): M['rotary_line_current_ratio'][2]({'phase_count':6,'efficiency':1,'power_factor':1.2})
    def test_units(self): self.assertEqual(EXTRA_UNITS['mm²'],('area',1e-6))
if __name__=='__main__':unittest.main()
