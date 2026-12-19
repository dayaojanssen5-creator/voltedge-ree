"""Bounded EE/ESAS calculators for source-matched methods only.

Every named input carries its unit by registered schema. No arbitrary equation
or executable string is accepted. Values retain their printed units until the
method converts them explicitly; output units cannot be supplied by choices.
"""
import math
import re

REGISTRY={}
def register(method,fields,unit,fn,valid=lambda **g: True, signed=(), zero=()):
    REGISTRY[method]=(tuple(fields.split()),unit,fn,valid,set(signed),set(zero))

def poles(poles): return poles.is_integer() and 2<=poles<=100 and poles%2==0
def ns(f,poles): return 120*f/poles
def parallel(a,b): return a*b/(a+b)
def integer(x): return x.is_integer() and 0<x<=1000000
def pf(x): return 0<x<=1

register('series_parallel_current','r1 r2 r3 v','A',lambda r1,r2,r3,v:v/(r1+parallel(r2,r3)))
register('three_phase_line_power','i v pf','kW',lambda i,v,pf:math.sqrt(3)*v*i*pf/1000,lambda **g:pf(g['pf']))
register('pf_correction','p pf1 pf2','kvar',lambda p,pf1,pf2:p*(math.tan(math.acos(pf1))-math.tan(math.acos(pf2))),lambda **g:0<g['pf1']<g['pf2']<=1)
register('transformer_efficiency','s load pf core copper','%',lambda s,load,pf,core,copper:100*(s*1000*load/100*pf)/(s*1000*load/100*pf+core+(load/100)**2*copper),lambda **g:0<g['load']<=100 and pf(g['pf']),zero=('core','copper'))
register('rotor_frequency','poles f rpm','Hz',lambda poles,f,rpm:f*(1-rpm/ns(f,poles)),lambda **g:poles(g['poles']) and 0<=g['rpm']<ns(g['f'],g['poles']),zero=('rpm',))
register('alternator_frequency','poles rpm','Hz',lambda poles,rpm:poles*rpm/120,lambda **g:poles(g['poles']))
register('back_emf','v i r','V',lambda v,i,r:v-i*r,lambda **g:g['v']>g['i']*g['r'])
register('series_rlc_current','r xl xc v','A',lambda r,xl,xc,v:v/math.hypot(r,xl-xc),zero=('xl','xc'))
register('capacitor_energy','c v','mJ',lambda c,v:.5*c*1e-6*v*v*1000)
register('line_copper_loss','p v r','kW',lambda p,v,r:3*(p*1e6/(math.sqrt(3)*v*1000))**2*r/1000)
register('base_impedance','s v','Ω',lambda s,v:v*v/s)
register('bjt_emitter','beta ib','mA',lambda beta,ib:(beta+1)*ib/1000)
register('rc_charge_one_tau','r c v','V',lambda r,c,v:v*(-math.expm1(-1)))
register('meter_multiplier','i r v','Ω',lambda i,r,v:v/(i*.001)-r,lambda **g:g['v']>g['i']*.001*g['r'])
register('faraday_average','turns flux1 flux2 time','V',lambda turns,flux1,flux2,time:turns*abs(flux1-flux2)/time,lambda **g:integer(g['turns']),signed=('flux1','flux2'))
register('current_divider','r1 r2 i target','A',lambda r1,r2,i,target:i*(r2 if target==r1 else r1)/(r1+r2),lambda **g:g['target'] in (g['r1'],g['r2']))
register('delta_line_current','i precision','A',lambda i,precision:math.sqrt(3)*i)
register('reflected_resistance','np ns r','Ω',lambda np,ns,r:r*(np/ns)**2,lambda **g:integer(g['np']) and integer(g['ns']))
register('induction_slip','poles f rpm','%',lambda poles,f,rpm:100*(1-rpm/ns(f,poles)),lambda **g:poles(g['poles']) and 0<=g['rpm']<ns(g['f'],g['poles']),zero=('rpm',))
register('sync_speed','poles f','rpm',lambda poles,f:ns(f,poles),lambda **g:poles(g['poles']))
register('generator_terminal','v i r','V',lambda v,i,r:v-i*r,lambda **g:g['v']>g['i']*g['r'])
register('rl_tau','v r l','s',lambda v,r,l:l/r)
register('capacitive_reactance','c f precision','Ω',lambda c,f,precision:1/(2*math.pi*f*c*1e-6))
register('voltage_regulation','vnl vfl','%',lambda vnl,vfl:100*(vnl-vfl)/vfl)
register('per_unit_impedance','z base','pu',lambda z,base:z/base)
register('bjt_beta','ic ib','1',lambda ic,ib:1000*ic/ib)
register('zener_current','vz node vs r il','mA',lambda vz,node,vs,r,il:1000*(vs-vz)/r-il,lambda **g:g['vz']==g['node'] and (g['vs']-g['vz'])/g['r']>g['il']/1000,zero=('il',))
register('mutual_induction','m rate','V',lambda m,rate:m*1e-3*abs(rate),signed=('rate',))
register('two_wattmeter','w1 w2','kW',lambda w1,w2:w1+w2,lambda **g:g['w1']+g['w2']>=0,signed=('w1','w2'))
register('shaft_power','torque rpm precision','kW',lambda torque,rpm,precision:2*math.pi*torque*rpm/60000)
register('opposed_sources','v1 v2 r1 r2','A',lambda v1,v2,r1,r2:abs(v1-v2)/(r1+r2))
register('three_phase_phase_power','v i pf','W',lambda v,i,pf:3*v*i*pf,lambda **g:pf(g['pf']))
register('transformer_voltage','v np ns','V',lambda v,np,ns:v*ns/np,lambda **g:integer(g['np']) and integer(g['ns']))
register('induction_rotor_speed','poles f fr','rpm',lambda poles,f,fr:ns(f,poles)*(1-fr/f),lambda **g:poles(g['poles']) and 0<=g['fr']<=g['f'],zero=('fr',))
register('three_phase_apparent','v i precision','kVA',lambda v,i,precision:math.sqrt(3)*v*i/1000)
register('motor_efficiency','p loss precision','%',lambda p,loss,precision:100*(p-loss)/p,lambda **g:0<=g['loss']<g['p'],zero=('loss',))
register('series_rlc_impedance','r xl xc','Ω',lambda r,xl,xc:math.hypot(r,xl-xc),zero=('xl','xc'))
register('inductor_energy','l i','J',lambda l,i:.5*l*1e-3*i*i)
register('feeder_voltage_drop','length r i','V',lambda length,r,i:2*length*r*i)
register('base_current','s v precision','A',lambda s,v,precision:s*1000/(math.sqrt(3)*v))
register('bjt_collector','ie ib','mA',lambda ie,ib:ie-ib*.001,lambda **g:g['ie']>g['ib']*.001)
register('equal_loaded_divider','v r load precision','V',lambda v,r,load,precision:v*parallel(r,load)/(r+parallel(r,load)))
register('rc_discharge_two_tau','v precision','V',lambda v,precision:v*math.exp(-2))
register('meter_shunt','i r total','Ω',lambda i,r,total:i*r/(total-i),lambda **g:g['total']>g['i'])
register('faraday_sinusoidal','turns flux f precision','V',lambda turns,flux,f,precision:2*math.pi*f*turns*flux*.001/math.sqrt(2),lambda **g:integer(g['turns']))

