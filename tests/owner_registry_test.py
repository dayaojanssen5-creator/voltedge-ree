import unittest, math, json
from tools.owner_registry_solver import solve_registry
CASES=json.loads('''[["vault-001","balanced-rms-lagging-load",{"v":[400,"V"],"i":[20,"A"],"pf":[0.8,"1"]},"p",11085.125168440814],["vault-037","constant-unit-economics",{"fixed":[1000,"PHP"],"price":[50,"PHP/item"],"cost":[30,"PHP/item"]},"quantity",50],["vault-088","steady-net-head",{"rho":[1000,"kg/m^3"],"g":[9.81,"m/s^2"],"q":[0.2,"m^3/s"],"h":[10,"m"],"eta":[0.8,"1"]},"p",15696],["vault-139","single-ohmic-resistor",{"p":[225,"W"],"r":[9,"ohm"]},"i",5],["vault-177","constant-current-nominal-voltage",{"current":[3,"A"],"hours":[4,"h"],"voltage":[24,"V"]},"energy",288],["vault-178","steady-pv-operating-point",{"v":[30,"V"],"i":[4,"A"],"irradiance":[800,"W/m^2"],"area":[1,"m^2"]},"eta",0.15],["vault-181","constant-clock",{"f":[2000000,"Hz"],"cycles":[150,"1"]},"time",0.000075]]''')
class RegistryTests(unittest.TestCase):
    def test_models(self):
        for entry,assumption,raw,target,expected in CASES:
            with self.subTest(entry=entry):
                given={k:{'value':v,'unit':u} for k,(v,u) in raw.items()}
                out=solve_registry(entry,assumption,given,target)
                self.assertEqual(out['status'],'solved',out)
                self.assertTrue(math.isclose(out['value'],expected,rel_tol=1e-9))
    def test_guards(self):
        for entry,assumption,given,target in [
            ('vault-139','single-ohmic-resistor',{'p':{'value':225,'unit':'kW'}},'i'),
            ('vault-139','wrong',{},'i'),
            ('vault-139','single-ohmic-resistor',{'unknown':{'value':1,'unit':'V'}},'i'),
            ('missing','single-ohmic-resistor',{},'i')]:
            with self.subTest(entry=entry,given=given):
                self.assertNotEqual(solve_registry(entry,assumption,given,target)['status'],'solved')
if __name__=='__main__': unittest.main()
