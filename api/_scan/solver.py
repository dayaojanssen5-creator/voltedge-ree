"""Clean Scan numerical kernel. Only registered expressions; no eval or AI code."""
import re
import sympy as s

# dimension, SI scale
UNITS = {"1":("ratio",1), "%":("ratio",s.Rational(1,100)), "ohm":("resistance",1), "V":("voltage",1), "kV":("voltage",1000), "A":("current",1), "mA":("current",s.Rational(1,1000)), "uA":("current",s.Rational(1,1000000)), "W":("power",1), "kW":("power",1000), "turns":("count",1), "periods":("count",1), "PHP":("money",1), "USD":("usd",1)}
def unit(u):
    return str(u).strip().replace("Ω","ohm").replace("Ω","ohm").replace("µ","u").replace("μ","u")
def quantity(q,dim):
    d,k=UNITS[unit(q["unit"])]
    if d!=dim: raise ValueError("unit-mismatch")
    v=s.Rational(str(q["value"]))
    if not v.is_finite: raise ValueError("nonfinite")
    return v*k
def reconcile(value, choices, target_unit):
    # Match using printed decimal precision; near match is advisory only.
    candidates=[]
    d,k=UNITS[unit(target_unit)]
    for c in choices:
        m=re.fullmatch(r"\s*([+-]?(?:\d+(?:\.\d*)?|\.\d+))\s*(.*?)\s*",c["text"])
        if not m: continue
        n,u=m.groups()
        try:
            cd,ck=UNITS[unit(u or target_unit)]
            if cd!=d: continue
        except KeyError: continue
        v=s.Rational(n)*ck/k
        resolution=s.Rational(1,10**len(n.partition(".")[2]))*ck/k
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
    elif method=="ideal_transformer_voltage":
        v,n1,n2=q("primary_voltage","voltage"),q("primary_turns","count"),q("secondary_turns","count")
        if min(n1,n2)<=0 or not n1.is_Integer or not n2.is_Integer:raise ValueError("invalid-turns")
        result,dim,formula=v*n2/n1,"voltage","Vp*Ns/Np"
    elif method=="bjt_emitter_current":
        i,b=q("base_current","current"),q("beta_gain","ratio")
        if min(i,b)<0:raise ValueError("invalid-bjt-input")
        result,dim,formula=i*(b+1),"current","Ib*(beta+1)"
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
    if target!=expected[method]:raise ValueError("target-mismatch")
    od,scale=UNITS[unit(out)]
    if od!=dim:raise ValueError("output-unit-mismatch")
    value=result/scale
    return {"value":float(value),"exact":str(value),"unit":out,"formula":formula,"choice":reconcile(value,plan.get("choices",[]),out)}
