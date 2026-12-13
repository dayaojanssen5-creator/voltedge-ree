"""Offline symbolic pilot; fixed equations only, no user expression parsing."""
import sympy as s
import math
v,i,r,p=s.symbols('v i r p', positive=True)
MODELS={'dc':('single-ohmic-resistor',(v,i,r,p),(v-i*r,p-v*i,p-i**2*r,p-v**2/r))}
def solve(model, assumption, given, target):
    if model not in MODELS: return {'status':'unsupported'}
    required,symbols,equations=MODELS[model]
    names={str(x):x for x in symbols}
    if assumption!=required or target not in names or not isinstance(given,dict) or target in given: return {'status':'unsupported'}
    if any(k not in names or type(x) not in (int,float) or not math.isfinite(x) or x<=0 for k,x in given.items()): return {'status':'invalid-input'}
    known={names[k]:s.Rational(str(x)) for k,x in given.items()}
    unknown=[x for x in symbols if x not in known]
    solutions=s.solve([e.subs(known) for e in equations],unknown,dict=True)
    if len(solutions)!=1: return {'status':'unresolved'}
    result=solutions[0]
    if any(x not in result or result[x].is_positive is not True or result[x].is_finite is not True for x in unknown): return {'status':'unresolved'}
    if any(s.simplify(e.subs(known).subs(result))!=0 for e in equations): return {'status':'inconsistent'}
    value=float(result[names[target]])
    return {'status':'solved','value':value} if math.isfinite(value) else {'status':'unresolved'}
if __name__=='__main__':
    for given,target,expected in [({'p':225,'r':9},'i',5),({'v':48,'p':192},'r',12),({'i':3,'r':7},'p',63)]:
        assert solve('dc','single-ohmic-resistor',given,target)=={'status':'solved','value':expected}
    assert solve('dc','single-ohmic-resistor',{'v':10,'i':2,'r':8},'p')['status']!='solved'
    assert solve('dc','single-ohmic-resistor',{'v':10},'p')['status']!='solved'
    print('5/5 passed')
