"""Clean Scan numerical kernel. Only registered expressions; no eval or AI code."""
import re
import sympy as s

# dimension, SI scale
UNITS = {"1":("ratio",1), "%":("ratio",s.Rational(1,100)), "ohm":("resistance",1), "V":("voltage",1), "kV":("voltage",1000), "A":("current",1), "mA":("current",s.Rational(1,1000)), "uA":("current",s.Rational(1,1000000)), "W":("power",1), "kW":("power",1000), "turns":("count",1), "periods":("count",1), "PHP":("money",1), "USD":("usd",1)}

UNITS.update({"mV":("voltage",s.Rational(1,1000)),"kA":("current",1000),"MW":("power",10**6),"VA":("apparent_power",1),"kVA":("apparent_power",1000),"MVA":("apparent_power",10**6),"var":("reactive_power",1),"kvar":("reactive_power",1000),"kVAR":("reactive_power",1000),"kohm":("resistance",1000),"Mohm":("resistance",10**6),"H":("inductance",1),"mH":("inductance",s.Rational(1,1000)),"uH":("inductance",s.Rational(1,10**6)),"F":("capacitance",1),"mF":("capacitance",s.Rational(1,1000)),"uF":("capacitance",s.Rational(1,10**6)),"nF":("capacitance",s.Rational(1,10**9)),"pF":("capacitance",s.Rational(1,10**12)),"Hz":("frequency",1),"kHz":("frequency",1000),"MHz":("frequency",10**6)})
# SI prefixes are case-sensitive. Preserve physical quantity kinds even when
# their SI dimensions coincide (e.g. energy vs torque, flux vs flux density).
UNITS.update({
    "J":("energy",1), "kJ":("energy",1000), "MJ":("energy",10**6),
    "mJ":("energy",s.Rational(1,1000)), "uJ":("energy",s.Rational(1,10**6)),
    "Wh":("energy",3600), "kWh":("energy",3600000),
    "Wb":("magnetic_flux",1), "mWb":("magnetic_flux",s.Rational(1,1000)),
    "uWb":("magnetic_flux",s.Rational(1,10**6)),
    "T":("magnetic_flux_density",1), "mT":("magnetic_flux_density",s.Rational(1,1000)),
    "uT":("magnetic_flux_density",s.Rational(1,10**6)),
    "C":("charge",1), "mC":("charge",s.Rational(1,1000)), "uC":("charge",s.Rational(1,10**6)),
    "cd":("luminous_intensity",1), "lm":("luminous_flux",1), "lx":("illuminance",1),
    "lm/W":("luminous_efficacy",1),
    "m":("length",1), "cm":("length",s.Rational(1,100)), "mm":("length",s.Rational(1,1000)),
    "s":("time",1), "ms":("time",s.Rational(1,1000)), "us":("time",s.Rational(1,10**6)),
})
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
    value=result/scale
    return {"value":float(value),"exact":str(value),"unit":out,"formula":formula,"choice":reconcile(value,plan.get("choices",[]),out)}
