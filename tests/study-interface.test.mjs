import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const src=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('student dashboard retains navigation and all state-bound Home controls',()=>{
  const html=src('index.html'),home=html.slice(html.indexOf('id="tab-home"'),html.indexOf('id="tab-guide"'));
  for(const id of ['home-exercise-cta','ve-home-review-bar','ve-home-review-pct','ve-home-goal-count','ve-home-goal-bar','exam-schedule-select','cd-days','cd-hours','cd-mins','cd-secs','batch-badge','filing-info','ve-home-streak','ve-home-ring-value']){
    assert.equal((home.match(new RegExp('id="'+id+'"','g'))||[]).length,1,id);
  }
  assert.ok(home.indexOf('ve-home-card ve-countdown')<home.indexOf('ve-home-card ve-review'));
  assert.match(html,/href="\/css\/study-interface.css\?v=/);
  assert.match(html,/id="ve-owner-mock-switch" hidden/);
  assert.match(html,/id="ve-labs-formula-tile" hidden disabled/);
  assert.match(html,/id="ve-eng-tile" disabled/);
  const nav=html.match(/<nav\b[\s\S]*?<\/nav>/)[0];
  assert.deepEqual([...nav.matchAll(/data-tab="([^"]+)"/g)].map(m=>m[1]),['home','vault','train','quiz','analytics']);
});
test('Home reflows using the same nodes and restores mobile reading order',()=>{
  const order=['countdown','review','goal','recommended','ready','weekly'];
  const makeNode=name=>({name,children:[],isConnected:true,append(...nodes){for(const n of nodes){if(n.parent)n.parent.children.splice(n.parent.children.indexOf(n),1);n.parent=this;this.children.push(n);}},prepend(n){this.append(n);this.children.unshift(this.children.pop());},remove(){this.parent.children.splice(this.parent.children.indexOf(this),1);},contains(n){return this===n||this.children.some(c=>c.contains(n));}});
  const home=makeNode('home'),cards=Object.fromEntries(order.map(key=>[key,makeNode(key)]));home.append(...Object.values(cards));
  home.querySelector=s=>cards[s.replace(':scope > .ve-','')];
  home.classList={add(){},remove(){}};
  const media={matches:false,addEventListener(_,fn){this.listener=fn;}};
  const document={getElementById:()=>home,createElement:()=>makeNode('layout'),activeElement:null};
  vm.runInNewContext(src('js/public-layout.js'),{document,window:{matchMedia:()=>media}});
  media.matches=true;media.listener();
  assert.deepEqual(home.children[0].children.map(x=>x.name),['review','countdown','goal','ready','recommended','weekly']);
  media.matches=false;media.listener();
  assert.deepEqual(home.children.map(x=>x.name),order);
  for(let i=0;i<order.length;i++)assert.equal(home.children[i],cards[order[i]]);
});
test('selected subject and current page expose accessible state',()=>{
  const app=src('js/app.js');
  assert.match(app,/card\.setAttribute\('aria-pressed', String\(s === selectedGateSubject\)\)/);
  assert.match(app,/if \(current\) btn\.setAttribute\('aria-current', 'page'\)/);
  assert.match(app,/else btn\.removeAttribute\('aria-current'\)/);
  const css=src('css/study-interface.css');
  assert.match(css,/gate-subj-card\[aria-pressed="true"\]/);
});

test('navigation is balanced and follows the study workflow',()=>{const nav=src('index.html').match(/<nav\b[\s\S]*?<\/nav>/)[0];const buttons=[...nav.matchAll(/<button\b[\s\S]*?<\/button>/g)].map(x=>x[0]);assert.equal(buttons.length,5);for(const button of buttons){assert.doesNotMatch(button,/min-w-\[/);assert.match(button,/<svg aria-hidden="true" focusable="false"/);}const css=src('css/study-interface.css');assert.match(css,/grid-template-columns:\s*repeat\(5,minmax\(0,1fr\)\)/);assert.match(css,/flex-direction:\s*column/);});

test('desktop home pairs equally sized columns and stretches both cards in each row',()=>{const css=src('css/study-interface.css');assert.match(css,/ve-home-columns \{ display:grid;width:100%;min-width:0;grid-template-columns:repeat\(2,minmax\(0,1fr\)\);grid-template-areas:"review count" "goal ready" "recommended weekly";gap:12px;align-items:stretch/);});

test('every desktop card explicitly maps to the wrapper grid template, avoiding implicit tracks',()=>{const css=src('css/study-interface.css');for(const [card,area] of [['review','review'],['countdown','count'],['goal','goal'],['ready','ready'],['recommended','recommended'],['weekly','weekly']])assert.ok(css.includes('.ve-home-columns > .ve-'+card+' { grid-area:'+area+'!important; }'),card);});

test('Vault header and cards use compact menu-only spacing without changing access controls',()=>{const html=src('index.html'),css=src('css/study-interface.css');assert.match(html,/ve-vault-page-heading[\s\S]*?id="ve-vault-hub-heading"[\s\S]*?PRC EE Code of Ethics[\s\S]*?<\/details><\/div><\/div>/);assert.match(css,/ve-vault-page-heading \{ display:flex!important;align-items:center/);assert.match(css,/#tab-vault:has\(#ve-vault-back:not\(\.hidden\)\) > \.ve-vault-page-heading \{ display:none!important/);assert.match(css,/ve-hub-grid > button:not\(\[hidden\]\) \{ min-height:54px!important/);assert.match(html,/id="ve-labs-formula-tile" hidden disabled/);assert.match(html,/id="ve-eng-tile" disabled/);});

test('Vault topic and calculator guide entries use the same neutral surface and labels',()=>{const css=src('css/study-interface.css');assert.match(css,/#ve-vault-exam-topics strong,\s*#main-app-shell #tab-vault #ve-hub-caltech > summary \{ color:var\(--ve-study-text\)/);assert.match(css,/#ve-hub-caltech \{ border-color:var\(--ve-study-line\);background:var\(--ve-study-panel\)/);assert.match(css,/#ve-eng-tile:not\(:disabled\) #ve-eng-access \{ color:var\(--ve-study-muted\)/);});
test('site-wide palette covers navigation, home, Vault, Train, Quiz, Analytics and account controls',()=>{
 const css=src('css/study-interface.css'),html=src('index.html'),analytics=src('js/analytics-panel.js');
 for(const name of ['gold','blue','mint','cyan','rose','violet'])assert.match(css,new RegExp('--ve-feature-'+name+':'));
 for(const tab of ['home','vault','train','quiz','analytics'])assert.match(css,new RegExp('data-tab="'+tab+'"'));
 assert.match(css,/\.vet-tile \.vet-icon \{\s*color:var\(--ve-study-muted\)/);
 assert.match(html,/ve-review-content"><h2 class="ve-feature-heading"><span class="ve-feature-icon"/);
 assert.match(html,/id="gate-subj-ESAS"[\s\S]*?data-ve-accent="blue"/);
 assert.match(html,/id="ve-vault-exam-topics"[\s\S]*?data-ve-accent="gold"/);
 assert.match(html,/id="ve-analytics-account-title"><span class="ve-feature-icon"/);
 assert.match(analytics,/titleNode\('summary',names\[mode\]\+' History'\)/);
 assert.match(css,/nav \.nav-btn\.active svg,[^\n]*data-ve-intro-highlight[^\n]*color:var\(--ve-study-accent\)/);
 assert.match(css,/--vea-mint:var\(--ve-feature-mint\);--vea-blue:var\(--ve-feature-blue\)/);
});

test('mobile exam countdown is the first card in the markup and grid',()=>{assert.match(src('css/study-interface.css'),/grid-template-areas: "count" "review" "goal"/);const html=src('index.html');assert.ok(html.indexOf('<div class="ve-home-card ve-countdown">')<html.indexOf('<div class="ve-home-card ve-review">'));});

test('plain subject and question type cards use the same amber selected state',()=>{
 const css=src('css/study-interface.css');
 assert.match(css,/gate-subj-card\[aria-pressed="true"\] \{\s*border-color: var\(--ve-study-accent\) !important;\s*background: #35301f/);
 assert.match(css,/ve-regular-modes > button \{\s*background:#0e1b2c;border-color:var\(--ve-study-line\);color:var\(--ve-study-text\)/);
 assert.match(css,/ve-regular-modes > button\[aria-pressed="true"\] \{\s*background:#35301f;border-color:var\(--ve-study-accent\);color:var\(--ve-study-accent\)/);
 assert.match(css,/\[aria-pressed="true"\] \.ve-feature-icon,[\s\S]*?color:var\(--ve-study-accent\);background:#51401e/);
});
test('Train totals use white text and chevrons follow expanded state',()=>{
 const css=src('css/study-interface.css');
 assert.match(css,/vet-overview \.vet-stat strong\{color:var\(--ve-study-text\)\}/);
 assert.doesNotMatch(css,/vet-stat:nth-child/);
 assert.match(css,/vet-missed-toggle::after,[\s\S]*?transform:rotate\(45deg\)/);
 assert.match(css,/vet-missed-toggle\[aria-expanded="true"\]::after,[\s\S]*?transform:rotate\(225deg\)/);
});
