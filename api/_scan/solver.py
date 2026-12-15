"""Clean Scan numerical kernel. Only registered expressions; no eval or AI code."""
import re
import sympy as s

# Shared, data-only unit registry. Never evaluate formulas from input.
import json
from pathlib import Path
_REGISTRY=json.loads(Path(__file__).with_name("unit-registry.json").read_text(encoding="utf-8"))
def _rational(value):
    # Accept trusted numeric constants or a ratio of two decimal constants only.
    parts=str(value).split("/")
    if len(parts)>2:raise ValueError("invalid-scale")
    result=s.Rational(parts[0])
    return result/s.Rational(parts[1]) if len(parts)==2 else result
UNITS={symbol:(row["kind"],_rational(row["scale"])*s.pi**row.get("piPower",0)) for symbol,row in _REGISTRY["units"].items()}
OFFSETS={symbol:_rational(row.get("offset","0")) for symbol,row in _REGISTRY["units"].items()}
def unit(u):
    normalized=str(u).strip().replace("Ω","Ω").replace("µ","u").replace("μ","u")
    normalized=_REGISTRY["aliases"].get(normalized,normalized)
    return normalized.replace("Ω","ohm")
# Restricted decimal/scientific notation parser, not an expression evaluator.
# The exponent applies to the printed coefficient precision as well as its value.
_DECIMAL=r"[+-]?(?:\d+(?:\.\d*)?|\.\d+)"
_SUPER="⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻"
_SUPER_MAP=str.maketrans(_SUPER,"0123456789+-")
_NUMBER=rf"(?P<coefficient>{_DECIMAL})(?:(?:[eE](?P<e>[+-]?\d+))|(?:\s*[×xX*]\s*10\s*(?:\^\s*(?P<caret>[+-]?\d+)|(?P<super>[⁺⁻]?[⁰¹²³⁴⁵⁶⁷⁸⁹]+))))?"
def _parse_match(m):
    coefficient=m.group("coefficient")
    exponent=m.group("e") or m.group("caret") or (m.group("super") or "").translate(_SUPER_MAP) or "0"
    if len(coefficient)>80 or len(exponent)>4 or abs(int(exponent))>100:raise ValueError("number-out-of-range")
    scale=s.Integer(10)**int(exponent)
    return s.Rational(coefficient)*scale,scale/s.Integer(10)**len(coefficient.partition(".")[2])
def parse_number(value):
    if isinstance(value,bool):raise ValueError("invalid-number")
    raw=str(value).strip().replace("−","-")
    m=re.fullmatch(_NUMBER,raw)
    if not m:raise ValueError("invalid-number")
    return _parse_match(m)[0]
def physical_constant(name,target_unit=None):
    row=_REGISTRY["constants"][name]
    return {"value":convert(row["value"],row["unit"],target_unit or row["unit"]),"unit":target_unit or row["unit"],"exact":row["exact"],"source":row["source"]}
def quantity(q,dim):
    symbol=unit(q["unit"]);d,k=UNITS[symbol]
    if d!=dim: raise ValueError("unit-mismatch")
    v=parse_number(q["value"])
    if not v.is_finite:raise ValueError("nonfinite")
    result=v*k+OFFSETS[symbol]
    if dim=="temperature" and result<0:raise ValueError("below-absolute-zero")
    return result
def from_base(value,target_unit,kind):
    symbol=unit(target_unit);d,k=UNITS[symbol]
    if d!=kind:raise ValueError("unit-mismatch")
    if kind=="temperature" and value<0:raise ValueError("below-absolute-zero")
    return (value-OFFSETS[symbol])/k
def convert(value,source_unit,target_unit):
    kind=UNITS[unit(source_unit)][0]
    return from_base(quantity({"value":value,"unit":source_unit},kind),target_unit,kind)
