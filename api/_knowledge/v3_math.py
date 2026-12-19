"""Bounded, source-registered Mathematics computations. Never evaluate source code."""
import ast
import math
import re
import sympy as sp

X,Y=sp.symbols('x y', real=True)
NUMBER=re.compile(r'[+-]?(?:\d{1,9}(?:\.\d{1,9})?|\.\d{1,9})')
def num(s):
    if not isinstance(s,str) or not NUMBER.fullmatch(s): raise ValueError('number')
    v=sp.Rational(s)
    if abs(v)>10**8: raise ValueError('magnitude')
    return v

def count(s,lo=0,hi=100):
    v=num(s)
    if v.q!=1 or not lo<=v<=hi: raise ValueError('count')
    return int(v)

def expression(s):
    if not isinstance(s,str) or not 1<=len(s)<=100: raise ValueError('expression')
    # Tokenize before introducing multiplication; never call eval/sympify on strings.
    tokens=re.findall(r'ln|\d+(?:\.\d+)?|\.\d+|[xyie+*/^().-]',s)
    if ''.join(tokens)!=re.sub(r'\s+','',s) or len(tokens)>45: raise ValueError('tokens')
    out=[]
    for t in tokens:
        if out and (out[-1] in ('x','y','i','e',')') or re.fullmatch(r'\d+(?:\.\d+)?|\.\d+',out[-1])) and (t in ('x','y','i','e','ln','(') or t[0].isdigit()):
            out.append('*')
        out.append(t)
    # Adjacent source multiplication must be explicit in AST. Reject Python **
    # in source; mathematical power ^ is handled by this parser only.
    if '**' in s or '//' in s: raise ValueError('operator')
    try: tree=ast.parse(''.join(out).replace('^','**'),mode='eval')
    except SyntaxError as e: raise ValueError('syntax') from e
    if len(list(ast.walk(tree)))>90: raise ValueError('complexity')
    def visit(n,depth=0):
        if depth>15: raise ValueError('depth')
        def sub(v): return visit(v,depth+1)
        if isinstance(n,ast.Constant) and type(n.value) in (int,float):
            return num(str(n.value))
        if isinstance(n,ast.Name) and n.id in ('x','y','i','e'): return {'x':X,'y':Y,'i':sp.I,'e':sp.E}[n.id]
        if isinstance(n,ast.UnaryOp) and type(n.op) in (ast.UAdd,ast.USub):
            return sub(n.operand)*(1 if isinstance(n.op,ast.UAdd) else -1)
        if isinstance(n,ast.Call) and isinstance(n.func,ast.Name) and n.func.id=='ln' and len(n.args)==1 and not n.keywords:
            a=sub(n.args[0])
            if a.has(Y,sp.I) or (a.free_symbols and not a.is_polynomial(X)) or (a.free_symbols and sp.Poly(a,X).degree()>1): raise ValueError('log domain')
            return sp.log(a)
        if isinstance(n,ast.BinOp):
            a,b=sub(n.left),sub(n.right)
            if isinstance(n.op,ast.Add): return a+b
            if isinstance(n.op,ast.Sub): return a-b
            if isinstance(n.op,ast.Mult): return a*b
            if isinstance(n.op,ast.Div):
                if b==0 or b.free_symbols: raise ValueError('divisor')
                return a/b
            if isinstance(n.op,ast.Pow):
                if a==sp.E:
                    if b.has(Y,sp.I) or not b.is_polynomial(X) or sp.Poly(b,X).degree()>1 or abs(float(b.subs(X,0)))>30 or abs(float(b.coeff(X)))>30: raise ValueError('exponent')
                    return sp.exp(b)
                if not b.is_Integer or abs(b)>6 or (b<0 and a.free_symbols) or (a.is_number and abs(complex(a.evalf()))>10**8): raise ValueError('power')
                if a.free_symbols and (not a.is_polynomial(X,Y) or sp.Poly(a,X,Y).total_degree()*abs(int(b))>6): raise ValueError('degree')
                return a**b
        raise ValueError('syntax')
    z=visit(tree.body)
    if sp.count_ops(z)>65 or z.has(sp.zoo,sp.nan,sp.oo,-sp.oo): raise ValueError('expression')
    return z

def scalar(s):
    v=expression(s)
    if v.free_symbols or v.is_real is not True: raise ValueError('scalar')
    return v

def poly(s,*variables,degree=6):
    z=expression(s)
    if z.free_symbols-set(variables) or not z.is_polynomial(*variables): raise ValueError('polynomial')
    p=sp.Poly(z,*variables)
    if p.total_degree()>degree or any(c.is_real is not True for c in p.coeffs()): raise ValueError('degree')
    return p

