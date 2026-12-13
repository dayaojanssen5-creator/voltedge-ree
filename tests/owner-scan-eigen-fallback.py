"""Test the real Owner handler with a mocked identity. No provider or quota calls."""
from pathlib import Path
import importlib.util
spec=importlib.util.spec_from_file_location('owner_hybrid',Path(__file__).resolve().parents[1]/'api/owner-hybrid.py')
mod=importlib.util.module_from_spec(spec);spec.loader.exec_module(mod)
q='12. A real symmetric matrix has first row [7, 2] and second row [2, 4]. Determine its smaller eigenvalue.\nA. 8\nB. 4\nC. 11\nD. 3'
p={'tree':{'given':'11'},'unit':''}   # illustrative AI mistake, not the lost historical plan
test_env={'VERCEL_ENV':'preview','VERCEL_GIT_COMMIT_REF':'owner-hybrid-phase11','SUPABASE_SERVICE_ROLE_KEY':'test-only','SUPABASE_URL':'https://example.supabase.co'}
calls=[]
def send(url,*args):
    calls.append(url)
    if url.endswith('/auth/v1/user'):return {'id':'423bbddb-a691-4a93-8251-c78f0e967178','email_confirmed_at':'test'}
    if '/ve_account_roles?' in url:return [{'role':'owner'}]
    raise AssertionError('Unexpected network action')
def run(question,plan=p):
    code,d=mod.execute('Bearer test-token','calculate-plans',test_env,send,[{'id':'q12','question':question,'plan':plan}])
    assert code==200
    return d['results'][0]
r=run(q)
assert r['answer']=='D. 3' and r['fallback_method']=='symmetric-eigenvalue' and r['initial_plan_reason']=='unprinted-given'
assert r['arithmetic_checked'] and not r['semantic_verified']
assert run(q.replace('smaller','larger'))['answer']=='A. 8'
variant='9. The real symmetric 2×2 matrix has row 1 = [-2, -3]; row 2 = [-3, -2]. Find the smallest eigenvalue.\nA. -3\nB. 1\nC. -5\nD. 5'
assert run(variant)['answer']=='C. -5'
assert run(q.replace('[2, 4]','[9, 4]'))['reason']=='unprinted-given'
assert run(q.replace('smaller eigenvalue','trace'))['reason']=='unprinted-given'
assert run(q.replace('D. 3','D. unreadable'))['arithmetic_checked'] is False
double=run(q.replace('B. 4','B. 3'))
assert double['unique'] is False and double['answer'] is None
assert run(q,mod.symmetric_eigen_fallback(q)).get('fallback_method') is None
assert run(q.replace('D. 3','X. 3'))['reason']=='choice-layout'
assert len(calls)==18 and all('gemini' not in x for x in calls)
print('9 offline Owner endpoint scenarios passed (no live network)')
