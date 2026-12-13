"""Offline regression for the actual Python endpoint. No network or credentials."""
import importlib.util
from pathlib import Path
path=Path(__file__).resolve().parents[1]/'api'/'owner-hybrid.py'
spec=importlib.util.spec_from_file_location('owner_hybrid',path)
mod=importlib.util.module_from_spec(spec)
spec.loader.exec_module(mod)
calculate_plan=mod.calculate_plan
g=lambda x:{'given':str(x)}
c=lambda x:{'constant':x}
op=lambda x,*a:{'op':x,'args':list(a)}
p=lambda tree,unit='':{'tree':tree,'unit':unit}
q='14. There are 3 defective parts among 10. Select 2 without replacement. Probability of at least one?\nA. 7/15\nB. 1/15\nC. 8/15\nD. 3/10'
prob=op('sub',c('one'),op('div',op('comb',op('sub',g(10),g(3)),g(2)),op('comb',g(10),g(2))))
f='2. An 800-kVA, 400-V transformer has 8% impedance. Find three-phase terminal fault current.\nA. 28.87 kA\nB. 25.00 kA\nC. 14.43 kA\nD. 1.155 kA'
fault=op('div',g(800),op('mul',op('sqrt',c('three')),op('mul',g(400),op('div',g(8),c('hundred')))))
checks=[calculate_plan(q,p(prob))['answer']=='C. 8/15',calculate_plan(f,p(fault,'kA'))['answer']=='C. 14.43 kA',calculate_plan(q,p(prob))['semantic_verified'] is False,calculate_plan(q.replace('D. 3/10','D. 8/15'),p(prob))['unique'] is False]
for question,plan in [(q,p(g(7))),(q,p(g(14))),(q,p(c('one'))),(q,p(op('eval',g(3)))),(q,p(op('div',g(3),op('sub',g(2),g(2))))),(f,p(fault,'A')),(q,p(op('pow',g(10),op('mul',g(10),g(10))))),(q,p({'given':'3','extra':True})),(q,p({'op':'add','args':[g(3)]})),(q,p({'given':'3','constant':'one'})),(q.replace('among 10.','among 10.5.'),p(prob))]:
    try:
        calculate_plan(question,plan)
        checks.append(False)
    except (ValueError,TypeError,ZeroDivisionError,OverflowError):
        checks.append(True)
assert all(checks), checks
print(f'{sum(checks)}/{len(checks)} passed')
