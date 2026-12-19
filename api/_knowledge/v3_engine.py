"""Authoritative registered V3 calculator. Transport and Vault retrieval are separate."""
import math
import re
from .v3_extra import EXTRA_UNITS, EXTRA_RELATIONS, EXTRA_MODELS, extra_domain
from . import v3_equations as eq

UNITS = {'J':('energy',1),'eV':('energy',1.602176634e-19),
 'm/s':('speed',1),'cm/s':('speed',.01),'km/h':('speed',1/3.6),
 'V':('voltage',1),'mV':('voltage',.001),'kV':('voltage',1000),
 'A':('current',1),'mA':('current',.001),'µA':('current',1e-6),
 'Ω':('resistance',1),'kΩ':('resistance',1000),'MΩ':('resistance',1e6),
 'W':('power',1),'kW':('power',1000),'MW':('power',1e6),
 'Hz':('frequency',1),'kHz':('frequency',1000),'rpm':('rpm',1),
 '%':('fraction',.01),'pu':('fraction',1),'1':('fraction',1)}
# Spellings accepted by the V3 interpretation/evidence layers. Keep SI prefix
# case intact: mΩ and MΩ must never be conflated.
ALIASES={'microfarad':'µF','microfarads':'µF','microampere':'µA','microamperes':'µA','nanofarad':'nF','nanofarads':'nF','picofarad':'pF','picofarads':'pF','millijoule':'mJ','millijoules':'mJ','kiloohm':'kΩ','kiloohms':'kΩ','milliampere':'mA','milliamperes':'mA','cm/sec':'cm/s','m/sec':'m/s','ohm':'Ω','ohms':'Ω','V rms':'V','Vrms':'V','vrms':'V','v rms':'V','Volts':'V','volts':'V','volt':'V','amperes':'A','ampere':'A','amps':'A','uA':'µA','uF':'µF','percent':'%','Ωs':'Ω','hours':'h','hour':'h','seconds':'s','second':'s','turn':'turns','pole':'poles','m^3/s':'m³/s','mm^2':'mm²','m^2':'m²','cm^2':'cm²','kg/m^3':'kg/m³','m/s^2':'m/s²','ohm*m':'Ω·m','ohm·m':'Ω·m','Ω m':'Ω·m','dimensionless':'1','unitless':'1'}

SYMBOL_UNIT_ALIASES={"Ω":"Ω","kΩ":"kΩ","MΩ":"MΩ","uF":"µF","uH":"µH","uA":"µA","uV":"µV","uW":"µW","uΩ":"µΩ","us":"µs","um":"µm","uC":"µC"}

def unit(u):
    if not isinstance(u,str): raise ValueError('unit required')
    u=u.strip().replace('μ','µ')
    alias=SYMBOL_UNIT_ALIASES.get(u,u)
    canonical=ALIASES.get(u,alias if alias in UNITS else u)
    if canonical not in UNITS: raise ValueError('unsupported unit')
    return UNITS[canonical]

def quantity(q,dim):
    if not isinstance(q,dict) or set(q)!={'value','unit'}: raise ValueError('quantity schema')
    v=q['value']
    if isinstance(v,bool) or not isinstance(v,(int,float)) or not math.isfinite(v): raise ValueError('invalid value')
    d,k=unit(q['unit'])
    if d!=dim: raise ValueError('dimension mismatch')
    v=v*k
    if not math.isfinite(v) or v<=0: raise ValueError('positive quantity required')
    return v

