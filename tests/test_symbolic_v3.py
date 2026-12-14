import importlib.util, pathlib, unittest, math
p=pathlib.Path(__file__).resolve().parents[1]/'api'/'python-v3.py'
spec=importlib.util.spec_from_file_location('solver',p); m=importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
q=lambda value,unit:dict(value=value,unit=unit)
def solve(relations,target,givens,output_unit): return m.calculate(dict(model='symbolic',relations=relations,target=target,givens=givens,output_unit=output_unit))
class Symbolic(unittest.TestCase):
 def test_ohm_voltage(self): self.assertAlmostEqual(solve(['dc_ohm'],'voltage',{'current':q(6,'mA'),'resistance':q(4,'kΩ')},'V')['value'],24)
 def test_ohm_current(self): self.assertAlmostEqual(solve(['dc_ohm'],'current',{'voltage':q(48,'V'),'resistance':q(6,'kΩ')},'mA')['value'],8)
 def test_ohm_resistance(self): self.assertAlmostEqual(solve(['dc_ohm'],'resistance',{'voltage':q(48,'V'),'current':q(12,'mA')},'kΩ')['value'],4)
 def test_two_steps(self): self.assertAlmostEqual(solve(['dc_power','dc_ohm'],'power',{'voltage':q(48,'V'),'resistance':q(12,'Ω')},'W')['value'],192)
 def test_three_steps(self): self.assertAlmostEqual(solve(['constant_power_energy','dc_power','dc_ohm'],'energy',{'voltage':q(48,'V'),'resistance':q(12,'Ω'),'time':q(2,'h')},'Wh')['value'],384)
 def test_reverse_chain(self): self.assertAlmostEqual(solve(['dc_ohm','dc_power','constant_power_energy'],'resistance',{'energy':q(384,'Wh'),'time':q(2,'h'),'voltage':q(48,'V')},'Ω')['value'],12)
 def test_transformer(self): self.assertAlmostEqual(solve(['ideal_transformer_voltage','ideal_transformer_secondary_va'],'secondary_current',{'primary_voltage':q(240,'V'),'primary_turns':q(800,'turns'),'secondary_turns':q(200,'turns'),'secondary_va':q(1.2,'kVA')},'A')['value'],20)
 def test_turns(self): self.assertAlmostEqual(solve(['ideal_transformer_voltage'],'secondary_turns',{'primary_voltage':q(240,'V'),'primary_turns':q(800,'turns'),'secondary_voltage':q(60,'V')},'turns')['value'],200)
 def test_motor(self): self.assertAlmostEqual(solve(['rotor_frequency','motor_slip','synchronous_speed'],'rotor_frequency',{'frequency':q(60,'Hz'),'poles':q(4,'poles'),'rotor_rpm':q(1740,'rpm')},'Hz')['value'],2)
 def test_flow(self): self.assertAlmostEqual(solve(['incompressible_flow'],'flow',{'area':q(50,'cm²'),'speed':q(2,'m/s')},'L/s')['value'],10)
 def test_geometry(self): self.assertAlmostEqual(solve(['rectangle_area'],'width',{'area':q(300,'cm²'),'length':q(20,'cm')},'cm')['value'],15)
 def test_inconsistent(self):
  with self.assertRaises(ValueError): solve(['dc_ohm','dc_power'],'power',{'voltage':q(20,'V'),'current':q(4,'A'),'resistance':q(3,'Ω')},'W')
 def test_missing(self):
  with self.assertRaises(ValueError): solve(['dc_ohm','dc_power'],'power',{'voltage':q(20,'V')},'W')
 def test_wrong_dimension(self):
  with self.assertRaises(ValueError): solve(['dc_ohm'],'resistance',{'voltage':q(20,'W'),'current':q(4,'A')},'Ω')
 def test_wrong_target_unit(self):
  with self.assertRaises(ValueError): solve(['dc_ohm'],'resistance',{'voltage':q(20,'V'),'current':q(4,'A')},'V')
 def test_arbitrary_expression(self):
  with self.assertRaises(ValueError): solve(['__import__("os")'],'resistance',{'voltage':q(20,'V'),'current':q(4,'A')},'Ω')
 def test_mixed_family(self):
  with self.assertRaises(ValueError): solve(['dc_ohm','rectangle_area'],'resistance',{'voltage':q(20,'V'),'current':q(4,'A')},'Ω')
 def test_invalid_slip(self):
  with self.assertRaises(ValueError): solve(['motor_slip'],'rotor_rpm',{'synchronous_rpm':q(1800,'rpm'),'slip':q(120,'%')},'rpm')
 def test_odd_poles(self):
  with self.assertRaises(ValueError): solve(['synchronous_speed'],'synchronous_rpm',{'frequency':q(60,'Hz'),'poles':q(3,'poles')},'rpm')
 def test_extra_givens(self):
  with self.assertRaises(ValueError): solve(['dc_ohm'],'resistance',{'voltage':q(20,'V'),'current':q(4,'A'),'power':q(80,'W')},'Ω')
 def test_bjt_coupled_reverse(self):
  for beta in (40,80,100,160):
   for target,expected in [('base_current',4000/(beta+1)),('collector_current',4000*beta/(beta+1))]:
    self.assertAlmostEqual(solve(['bjt_gain','bjt_kcl'],target,{'emitter_current':q(4,'mA'),'beta_gain':q(beta,'1')},'µA')['value'],expected)
if __name__=='__main__':unittest.main()
