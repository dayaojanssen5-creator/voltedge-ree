"""Offline structured calculator. Fixed, allowlisted equations only.

The request contains model, target and unit-normalized givens. It never
contains answer choices or executable expressions. No network or AI calls.
"""
import json
import math
import sys

def calc(request):
    if not isinstance(request, dict) or set(request) != {"model", "target", "given"}:
        return {"status": "invalid-input"}
    model, target, g = request["model"], request["target"], request["given"]
    if not isinstance(model, str) or not isinstance(target, str) or not isinstance(g, dict):
        return {"status": "invalid-input"}
    if any(type(v) not in (int, float) or not math.isfinite(v) or v <= 0 for v in g.values()):
        return {"status": "invalid-input"}
    try:
        if model == "dc":
            # An independent equation table with only two input quantities.
            pair = frozenset(g)
            v,i,r,p = (g.get(k) for k in ("v","i","r","p"))
            methods = {
                ("v",frozenset(("i","r"))):lambda:i*r,
                ("v",frozenset(("i","p"))):lambda:p/i,
                ("v",frozenset(("p","r"))):lambda:math.sqrt(p*r),
                ("i",frozenset(("r","v"))):lambda:v/r,
                ("i",frozenset(("p","v"))):lambda:p/v,
                ("i",frozenset(("p","r"))):lambda:math.sqrt(p/r),
                ("r",frozenset(("i","v"))):lambda:v/i,
                ("r",frozenset(("i","p"))):lambda:p/i**2,
                ("r",frozenset(("p","v"))):lambda:v**2/p,
                ("p",frozenset(("i","v"))):lambda:v*i,
                ("p",frozenset(("i","r"))):lambda:i**2*r,
                ("p",frozenset(("r","v"))):lambda:v**2/r,
            }
            fn=methods.get((target,pair))
            if fn is None:
                return {"status":"unsupported"}
            value=fn()
        elif model=="rlc" and target=="z" and set(g)=={"r","xl","xc"}:
            value=math.sqrt(g["r"]**2+(g["xl"]-g["xc"])**2)
        elif model=="threePhase" and target in ("p","s","q") and set(g)=={"v","i","pf"}:
            if g["pf"]>1: return {"status":"invalid-input"}
            apparent=math.sqrt(3)*g["v"]*g["i"]
            value={"p":apparent*g["pf"],"s":apparent,"q":math.sqrt(max(0,apparent**2-(apparent*g["pf"])**2))}[target]
        elif model=="battery" and target=="energy" and set(g)=={"i","t","v"}:
            value=g["v"]*g["i"]*g["t"]
        elif model=="induction" and target in ("pc","pm") and set(g)=={"ns","nr","pg"}:
            if g["nr"]>=g["ns"]: return {"status":"invalid-input"}
            slip=(g["ns"]-g["nr"])/g["ns"]
            value=g["pg"]*slip if target=="pc" else g["pg"]-g["pg"]*slip
        elif model=="carnot" and target=="eta" and set(g)=={"th","tc"}:
            if g["tc"]>=g["th"]: return {"status":"invalid-input"}
            value=(g["th"]-g["tc"])/g["th"]
        elif model=="solar" and target=="eta" and set(g)=={"g","a","p"}:
            value=g["p"]/(g["g"]*g["a"])
            if value>1: return {"status":"invalid-input"}
        elif model=="shaft" and target=="stress" and set(g)=={"d","t"}:
            radius=g["d"]/2
            polar_moment=math.pi*radius**4/2
            value=g["t"]*radius/polar_moment
        elif model=="correction" and target=="qc" and set(g)=={"s","pf"}:
            if g["pf"]>1: return {"status":"invalid-input"}
            value=math.sqrt(max(0,g["s"]**2-(g["s"]*g["pf"])**2))
        else:
            return {"status":"unsupported"}
        return {"status":"solved","value":value} if math.isfinite(value) else {"status":"invalid-derived"}
    except (ArithmeticError,ValueError,TypeError,OverflowError):
        return {"status":"invalid-derived"}

if __name__=="__main__":
    try:
        raw=sys.stdin.read(8193)
        if len(raw)>8192:
            raise ValueError("input too long")
        print(json.dumps(calc(json.loads(raw)),allow_nan=False))
    except (ValueError,TypeError,OverflowError):
        print('{"status":"invalid-input"}')