def reconcile(value, choices, target_unit):
    # Match using printed decimal precision; near match is advisory only.
    candidates=[]
    d,k=UNITS[unit(target_unit)]
    for c in choices:
        m=re.fullmatch(rf"\s*{_NUMBER}\s*(?P<units>.*?)\s*",c["text"].replace("−","-"))
        if not m: continue
        u=m.group("units")
        try: n,printed_resolution=_parse_match(m)
        except ValueError: continue
        try:
            cd,ck=UNITS[unit(u or target_unit)]
            if cd!=d: continue
        except KeyError: continue
        try: v=from_base(n*ck+OFFSETS[unit(u or target_unit)],target_unit,d)
        except (ValueError,KeyError): continue
        resolution=printed_resolution*ck/k
        delta=abs(value-v)
        candidates.append((delta,c["letter"],v,resolution))
    exact=[x for x in candidates if x[0]==0]
    if len(exact)==1: return {"status":"exact-match","letter":exact[0][1]}
    if len(exact)>1: return {"status":"ambiguous-choices","letter":None}
    rounded=[x for x in candidates if x[0]<=x[3]/2]
    if len(rounded)==1: return {"status":"rounding-match","letter":rounded[0][1],"delta":float(rounded[0][0])}
    if len(rounded)>1:return {"status":"ambiguous-choices","letter":None}
    near=sorted(candidates,key=lambda x:x[0])
    if near and (len(near)==1 or near[0][0]<near[1][0]) and value!=0 and near[0][0]/abs(value)<=s.Rational(2,100):
        return {"status":"near-match","letter":None,"nearest":near[0][1],"delta":float(near[0][0])}
    return {"status":"no-match","letter":None}
