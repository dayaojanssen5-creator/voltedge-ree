'use strict';
const veRoleCanScan=function canScan(role,uid){return !!uid&&role==="owner";};
function veCanScan(){return veRoleCanScan(veAccountRole,currentAuthUser?.id);}
function veScanAccessUI(){const allowed=veCanScan();const nav=document.querySelector('[data-tab="guide"]');if(nav){nav.hidden=!allowed;nav.classList.toggle('hidden',!allowed);}const section=document.getElementById('tab-guide');if(!allowed&&section&&!section.classList.contains('hidden')){section.classList.add('hidden');if(currentAuthUser?.id)document.getElementById('tab-home')?.classList.remove('hidden');}}
