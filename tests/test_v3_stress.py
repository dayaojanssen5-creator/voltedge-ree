import math
import unittest
from test_symbolic_v3 import solve, q, m

def families(i):
    # Original parameterized inputs, not uploaded questions or answer keys.
    np,ns,v=1500+50*i,250+10*i,240+12*i
    hz,poles,rpm=60,4+2*(i%3),120*60/(4+2*(i%3))*(.95-.001*i)
    ic,beta=3+.5*i,80+10*i
    vin,vout=12+2*i,36+5*i
    lv,amp,pf=415,10+3*i,.7+.02*i
    c,cv=50+20*i,40+5*i
    force,area=20+4*i,300+25*i
    a,d,n=3+i,2+i,8+i
    l,cap=.6+.05*i,6+i
    rated,core,cu,frac=80+5*i,400+20*i,900+30*i,.4+.04*i
    pout=rated*1000*frac*pf
    return [
      (['ideal_transformer_voltage'],'secondary_voltage',{'primary_turns':q(np,'turns'),'secondary_turns':q(ns,'turns'),'primary_voltage':q(v,'V')},'V',v*ns/np),
      (['synchronous_speed','motor_slip'],'slip',{'poles':q(poles,'poles'),'frequency':q(hz,'Hz'),'rotor_rpm':q(rpm,'rpm')},'%',100*(1-rpm/(120*hz/poles))),
      (['bjt_gain','bjt_kcl'],'emitter_current',{'collector_current':q(ic,'mA'),'beta_gain':q(beta,'1')},'mA',ic*(1+1/beta)),
      (['boost_ideal'],'duty_cycle',{'input_voltage':q(vin,'V'),'output_voltage':q(vout,'V')},'%',100*(1-vin/vout)),
      (['three_phase_va','ac_real_power'],'real_power',{'line_voltage':q(lv,'V'),'line_current':q(amp,'A'),'power_factor':q(pf,'1')},'kW',math.sqrt(3)*lv*amp*pf/1000),
      (['capacitor_energy'],'energy',{'capacitance':q(c,'µF'),'voltage':q(cv,'V')},'J',.5*c*1e-6*cv**2),
      (['axial_stress'],'stress',{'force':q(force,'kN'),'area':q(area,'mm²')},'MPa',force*1000/area),
      (['ap_nth','ap_sum'],'series_sum',{'first_term':q(a,'1'),'common_difference':q(d,'1'),'term_count':q(n,'terms')},'1',n*(2*a+(n-1)*d)/2),
      (['lossless_impedance'],'characteristic_impedance',{'inductance_per_length':q(l,'mH/km'),'capacitance_per_length':q(cap,'nF/km')},'Ω',math.sqrt(l*1e6/cap)),
      (['transformer_output','transformer_copper_loss','transformer_efficiency'],'efficiency',{'rated_va':q(rated,'kVA'),'load_fraction':q(frac,'1'),'power_factor':q(pf,'1'),'core_loss':q(core,'W'),'full_load_copper_loss':q(cu,'W')},'%',100*pout/(pout+core+cu*frac**2)),
    ]

class StressV3(unittest.TestCase):
    def test_100_original_structured_calculations(self):
        passed=0
        for i in range(10):
            for relations,target,givens,unit,expected in families(i):
                with self.subTest(i=i,target=target):
                    result=solve(relations,target,givens,unit)
                    self.assertTrue(math.isclose(result['value'],expected,rel_tol=1e-9,abs_tol=1e-9))
                    passed+=1
            if (i+1)*10 in (10,20,50,100):
                print(f'V3 structured checkpoint {(i+1)*10}: {passed} passed',flush=True)
    def test_lossless_reverse(self):
        result=solve(['lossless_impedance'],'inductance_per_length',{'characteristic_impedance':q(250,'Ω'),'capacitance_per_length':q(8,'nF/km')},'mH/km')
        self.assertAlmostEqual(result['value'],.5)
    def test_missing_data(self):
        with self.assertRaises(m.MissingData):
            solve(['lossless_impedance'],'characteristic_impedance',{'inductance_per_length':q(.6,'mH/km')},'Ω')
    def test_wrong_dimensions(self):
        with self.assertRaises((ValueError,KeyError)):
            solve(['lossless_impedance'],'characteristic_impedance',{'inductance_per_length':q(.6,'mH/km'),'capacitance_per_length':q(8,'V')},'Ω')
    def test_grouped_choice_does_not_block_other_option(self):
        result={'value':250.0,'unit':'Ω'}
        choices=[{'letter':l,'text':t} for l,t in zip('ABCD',['100 Ω','250 Ω','500 Ω','1,000 Ω'])]
        self.assertEqual(m.match_choices(result,choices),{'status':'unique-match','letter':'B'})
    def test_no_forced_choice(self):
        result={'value':270.0,'unit':'Ω'}
        choices=[{'letter':l,'text':t} for l,t in zip('ABCD',['100 Ω','250 Ω','500 Ω','1,000 Ω'])]
        self.assertEqual(m.match_choices(result,choices),{'status':'no-matching-choice'})
    def test_ambiguous_choice(self):
        result={'value':250.0,'unit':'Ω'}
        choices=[{'letter':l,'text':t} for l,t in zip('ABCD',['100 Ω','250 Ω','0.250 kΩ','1,000 Ω'])]
        self.assertEqual(m.match_choices(result,choices),{'status':'ambiguous-choices'})

if __name__=='__main__':
    unittest.main()