# Model identifiers and named physical quantities; output is in SI unless noted.
MODELS={
 'electron_escape_speed':({'work_function':'energy'},'speed',lambda g:math.sqrt(2*g['work_function']/9.1093837139e-31)),
 'center_tap_rectifier_dc_current':({'half_secondary_rms':'voltage','load_resistance':'resistance'},'current',lambda g:2*math.sqrt(2)*g['half_secondary_rms']/(math.pi*g['load_resistance'])),
 'center_tap_rectifier_piv':({'half_secondary_rms':'voltage'},'voltage',lambda g:2*math.sqrt(2)*g['half_secondary_rms']),
 'bridge_rectifier_piv':({'secondary_rms':'voltage'},'voltage',lambda g:math.sqrt(2)*g['secondary_rms']),
 'ohm_voltage':({'current':'current','resistance':'resistance'},'voltage',lambda g:eq.ohm_voltage(g['current'],g['resistance'])),
 'ohm_current':({'voltage':'voltage','resistance':'resistance'},'current',lambda g:eq.ohm_current(g['voltage'],g['resistance'])),
 'resistor_power_voltage':({'voltage':'voltage','resistance':'resistance'},'power',lambda g:eq.power_from_voltage(g['voltage'],g['resistance'])),
 'resistor_power_current':({'current':'current','resistance':'resistance'},'power',lambda g:eq.power_from_current(g['current'],g['resistance'])),
}

# Trusted relation registry: no parsing or execution of AI-supplied expressions.
UNITS.update({'s':('time',1),'ms':('time',.001),'min':('time',60),'h':('time',3600),
 'Wh':('energy',3600),'kWh':('energy',3600000),'turns':('count',1),'poles':('count',1),
 'var':('reactive_power',1),'kvar':('reactive_power',1000),'Mvar':('reactive_power',1e6),
 'VA':('apparent_power',1),'kVA':('apparent_power',1000),'MVA':('apparent_power',1e6),
 'm':('length',1),'cm':('length',.01),'m²':('area',1),'cm²':('area',.0001),
 'm^2':('area',1),'cm^2':('area',.0001),'m³/s':('flow',1),'m^3/s':('flow',1),'L/s':('flow',.001)})
# name -> (family, quantities, residual constructed only with trusted operators)
RELATIONS={
 'dc_ohm':('dc',{'voltage':'voltage','current':'current','resistance':'resistance'},lambda x:x['voltage']-eq.ohm_voltage(x['current'],x['resistance'])),
 'dc_power':('dc',{'power':'power','voltage':'voltage','current':'current'},lambda x:x['power']-eq.dc_power(x['voltage'],x['current'])),
 'constant_power_energy':('dc',{'energy':'energy','power':'power','time':'time'},lambda x:x['energy']-x['power']*x['time']),
 'ideal_transformer_voltage':('transformer',{'primary_voltage':'voltage','secondary_voltage':'voltage','primary_turns':'count','secondary_turns':'count'},lambda x:eq.transformer_voltage_residual(x['primary_voltage'],x['secondary_voltage'],x['primary_turns'],x['secondary_turns'])),
 'ideal_transformer_current':('transformer',{'primary_current':'current','secondary_current':'current','primary_turns':'count','secondary_turns':'count'},lambda x:x['primary_current']*x['primary_turns']-x['secondary_current']*x['secondary_turns']),
 'ideal_transformer_secondary_va':('transformer',{'secondary_va':'apparent_power','secondary_voltage':'voltage','secondary_current':'current'},lambda x:x['secondary_va']-x['secondary_voltage']*x['secondary_current']),
 'synchronous_speed':('motor',{'synchronous_rpm':'rpm','frequency':'frequency','poles':'count'},lambda x:x['synchronous_rpm']*x['poles']-120*x['frequency']),
 'motor_slip':('motor',{'synchronous_rpm':'rpm','rotor_rpm':'rpm','slip':'fraction'},lambda x:x['rotor_rpm']-eq.motor_rotor_speed(x['synchronous_rpm'],x['slip'])),
 'rotor_frequency':('motor',{'rotor_frequency':'frequency','frequency':'frequency','slip':'fraction'},lambda x:x['rotor_frequency']-x['frequency']*x['slip']),
 'incompressible_flow':('flow',{'flow':'flow','area':'area','speed':'speed'},lambda x:x['flow']-x['area']*x['speed']),
 'rectangle_area':('geometry',{'area':'area','length':'length','width':'length'},lambda x:x['area']-x['length']*x['width']),
 'three_phase_va':('balanced_ac',{'apparent_power':'apparent_power','line_voltage':'voltage','line_current':'current'},lambda x:x['apparent_power']-eq.balanced_apparent_power(x['line_voltage'],x['line_current'])),
 'ac_real_power':('balanced_ac',{'real_power':'power','apparent_power':'apparent_power','power_factor':'fraction'},lambda x:x['real_power']-eq.real_power(x['apparent_power'],x['power_factor'])),
 'ac_power_triangle':('balanced_ac',{'apparent_power':'apparent_power','real_power':'power','reactive_magnitude':'reactive_power'},lambda x:eq.power_triangle_residual(x['apparent_power'],x['real_power'],x['reactive_magnitude'])),
 'transformer_output':('transformer_loss',{'output_power':'power','rated_va':'apparent_power','load_fraction':'fraction','power_factor':'fraction'},lambda x:x['output_power']-x['rated_va']*x['load_fraction']*x['power_factor']),
 'transformer_copper_loss':('transformer_loss',{'copper_loss':'power','full_load_copper_loss':'power','load_fraction':'fraction'},lambda x:x['copper_loss']-x['full_load_copper_loss']*x['load_fraction']**2),
 'transformer_efficiency':('transformer_loss',{'efficiency':'fraction','output_power':'power','core_loss':'power','copper_loss':'power'},lambda x:x['output_power']-x['efficiency']*(x['output_power']+x['core_loss']+x['copper_loss'])),
 'rotor_copper_loss':('motor',{'rotor_copper_loss':'power','airgap_power':'power','slip':'fraction'},lambda x:x['rotor_copper_loss']-eq.rotor_copper_power(x['airgap_power'],x['slip'])),
 'rotor_developed_power':('motor',{'developed_power':'power','airgap_power':'power','slip':'fraction'},lambda x:x['developed_power']-eq.rotor_developed_power(x['airgap_power'],x['slip'])),
}

