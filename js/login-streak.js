/* Login streaks are personal display preferences, not authorization or quiz scores. */
(function(){
 'use strict';
 const DAY=86400000, KEY='ve_login_streak_v2';
 function read(value){
   if(!value||!Number.isSafeInteger(value.count)||value.count<0||
      !Number.isSafeInteger(value.anchor)||value.anchor<=0||typeof value.broken!=='boolean')return null;
   return {count:value.count,anchor:value.anchor,broken:value.count===0&&value.broken};
 }
 function next(state,now){
   state=read(state);
   if(!state)return {count:0,anchor:now,broken:false};
   const elapsed=now-state.anchor;
   if(elapsed<DAY)return state;
   if(state.count>0&&elapsed>=2*DAY)return {count:0,anchor:now,broken:true};
   return {count:state.count+1,anchor:now,broken:false};
 }
 function migrate(profile,auth,now,today,dayDifference){
   const count=Math.max(0,Math.floor(Number(profile?.streak)||0));
   const date=profile?.lastStreakAwardDate||'';
   // A legacy date contains no time. Preserve an established recent streak,
   // but start its next 24h window now instead of guessing an award timestamp.
   const created=Date.parse(auth?.created_at||'');
   if(count===1&&Number.isFinite(created)&&now-created<DAY)return next(null,now);
   if(count>0&&/^\d{4}-\d{2}-\d{2}$/.test(date)){
     const gap=dayDifference(date,today);
     if(gap>=2)return {count:0,anchor:now,broken:true};
     if(gap>=0&&gap<=1)return {count,anchor:now,broken:false};
   }
   return next(null,now);
 }
 function equal(a,b){return !!a&&!!b&&a.count===b.count&&a.anchor===b.anchor&&a.broken===b.broken;}
 globalThis.veLoginStreak={DAY,KEY,read,next,migrate,equal};
})();