def solve(plan):
    """Accept approved plans only; caller must establish source evidence independently."""
    target=plan["target"]; g=plan["givens"]; out=plan["targetUnit"]
    def q(n,d):return quantity(g[n],d)
    method=plan["method"]
    if method=="series_rlc":
        r,xl,xc=(q(n,"resistance") for n in ("resistance","inductive_reactance","capacitive_reactance"))
        if min(r,xl,xc)<0:raise ValueError("negative-magnitude")
        result,dim,formula=s.sqrt(r*r+(xl-xc)**2),"resistance","sqrt(R^2+(XL-XC)^2)"
    elif method=="three_phase_line_power":
        v,i,p=q("line_voltage","voltage"),q("line_current","current"),q("power_factor","ratio")
        if v<=0 or i<0 or not 0<=p<=1:raise ValueError("invalid-power-input")
        result,dim,formula=s.sqrt(3)*v*i*p,"power","sqrt(3)*VL*IL*pf"
    elif method=="three_phase_conditional":
        v,i,p=q("voltage","voltage"),q("current","current"),q("power_factor","ratio")
        if v<=0 or i<0 or not 0<=p<=1:raise ValueError("invalid-power-input")
        if target!="real_power":raise ValueError("target-mismatch")
        od,scale=UNITS[unit(out)]
        if od!="power":raise ValueError("output-unit-mismatch")
        return {"conditional":True,"branches":[{"assumption":"both-line","value":float(s.sqrt(3)*v*i*p/scale),"unit":out},{"assumption":"both-phase","value":float(3*v*i*p/scale),"unit":out}],"choice":{"status":"review","letter":None}}
    elif method=="ideal_transformer_voltage":
        v,n1,n2=q("primary_voltage","voltage"),q("primary_turns","count"),q("secondary_turns","count")
        if min(n1,n2)<=0 or not n1.is_Integer or not n2.is_Integer:raise ValueError("invalid-turns")
        result,dim,formula=v*n2/n1,"voltage","Vp*Ns/Np"
    elif method=="bjt_emitter_current":
        i,b=q("base_current","current"),q("beta_gain","ratio")
        if min(i,b)<0:raise ValueError("invalid-bjt-input")
        result,dim,formula=i*(b+1),"current","Ib*(beta+1)"
    elif method in ("inductive_reactance","capacitive_reactance","resonant_frequency"):
        if method=="resonant_frequency":
            l,c=q("inductance","inductance"),q("capacitance","capacitance")
            if min(l,c)<=0:raise ValueError("nonpositive-lc")
            result,dim,formula=1/(2*s.pi*s.sqrt(l*c)),"frequency","1/(2*pi*sqrt(L*C))"
        else:
            f=q("frequency","frequency")
            x=q("inductance","inductance") if method=="inductive_reactance" else q("capacitance","capacitance")
            if min(f,x)<=0:raise ValueError("nonpositive-input")
            result,dim,formula=(2*s.pi*f*x,"resistance","2*pi*f*L") if method=="inductive_reactance" else (1/(2*s.pi*f*x),"resistance","1/(2*pi*f*C)")
    elif method=="ohms_law_current":
        v,r=q("voltage","voltage"),q("resistance","resistance")
        if r<=0:raise ValueError("nonpositive-resistance")
        result,dim,formula=v/r,"current","V/R"
    elif method=="three_phase_apparent_power":
        v,i=q("line_voltage","voltage"),q("line_current","current")
        if v<=0 or i<0:raise ValueError("invalid-line-input")
        result,dim,formula=s.sqrt(3)*v*i,"apparent_power","sqrt(3)*VL*IL"
    elif method=="bjt_collector_current":
        i,b=q("base_current","current"),q("beta_gain","ratio")
        if min(i,b)<0:raise ValueError("invalid-bjt-input")
        result,dim,formula=i*b,"current","Ib*beta"
    elif method=="voltage_divider":
        v,a,b=q("input_voltage","voltage"),q("upper_resistance","resistance"),q("lower_resistance","resistance")
        if min(a,b)<=0:raise ValueError("nonpositive-resistance")
        result,dim,formula=v*b/(a+b),"voltage","Vin*Rlower/(Rupper+Rlower)"
    elif method=="noninverting_gain":
        a,b=q("feedback_resistance","resistance"),q("ground_resistance","resistance")
        if a<0 or b<=0:raise ValueError("invalid-resistance")
        result,dim,formula=1+a/b,"ratio","1+Rf/Rg"
    elif method=="pf_correction":
        p,a,b=q("real_power","power"),q("pf_initial","ratio"),q("pf_target","ratio")
        if p<=0 or not 0<a<=b<=1:raise ValueError("invalid-lagging-pf")
        result,dim,formula=p*(s.sqrt(1-a*a)/a-s.sqrt(1-b*b)/b),"reactive_power","P*(tan(acos(pf1))-tan(acos(pf2)))"
    elif method in ("compound_future","compound_present","annuity_future","annuity_present","simple_interest"):
        d,k=UNITS[unit(out)]
        if d not in ("money","usd"):raise ValueError("currency-required")
        p=q("principal" if method in ("compound_future","simple_interest") else "future_value" if method=="compound_present" else "payment",d)
        r,n=q("interest_rate","ratio"),q("periods","count")
        if r<=-1 or n<0 or n>1000 or not n.is_Integer:raise ValueError("invalid-cashflow")
        if method=="compound_future":result,formula=p*(1+r)**n,"P*(1+i)^n"
        elif method=="compound_present":result,formula=p/(1+r)**n,"F/(1+i)^n"
        elif method=="simple_interest":result,formula=p*r*n,"P*i*n"
        elif method=="annuity_future":result,formula=(p*n if r==0 else p*((1+r)**n-1)/r),"A*((1+i)^n-1)/i"
        else:result,formula=(p*n if r==0 else p*(1-(1+r)**(-n))/r),"A*(1-(1+i)^(-n))/i"
        dim=d
    else:raise ValueError("unsupported-method")
    expected={"series_rlc":"impedance","three_phase_line_power":"real_power","ideal_transformer_voltage":"secondary_voltage","bjt_emitter_current":"emitter_current","compound_future":"future_value","compound_present":"present_value","annuity_future":"future_value","annuity_present":"present_value","simple_interest":"interest"}
    expected.update({"inductive_reactance":"inductive_reactance","capacitive_reactance":"capacitive_reactance","resonant_frequency":"resonant_frequency","ohms_law_current":"current","three_phase_apparent_power":"apparent_power","bjt_collector_current":"collector_current","voltage_divider":"output_voltage","noninverting_gain":"voltage_gain","pf_correction":"capacitor_reactive_power"})
    if target!=expected[method]:raise ValueError("target-mismatch")
    od,scale=UNITS[unit(out)]
    if od!=dim:raise ValueError("output-unit-mismatch")
    value=from_base(result,out,dim)
    return {"value":float(value),"exact":str(value),"unit":out,"formula":formula,"choice":reconcile(value,plan.get("choices",[]),out)}
