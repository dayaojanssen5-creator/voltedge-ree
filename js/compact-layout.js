/* Responsive Home composition. Move existing nodes (never clone or recreate them).
 * Mobile retains original reading order. Desktop uses independent-height columns.
 */
(() => {
  'use strict';
  const home=document.getElementById('tab-home');
  if(!home || !window.matchMedia)return;
  const order=['review','goal','recommended','ready','weekly','announcements'];
  const cards=new Map(order.map(key=>[key,home.querySelector(':scope > .ve-'+key)]));
  const count=home.querySelector(':scope > .ve-countdown');
  if(!count || [...cards.values()].some(card=>!card))return;
  const mq=window.matchMedia('(min-width: 900px)');
  let layout=null;
  function apply(){
    if(mq.matches===Boolean(layout))return;
    const focus=document.activeElement;
    if(mq.matches){
      layout=document.createElement('div');layout.className='ve-home-columns';
      const left=document.createElement('div'),right=document.createElement('div');
      left.className=right.className='ve-home-column';
      for(const key of ['review','recommended','weekly'])left.append(cards.get(key));
      for(const key of ['goal','ready','announcements'])right.append(cards.get(key));
      layout.append(left,right);count.after(layout);home.classList.add('ve-compact-columns');
    }else{
      let anchor=count;
      for(const key of order){const card=cards.get(key);anchor.after(card);anchor=card;}
      layout.remove();layout=null;home.classList.remove('ve-compact-columns');
    }
    // Reparenting can blur a focused control in some engines.
    if(focus && focus.isConnected && home.contains(focus) && document.activeElement!==focus){
      focus.focus({preventScroll:true});
    }
  }
  mq.addEventListener?.('change',apply);
  if(!mq.addEventListener)mq.addListener?.(apply);
  apply();
})();
