/* Small, deterministic Vault illustrations. No AI, network, drill scores or saved attempts. */
(function(root){
'use strict';
const rad=Math.PI/180,g=9.81;
const f=(label,value,min,max,step=1)=>({label,value,min,max,step});
const models={
 "ohm's law and basic dc power":{name:'Ohm’s law',fields:[f('Voltage (V)',24,0,1000,.1),f('Resistance (Ω)',6,.1,100000,.1)],calculate:([v,r])=>({values:[v/r,v*v/r],labels:['Current (A)','Power (W)']}),note:'Ideal DC source and one ohmic resistor.'},
 'series and parallel resistance':{name:'Series and parallel resistance',fields:[f('R₁ (Ω)',6,.1,10000,.1),f('R₂ (Ω)',3,.1,10000,.1)],calculate:([a,b])=>({values:[a+b,a*b/(a+b)],labels:['Series (Ω)','Parallel (Ω)']}),note:'Compare the same two positive resistances in both connections.'},
 'voltage divider (unloaded)':{name:'Voltage divider',fields:[f('Supply (V)',30,0,1000,.1),f('R₁ (Ω)',2,.1,10000,.1),f('R₂ (Ω)',8,.1,10000,.1)],calculate:([v,a,b])=>({values:[v*a/(a+b),v*b/(a+b)],labels:['Upper drop (V)','Output V₂ (V)']}),note:'No external load is connected. Output is across R₂.'},
 'current divider (two parallel resistors)':{name:'Current divider',fields:[f('Total current (A)',9,0,100,.1),f('R₁ (Ω)',3,.1,10000,.1),f('R₂ (Ω)',6,.1,10000,.1)],calculate:([i,a,b])=>({values:[i*b/(a+b),i*a/(a+b)],labels:['Branch I₁ (A)','Branch I₂ (A)']}),note:'The two branch currents sum to the source current.'},
 "kirchhoff's current and voltage laws":{name:'Kirchhoff’s current law',fields:[f('Incoming I₁ (A)',8,0,100,.1),f('Incoming I₂ (A)',2,0,100,.1),f('Outgoing I₃ (A)',3,0,100,.1)],calculate:([a,b,c])=>({values:[a+b-c],labels:['I₄, outgoing (A)']}),note:'A negative I₄ means its actual direction is into the junction.'},
 'right triangle and fundamental trigonometric identities':{name:'Right triangle',fields:[f('Adjacent (m)',3,.1,100,.1),f('Opposite (m)',4,.1,100,.1)],calculate:([a,b])=>({values:[Math.hypot(a,b),Math.atan2(b,a)/rad,b/Math.hypot(a,b),a/Math.hypot(a,b),b/a],labels:['Hypotenuse (m)','Angle θ (°)','sin θ','cos θ','tan θ']}),note:'The marked angle is measured from the adjacent side.'},
 'projectile motion (range & max height)':{name:'Projectile motion',fields:[f('Launch speed (m/s)',20,1,100,.1),f('Launch angle (°)',30,1,89,1)],calculate:([v,a])=>({values:[v*v*Math.sin(2*a*rad)/g,(v*Math.sin(a*rad))**2/(2*g),2*v*Math.sin(a*rad)/g],labels:['Range (m)','Maximum height (m)','Flight time (s)']}),note:'Equal launch and landing elevations; no drag; g = 9.81 m/s².'}
};
function getModel(title){const key=String(title).toLowerCase();return Object.hasOwn(models,key)?models[key]:null;}
function evaluate(title,values){const model=getModel(title);if(!model||!Array.isArray(values)||values.length!==model.fields.length||values.some((v,i)=>!Number.isFinite(v)||v<model.fields[i].min||v>model.fields[i].max))return null;return model.calculate(values);}
const fmt=n=>Number(n.toPrecision(5)).toString();
function renderGraphic(svg,title,x,result){
 svg.replaceChildren();
 const make=(tag,attrs,content)=>{const e=document.createElementNS('http://www.w3.org/2000/svg',tag);Object.entries(attrs).forEach(([k,v])=>e.setAttribute(k,String(v)));if(content!==undefined)e.textContent=content;svg.append(e);return e;};
 const line=(x1,y1,x2,y2,color='#a9cde8',dash)=>make('line',{x1,y1,x2,y2,stroke:color,'stroke-width':2,...(dash?{'stroke-dasharray':'4 4'}:{})});
 const path=(d,color='#a9cde8')=>make('path',{d,stroke:color,'stroke-width':2,fill:'none','stroke-linejoin':'round','stroke-linecap':'round'});
 const txt=(a,b,t,color='#dbe8f5',anchor='middle')=>make('text',{x:a,y:b,fill:color,'font-size':12,'text-anchor':anchor},t);
 const resistor=(a,b,horizontal=false)=>{make('rect',{x:a-(horizontal?19:9),y:b-(horizontal?9:19),width:horizontal?38:18,height:horizontal?18:38,rx:2,stroke:'#ffce68','stroke-width':2,fill:'#122b40'});};
 const dot=(a,b)=>make('circle',{cx:a,cy:b,r:3,fill:'#7ce4b9'});
 const arrow=(a,b,c,d)=>{line(a,b,c,d,'#7ce4b9');const t=Math.atan2(d-b,c-a),z=7;path('M'+(c-z*Math.cos(t-.5))+' '+(d-z*Math.sin(t-.5))+'L'+c+' '+d+'L'+(c-z*Math.cos(t+.5))+' '+(d-z*Math.sin(t+.5)),'#7ce4b9');};
 const val=(n,unit)=>fmt(n)+' '+unit;
 const key=String(title).toLowerCase(),r=result.values;
 if(key.startsWith("ohm's")){
  path('M62 68V28H235V66M235 104V145H62V98');line(44,68,80,68);line(50,78,74,78);line(62,78,62,98);resistor(235,85);arrow(99,43,181,43);txt(140,62,'I = '+val(r[0],'A'),'#7ce4b9');txt(12,119,val(x[0],'V'),'#dbe8f5','start');txt(247,90,val(x[1],'Ω'),'#ffce68','start');txt(160,169,'P = '+val(r[1],'W'));
 }else if(key.startsWith('series and parallel')){
  txt(80,22,'Series');line(12,58,46,58);resistor(65,58,true);line(84,58,98,58);resistor(117,58,true);line(136,58,150,58);txt(65,84,val(x[0],'Ω'));txt(117,103,val(x[1],'Ω'));txt(81,151,val(r[0],'Ω'),'#7ce4b9');
  line(160,20,160,160,'#35516b',true);txt(240,22,'Parallel');path('M181 40H300M181 120H300M211 40V61M211 99V120M270 40V61M270 99V120');resistor(211,80);resistor(270,80);dot(211,40);dot(270,40);txt(211,56,val(x[0],'Ω'));txt(270,56,val(x[1],'Ω'));txt(240,151,val(r[1],'Ω'),'#7ce4b9');
 }else if(key.startsWith('voltage divider')){
  path('M50 72V25H218V40M218 78V99M218 137V154H50V103');line(33,72,67,72);line(39,82,61,82);line(50,82,50,103);resistor(218,59);resistor(218,118);line(218,89,300,89);line(218,154,300,154);dot(218,89);dot(218,154);txt(50,116,val(x[0],'V'));txt(199,64,val(x[1],'Ω'),'#ffce68','end');txt(199,123,val(x[2],'Ω'),'#ffce68','end');txt(260,110,'V₂');txt(260,130,val(r[1],'V'),'#7ce4b9');
 }else if(key.startsWith('current divider')){
  path('M40 38H287M40 148H287M110 38V73M110 111V148M237 38V73M237 111V148');resistor(110,92);resistor(237,92);dot(110,38);dot(237,38);arrow(40,25,110,25);txt(175,27,'I = '+val(x[0],'A'));arrow(89,51,89,72);arrow(216,51,216,72);txt(110,64,val(r[0],'A'),'#7ce4b9','start');txt(237,64,val(r[1],'A'),'#7ce4b9','start');txt(110,133,val(x[1],'Ω'));txt(237,133,val(x[2],'Ω'));
 }else if(key.startsWith('kirchhoff')){
  arrow(34,88,151,88);arrow(160,24,160,80);arrow(168,88,288,88);if(r[0]>=0)arrow(160,96,160,153);else arrow(160,153,160,96);dot(160,88);txt(87,76,val(x[0],'A'));txt(169,42,val(x[1],'A'),'#dbe8f5','start');txt(237,76,val(x[2],'A'));txt(172,135,val(Math.abs(r[0]),'A'),'#7ce4b9','start');
 }else if(key.startsWith('right triangle')){
  const a=x[0],b=x[1],scale=Math.min(210/a,110/b),ox=45,oy=151,xx=ox+a*scale,yy=oy-b*scale;path('M'+ox+' '+oy+'H'+xx+'V'+yy+'Z');const right=Math.min(12,(xx-ox)/3,(oy-yy)/3);path('M'+(xx-right)+' '+oy+'v-'+right+'h'+right);txt((ox+xx)/2,169,val(a,'m'));txt(316,18,'Opp: '+val(b,'m'),'#ffce68','end');txt(316,34,'Hyp: '+val(r[0],'m'),'#7ce4b9','end');if(xx-ox>20)txt(ox+6,141,'θ','white','start');
 }else if(key.startsWith('projectile')){
  const range=r[0],height=r[1],scale=Math.min(248/range,112/height),ox=32,oy=145,dx=range*scale,hy=height*scale;
  line(ox,oy,300,oy);line(ox,oy,ox,18);let d='M'+ox+' '+oy;for(let i=1;i<=48;i++){const t=i/48;d+='L'+(ox+dx*t)+' '+(oy-4*hy*t*(1-t));}path(d,'#7ce4b9');line(ox+dx/2,oy,ox+dx/2,oy-hy,'#ffce68',true);dot(ox+dx/2,oy-hy);txt(160,17,'Height: '+val(height,'m'),'#ffce68');txt(160,168,'Range: '+val(range,'m'));
 }
}
function attach(item,card){
 const model=getModel(item?.title);if(!model||item.type!=='FORMULA')return false;
 const d=document.createElement('details');d.className='ve-illustration ve-ohm-demo';const title=document.createElement('summary');title.textContent='Interactive diagram · '+model.name;d.append(title);
 const note=document.createElement('p');note.className='ve-illustration-note';note.textContent=model.note;d.append(note);
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 320 180');svg.setAttribute('role','img');svg.setAttribute('aria-label',model.name+' annotated diagram');svg.classList.add('ve-illustration-graphic');d.append(svg);
 const fields=document.createElement('div');fields.className='ve-ohm-fields';const inputs=model.fields.map(field=>{const label=document.createElement('label');label.textContent=field.label;const i=document.createElement('input');i.type='number';i.min=field.min;i.max=field.max;i.step='any';i.value=field.value;label.append(i);fields.append(label);return i;});
 const result=document.createElement('p');result.className='ve-illustration-results';result.setAttribute('aria-live','polite');
 const paint=()=>{const x=inputs.map(i=>i.valueAsNumber),r=evaluate(item.title,x);if(!r){svg.replaceChildren();result.textContent='Enter values within the allowed ranges.';return;}
  // Keep the familiar Ohm's-law wording for existing study links and tests.
  result.textContent=String(item.title).toLowerCase().startsWith("ohm's")?'Current = '+fmt(r.values[0])+' A · Power = '+fmt(r.values[1])+' W':r.labels.map((v,i)=>v+': '+fmt(r.values[i])).join(' · ');renderGraphic(svg,item.title,x,r);
 };
 for(const i of inputs)i.addEventListener('input',paint);
 const reset=document.createElement('button');reset.type='button';reset.className='ve-illustration-reset';reset.textContent='Reset values';reset.addEventListener('click',()=>{inputs.forEach((i,n)=>{i.value=model.fields[n].value;});paint();});
 d.append(fields,result,reset);paint();
 const guide=card.querySelector('.ve-handbook-visual'),staticDiagram=guide?.querySelector(':scope > .ve-handbook-section-body > svg.ve-study-diagram');
 // Preserve the original guide text; replace only the redundant static diagram.
 if(staticDiagram){d.open=false;staticDiagram.replaceWith(d);}else if(guide){(guide.querySelector('.ve-handbook-section-body')||guide).append(d);}else card.append(d);return true;
}
const api={getModel,evaluate,attach,titles:Object.keys(models)};
if(typeof module==='object'&&module.exports)module.exports=api;else root.veVaultIllustrations=api;
})(globalThis);
