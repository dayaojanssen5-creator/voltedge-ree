import hashlib
import importlib.util
import json
import pathlib
import tempfile
import unittest

path = pathlib.Path(__file__).resolve().parents[1] / 'api/_knowledge/vault_v3.py'
spec = importlib.util.spec_from_file_location('vault_v3', path)
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)

class VaultTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.root = pathlib.Path(self.tmp.name)
        (self.root / 'data/formula-guides').mkdir(parents=True)
        (self.root / 'api/_knowledge').mkdir(parents=True)
        self.entries = [{'type':'FORMULA','cat':'EE','topic':'Transformers','title':'Transformer voltage ratio','formula':'V1/V2=N1/N2','practiceQ':'PRIVATE_EXAMPLE','note':'ideal transformer','formulaVerification':'partial'}, {'type':'THEORY','cat':'ESAS','topic':'Economics','title':'Depreciation','answer':'Loss of value over time'}, {'type':'FORMULA','cat':'MATH','topic':'Geometry','title':'Area','formula':'A=lw'}]
        self.put('data/vault.js', 'const vaultData = '+json.dumps(self.entries)+';\n')
        for cat in m.CATS:
            self.put('data/formula-guides/'+cat.lower()+'.js', '(globalThis.VE_FORMULA_STUDY ||= {})["'+cat+'"] = '+json.dumps({'Transformer voltage ratio':'Use ideal ratio'} if cat=='EE' else {})+';\n')
        self.put('api/_knowledge/method-bank.js', "const METHODS=[\n{topic:'Transformer',match:/transformer/i,methods:'Use winding ratios.'}\n];\nconst TRAPS=[\n [/rms/i,'Check RMS.']\n];\nconst specialMethods={\n 'Area':{title:'Area',formula:'A=lw',usage:'Rectangle',trap:'units',verification:'general-concept'}\n};\n")
    def put(self, path, data):
        (self.root/path).write_text(data, encoding='utf-8')
    def tearDown(self):
        m.load_vault.cache_clear()
        m._lookup_registered.cache_clear()
        self.tmp.cleanup()
    def test_all_categories(self):
        catalog=m.load_vault(self.root)
        self.assertEqual({e['cat'] for e in catalog['entries']},set(m.CATS))
        self.assertEqual(len(catalog['entries']),3)
    def test_read_only(self):
        p=self.root/'data/vault.js'; before=p.read_bytes()
        m.vault_lookup('Transformer',self.root)
        self.assertEqual(p.read_bytes(),before)
    def test_retrieval(self):
        refs=m.retrieve_vault('Transformer voltage ratio',self.root)
        self.assertEqual(refs[0]['title'],'Transformer voltage ratio')
        self.assertEqual(refs[0]['guide'],'Use ideal ratio')
        self.assertEqual(refs[0]['formula'],'V1/V2=N1/N2')
        self.assertNotIn('PRIVATE_EXAMPLE',json.dumps(refs))
        self.assertTrue(all(r['reference_only'] for r in refs))
    def test_method_bank_not_accessed(self):
        (self.root/'api/_knowledge/method-bank.js').unlink()
        self.assertEqual(m.vault_lookup('Transformer',self.root)['status'],'available')
        self.assertNotIn('methods',m.load_vault(self.root))
    def test_private_entry_excluded(self):
        self.entries.append({'type':'FORMULA','cat':'EE','title':'PRIVATE_FORMULA','role':'owner','formula':'SECRET'})
        self.put('data/vault.js','const vaultData = '+json.dumps(self.entries)+';')
        self.assertEqual(len(m.load_vault(self.root)['entries']),3)
        self.assertNotIn('PRIVATE_FORMULA',json.dumps(m.retrieve_vault('PRIVATE_FORMULA',self.root)))
    def test_private_guide_excluded(self):
        self.put('data/formula-guides/ee.js','(globalThis.VE_FORMULA_STUDY ||= {})["EE"] = {"Transformer voltage ratio":"Use ideal ratio","PRIVATE_GUIDE":"SECRET"};')
        self.assertNotIn('PRIVATE_GUIDE',m.load_vault(self.root)['guides']['EE'])
    def test_upload_not_accessed(self):
        (self.root/'uploads').mkdir()
        self.put('uploads/private.txt','PRIVATE_UPLOAD')
        self.assertNotIn('PRIVATE_UPLOAD',json.dumps(m.retrieve_vault('PRIVATE_UPLOAD',self.root)))
    def test_lookup_excludes_input_text(self):
        from unittest.mock import patch
        with patch.object(m,'vault_lookup',return_value={'status':'unavailable'}) as lookup:
            m.lookup_for_plan({'model':'symbolic','relations':['dc_ohm'],'target':'voltage','givens':{'PRIVATE_UPLOAD':99},'question':'PRIVATE_TEXT'})
            lookup.assert_called_once_with('dc ohm')
    def test_metadata(self):
        result=m.vault_lookup('transformer',self.root)
        self.assertEqual(result['formulaCount'],2); self.assertEqual(result['theoryCount'],1)
        self.assertEqual(result['guideCount'],1); self.assertEqual(result['status'],'available')
        self.assertNotIn('methodCount',result)
        self.assertEqual(result['vaultHash'],hashlib.sha256((self.root/'data/vault.js').read_bytes()).hexdigest())
        self.assertNotIn('formula',result); self.assertNotIn('guidance',result)
    def test_missing_file(self):
        (self.root/'data/formula-guides/math.js').unlink()
        self.assertEqual(m.vault_lookup('x',self.root)['status'],'unavailable')
    def test_no_js_execution(self):
        self.put('data/vault.js','const vaultData = []; throw new Error("execute");')
        self.assertEqual(m.vault_lookup('x',self.root)['status'],'unavailable')
    def test_nonliteral_method_ignored(self):
        self.put('api/_knowledge/method-bank.js','const METHODS=doSomething();')
        self.assertEqual(m.vault_lookup('x',self.root)['status'],'available')
    def test_limit(self):
        self.assertEqual(len(m.retrieve_vault('Transformer voltage ratio',self.root,1)),1)
        self.assertEqual(m.retrieve_vault('Transformer voltage ratio',self.root,0),[])

class RegistryLinkTests(unittest.TestCase):
    def test_all_registered_models_have_exact_formula_and_guide(self):
        solver_path=m.ROOT/'api/python-v3.py'
        solver_spec=importlib.util.spec_from_file_location('v3_registry_link_solver',solver_path)
        solver=importlib.util.module_from_spec(solver_spec)
        solver_spec.loader.exec_module(solver)
        ids=set(solver.MODELS)|set(solver.RELATIONS)
        catalog=m.load_vault()
        entries={e['title']:e for e in catalog['entries'] if e['type']=='FORMULA'}
        self.assertEqual(set(m.MODEL_VAULT_TITLES),ids)
        for model,title in m.MODEL_VAULT_TITLES.items():
            with self.subTest(model=model):
                self.assertIn(title,entries)
                self.assertTrue(entries[title].get('formula','').strip())
                self.assertTrue(catalog['guides'][entries[title]['cat']].get(title,'').strip())
                result=m.lookup_for_plan({'model':'symbolic','relations':[model]} if model in solver.RELATIONS else {'model':model})
                self.assertEqual(result['linkedModelCount'],1)
                self.assertEqual(result['linkedFormulaCount'],1)
                self.assertEqual(result['linkedTitles'],[title])
                self.assertEqual(result['linkStatus'],'complete')
        print('V3_VAULT_LINKS',len(ids),'/',len(ids),'formulas and guides')

if __name__=='__main__': unittest.main()
