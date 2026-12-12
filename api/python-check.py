from http.server import BaseHTTPRequestHandler
import json, math, re

N = r'(\d+(?:\.\d+)?)'
RULES = [
    ("inductor energy", rf"A {N} H inductor carries {N} A\. Find stored magnetic energy\.", lambda l,i: .5*l*i*i, "J"),
    ("resistor power", rf"A {N} V source supplies a {N} Ω resistor\. Find dissipated power\.", lambda v,r:v*v/r,"W"),
    ("Ohm law", rf"A current of {N} mA flows through a {N} kΩ resistor\. Find voltage\.",lambda i,r:i*r,"V"),
    ("slip",rf"A {N}-pole, {N} Hz induction motor runs at {N} rpm\. Find slip\.",lambda p,f,n:100*(1-n*p/(120*f)),"%"),
    ("resonance",rf"A series RLC circuit has L = {N} H\. Find the capacitance for resonance at {N} Hz\.",lambda l,f:1e6/(4*math.pi**2*f*f*l),"µF"),
    ("impedance current",rf"A series circuit has R = {N} Ω and net reactance = {N} Ω\. Find RMS current with a {N} V RMS supply\.",lambda r,x,v:v/math.hypot(r,x),"A"),
    ("efficiency",rf"A motor receives {N} kW electrical input and delivers {N} kW mechanical output\. Find efficiency\.",lambda i,o:100*o/i,"%"),
    ("star power",rf"A balanced star load has {N} Ω resistance per phase and {N} V line voltage\. Find total real power\.",lambda r,v:v*v/r/1000,"kW"),
    ("rotor frequency",rf"A {N} Hz induction motor operates at {N}% slip\. Find rotor frequency\.",lambda f,s:f*s/100,"Hz"),
    ("current power",rf"A {N} Ω resistor carries {N} A\. Find power\.",lambda r,i:r*i*i,"W"),
    ("megawatt conversion",rf"Convert {N} MW to watts\.",lambda p:p*1e6,"W"),
    ("back EMF",rf"A {N} V DC motor draws {N} A through a {N} Ω armature\. Neglect brush drop\. Find back EMF\.",lambda v,i,r:v-i*r,"V"),
    ("reactive power",rf"A {N} kVA load operates at {N} lagging power factor\. Find reactive power\.",lambda s,p:s*math.sqrt(1-p*p),"kvar"),
    ("per unit",rf"A transformer has {N}% impedance\. Express this in per unit\.",lambda z:z/100,"pu"),
    ("delta star",rf"Three identical {N} Ω resistors form a delta\. Find equivalent star resistance per branch\.",lambda r:r/3,"Ω"),
    ("RC time constant",rf"A {N} µF capacitor charges through {N} kΩ\. Find the RC time constant\.",lambda c,r:c*r,"ms"),
    ("three phase power",rf"A balanced {N} V three-phase load draws {N} A at unity power factor\. Find real power\.",lambda v,i:math.sqrt(3)*v*i/1000,"kW"),
]
def solve(question):
    lines=question.strip().replace("μ","µ").splitlines()
    if len(lines)!=5: return None
    stem=re.sub(r"^\d+[.)]\s*","",lines[0])
    for name,pattern,fn,unit in RULES:
        m=re.fullmatch(pattern,stem)
        if not m: continue
        try: value=fn(*map(float,m.groups()))
        except (ValueError,ZeroDivisionError,OverflowError): return None
        if not math.isfinite(value): return None
        matches=[]
        for letter,line in zip("ABCD",lines[1:]):
            c=re.fullmatch(rf"{letter}\.\s*{N}\s*(\S+)",line.strip())
            if not c: return None
            num,u=c.groups()
            if u!=unit: continue
            decimals=len(num.partition(".")[2])
            if abs(value-float(num))<=.5*10**(-decimals)+1e-10: matches.append(line)
        if len(matches)==1: return {"answer":matches[0],"formula":name,"value":value,"unit":unit}
        return None
    return None

