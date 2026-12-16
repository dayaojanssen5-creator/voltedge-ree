"""Consolidated engine contract checks using independent expected results."""
import importlib.util
import pathlib
import sys
import unittest
import math

ROOT=pathlib.Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT))
from api._knowledge import v3_engine as engine
from tools.owner_symbolic import solve
spec=importlib.util.spec_from_file_location('preview_endpoint', ROOT/'api'/'python-v3.py')
endpoint=importlib.util.module_from_spec(spec)
spec.loader.exec_module(endpoint)

def q(value,unit): return {'value':value,'unit':unit}
def symbolic(relations,target,givens,unit):
    return engine.calculate(dict(model='symbolic',relations=relations,target=target,givens=givens,output_unit=unit))['value']

class Consolidation(unittest.TestCase):
    def test_endpoint_is_shared_engine(self):
        self.assertIs(endpoint.calculate,engine.calculate)
        self.assertIs(endpoint.match_choices,engine.match_choices)
        self.assertIs(endpoint.RELATIONS,engine.RELATIONS)
        self.assertIs(endpoint.MissingData,engine.MissingData)
    def test_dc_paths(self):
        for i,r in [(0.015,2000),(2,6),(4,12),(0.25,120)]:
            with self.subTest(i=i,r=r):
                expected=i*r
                direct=endpoint.calculate(dict(model='ohm_voltage',givens={'current':q(i,'A'),'resistance':q(r,'Ω')},output_unit='V'))['value']
                self.assertAlmostEqual(direct,expected)
                self.assertAlmostEqual(symbolic(['dc_ohm'],'voltage',{'current':q(i,'A'),'resistance':q(r,'Ω')},'V'),expected)
                self.assertAlmostEqual(solve('dc','single-ohmic-resistor',{'i':i,'r':r},'v')['value'],expected)
                self.assertAlmostEqual(symbolic(['dc_ohm','dc_power'],'power',{'current':q(i,'A'),'resistance':q(r,'Ω')},'W'),i*i*r)
    def test_transformer(self):
        self.assertAlmostEqual(symbolic(['ideal_transformer_voltage'],'secondary_voltage',{'primary_voltage':q(240,'V'),'primary_turns':q(900,'turns'),'secondary_turns':q(150,'turns')},'V'),40)
        self.assertAlmostEqual(solve('transformer','ideal-transformer',{'vp':240,'np':900,'ns':150,'ip':2},'vs')['value'],40)
    def test_motor(self):
        self.assertAlmostEqual(symbolic(['motor_slip','rotor_copper_loss'],'rotor_copper_loss',{'synchronous_rpm':q(1800,'rpm'),'rotor_rpm':q(1746,'rpm'),'airgap_power':q(20000,'W')},'W'),600)
        self.assertAlmostEqual(solve('induction','steady-motoring',{'ns':1800,'nr':1746,'pg':20000},'pc')['value'],600)
    def test_balanced_power(self):
        expected=400*25*0.8*math.sqrt(3)
        self.assertAlmostEqual(symbolic(['three_phase_va','ac_real_power'],'real_power',{'line_voltage':q(400,'V'),'line_current':q(25,'A'),'power_factor':q(.8,'1')},'W'),expected)
        self.assertAlmostEqual(solve('threePhase','balanced-rms-lagging-load',{'v':400,'i':25,'pf':.8},'p')['value'],expected)
    def test_hydro(self):
        self.assertAlmostEqual(symbolic(['turbine_output'],'turbine_output_power',{'density':q(1000,'kg/m³'),'gravity':q(9.81,'m/s²'),'flow':q(.2,'m³/s'),'head':q(10,'m'),'efficiency':q(.8,'1')},'W'),15696)
        self.assertAlmostEqual(solve('hydro','steady-net-head',{'rho':1000,'g':9.81,'flow':.2,'head':10,'eta':.8},'power')['value'],15696)
    def test_arithmetic(self):
        self.assertAlmostEqual(symbolic(['ap_nth','ap_sum'],'series_sum',{'first_term':q(3,'1'),'term_count':q(10,'terms'),'common_difference':q(4,'1')},'1'),210)
        self.assertAlmostEqual(solve('arithmetic','positive-arithmetic-sequence',{'first':3,'step':4,'count':10},'total')['value'],210)
    def test_safety_contract(self):
        with self.assertRaises(ValueError): endpoint.calculate(dict(model='eval',givens={},output_unit='V'))
        with self.assertRaises(ValueError): symbolic(['dc_ohm'],'voltage',{'current':q(2,'V'),'resistance':q(6,'Ω')},'V')
        with self.assertRaises(engine.MissingData): symbolic(['dc_ohm'],'voltage',{'current':q(2,'A')},'V')
        self.assertEqual(endpoint.match_choices({'value':12,'unit':'V'},[dict(letter=l,text=v) for l,v in zip('ABCD',['12 V','12000 mV','4 V','5 V'])])['status'],'ambiguous-choices')

if __name__=='__main__': unittest.main()