UNITS.update(EXTRA_UNITS)
MODELS.update(EXTRA_MODELS)
RELATIONS.update(EXTRA_RELATIONS)

class MissingData(ValueError):
    def __init__(self, missing):
        self.missing=sorted(missing)
        super().__init__('missing quantities')

def valid_symbolic_value(name,value):
    return math.isfinite(value) and value>0 and extra_domain(name,value) and (name!='slip' or value<1) and (name not in {'efficiency','power_factor','load_fraction'} or value<=1) and (name!='poles' or value.is_integer() and int(value)%2==0) and (not name.endswith('_turns') or value.is_integer())

def calculate_symbolic(plan):
    if set(plan)!={'model','relations','target','givens','output_unit'}: raise ValueError('symbolic schema')
    ids=plan['relations']; target=plan['target']; givens=plan['givens']
    if not isinstance(ids,list) or not 1<=len(ids)<=3 or any(not isinstance(i,str) or i not in RELATIONS for i in ids) or len(set(ids))!=len(ids): raise ValueError('invalid relations')
    if not isinstance(target,str) or not isinstance(givens,dict): raise ValueError('invalid target or givens')
    relations=[RELATIONS[i] for i in ids]
    if len({r[0] for r in relations})!=1: raise ValueError('unrelated models')
    dims={k:d for _,fields,_ in relations for k,d in fields.items()}
    if target not in dims or target in givens or not givens or not set(givens)<=set(dims) or len(dims)>10: raise ValueError('incompatible givens or target')
    dim,scale=unit(plan['output_unit'])
    if dim!=dims[target]: raise ValueError('target dimension mismatch')
    if any(k in {'first_term','nth_term','series_sum','common_difference','common_ratio','beta_gain','voltage_gain'} and v.get('unit')!='1' for k,v in givens.items() if isinstance(v,dict)): raise ValueError('dimensionless number required')
    if target in {'first_term','nth_term','series_sum','common_difference','beta_gain','voltage_gain'} and plan['output_unit']!='1': raise ValueError('dimensionless number required')
    values={k:float(quantity(v,dims[k])) for k,v in givens.items()}
    if any(not valid_symbolic_value(k,v) for k,v in values.items()): raise ValueError('invalid operating condition')
    if 'gp_sum' in ids and (target!='series_sum' or not 2<=values.get('term_count',0)<=100 or values.get('common_ratio',1)==1 or not {'first_term','common_ratio','term_count'}<=set(values)): raise ValueError('unsupported finite GP domain')
    try:
        import sympy as sp
    except ImportError as exc:
        raise ValueError('symbolic runtime unavailable') from exc
    symbols={k:sp.Symbol(k,real=True) for k in dims}
    expressions=[fn(symbols) for _,_,fn in relations]
    derived=[]
    for _ in range(len(relations)):
        progress=False
        for rid,(_,fields,_),expr in zip(ids,relations,expressions):
            missing=set(fields)-set(values)
            if len(missing)!=1: continue
            name=next(iter(missing)); sym=symbols[name]
            reduced=expr.subs({symbols[k]:sp.Rational(str(values[k])) for k in fields if k in values})
            if reduced==0: continue
            # Fast exact linear route; nonlinear cases retain the symbolic solver.
            try:
                poly=sp.Poly(reduced,sym)
                roots=[-poly.nth(0)/poly.nth(1)] if poly.degree()==1 else sp.solve(reduced,sym)
            except sp.PolynomialError:
                roots=sp.solve(reduced,sym)
            candidates=[]
            for root in roots:
                if root.is_real is not True or root.free_symbols: continue
                try: val=float(root)
                except (TypeError,ValueError,OverflowError): continue
                if valid_symbolic_value(name,val): candidates.append(val)
            if len(candidates)!=1: raise ValueError('no unique admissible root')
            values[name]=candidates[0]; derived.append({'quantity':name,'value_si':candidates[0],'relation':rid}); progress=True
        if not progress: break
    # Simultaneous linear equations for the registered BJT family only.
    missing=sorted(set(dims)-set(values))
    if len(missing)==2 and set(ids)=={'bjt_gain','bjt_kcl'}:
        unknown=[symbols[k] for k in missing]
        known={symbols[k]:sp.Rational(str(v)) for k,v in values.items()}
        matrix,rhs=sp.linear_eq_to_matrix([e.subs(known) for e in expressions],unknown)
        solutions=list(sp.linsolve((matrix,rhs),unknown))
        if len(solutions)==1 and all(v.is_real is True and not v.free_symbols for v in solutions[0]):
            resolved={k:float(v) for k,v in zip(missing,solutions[0])}
            if all(valid_symbolic_value(k,v) for k,v in resolved.items()):
                values.update(resolved)
                derived.extend({'quantity':k,'value_si':v,'relation':'bjt_gain+bjt_kcl'} for k,v in resolved.items())
    if target not in values or set(dims)-set(values): raise MissingData(set(dims)-set(values))
    if 'ellipse_focal_distance' in ids and not (0 < values['focal_distance'] < values['semimajor_axis'] and 0 < values['semiminor_axis'] < values['semimajor_axis']):
        raise ValueError('invalid ellipse geometry')
    if 'conditional_probability' in ids and not (0 < values['joint_probability'] <= values['conditioning_probability'] <= 1 and 0 < values['conditional_probability'] <= 1):
        raise ValueError('invalid probability domain')
    if 'carnot_efficiency' in ids and not (0 < values['cold_temperature'] < values['hot_temperature'] and 0 < values['carnot_efficiency'] < 1):
        raise ValueError('invalid Carnot temperature or efficiency')
    # Validate every selected equation, including redundant constraints, against its term scale.
    for expr in expressions:
        terms=[float(t.subs({symbols[k]:values[k] for k in dims})) for t in sp.Add.make_args(expr)]
        if not all(math.isfinite(t) for t in terms) or abs(math.fsum(terms))>1e-9*max(sum(abs(t) for t in terms),1e-300): raise ValueError('inconsistent equation chain')
    result=values[target]/scale
    if not math.isfinite(result): raise ValueError('nonfinite result')
    return {'model':'symbolic','target':target,'value':result,'unit':plan['output_unit'],'relations':ids,'derived':derived}