TESTS=[
("A 4 H inductor carries 5 A. Find stored magnetic energy.","20 J|50 J|100 J|10 J","B"),
("A 120 V source supplies a 30 Ω resistor. Find dissipated power.","480 W|360 W|4 W|144 W","A"),
("A current of 250 mA flows through a 2 kΩ resistor. Find voltage.","50 V|500 V|5 V|12.5 V","B"),
("A 4-pole, 60 Hz induction motor runs at 1746 rpm. Find slip.","2%|4%|3%|6%","C"),
("A series RLC circuit has L = 0.2 H. Find the capacitance for resonance at 50 Hz.","25.33 µF|50.66 µF|100 µF|10 µF","B"),
("A series circuit has R = 8 Ω and net reactance = 6 Ω. Find RMS current with a 150 V RMS supply.","10 A|12 A|15 A|18 A","C"),
("A motor receives 20 kW electrical input and delivers 18 kW mechanical output. Find efficiency.","80%|85%|95%|90%","D"),
("A balanced star load has 30 Ω resistance per phase and 300 V line voltage. Find total real power.","3 kW|9 kW|1 kW|6 kW","A"),
("A 50 Hz induction motor operates at 4% slip. Find rotor frequency.","4 Hz|2 Hz|48 Hz|12 Hz","B"),
("A 12 Ω resistor carries 3 A. Find power.","36 W|108 W|4 W|80 W","B"),
("Convert 0.008 MW to watts.","800 W|80 W|8000 W|80000 W","C"),
("A 200 V DC motor draws 10 A through a 0.5 Ω armature. Neglect brush drop. Find back EMF.","195 V|205 V|190 V|200 V","A"),
("A 10 kVA load operates at 0.6 lagging power factor. Find reactive power.","6 kvar|10 kvar|4 kvar|8 kvar","D"),
("A transformer has 6% impedance. Express this in per unit.","0.6 pu|0.06 pu|6 pu|0.006 pu","B"),
("Three identical 15 Ω resistors form a delta. Find equivalent star resistance per branch.","45 Ω|15 Ω|5 Ω|3 Ω","C"),
("A 10 µF capacitor charges through 10 kΩ. Find the RC time constant.","1 s|10 ms|100 ms|1 ms","C"),
("A balanced 400 V three-phase load draws 10 A at unity power factor. Find real power.","4 kW|6.93 kW|12 kW|2.11 kW","B"),
]
class handler(BaseHTTPRequestHandler):
    def do_GET(self):
        results=[]
        for stem,choices,key in TESTS:
            q=stem+"\n"+"\n".join(l+". "+c for l,c in zip("ABCD",choices.split("|")))
            result=solve(q)
            results.append({"formula":result["formula"] if result else None,"answer":result["answer"] if result else None,"passed":bool(result and result["answer"].startswith(key+"."))})
        body=json.dumps({"runtime":"python","passed":sum(r["passed"] for r in results),"total":len(results),"ai_calls":0,"results":results}).encode()
        self.send_response(200)
        self.send_header("Content-Type","application/json")
        self.end_headers()
        self.wfile.write(body)

    def do_POST(self):
        import os, hmac, hashlib
        key=os.environ.get("SUPABASE_SERVICE_ROLE_KEY","").strip()
        expected=hmac.new(key.encode(),b"voltedge-python-preview-v1",hashlib.sha256).hexdigest()
        if not key or not hmac.compare_digest(self.headers.get("X-Scan-Internal",""),expected):
            self.send_error(403)
            return
        try:
            size=int(self.headers.get("Content-Length","0"))
            if not 0<size<=130000: raise ValueError()
            items=json.loads(self.rfile.read(size))
            if not isinstance(items,list) or not 1<=len(items)<=10: raise ValueError()
            results=[]
            for q in items:
                if not isinstance(q,dict) or not isinstance(q.get("question"),str) or len(q["question"])>12000 or q.get("needsImage") is not False: continue
                result=solve(q["question"])
                if result: results.append(dict(result,batchId=q["id"]))
            body=json.dumps({"results":results}).encode()
        except (ValueError,TypeError,KeyError):
            self.send_error(400)
            return
        self.send_response(200)
        self.send_header("Content-Type","application/json")
        self.end_headers()
        self.wfile.write(body)

# Rebuild preview with configured server environment.
