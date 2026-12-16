import importlib.util, pathlib, unittest, math
p=pathlib.Path(__file__).resolve().parents[1]/'api'/'python-v3.py'
spec=importlib.util.spec_from_file_location('solver',p); m=importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
q=lambda value,unit:dict(value=value,unit=unit)
def plan(model,givens,output_unit): return dict(model=model,givens=givens,output_unit=output_unit)
def choices(*values): return [dict(letter=l,text=v) for l,v in zip('ABCD',values)]
class Test(unittest.TestCase):
 def test_electron(self):
  r=m.calculate(plan('electron_escape_speed',{'work_function':q(5,'eV')},'cm/sec')); self.assertAlmostEqual(r['value']/1e8,1.326,places=3); self.assertEqual(m.match_choices(r,choices('1.326 x10⁶ cm/sec','1.326 x10⁸ cm/sec','2.0 x10⁸ cm/sec','3.0 x10⁸ cm/sec'))['letter'],'B')
 def test_center_tap_current(self):
  r=m.calculate(plan('center_tap_rectifier_dc_current',{'half_secondary_rms':q(90,'Vrms'),'load_resistance':q(40,'ohms')},'A')); self.assertAlmostEqual(r['value'],2.02571171135); self.assertEqual(m.match_choices(r,choices('2.03','1.01','3.18','4.50'))['letter'],'A')
 def test_piv_no_match(self):
  r=m.calculate(plan('center_tap_rectifier_piv',{'half_secondary_rms':q(80,'V')},'V')); self.assertAlmostEqual(r['value'],160*math.sqrt(2)); self.assertEqual(m.match_choices(r,choices('80 V','113 V','180 V','200 V'))['status'],'no-matching-choice')
 def test_bridge_piv(self): self.assertAlmostEqual(m.calculate(plan('bridge_rectifier_piv',{'secondary_rms':q(80,'V')},'V'))['value'],80*math.sqrt(2))
 def test_units(self): self.assertAlmostEqual(m.calculate(plan('ohm_voltage',{'current':q(15,'mA'),'resistance':q(2,'kΩ')},'V'))['value'],30)
 def test_reverse(self): self.assertAlmostEqual(m.calculate(plan('ohm_current',{'voltage':q(12,'V'),'resistance':q(4,'kΩ')},'mA'))['value'],3)
 def test_power(self): self.assertAlmostEqual(m.calculate(plan('resistor_power_voltage',{'voltage':q(20,'V'),'resistance':q(5,'Ω')},'W'))['value'],80)
 def test_power_current(self): self.assertAlmostEqual(m.calculate(plan('resistor_power_current',{'current':q(3,'A'),'resistance':q(4,'Ω')},'W'))['value'],36)
 def test_dimension(self):
  with self.assertRaises(ValueError): m.calculate(plan('ohm_current',{'voltage':q(12,'A'),'resistance':q(4,'Ω')},'A'))
 def test_target_dimension(self):
  with self.assertRaises(ValueError): m.calculate(plan('bridge_rectifier_piv',{'secondary_rms':q(12,'V')},'A'))
 def test_unknown(self):
  with self.assertRaises(ValueError): m.calculate(plan('eval',{},'V'))
 def test_ambiguous(self): self.assertEqual(m.match_choices({'value':12,'unit':'V'},choices('12 V','12000 mV','4 V','5 V'))['status'],'ambiguous-choices')
 def test_negative_or_zero(self):
  with self.assertRaises(ValueError): m.calculate(plan('ohm_current',{'voltage':q(12,'V'),'resistance':q(0,'Ω')},'A'))
 def test_no_forced_nearest(self): self.assertEqual(m.match_choices({'value':12.4,'unit':'V'},choices('12.0 V','13.0 V','4.0 V','5.0 V'))['status'],'no-matching-choice')
 def test_unknown_units(self): self.assertEqual(m.match_choices({'value':12,'unit':'V'},choices('12 V','13 foo','4 V','5 V'))['status'],'unparseable-choices')
 def test_interpretation_unit_aliases(self):
  for alias,canonical in [('uA','µA'),('uF','µF'),('mm^2','mm²'),('kg/m^3','kg/m³'),('m/s^2','m/s²'),('ohm*m','Ω·m'),('hours','h'),('ampere','A'),('volt','V'),('dimensionless','1'),('turn','turns'),('pole','poles')]:
   with self.subTest(alias=alias): self.assertEqual(m.unit(alias),m.unit(canonical))
 def test_alias_calculation_and_choice(self):
  r=m.calculate(plan('ohm_voltage',{'current':q(250,'uA'),'resistance':q(20,'kΩ')},'volt'))
  self.assertAlmostEqual(r['value'],5)
  self.assertEqual(m.match_choices(r,choices('2 volt','5 volt','8 volt','10 volt'))['letter'],'B')
 def test_scientific_uppercase_x(self):
  self.assertEqual(m.match_choices({'value':1200,'unit':'V'},choices('1.2 X10³ V','3.2 X10³ V','5.2 X10³ V','7.2 X10³ V'))['letter'],'A')
 def test_unknown_units_fail_closed(self):
  with self.assertRaises(ValueError):m.unit('mv')
  self.assertNotEqual(m.unit('mA'),m.unit('A'))
  self.assertNotEqual(m.unit('kΩ'),m.unit('MΩ'))
 def test_malformed_choice_letter(self):
  c=choices('12 V','13 V','4 V','5 V');c[0]['letter']=None
  self.assertEqual(m.match_choices({'value':12,'unit':'V'},c)['status'],'unparseable-choices')
if __name__=='__main__':unittest.main()
