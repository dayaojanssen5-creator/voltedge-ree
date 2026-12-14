from test_symbolic_v3 import solve, q
import unittest, math
class Expanded(unittest.TestCase):
 def test_three_phase(self):
  self.assertAlmostEqual(solve(['ac_real_power','three_phase_va'],'real_power',{'line_voltage':q(400,'V'),'line_current':q(20,'A'),'power_factor':q(.8,'1')},'kW')['value'],math.sqrt(3)*400*20*.8/1000)
 def test_three_phase_reverse(self):
  self.assertAlmostEqual(solve(['three_phase_va','ac_real_power'],'line_current',{'real_power':q(30,'kW'),'line_voltage':q(400,'V'),'power_factor':q(.75,'1')},'A')['value'],30000/(math.sqrt(3)*400*.75))
 def test_power_triangle(self):
  self.assertAlmostEqual(solve(['ac_power_triangle'],'reactive_magnitude',{'apparent_power':q(10,'kVA'),'real_power':q(8,'kW')},'kvar')['value'],6)
 def test_power_triangle_reverse(self):
  self.assertAlmostEqual(solve(['ac_power_triangle'],'apparent_power',{'reactive_magnitude':q(6,'kvar'),'real_power':q(8,'kW')},'kVA')['value'],10)
 def test_transformer_chain(self):
  self.assertAlmostEqual(solve(['transformer_efficiency','transformer_copper_loss','transformer_output'],'efficiency',{'rated_va':q(100,'kVA'),'load_fraction':q(50,'%'),'power_factor':q(.8,'1'),'full_load_copper_loss':q(2000,'W'),'core_loss':q(500,'W')},'%')['value'],100*40000/41000)
 def test_transformer_reverse(self):
  self.assertAlmostEqual(solve(['transformer_copper_loss','transformer_efficiency'],'full_load_copper_loss',{'output_power':q(40,'kW'),'efficiency':q(40000/41000,'1'),'core_loss':q(500,'W'),'load_fraction':q(.5,'1')},'W')['value'],2000)
 def test_copper_reverse_load(self):
  self.assertAlmostEqual(solve(['transformer_copper_loss'],'load_fraction',{'copper_loss':q(500,'W'),'full_load_copper_loss':q(2000,'W')},'%')['value'],50)
 def test_rotor_copper(self):
  self.assertAlmostEqual(solve(['rotor_copper_loss'],'rotor_copper_loss',{'airgap_power':q(30,'kW'),'slip':q(4,'%')},'kW')['value'],1.2)
 def test_developed_power_chain(self):
  self.assertAlmostEqual(solve(['rotor_developed_power','motor_slip','synchronous_speed'],'developed_power',{'airgap_power':q(30,'kW'),'frequency':q(60,'Hz'),'poles':q(4,'poles'),'rotor_rpm':q(1740,'rpm')},'kW')['value'],29)
 def test_impossible_pf(self):
  with self.assertRaises(ValueError): solve(['ac_real_power'],'real_power',{'apparent_power':q(10,'kVA'),'power_factor':q(1.1,'1')},'W')
 def test_derived_impossible_pf(self):
  with self.assertRaises(ValueError): solve(['ac_real_power'],'power_factor',{'apparent_power':q(10,'kVA'),'real_power':q(11,'kW')},'1')
 def test_impossible_efficiency(self):
  with self.assertRaises(ValueError): solve(['transformer_efficiency'],'copper_loss',{'output_power':q(40,'kW'),'core_loss':q(500,'W'),'efficiency':q(105,'%')},'W')
 def test_invalid_load(self):
  with self.assertRaises(ValueError): solve(['transformer_copper_loss'],'copper_loss',{'full_load_copper_loss':q(2000,'W'),'load_fraction':q(120,'%')},'W')
 def test_impossible_triangle(self):
  with self.assertRaises(ValueError): solve(['ac_power_triangle'],'reactive_magnitude',{'apparent_power':q(5,'kVA'),'real_power':q(8,'kW')},'var')
 def test_wrong_power_dimension(self):
  with self.assertRaises(ValueError): solve(['ac_power_triangle'],'reactive_magnitude',{'apparent_power':q(10,'kW'),'real_power':q(8,'kW')},'var')
if __name__=='__main__':unittest.main()
