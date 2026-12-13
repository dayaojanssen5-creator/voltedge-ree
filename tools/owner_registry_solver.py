"""Offline Vault bridge. Only reviewed model bindings are accepted."""
import json
from pathlib import Path
from tools.owner_symbolic import solve
REGISTRY=Path(__file__).resolve().parents[1]/'data'/'owner-equation-registry.json'
APPROVED={
 'dc':('single-ohmic-resistor',{'v':'v','i':'i','r':'r','p':'p'}),
 'battery':('constant-current-nominal-voltage',{'current':'current','hours':'hours','charge':'charge','voltage':'voltage','energy':'energy'}),
 'clock':('constant-clock',{'f':'f','period':'period','cycles':'cycles','time':'time'}),
 'solar':('steady-pv-operating-point',{'v':'v','i':'i','p':'p','irradiance':'irradiance','area':'area','eta':'eta'}),
 'hydro':('steady-net-head',{'rho':'rho','g':'g','q':'flow','h':'head','eta':'eta','p':'power'}),
 'breakEven':('constant-unit-economics',{'fixed':'fixed','price':'price','cost':'variable','quantity':'units'}),
 'threePhase':('balanced-rms-lagging-load',{'v':'v','i':'i','s':'s','p':'p','q':'q','pf':'pf'})
}
def solve_registry(entry_id, assumption, given, target):
    entries=json.loads(REGISTRY.read_text(encoding='utf8'))['entries']
    matches=[e for e in entries if e['id']==entry_id]
    if len(matches)!=1: return {'status':'unsupported'}
    entry=matches[0]
    binding=entry.get('solverBinding',{})
    model=binding.get('model')
    if model not in APPROVED: return {'status':'unsupported'}
    required,mapping=APPROVED[model]
    if binding.get('variables')!=mapping or assumption!=required: return {'status':'unsupported'}
    if not isinstance(given,dict) or target not in mapping: return {'status':'invalid-input'}
    normalized={}
    for key,record in given.items():
        if key not in mapping or not isinstance(record,dict) or set(record)!= {'value','unit'} or record['unit']!=entry['variables'].get(key): return {'status':'invalid-unit-or-variable'}
        normalized[mapping[key]]=record['value']
    return solve(model,required,normalized,mapping[target])