# Explicit EE source roles; each method retains its input unit contract.
register('three_phase_conductor_loss','i r','W',lambda i,r:3*i*i*r)
register('transformer_fractional_copper_loss','copper load','W',lambda copper,load:copper*(load/100)**2,lambda **g:0<=g['load']<=100,zero=('load',))
register('reactive_from_real_pf','p pf','kvar',lambda p,pf:p*math.sqrt(1-pf*pf)/pf,lambda **g:pf(g['pf']))
register('inductor_energy_henry','l i','J',lambda l,i:.5*l*i*i,zero=('i',))
register('dc_motor_input_power','v i','W',lambda v,i:v*i,zero=('i',))
register('inductive_reactance_mh','l f','Ω',lambda l,f:2*math.pi*f*l*.001)
register('capacitive_reactance_uf','c f','Ω',lambda c,f:1/(2*math.pi*f*c*1e-6))

register('depreciation','cost salvage years','PHP/year',lambda cost,salvage,years:(cost-salvage)/years,lambda **g:0<=g['salvage']<=g['cost'] and integer(g['years']),zero=('salvage',))
register('compound_interest','principal rate years','PHP',lambda principal,rate,years:principal*(1+rate/100)**years,lambda **g:0<=g['rate']<=100 and integer(g['years']) and g['years']<=100,zero=('rate',))
register('pipe_continuity','d1 d2 v','m/s',lambda d1,d2,v:v*(d1/d2)**2)
register('friction_acceleration','mass force mu g','m/s²',lambda mass,force,mu,g:force/mass-mu*g,lambda **g:0<=g['mu']<=5 and g['force']>=g['mass']*g['mu']*g['g'],zero=('mu',))
register('carnot_efficiency','th tc','%',lambda th,tc:100*(1-tc/th),lambda **g:g['th']>g['tc'])
register('conduction_faces','length area k t1 t2','W',lambda length,area,k,t1,t2:k*area*abs(t1-t2)/length,lambda **g:g['t1']>=-273.15 and g['t2']>=-273.15,signed=('t1','t2'))
register('circular_stress','d f','MPa',lambda d,f:1000*f/(math.pi*d*d/4))
register('rest_distance','a t','m',lambda a,t:.5*a*t*t)
register('molarity','moles volume','mol/L',lambda moles,volume:moles*1000/volume)
register('kinetic_energy','mass v','J',lambda mass,v:.5*mass*v*v)
register('hydrostatic_absolute','density h patm g','kPa',lambda density,h,patm,g:patm+density*g*h/1000,zero=('h',))
register('beam_right','span force distance','kN',lambda span,force,distance:force*distance/span,lambda **g:0<=g['distance']<=g['span'],zero=('distance',))
register('isochoric_pressure','p t1 t2','kPa',lambda p,t1,t2:p*t2/t1)
register('thin_lens_real','d f','cm',lambda d,f:d*f/(d-f),lambda **g:g['d']>g['f'])
register('npv_one_year','cost cash rate','PHP',lambda cost,cash,rate:cash/(1+rate/100)-cost,zero=('rate',))
register('simple_interest','principal rate years','PHP',lambda principal,rate,years:principal*rate/100*years,zero=('rate',))
register('mass_flow','density v area','kg/s',lambda density,v,area:density*v*area)
register('net_acceleration','mass force','m/s²',lambda mass,force:force/mass,signed=('force',))
register('cycle_efficiency','qin qout','%',lambda qin,qout:100*(qin-qout)/qin,lambda **g:g['qin']>g['qout'])
register('sensible_heat','mass delta c','kJ',lambda mass,delta,c:mass*delta*c)
register('strain','length delta','1',lambda length,delta:delta*.001/length)
register('hydrostatic_gauge','h density g','kPa',lambda h,density,g:density*g*h/1000,zero=('h',))
register('beam_midpoint','force','kN',lambda force:force/2)
register('perpetuity','cash rate','PHP',lambda cash,rate:cash/(rate/100))
register('break_even','fixed price cost','units',lambda fixed,price,cost:math.ceil(fixed/(price-cost)-1e-10),lambda **g:g['price']>g['cost'],zero=('cost',))
register('kinetic_friction','mass mu g','N',lambda mass,mu,g:mass*mu*g,lambda **g:0<=g['mu']<=5,zero=('mu',))
register('refrigerator_cop','q work','1',lambda q,work:q/work)
register('conduction_delta','length area k delta','W',lambda length,area,k,delta:k*area*delta/length)
register('axial_stress','area force','MPa',lambda area,force:force*1000/area)
register('projectile_height','v g','m',lambda v,g:v*v/(2*g))
register('molarity_mass','mass mw volume','mol/L',lambda mass,mw,volume:mass/mw*1000/volume)
register('spring_energy','k x','J',lambda k,x:.5*k*x*x)
register('hydraulic_power','q h density g','W',lambda q,h,density,g:density*g*q*h)
register('isothermal_pressure','v1 p v2','kPa',lambda v1,p,v2:p*v1/v2,lambda **g:g['v2']>g['v1'])
register('light_speed','index mantissa','m/s',lambda index,mantissa:mantissa*1e8/index,lambda **g:g['index']>=1 and 0<g['mantissa']<=4)
register('undiscounted_cash','cash years','PHP',lambda cash,years:cash*years,lambda **g:integer(g['years']))