def need(ok):
    if not ok: raise ValueError('domain')
def calculate_math(plan):
    need(set(plan)=={'model','method','givens','output_unit'} and isinstance(plan['givens'],dict))
    m,g,u=plan['method'],plan['givens'],plan['output_unit']
    def schema(*keys,units=('1',)): need(set(g)==set(keys) and u in units)
    def n(k): return num(g[k])
    def c(k,lo=0,hi=100): return count(g[k],lo,hi)
    def ex(k): return expression(g[k])
    if m=='derivative':
        schema('expression','at'); a=ex('expression')
        need(a.free_symbols<={X})
        v=sp.diff(a,X).subs(X,n('at'))
    elif m=='integral':
        schema('expression','lower','upper'); a=ex('expression'); l,h=scalar(g['lower']),scalar(g['upper'])
        need(a.free_symbols<={X} and l<h)
        if a.is_polynomial(X):
            P=sp.Poly(a,X); need(P.degree()<=6); F=P.integrate().as_expr()
        else:
            factor,part=a.as_independent(X,as_Add=False)
            need(part.func==sp.exp and not factor.free_symbols)
            arg=sp.Poly(part.args[0],X); need(arg.degree()==1)
            F=a/arg.nth(1)
        v=F.subs(X,h)-F.subs(X,l)
    elif m in ('trace','determinant','larger_eigenvalue'):
        schema('rows'); rows=g['rows']; need(isinstance(rows,list) and len(rows) in (2,3) and all(isinstance(r,list) and len(r)==len(rows) for r in rows))
        A=sp.Matrix([[num(t) for t in r] for r in rows])
        if m=='trace': v=A.trace()
        elif m=='determinant': v=A.det()
        else:
            need(A.shape==(2,2)); t=A.trace(); d=t*t-4*A.det(); need(d>0); v=(t+sp.sqrt(d))/2
    elif m=='dice_sum':
        schema('sum'); t=c('sum',2,12); v=sp.Rational(sum(a+b==t for a in range(1,7) for b in range(1,7)),36)
    elif m=='die_exactly_one':
        schema('face'); c('face',1,6); v=sp.Rational(2)*sp.Rational(1,6)*sp.Rational(5,6)
    elif m in ('two_red','two_blue'):
        schema('red','blue'); r,b=c('red',0,10000),c('blue',0,10000); need(r+b>=2); k=r if m=='two_red' else b; v=sp.Rational(k*(k-1),(r+b)*(r+b-1))
    elif m in ('population_variance','population_sd','sample_variance'):
        schema('values'); a=g['values']; need(isinstance(a,list) and 2<=len(a)<=40); a=list(map(num,a)); mean=sum(a)/len(a)
        v=sum((x-mean)**2 for x in a)/(len(a)-(m=='sample_variance'))
        if m=='population_sd': v=sp.sqrt(v)
    elif m=='complex_product':
        schema('expression'); need(isinstance(g['expression'],str) and re.fullmatch(r'\([^()]+\)\s*\*?\s*\([^()]+\)',g['expression'])); a=ex('expression'); need(not a.free_symbols); real,imag=sp.expand_complex(a).as_real_imag()
        need(real.is_real is True and imag.is_real is True and real.is_finite is True and imag.is_finite is True)
        real,imag=float(real.evalf()),float(imag.evalf()); need(math.isfinite(real) and math.isfinite(imag) and max(abs(real),abs(imag))<=1e50)
        return {'model':'math_registered','method':m,'unit':u,'complexValue':{'real':real,'imag':imag}}
    elif m in ('complex_magnitude','complex_real'):
        schema('expression'); a=ex('expression'); need(not a.free_symbols)
        v=sp.Abs(a) if m=='complex_magnitude' else sp.expand_complex(a)
    elif m=='point_distance':
        schema('x1','y1','x2','y2'); v=sp.sqrt((n('x1')-n('x2'))**2+(n('y1')-n('y2'))**2)
    elif m in ('perpendicular_slope','point_line_distance'):
        schema(*(['expression','rhs'] if m=='perpendicular_slope' else ['expression','x','y']))
        P=poly(g['expression'],X,Y,degree=1); a,b=P.coeff_monomial(X),P.coeff_monomial(Y); need(a!=0 or b!=0)
        if m=='perpendicular_slope': n('rhs'); need(a!=0); v=b/a
        else: v=abs(a*n('x')+b*n('y')+P.coeff_monomial(1))/sp.sqrt(a*a+b*b)
    elif m in ('ap_sum','ap_term'):
        schema('first','difference','n'); a,d,k=n('first'),n('difference'),c('n',1,10000); last=a+(k-1)*d; v=last if m=='ap_term' else k*(a+last)/2
    elif m=='gp_sum':
        schema('first','ratio','n'); a,r,k=n('first'),n('ratio'),c('n',1,100); need(abs(r)<=100); v=sum(a*r**i for i in range(k))
    elif m=='exponential_ode':
        schema('rate','initial','at'); a=n('rate')*scalar(g['at']); need(abs(float(a))<=50); v=n('initial')*sp.exp(a)
    elif m=='cosine_rule':
        schema('a','b','degrees',units=('1','cm','m')); a,b,t=n('a'),n('b'),n('degrees'); need(a>0 and b>0 and 0<t<180); v=sp.sqrt(a*a+b*b-2*a*b*sp.cos(sp.pi*t/180))
    elif m=='right_leg':
        schema('hypotenuse','leg',units=('cm','m')); h,l=n('hypotenuse'),n('leg'); need(h>l>0); v=sp.sqrt(h*h-l*l)
    elif m in ('combination','permutation'):
        schema('n','k'); a,b=c('n'),c('k'); need(b<=a); v=sp.Integer(math.comb(a,b) if m=='combination' else math.perm(a,b))
    elif m=='log_equation':
        schema('base','expression','power','positive'); b,k=n('base'),n('power'); need(b>0 and b!=1 and abs(k)<=20 and type(g['positive']) is bool)
        P=poly(g['expression'],X,degree=1); need(P.degree()==1); v=(b**k-P.nth(0))/P.nth(1); need(not g['positive'] or v>0)
    elif m=='quadratic_roots':
        schema('expression'); P=poly(g['expression'],X,degree=2); need(P.degree()==2)
        a,b,d=P.nth(2),P.nth(1),P.nth(0); disc=b*b-4*a*d; need(disc>0)
        roots=sorted(float(r.evalf()) for r in ((-b-sp.sqrt(disc))/(2*a),(-b+sp.sqrt(disc))/(2*a)))
        need(all(math.isfinite(r) and abs(r)<=1e50 for r in roots) and roots[0]<roots[1])
        return {'model':'math_registered','method':m,'unit':u,'rootValues':roots}
    elif m in ('positive_root','larger_root'):
        schema('expression'); P=poly(g['expression'],X,degree=2); need(P.degree()==2)
        a,b,d=P.nth(2),P.nth(1),P.nth(0); disc=b*b-4*a*d; need(disc>=0)
        roots={(-b+sp.sqrt(disc))/(2*a),(-b-sp.sqrt(disc))/(2*a)}
        if m=='larger_root': need(len(roots)==2); v=max(roots)
        else:
            pos=[r for r in roots if r>0]; need(len(pos)==1); v=pos[0]
    elif m=='rectangle_max':
        schema('perimeter',units=('cm²','m²')); a=n('perimeter'); need(a>0); v=(a/4)**2
    elif m=='newton_step':
        schema('expression','at'); P=poly(g['expression'],X); a=n('at'); d=P.diff().eval(a); need(d!=0); v=a-P.eval(a)/d
    elif m=='quadratic_min':
        schema('expression'); P=poly(g['expression'],X,degree=2); a,b,d=P.nth(2),P.nth(1),P.nth(0); need(a>0); v=d-b*b/(4*a)
    elif m=='bisection_mid':
        schema('expression','lower','upper'); P=poly(g['expression'],X); l,h=n('lower'),n('upper'); need(l<h and P.eval(l)*P.eval(h)<=0); v=(l+h)/2
    elif m=='linear_system_x':
        schema('left1','right1','left2','right2'); P,Q=poly(g['left1'],X,Y,degree=1),poly(g['left2'],X,Y,degree=1)
        a,b,d,e=P.coeff_monomial(X),P.coeff_monomial(Y),Q.coeff_monomial(X),Q.coeff_monomial(Y); c1=n('right1')-P.coeff_monomial(1); c2=n('right2')-Q.coeff_monomial(1); need(a*e-b*d!=0); v=(c1*e-b*c2)/(a*e-b*d)
    else: raise ValueError('method')
    need(getattr(v,'is_real',False) is True and getattr(v,'is_finite',False) is True)
    value=float(v.evalf()); need(math.isfinite(value) and abs(value)<=1e50)
    return {'model':'math_registered','method':m,'value':value,'unit':u}

