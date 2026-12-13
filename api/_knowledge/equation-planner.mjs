// Owner-only structured equation planner. Inputs are normalized SI quantities,
// never executable expressions or answer choices. Each model has explicit assumptions.
const eq=(id,vars,derive,residual)=>({id,vars,derive,residual});
const product=(id,z,x,y)=>eq(id,[z,x,y],{[z]:v=>v[x]*v[y],[x]:v=>v[z]/v[y],[y]:v=>v[z]/v[x]},v=>v[z]-v[x]*v[y]);
const models={
 induction:{assumption:'steady-motoring',valid:{f:x=>x>0,p:x=>Number.isInteger(x)&&x>0&&x%2===0,ns:x=>x>0,nr:x=>x>=0,s:x=>x>0&&x<1,pg:x=>x>0,pc:x=>x>0,pm:x=>x>0},equations:[
 eq('synchronous speed',['ns','f','p'],{ns:v=>120*v.f/v.p,f:v=>v.ns*v.p/120,p:v=>120*v.f/v.ns},v=>v.ns-120*v.f/v.p),
 eq('slip',['s','ns','nr'],{s:v=>1-v.nr/v.ns,ns:v=>v.nr/(1-v.s),nr:v=>v.ns*(1-v.s)},v=>v.s-(1-v.nr/v.ns)),
 product('rotor copper loss','pc','pg','s'),
 eq('rotor power balance',['pg','pc','pm'],{pg:v=>v.pc+v.pm,pc:v=>v.pg-v.pm,pm:v=>v.pg-v.pc},v=>v.pg-v.pc-v.pm),
 eq('developed mechanical power',['pm','pg','s'],{pm:v=>v.pg*(1-v.s),pg:v=>v.pm/(1-v.s),s:v=>1-v.pm/v.pg},v=>v.pm-v.pg*(1-v.s))]},
 dc:{assumption:'single-ohmic-resistor',valid:{v:x=>x>0,i:x=>x>0,r:x=>x>0,p:x=>x>0},equations:[product('Ohm law','v','i','r'),product('electrical power','p','v','i'),eq('resistor power',['p','i','r'],{p:v=>v.i**2*v.r,i:v=>Math.sqrt(v.p/v.r),r:v=>v.p/v.i**2},v=>v.p-v.i**2*v.r),eq('voltage squared power',['p','v','r'],{p:v=>v.v**2/v.r,v:v=>Math.sqrt(v.p*v.r),r:v=>v.v**2/v.p},v=>v.p-v.v**2/v.r)]},
 threePhase:{assumption:'balanced-rms-lagging-load',valid:{v:x=>x>0,i:x=>x>0,s:x=>x>0,p:x=>x>0,pf:x=>x>0&&x<=1,q:x=>x>=0},equations:[
 eq('three phase apparent power',['s','v','i'],{s:v=>Math.sqrt(3)*v.v*v.i,v:v=>v.s/(Math.sqrt(3)*v.i),i:v=>v.s/(Math.sqrt(3)*v.v)},v=>v.s-Math.sqrt(3)*v.v*v.i),
 product('real power','p','s','pf'),
 eq('power triangle',['s','p','q'],{s:v=>Math.hypot(v.p,v.q),p:v=>Math.sqrt(v.s**2-v.q**2),q:v=>Math.sqrt(v.s**2-v.p**2)},v=>v.s-Math.hypot(v.p,v.q))]}
};
export function planOwnerEquations({model,assumption,given,target}={}){
 const m=Object.hasOwn(models,model)?models[model]:null;
 if(!m||assumption!==m.assumption||!given||!Object.hasOwn(m.valid,target))return {status:'unsupported'};
 const values=Object.create(null),steps=[];
 const valid=(k,x)=>Object.hasOwn(m.valid,k)&&typeof x==='number'&&Number.isFinite(x)&&m.valid[k](x);
 for(const [k,x] of Object.entries(given)){if(!valid(k,x))return {status:'invalid-input',variable:k};values[k]=x;}
 const has=k=>Object.hasOwn(values,k);
 for(let round=0;round<Object.keys(m.valid).length;round++){
 let changed=false;
 for(const e of m.equations){
 const missing=e.vars.filter(k=>!has(k));
 if(missing.length===0){
 const error=e.residual(values),scale=Math.max(1,...e.vars.map(k=>Math.abs(values[k])));
 if(!Number.isFinite(error)||Math.abs(error)>1e-8*scale)return {status:'inconsistent',equation:e.id};
 }else if(missing.length===1){
 const k=missing[0],x=e.derive[k](values);
 if(!valid(k,x))return {status:'invalid-derived',variable:k,equation:e.id};
 values[k]=x;steps.push({equation:e.id,inputs:e.vars.filter(a=>a!==k),output:k,value:x});changed=true;
 }}
 if(!changed)break;
 }
 if(!has(target))return {status:'insufficient-data',known:Object.keys(values)};
 // Keep only the dependency chain needed for the requested result.
 const needed=new Set([target]),path=[];
 for(const step of [...steps].reverse())if(needed.has(step.output)){path.unshift(step);step.inputs.forEach(k=>needed.add(k));}
 return {status:'solved',value:values[target],target,steps:path,values};
}
