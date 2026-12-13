import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const source=readFileSync(new URL('../js/app.js',import.meta.url),'utf8');
const c=vm.createContext({});
for(const label of ['OCR INTEGRITY','PLAN CHECK'])
 vm.runInContext(source.slice(source.indexOf('// OWNER '+label+' START'),source.indexOf('// OWNER '+label+' END')),c);
const dict=x=>JSON.parse(JSON.stringify(x));
const q1='1. Find the capacitor rating.\nA. 21.00 kvar\nB. 33.00 kvar\nC. 54.00 kvar\nD. 73.22 kvar';
assert.deepEqual(dict(c.veOcrDifference(q1,q1.replace('73.22','75.00'))),{state:'disagree',stemChanged:false,choices:['D']});
assert.equal(c.veOcrDifference(q1,q1.replace('Find','Estimate')).stemChanged,true);
assert.equal(c.veOcrDifference(q1,q1.replace('73.22','33.00')).state,'duplicate-choices');
assert.equal(c.veOcrDifference(q1,q1.replace('D.','')).state,'choice-layout');
assert.equal(c.veOcrDifference(q1,'').state,'unavailable');
const pump='16. Use Q = 0.040 m³/s, ρ = 1,000 kg/m³, and g = 9.81 m/s².\nA. 9.81 kW\nB. 7.85 kW\nC. 12.26 kW\nD. 15.70 kW';
const compact=pump.replace('m³/s','m3/s').replace('kg/m³','kg/m3').replace('m/s²','m/s2');
assert.equal(c.veOcrDifference(pump,compact).state,'agree');
for(const changed of [pump.replace('m³/s','m?/s'),pump.replace('m³/s','m/s'),pump.replace('m³/s','m2/s'),pump.replace('m/s²','m/s3')])
 assert.equal(c.veOcrDifference(pump,changed).state,'disagree',changed);
const item={coordinatorKind:'numerical',answer:'D. 3',calculationPlan:{unit:''}};
const evalResult=(result)=>c.veApplyPythonPlanResult(item,result);
const ok={arithmetic_checked:true,unique:true,value:3,answer:'D. 3'};
assert.deepEqual(dict(evalResult({arithmetic_checked:false,reason:'unprinted-given'}).pythonDiagnostic),{stage:'python-plan',reason:'unprinted-given'});
assert.equal(evalResult({...ok,unique:false,answer:null}).pythonDiagnostic.stage,'choice-match');
assert.equal(evalResult({...ok,answer:'A. 8'}).pythonDiagnostic.stage,'ai-python-disagreement');
const f=evalResult({...ok,fallback_method:'symmetric-eigenvalue',initial_plan_reason:'unprinted-given'});
assert.deepEqual(dict(f.pythonDiagnostic),{stage:'arithmetic-agrees',fallback:'symmetric eigenvalue',originalReason:'unprinted-given'});
assert.equal(f.reviewRequired,true);
assert.ok(!('calculationPlan' in f));
assert.ok(!('reason' in evalResult({arithmetic_checked:false,reason:'raw private text'}).pythonDiagnostic));
console.log('17 Scan error-trace assertions passed');