# ESAS source-specific models: unit conventions are fixed and guarded.
register('book_value_sl','cost salvage years age','PHP',lambda cost,salvage,years,age:cost-age*(cost-salvage)/years,lambda **g:0<=g['salvage']<=g['cost'] and integer(g['years']) and g['age'].is_integer() and 0<=g['age']<=g['years'],zero=('age','salvage'))
register('work_aligned','force d','J',lambda force,d:force*d,zero=('d',))
register('inelastic_opposed','m1 v1 m2 v2','m/s',lambda m1,v1,m2,v2:(m1*v1-m2*v2)/(m1+m2),zero=('v1','v2'))
register('beam_reaction_n','span force distance','N',lambda span,force,distance:force*distance/span,lambda **g:0<=g['distance']<=g['span'],zero=('distance',))
register('net_force','mass a','N',lambda mass,a:mass*a,signed=('a',))
register('pipe_flow_cm','v d','L/s',lambda v,d:1000*v*math.pi*(d*.01)**2/4,zero=('v',))
register('thermal_extension_micro','length alpha delta','mm',lambda length,alpha,delta:length*alpha*1e-3*delta,zero=('delta','alpha'))
register('rigid_tank_pressure','p t1 volume t2','kPa',lambda p,t1,volume,t2:p*t2/t1)
register('semiannual_interest','principal rate years','PHP',lambda principal,rate,years:principal*(1+rate/200)**(2*years),lambda **g:0<=g['rate']<=100 and 0<g['years']<=100 and (2*g['years']).is_integer(),zero=('rate',))


