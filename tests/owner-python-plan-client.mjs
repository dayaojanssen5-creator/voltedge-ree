import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const s=readFileSync(new URL('../js/app.js',import.meta.url),'utf8');
const a=s.indexOf('// OWNER PLAN CHECK START'),b=s.indexOf('// OWNER PLAN CHECK END');assert.ok(a>=0&&b>a);const ctx=vm.createContext({});vm.runInContext(s.slice(a,b),ctx);
const fn=ctx.veApplyPythonPlanResult,x={answer:'C. 8/15',coordinatorKind:'numerical',calculationPlan:{unit:''}},r={answer:'C. 8/15',arithmetic_checked:true,value:8/15,unique:true,unit:''};
const checks=[fn(x,r).pythonAgrees===true,fn(x,{...r,answer:'A. 7/15'}).pythonAgrees===false,fn(x,null).reviewRequired===true,fn({...x,calculationChecked:true},null).reviewRequired===undefined,!('calculationPlan'in fn(x,r)),fn(x,{...r,unique:false}).reviewRequired===true];assert.ok(checks.every(Boolean));console.log('6/6 client plan checks passed');
