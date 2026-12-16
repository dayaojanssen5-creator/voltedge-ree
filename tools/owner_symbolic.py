"""Offline symbolic pilot; fixed equations only, no user expression parsing."""
import sympy as s
import math
# The offline solver uses an independent symbolic algorithm with shared trusted formulas.
if __package__ in (None, ''):
    import sys
    from pathlib import Path
    sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from api._knowledge import v3_equations as eq
v,i,r,p=s.symbols('v i r p', positive=True)
MODELS={'dc':('single-ohmic-resistor',(v,i,r,p),(v-eq.ohm_voltage(i,r),p-eq.dc_power(v,i),p-eq.power_from_current(i,r),p-eq.power_from_voltage(v,r)))}

ns,nr,slip,pg,pc,pm=s.symbols('ns nr slip pg pc pm', positive=True)
MODELS['induction']=('steady-motoring',(ns,nr,slip,pg,pc,pm),(nr-eq.motor_rotor_speed(ns,slip),pc-eq.rotor_copper_power(pg,slip),pg-pc-pm))
voltage,current,apparent,real,pf,reactive=s.symbols('v i s p pf q', positive=True)
MODELS['threePhase']=('balanced-rms-lagging-load',(voltage,current,apparent,real,pf,reactive),(apparent-eq.balanced_apparent_power(voltage,current,s.sqrt(3)),real-eq.real_power(apparent,pf),eq.power_triangle_residual(apparent,real,reactive)))

current,hours,charge,voltage,energy=s.symbols('current hours charge voltage energy',positive=True)
MODELS['battery']=('constant-current-nominal-voltage',(current,hours,charge,voltage,energy),(charge-current*hours,energy-voltage*charge))
v,i,p,irradiance,area,incident,eta=s.symbols('v i p irradiance area incident eta',positive=True)
MODELS['solar']=('steady-pv-operating-point',(v,i,p,irradiance,area,incident,eta),(p-v*i,incident-irradiance*area,p-incident*eta))
f,period,cycles,time=s.symbols('f period cycles time',positive=True)
MODELS['clock']=('constant-clock',(f,period,cycles,time),(period*f-1,time-cycles*period))

# Additional positive-domain models; explicit assumptions required.
def register(name, assumption, names, build):
    variables=s.symbols(names,positive=True)
    MODELS[name]=(assumption,variables,build(*variables))
register('transformer','ideal-transformer','vp vs np ns ip isec',lambda vp,vs,np,ns,ip,isec:(eq.transformer_voltage_residual(vp,vs,np,ns),eq.dc_power(vp,ip)-eq.dc_power(vs,isec)))
register('resonance','ideal-series-lc','f l c',lambda f,l,c:(4*s.pi**2*f**2*l*c-1,))
register('hydro','steady-net-head','rho g flow head eta power',lambda rho,g,flow,head,eta,power:(power-eq.hydraulic_power(rho,g,flow,head)*eta,))
register('breakEven','constant-unit-economics','fixed price variable units revenue cost',lambda fixed,price,variable,units,revenue,cost:(revenue-price*units,cost-fixed-variable*units,revenue-cost))
register('thermal','heat-engine','heat work rejected eta',lambda heat,work,rejected,eta:(heat-work-rejected,work-heat*eta))
register('arithmetic','positive-arithmetic-sequence','first last count step total',lambda first,last,count,step,total:(last-eq.arithmetic_nth(first,count,step),eq.arithmetic_sum_residual(total,count,first,last)))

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
    all_values={**known,**result}
    if model=='induction' and not (0<all_values[slip]<1): return {'status':'invalid-derived'}
    if model=='threePhase' and not (0<all_values[pf]<1): return {'status':'invalid-derived'}
    if model=='solar' and not (0<all_values[eta]<=1): return {'status':'invalid-derived'}
    if model=='clock' and all_values[cycles].is_integer is not True: return {'status':'invalid-derived'}
    if model in ('hydro','thermal') and not (0<all_values[names['eta']]<=1): return {'status':'invalid-derived'}
    if model=='arithmetic' and all_values[names['count']].is_integer is not True: return {'status':'invalid-derived'}
    value=float(result[names[target]])
    return {'status':'solved','value':value} if math.isfinite(value) else {'status':'unresolved'}
if __name__=='__main__':
    for given,target,expected in [({'p':225,'r':9},'i',5),({'v':48,'p':192},'r',12),({'i':3,'r':7},'p',63)]:
        assert solve('dc','single-ohmic-resistor',given,target)=={'status':'solved','value':expected}
    assert solve('dc','single-ohmic-resistor',{'v':10,'i':2,'r':8},'p')['status']!='solved'
    assert solve('dc','single-ohmic-resistor',{'v':10},'p')['status']!='solved'
    for model,assumption,given,target,expected in [
        ('induction','steady-motoring',{'ns':1500,'nr':1440,'pc':800},'pm',19200),
        ('induction','steady-motoring',{'ns':1800,'pm':29400,'pc':600},'nr',1764),
        ('threePhase','balanced-rms-lagging-load',{'v':400,'i':20,'pf':0.8},'q',4800*math.sqrt(3)),
        ('threePhase','balanced-rms-lagging-load',{'v':500,'p':12000,'q':9000},'i',10*math.sqrt(3))]:
        out=solve(model,assumption,given,target)
        assert out['status']=='solved' and math.isclose(out['value'],expected)
    for model,assumption,given,target,expected in [
        ('battery','constant-current-nominal-voltage',{'current':3,'hours':4,'voltage':24},'energy',288),
        ('solar','steady-pv-operating-point',{'v':30,'i':4,'irradiance':800,'area':1},'eta',0.15),
        ('clock','constant-clock',{'f':2000000,'cycles':150},'time',0.000075)]:
        out=solve(model,assumption,given,target)
        assert out['status']=='solved' and math.isclose(out['value'],expected)
    for model,assumption,given,target,expected in [
        ('transformer','ideal-transformer',{'vp':240,'np':600,'ns':150,'ip':2},'isec',8),
        ('resonance','ideal-series-lc',{'l':0.1,'c':0.0001},'f',1/(2*math.pi*math.sqrt(0.00001))),
        ('hydro','steady-net-head',{'rho':1000,'g':9.81,'flow':0.2,'head':10,'eta':0.8},'power',15696),
        ('breakEven','constant-unit-economics',{'fixed':1000,'price':50,'variable':30},'units',50),
        ('thermal','heat-engine',{'heat':500,'work':150},'eta',0.3),
        ('arithmetic','positive-arithmetic-sequence',{'first':3,'step':4,'count':10},'total',210)]:
        out=solve(model,assumption,given,target)
        assert out['status']=='solved' and math.isclose(out['value'],expected), (model,out)
    print('18/18 passed')