# Additional bounded electrical engineering methods.
register('feeder_drop_m','length r i','V',lambda length,r,i:2*length*r*i/1000)
register('voltage_divider','v r1 r2 target','V',lambda v,r1,r2,target:v*target/(r1+r2),lambda **g:g['target'] in (g['r1'],g['r2']))
register('kcl_branch','i1 i2 i3','A',lambda i1,i2,i3:i1+i2-i3,lambda **g:g['i1']+g['i2']>=g['i3'])
register('wye_resistive_line','r v precision','A',lambda r,v,precision:v/(math.sqrt(3)*r))
register('equal_parallel_current','v count r','A',lambda v,count,r:count*v/r,lambda **g:integer(g['count']))
register('ideal_transformer_current','vp vs i','A',lambda vp,vs,i:vs*i/vp)
register('diode_forward_current','vd r v','mA',lambda vd,r,v:1000*(v-vd)/r,lambda **g:g['v']>=g['vd'])
register('series_rl_current','v r xl','A',lambda v,r,xl:v/math.hypot(r,xl))
register('pf_from_pq','p q','1',lambda p,q:p/math.hypot(p,q))
register('generator_emf','i r v','V',lambda i,r,v:v+i*r)
register('energy_minutes','p t','kWh',lambda p,t:p*t/60)
register('mmf','turns i','A-turns',lambda turns,i:turns*i,lambda **g:integer(g['turns']))
register('inverting_gain','rf ri v','V',lambda rf,ri,v:-rf*v/ri,signed=('v',))
register('rlc_resonance_uf','l c','Hz',lambda l,c:1/(2*math.pi*math.sqrt(l*c*1e-6)))
register('three_phase_reactive','i v pf','kvar',lambda i,v,pf:math.sqrt(3)*v*i*math.sqrt(1-pf*pf)/1000,lambda **g:pf(g['pf']))
register('loop_dissipation','i r','W',lambda i,r:i*i*r)
register('motor_shaft_efficiency','out p','%',lambda out,p:100*out/p,lambda **g:g['out']<=g['p'])
register('wheatstone_r4','r1 r2 r3','Ω',lambda r1,r2,r3:r2*r3/r1)
register('bjt_collector_beta','beta ib','mA',lambda beta,ib:beta*ib/1000)
register('rc_tau_uf','c r','s',lambda c,r:c*r*.001)
register('series_caps_uf','c1 c2','µF',lambda c1,c2:c1*c2/(c1+c2))
register('signal_frequency','cycles t','Hz',lambda cycles,t:cycles/t)
register('transformer_emf_444','turns f flux','V',lambda turns,f,flux:4.44*turns*f*flux*.001,lambda **g:integer(g['turns']))
register('rotor_speed_slip','poles f slip','rpm',lambda poles,f,slip:ns(f,poles)*(1-slip/100),lambda **g:poles(g['poles']) and 0<=g['slip']<=100,zero=('slip',))
register('current_transformer_ratio','ip isr i','A',lambda ip,isr,i:i*isr/ip)
register('field_voltage_mm','e d','V',lambda e,d:e*d*.001)
register('three_phase_unity_mw','v i','MW',lambda v,i:math.sqrt(3)*v*i/1000)
register('capacitor_charge_nf','c v','µC',lambda c,v:c*v*.001)
register('sinusoidal_rms','v','V',lambda v:v/math.sqrt(2))
register('current_density_mm','area i','A/mm²',lambda area,i:i/area)
register('buck_ccm','v d','V',lambda v,d:v*d,lambda **g:0<g['d']<=1)
register('shaft_power_kw','torque rpm','kW',lambda torque,rpm:2*math.pi*torque*rpm/60000)
register('charge_ah','v i t','Ah',lambda v,i,t:i*t)
register('conductance_ms','r','mS',lambda r:1/r)
register('fault_mva','s x','MVA',lambda s,x:100*s/x)