def calculate(plan):
    if isinstance(plan,dict) and plan.get('model')=='engineering_registered':
        from .v3_engineering import calculate_engineering
        return calculate_engineering(plan)
    if isinstance(plan,dict) and plan.get('model')=='math_registered':
        from .v3_math import calculate_math
        return calculate_math(plan)
    if isinstance(plan,dict) and plan.get('model')=='symbolic': return calculate_symbolic(plan)
    if not isinstance(plan,dict) or set(plan)!={'model','givens','output_unit'}: raise ValueError('plan schema')
    if plan['model'] not in MODELS: raise ValueError('unsupported model')
    fields,dim,fn=MODELS[plan['model']]
    givens=plan['givens']
    if not isinstance(givens,dict) or set(givens)-set(fields): raise ValueError('unexpected quantity')
    if set(fields)-set(givens): raise MissingData(set(fields)-set(givens))
    g={k:quantity(givens[k],d) for k,d in fields.items()}
    d,scale=unit(plan['output_unit'])
    if d!=dim: raise ValueError('target dimension mismatch')
    result=fn(g)/scale
    if not math.isfinite(result): raise ValueError('nonfinite result')
    return {'model':plan['model'],'value':result,'unit':plan['output_unit']}

SUPER=str.maketrans('⁰¹²³⁴⁵⁶⁷⁸⁹⁻⁺','0123456789-+')
NUM=re.compile(r'^\s*([+-]?(?:\d+(?:\.\d*)?|\.\d+))(?:\s*(?:[eE]|[xX×*]\s*10\s*\^?)\s*([+-]?\d+))?\s*(.*?)\s*$')

