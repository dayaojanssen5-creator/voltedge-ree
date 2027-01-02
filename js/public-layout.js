/* Reuse the existing Home cards without cloning or discarding their state.
 * The DOM order on phones prioritizes the exam countdown; desktops use two independent columns.
 */
(() => {
  'use strict';
  const home = document.getElementById('tab-home');
  if (!home || !window.matchMedia) return;
  const order = ['countdown', 'review', 'goal', 'recommended', 'ready', 'weekly'];
  const cards = new Map(order.map(key => [key, home.querySelector(':scope > .ve-' + key)]));
  if ([...cards.values()].some(card => !card)) return;
  const mq = window.matchMedia('(min-width: 900px)');
  let layout = null;
  function apply() {
    if (mq.matches === Boolean(layout)) return;
    const focus = document.activeElement;
    if (mq.matches) {
      layout = document.createElement('div');
      layout.className = 've-home-columns';
      home.prepend(layout);
      const left = document.createElement('div'), right = document.createElement('div');
      left.className = right.className = 've-home-column';
      for (const key of ['review', 'goal', 'recommended', 'weekly']) left.append(cards.get(key));
      for (const key of ['countdown', 'ready']) right.append(cards.get(key));
      layout.append(left, right);
      home.classList.add('ve-compact-columns');
    } else {
      for (const key of [...order].reverse()) home.prepend(cards.get(key));
      layout.remove();
      layout = null;
      home.classList.remove('ve-compact-columns');
    }
    if (focus && focus.isConnected && home.contains(focus) && document.activeElement !== focus) {
      focus.focus({preventScroll: true});
    }
  }
  if (mq.addEventListener) mq.addEventListener('change', apply);
  else mq.addListener?.(apply);
  apply();
})();