def match_complex_choices(result,choices):
    if not isinstance(choices,list) or len(choices)!=4: return {'status':'unparseable-choices'}
    seen=set(); hits=[]; exact=[]
    pattern=re.compile(r'^([+-]?\d+(?:\.\d+)?)([+-])((?:\d+(?:\.\d+)?)?)i$')
    pure=re.compile(r'^([+-]?)([0-9]+(?:\.[0-9]+)?)?i$')
    for c in choices:
        if not isinstance(c,dict) or set(c)!={'letter','text'} or c['letter'] not in ('A','B','C','D') or c['letter'] in seen or not isinstance(c['text'],str): return {'status':'unparseable-choices'}
        seen.add(c['letter']); t=c['text'].strip().replace('−','-').replace(' ','')
        m=pattern.fullmatch(t); q=pure.fullmatch(t)
        if m: a,b=m[1],m[2]+(m[3] or '1')
        elif q: a,b='0',q[1]+(q[2] or '1')
        elif NUMBER.fullmatch(t): a,b=t,'0'
        else:return {'status':'unparseable-choices'}
        try: rr,ii=float(num(a)),float(num(b))
        except (ValueError,TypeError,OverflowError):return {'status':'unparseable-choices'}
        def comparison(target, option, literal):
            tol=1e-11*max(1,abs(target),abs(option));err=abs(target-option); rounding=.5*10**(-len(literal.partition('.')[2])) if '.' in literal else 0
            return err<=tol,err<=tol+rounding
        re1,r1=comparison(result['complexValue']['real'],rr,a); ie1,i1=comparison(result['complexValue']['imag'],ii,b)
        if re1 and ie1:exact.append(c['letter'])
        elif r1 and i1:hits.append(c['letter'])
    hits=exact or hits
    return {'status':'unique-match','letter':hits[0]} if len(hits)==1 else {'status':'ambiguous-choices' if hits else 'no-matching-choice'}