def calculate_engineering(plan):
    if not isinstance(plan,dict) or set(plan)!={'model','method','givens','output_unit'} or not isinstance(plan['method'],str) or plan['method'] not in REGISTRY: raise ValueError('engineering schema')
    fields,unit,fn,valid,signed,zero=REGISTRY[plan['method']]
    raw=plan['givens']
    if not isinstance(raw,dict) or set(raw)!=set(fields) or plan['output_unit']!=unit: raise ValueError('engineering inputs')
    g={}
    for k,v in raw.items():
        if not isinstance(v,str) or not re.fullmatch(r'[+-]?\d{1,12}(?:\.\d{1,12})?',v): raise ValueError('numeric input')
        x=float(v)
        if not math.isfinite(x) or abs(x)>1e10 or (k not in signed and (x<0 or x==0 and k not in zero)): raise ValueError('engineering domain')
        if k=='precision' and not 0<x<=100: raise ValueError('precision')
        g[k]=x
    if not valid(**g): raise ValueError('applicability')
    v=float(fn(**g))
    if not math.isfinite(v) or abs(v)>1e50: raise ValueError('result')
    return {'model':'engineering_registered','method':plan['method'],'unit':unit,'value':v,**({'precision':g['precision']} if 'precision' in g else {})}

# Numeric choices are checked in the result unit or an explicitly compatible
# unit. No forced nearest-choice matching. Decimal precision or a requested
# rounding increment can justify a displayed rounded option.
UNIT_GROUPS=(
 {'A':1,'mA':.001,'µA':1e-6},{'V':1,'kV':1000,'mV':.001},{'Ω':1,'kΩ':1000,'MΩ':1e6},
 {'W':1,'kW':1000,'MW':1e6},{'VA':1,'kVA':1000,'MVA':1e6},{'var':1,'kvar':1000,'Mvar':1e6},
 {'J':1,'mJ':.001,'kJ':1000},{'Pa':1,'kPa':1000,'MPa':1e6},{'m':1,'cm':.01,'mm':.001},
 {'N':1,'kN':1000},{'s':1,'ms':.001},{'Hz':1,'kHz':1000},
 {'C':1,'µC':1e-6,'Ah':3600},{'F':1,'µF':1e-6,'nF':1e-9},{'S':1,'mS':.001},{'kWh':1,'Wh':.001},{'A-turns':1},{'A/mm²':1},{'1':1},{'%':1},{'pu':1},{'rpm':1},{'m/s':1},{'L/s':1,'m³/s':1000},{'m/s²':1},{'kg/s':1},{'mol/L':1},{'PHP':1},{'PHP/year':1},{'units':1})
