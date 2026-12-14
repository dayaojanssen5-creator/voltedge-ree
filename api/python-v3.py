"""V3 structured calculator. AI supplies a registered model and quantities, never code."""
import math, json, os, hmac, hashlib, re, time
from http.server import BaseHTTPRequestHandler

UNITS = {'J':('energy',1),'eV':('energy',1.602176634e-19),
 'm/s':('speed',1),'cm/s':('speed',.01),'km/h':('speed',1/3.6),
 'V':('voltage',1),'mV':('voltage',.001),'kV':('voltage',1000),
 'A':('current',1),'mA':('current',.001),'µA':('current',1e-6),
 'Ω':('resistance',1),'kΩ':('resistance',1000),'MΩ':('resistance',1e6),
 'W':('power',1),'kW':('power',1000),'MW':('power',1e6),
 'Hz':('frequency',1),'kHz':('frequency',1000),'rpm':('rpm',1),
 '%':('fraction',.01),'pu':('fraction',1),'1':('fraction',1)}
ALIASES={'cm/sec':'cm/s','m/sec':'m/s','ohm':'Ω','ohms':'Ω','V rms':'V','Vrms':'V','Volts':'V','volts':'V','amperes':'A','percent':'%','Ωs':'Ω'}

def unit(u):
    if not isinstance(u,str): raise ValueError('unit required')
    u=u.strip().replace('μ','µ')
    return UNITS[ALIASES.get(u,u)]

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
 'ohm_voltage':({'current':'current','resistance':'resistance'},'voltage',lambda g:g['current']*g['resistance']),
 'ohm_current':({'voltage':'voltage','resistance':'resistance'},'current',lambda g:g['voltage']/g['resistance']),
 'resistor_power_voltage':({'voltage':'voltage','resistance':'resistance'},'power',lambda g:g['voltage']**2/g['resistance']),
 'resistor_power_current':({'current':'current','resistance':'resistance'},'power',lambda g:g['current']**2*g['resistance']),
}

def calculate(plan):
    if not isinstance(plan,dict) or set(plan)!={'model','givens','output_unit'}: raise ValueError('plan schema')
    if plan['model'] not in MODELS: raise ValueError('unsupported model')
    fields,dim,fn=MODELS[plan['model']]
    givens=plan['givens']
    if not isinstance(givens,dict) or set(givens)!=set(fields): raise ValueError('missing or unexpected quantity')
    g={k:quantity(givens[k],d) for k,d in fields.items()}
    d,scale=unit(plan['output_unit'])
    if d!=dim: raise ValueError('target dimension mismatch')
    result=fn(g)/scale
    if not math.isfinite(result): raise ValueError('nonfinite result')
    return {'model':plan['model'],'value':result,'unit':plan['output_unit']}

SUPER=str.maketrans('⁰¹²³⁴⁵⁶⁷⁸⁹⁻⁺','0123456789-+')
NUM=re.compile(r'^\s*([+-]?(?:\d+(?:\.\d*)?|\.\d+))(?:\s*(?:[eE]|[x×*]\s*10\s*\^?)\s*([+-]?\d+))?\s*(.*?)\s*$')

def match_choices(result,choices):
    if not isinstance(choices,list) or len(choices)!=4: return {'status':'unparseable-choices'}
    dim,scale=unit(result['unit']); value=result['value']*scale
    hits=[]; seen=set()
    for c in choices:
        if not isinstance(c,dict) or set(c)!={'letter','text'} or c['letter'] not in 'ABCD' or len(c['letter'])!=1 or c['letter'] in seen or not isinstance(c['text'],str): return {'status':'unparseable-choices'}
        seen.add(c['letter'])
        m=NUM.fullmatch(c['text'].replace('−','-').translate(SUPER))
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

class handler(BaseHTTPRequestHandler):
    def do_POST(self):
        secret=os.environ.get('V3_PYTHON_SECRET','')
        try:
            size=int(self.headers.get('Content-Length','0'))
            if not 0<size<=64000: raise ValueError('size')
            raw=self.rfile.read(size)
            stamp=self.headers.get('X-V3-Time','')
            sig=self.headers.get('X-V3-Signature','')
            if not secret or not stamp.isdigit() or abs(time.time()-int(stamp))>60 or not hmac.compare_digest(sig,hmac.new(secret.encode(),stamp.encode()+b'.'+raw,hashlib.sha256).hexdigest()):
                self.send_error(403); return
            items=json.loads(raw)
            if not isinstance(items,list) or not 1<=len(items)<=10: raise ValueError('batch')
            results=[]; seen=set()
            for item in items:
                if not isinstance(item,dict) or not isinstance(item.get('id'),str) or not 1<=len(item['id'])<=100 or item['id'] in seen: raise ValueError('id')
                seen.add(item['id'])
                try:
                    r=calculate(item['plan']); r.update(match_choices(r,item.get('choices'))); results.append({'id':item['id'],**r})
                except (ValueError,KeyError,TypeError,OverflowError,ZeroDivisionError): results.append({'id':item['id'],'status':'unsupported-or-invalid'})
            body=json.dumps({'results':results},allow_nan=False).encode()
        except (ValueError,TypeError,OverflowError): self.send_error(400); return
        self.send_response(200); self.send_header('Content-Type','application/json'); self.end_headers(); self.wfile.write(body)