def match_math_choices(result,choices):
    if result.get('method')=='quadratic_roots':
        if not isinstance(choices,list) or len(choices)!=4:return {'status':'unparseable-choices'}
        seen=set(); hits=[]
        for c in choices:
            if not isinstance(c,dict) or set(c)!={'letter','text'} or c['letter'] not in ('A','B','C','D') or c['letter'] in seen or not isinstance(c['text'],str):return {'status':'unparseable-choices'}
            seen.add(c['letter'])
            pair=re.fullmatch(r'\s*([+-]?\d+(?:\.\d+)?)\s*,\s*([+-]?\d+(?:\.\d+)?)\s*',c['text'].replace('−','-'))
            if not pair:return {'status':'unparseable-choices'}
            vals=sorted(pair.groups(),key=lambda n:float(n))
            if all(abs(float(x)-r)<=1e-10*max(1,abs(r)) for x,r in zip(vals,result['rootValues'])):hits.append(c['letter'])
        return {'status':'unique-match','letter':hits[0]} if len(hits)==1 else {'status':'ambiguous-choices' if hits else 'no-matching-choice'}
    if result.get('method')=='complex_product': return match_complex_choices(result,choices)
    if not isinstance(choices,list) or len(choices)!=4: return {'status':'unparseable-choices'}
    hits=[];seen=set(); value=result['value'];unit=result['unit']
    for q in choices:
        if not isinstance(q,dict) or set(q)!={'letter','text'} or q['letter'] not in ('A','B','C','D') or q['letter'] in seen or not isinstance(q['text'],str): return {'status':'unparseable-choices'}
        seen.add(q['letter']); t=q['text'].strip().replace('−','-')
        if unit!='1':
            if not t.endswith(' '+unit): return {'status':'unparseable-choices'}
            t=t[:-len(unit)].strip()
        try:
            if re.fullmatch(r'[+-]?\d{1,3}(?:,\d{3})+(?:\.\d+)?',t): t=t.replace(',','')
            if re.fullmatch(r'[+-]?\d+(?:\.\d+)?',t):
                target=float(num(t)); tol=.5*10**(-len(t.partition('.')[2])) if '.' in t else 0
            elif re.fullmatch(r'[+-]?\d+/\d+',t):
                a,b=t.split('/'); target=float(num(a)/num(b));tol=0
            elif unit=='1' and re.fullmatch(r'[+-]?(?:\d+(?:\.\d+)?)?i',t):
                # Ignore a nonzero imaginary choice; 0i is identical to zero.
                imag=t[:-1]
                if imag in ('','+','-') or num(imag)!=0: continue
                target,tol=0,0
            else: return {'status':'unparseable-choices'}
        except (ValueError,ZeroDivisionError,TypeError,OverflowError): return {'status':'unparseable-choices'}
        if abs(value-target)<=tol+1e-10*max(1,abs(value),abs(target)): hits.append(q['letter'])
    return {'status':'unique-match','letter':hits[0]} if len(hits)==1 else {'status':'no-matching-choice' if not hits else 'ambiguous-choices'}