def match_choices(result,choices):
    if result.get('model')=='engineering_registered':
        from .v3_engineering import match_engineering_choices
        return match_engineering_choices(result,choices)
    if result.get('model')=='math_registered':
        from .v3_math import match_math_choices
        return match_math_choices(result,choices)
    if not isinstance(choices,list) or len(choices)!=4: return {'status':'unparseable-choices'}
    dim,scale=unit(result['unit']); value=result['value']*scale
    hits=[]; seen=set()
    for c in choices:
        if not isinstance(c,dict) or set(c)!={'letter','text'} or not isinstance(c['letter'],str) or len(c['letter'])!=1 or c['letter'] not in 'ABCD' or c['letter'] in seen or not isinstance(c['text'],str): return {'status':'unparseable-choices'}
        seen.add(c['letter'])
        choice_text=re.sub(r'(?<![\d.,])([+-]?\d{1,3}(?:,\d{3})+)(?![\d,])',lambda m:m.group(1).replace(',',''),c['text'])
        # Normalize superscript scientific exponents only; preserve physical units cm²/mm²/m³/s.
        choice_text=re.sub(r'((?:[eE]|[xX×*]\s*10\s*\^?)\s*)([⁰¹²³⁴⁵⁶⁷⁸⁹⁻⁺]+)',lambda m:m[1]+m[2].translate(SUPER),choice_text.replace('−','-'))
        m=NUM.fullmatch(choice_text)
        if not m: return {'status':'unparseable-choices'}
        n,e,u=m.groups()
        try:
            ud,us=unit(u or result['unit']); exponent=int(e or 0)
            if ud!=dim or abs(exponent)>100: return {'status':'unparseable-choices'}
            displayed=float(n)*10**exponent*us
            resolution=10**(exponent-len(n.partition('.')[2]))*us
            if not math.isfinite(displayed): return {'status':'unparseable-choices'}
        except (ValueError,KeyError,OverflowError): return {'status':'unparseable-choices'}
        if abs(value-displayed)<=.5*resolution+1e-12*max(abs(value),abs(displayed),resolution): hits.append(c['letter'])
    return {'status':'unique-match','letter':hits[0]} if len(hits)==1 else {'status':'no-matching-choice' if not hits else 'ambiguous-choices'}