SUPERS=str.maketrans('⁰¹²³⁴⁵⁶⁷⁸⁹⁻⁺','0123456789-+')
CHOICE=re.compile(r'^([+-]?(?:\d+(?:\.\d+)?|\.\d+))(?:\s*(?:[eE]|[×xX*]\s*10\s*\^?)\s*([+-]?\d+))?\s*(.*?)$')
def match_engineering_choices(result,choices):
    if not isinstance(choices,list) or len(choices)!=4: return {'status':'unparseable-choices'}
    unit=result['unit']; group=next((g for g in UNIT_GROUPS if unit in g),None)
    if group is None: return {'status':'unparseable-choices'}
    seen=set();hits=[];exact=[]
    value=result['value']
    if 'precision' in result:
        increment=result['precision'];value=math.copysign(math.floor(abs(value)/increment+.5)*increment,value)
    for c in choices:
        if not isinstance(c,dict) or set(c)!={'letter','text'} or c['letter'] not in ('A','B','C','D') or c['letter'] in seen or not isinstance(c['text'],str): return {'status':'unparseable-choices'}
        seen.add(c['letter'])
        t=c['text'].strip().replace('−','-').replace('μ','µ')
        if unit in ('PHP','PHP/year') and t.startswith('₱'):
            t=t[1:].strip()
        t=re.sub(r'(?<![\d.,])([+-]?\d{1,3}(?:,\d{3})+)(?![\d,])',lambda m:m[1].replace(',',''),t)
        if ',' in t:return {'status':'unparseable-choices'}
        t=re.sub(r'((?:[eE]|[×xX*]\s*10\s*\^?)\s*)([⁰¹²³⁴⁵⁶⁷⁸⁹⁻⁺]+)',lambda m:m[1]+m[2].translate(SUPERS),t)
        m=CHOICE.fullmatch(t)
        if not m:return {'status':'unparseable-choices'}
        n,e,u=m.groups();u=u or unit
        if u not in group:return {'status':'unparseable-choices'}
        try:
            exp=int(e or 0)
            if abs(exp)>30: return {'status':'unparseable-choices'}
            scale=10.**exp*group[u]/group[unit]
            v=float(n)*scale; resolution=10.**(-len(n.partition('.')[2]))*scale
            if not math.isfinite(v): return {'status':'unparseable-choices'}
        except (ValueError,OverflowError):return {'status':'unparseable-choices'}
        # Precision of printed option, not the distance to the nearest choice.
        error=abs(v-value);tol=1e-11*max(abs(v),abs(value),1e-12)
        if error<=tol:exact.append(c['letter'])
        elif 'precision' not in result and ('.' in n or e is not None) and error<=.5*resolution+tol:hits.append(c['letter'])
    hits=exact or hits
    return {'status':'unique-match','letter':hits[0]} if len(hits)==1 else {'status':'ambiguous-choices' if hits else 'no-matching-choice'}
