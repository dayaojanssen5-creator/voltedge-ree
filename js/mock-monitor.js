(function(){
let seq=0;
const allowed=()=>!!currentAuthUser?.id&&(veAccountRole==='owner'||!!globalThis.veDesignDemo);
const nodes=()=>Array.from(document.querySelectorAll('[data-ve-mock-monitor]'));
const pct=v=>v==null?'—':Number(v).toFixed(1)+'%';
function set(n,k,v){const x=n.querySelector('[data-mock="'+k+'"]');if(x)x.textContent=v;}
function item(parent,text){const p=document.createElement('p');p.className='text-xs text-slate-300 border-t border-[#1E3A5F] py-2';p.textContent=text;parent.append(p);}
window.veResetMockMonitor=()=>{seq++;for(const n of nodes()){n.hidden=true;n.querySelectorAll('[data-mock]').forEach(x=>x.textContent='—');}};
window.veRefreshMockMonitor=async()=>{
 if(!allowed()){window.veResetMockMonitor();return;}
 const token=++seq,uid=currentAuthUser.id;
 for(const n of nodes()){n.hidden=false;set(n,'status','Refreshing…');}
 try{
 const {data,error}=globalThis.veDesignDemo?{data:{latest:null,average:null,highest:null,completed:0,subjects:[],history:[]},error:null}:await supabaseClient.rpc('ve_board_pilot_stats');
 if(token!==seq||!allowed()||uid!==currentAuthUser.id)return;
 if(error||!data)throw Error('Unavailable');
 for(const n of nodes()){
 set(n,'latest',pct(data.latest));set(n,'average',pct(data.average));set(n,'highest',pct(data.highest));set(n,'completed',String(data.completed??0));
 set(n,'status',data.completed?'Completed exams only · Separate from readiness':'No completed exams yet.');
 let progress='No active exam';
 if(data.active){let saved={};try{saved=JSON.parse(localStorage.getItem('ve-board-pilot:'+uid+':'+data.active.id)||'{}')||{};}catch{}const count=Object.values(saved).filter(v=>Number.isInteger(v)&&v>=0&&v<=3).length;progress='Active exam · '+Math.min(count,Number(data.active.total))+' / '+data.active.total+' answered on this browser';}
 set(n,'active',progress);
 const subjects=n.querySelector('[data-mock="subjects"]');if(subjects){subjects.replaceChildren();for(const s of data.subjects||[])item(subjects,s.subject+' · '+s.correct+' / '+s.total+' · '+pct(100*s.correct/s.total));if(!subjects.childElementCount)item(subjects,'No completed subject results.');}
 const history=n.querySelector('[data-mock="history"]');if(history){history.replaceChildren();for(const h of data.history||[])item(history,new Date(h.completed_at).toLocaleString('en-PH',{timeZone:'Asia/Manila'})+' · '+h.score+'/'+h.total+' · '+pct(h.pct)+' · '+h.elapsed_minutes+' min elapsed');if(!history.childElementCount)item(history,'No completed exams.');}
 }
 }catch{if(token===seq&&allowed())for(const n of nodes()){n.querySelectorAll('[data-mock]').forEach(x=>x.textContent='—');set(n,'status','Could not load exam monitoring. Retry using Refresh.');}}
};
})();