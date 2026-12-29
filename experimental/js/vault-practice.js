(function(){
 let generation=0;
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 globalThis.veResetVaultPractice=()=>{generation++;document.querySelectorAll('[data-ve-practice-panel]').forEach(p=>{p.hidden=true;p.replaceChildren();});};
 globalThis.veVaultPracticeHtml=item=>{
 if(item.phase1StudyReview==='official-code-hold'||!veCanUsePractice()||item.type!=='FORMULA'||!['EE','ESAS','MATH'].includes(item.cat)||!item.topic)return '';
 const group=globalThis.veKnowledgeIndex?.byId(veHandbookKey(item))?.group||item.topic;
 const linked=globalThis.veTrainBank?.methodsForEntry(veHandbookKey(item))?.length;const primary=linked?'<button type="button" data-ve-practice-action="train" class="rounded-lg bg-sky-700 px-3 py-2 text-sm font-bold text-white">Train this formula</button>':'<button type="button" data-ve-practice-action="start" class="rounded-lg bg-sky-700 px-3 py-2 text-sm font-bold text-white">Practice Sample</button>';
 return '<div data-ve-practice-root data-entry-key="'+esc(veHandbookKey(item))+'" data-subject="'+esc(item.cat)+'" data-topic="'+esc(item.topic)+'" data-group="'+esc(group)+'" data-title="'+esc(item.title)+'" class="ve-vault-practice-actions mt-3 space-y-2"><div class="flex flex-wrap gap-2"><button type="button" data-ve-practice-action="sample" class="rounded-lg border border-slate-600 px-3 py-2 text-sm text-slate-200">Worked example</button>'+primary+'</div><div data-ve-practice-panel hidden class="rounded-xl border border-slate-700 p-3 space-y-3"></div></div>';
 };
 async function request(body,expectedUid){
 const {data}=await supabaseClient.auth.getSession();
 const token=data?.session?.access_token;if(!token||!expectedUid||data.session.user?.id!==expectedUid||currentAuthUser?.id!==expectedUid)throw Error('Sign in again');
 const r=await fetch('/api/experimental?operation=vault-practice',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(15000)});
 const v=await r.json();if(!r.ok)throw Error(v?.error||'Practice unavailable');return v;
 }
 function add(p,tag,t,cls){const e=document.createElement(tag);e.textContent=t??'';if(cls)e.className=cls;p.append(e);return e;}
 function typeset(e){
 if(/\\\(|\\\[|\$\$/.test(e.textContent)&&typeof typesetMath==='function')typesetMath(e);
 return e;
 }
 function readable(x){
 if(typeof x==='string'||typeof x==='number')return String(x);
 if(Array.isArray(x))return x.map(readable).filter(Boolean).join('\n');
 if(!x||typeof x!=='object')return '';
 const body=readable(x.value??x.text??x.step??x.content??x.expression??x.formula??x.solution??x.keys??x.sequence??Object.entries(x).filter(([k])=>k!=='label').map(([,v])=>v));
 const label=typeof x.label==='string'?x.label.trim():'';
 return body&&label?label+': '+body:body||label;
 }
 // The shared helper returns only generated safe MathML, never original markup.
 function studyFormula(p,text,cls){
 const render=globalThis.veStudyMathHtml;
 if(typeof render!=='function'||!globalThis.MathMLElement)return null;
 const source=String(text??'').trim();
 let html='',row=null,suffix='';
 try{
   const finance=globalThis.veStudyFinanceStep?.(source);
   if(finance?.expression&&typeof finance.result==='string'){
     const block=add(p,'div','','ve-study-formula '+cls);
     add(block,'span','Substitution','ve-study-label');
     if(finance.intro)add(block,'div',finance.intro,'ve-study-copy');
     add(block,'div','').innerHTML=finance.expression;
     add(block,'div',finance.result,'ve-study-answer');
     return block;
   }
   const sub=globalThis.veStudySubstitution?.(source);
   if(sub?.expression&&typeof sub.result==='string'){
     const block=add(p,'div','','ve-study-formula '+cls);
     add(block,'span',sub.label,'ve-study-label');
     add(block,'div','').innerHTML=sub.expression;
     add(block,'div',sub.relation+' '+sub.result,'ve-study-answer');
     return block;
   }
   html=render(source);
   if(!html){
     row=source.match(/^(Formula|Derivation|Substitute|Substitution|Calculation|Verification|Final answer|Therefore)\s*([:,])\s*(.+)$/i);
     if(!row)return null;
     html=render(row[3]);
     if(!html&&row[3].endsWith('.')){html=render(row[3].slice(0,-1));suffix=html?'.':'';}
   }
 }catch{return null;}
 if(!html)return null;
 const e=add(p,'div','','ve-study-formula '+cls);
 if(row){add(e,'span',row[1]+row[2]+' ','ve-study-label');const b=add(e,'span','');b.innerHTML=html;if(suffix)add(e,'span',suffix);}else e.innerHTML=html;
 return e;
 }
 function studyRows(p,text,cls){
 const s=String(text??'');
 const whole=studyFormula(p,s,cls);if(whole)return whole;
 const parts=s.split(/(\$\$[\s\S]*?\$\$|\\\[[\s\S]*?\\\]|\\\([\s\S]*?\\\)|\$[^$\n]+\$)/g);
 const rows=[''];parts.forEach((part,i)=>{if(i%2){rows[rows.length-1]+=part;return;}const a=part.split(/\r?\n/);rows[rows.length-1]+=a.shift();rows.push(...a);});
 if(rows.length<2||!globalThis.veStudyMathHtml)return equationRows(p,s,cls);
 const block=add(p,'div','','ve-study-copy '+cls);let recognized=false;
 for(const row of rows){if(studyFormula(block,row,cls)){recognized=true;}else if(row.trim())equationRows(block,row,cls);}
 if(!recognized){block.remove();return equationRows(p,s,cls);}
 return block;
 }
 // Format only short, unambiguous equality chains; prose, TeX and calculator input stay literal.
 function equationRows(p,text,cls){
 const s=String(text??''),parts=s.trim().split(/([=≈])/);
 if(parts.length<5||parts.length>11||s.length>180||!/^[\p{L}][\p{L}\p{N}_₀-₉′]{0,8}$/u.test(parts[0]?.trim()??'')||
    !parts.every((part,i)=>i%2||(/^[\p{L}\p{N}₀-₉⁻⁺²³()\[\]+−×·÷*/√π.,%°Ωµμ\$ \-]+$/u.test(part.trim())&&part.trim()))||
    !parts.slice(2).filter((_,i)=>i%2===0).every(part=>/\d/.test(part)&&!/[ ]+\p{L}{3,}/u.test(part))){
 return typeset(add(p,'p',s,cls+' whitespace-pre-wrap [overflow-wrap:anywhere]'));
 }
 const block=add(p,'div','','space-y-1 '+cls);block.dataset.veEquationRows='';
 const lhs=parts[0].trim();
 for(let i=1;i<parts.length;i+=2){
 const row=add(block,'div','','min-w-0 [overflow-wrap:anywhere]');
 if(i===1&&/^[RC][ps]$/.test(lhs)){add(row,'span',lhs[0]);add(row,'sub',lhs[1]);}
 else if(i===1)add(row,'span',lhs);
 add(row,'span',(i===1?' ':'')+parts[i]+' '+parts[i+1].trim());
 }
 return block;
 }
 const ns='http://www.w3.org/1998/Math/MathML';
 // A deliberately small TeX subset, rendered into DOM nodes (no HTML injection).
 // Explicitly authored expressions only; unsupported or malformed syntax fails closed.
 function nativeStep(text){
 const m=text.match(/^\$\$([\s\S]+)\$\$$|^\\\(([\s\S]+)\\\)$|^\\\[([\s\S]+)\\\]$/);
 if(!m||!globalThis.MathMLElement)return null;
 const input=m[1]??m[2]??m[3];if(input.length>700)return null;let i=0;
 const glyph={alpha:'α',beta:'β',gamma:'γ',Gamma:'Γ',delta:'δ',Delta:'Δ',rho:'ρ',eta:'η',Omega:'Ω',omega:'ω',pi:'π',mu:'μ',epsilon:'ε',varepsilon:'ε',lambda:'λ',sigma:'σ',phi:'φ',Phi:'Φ',theta:'θ',tau:'τ',zeta:'ζ',times:'×',approx:'≈',cdot:'·',pm:'±',neq:'≠',leq:'≤',geq:'≥',propto:'∝',partial:'∂',nabla:'∇',int:'∫',infty:'∞',angle:'∠',circ:'°',cap:'∩',prime:'′'};
 const operators=new Set(['times','approx','cdot','pm','neq','leq','geq','propto','partial','nabla','int','angle','circ','cap','prime']);
 const functions=new Set(['sin','cos','tan','ln','log','exp','cosh','det','Re']);
 const node=(name,txt)=>{const e=document.createElementNS(ns,name);if(txt!==undefined)e.textContent=txt;return e;};
 const spaces=()=>{while(/\s/.test(input[i]??''))i++;};
 function group(depth=0){
 if(depth>18)throw Error();
 const out=node('mrow');
 while(i<input.length&&input[i]!=='}'){
 spaces();if(i===input.length||input[i]==='}')break;
 let a=atom(depth+1,true);if(!a)continue;
 let sub=null,sup=null;
 while(input[i]==='_'||input[i]==='^'){
 const isSub=input[i++]==='_',x=atom(depth+1);
 if(!x||(isSub?sub:sup))throw Error();
 if(isSub)sub=x;else sup=x;
 }
 if(sub||sup){const scripted=node(sub&&sup?'msubsup':sub?'msub':'msup');scripted.append(a);if(sub)scripted.append(sub);if(sup)scripted.append(sup);a=scripted;}
 out.append(a);
 }
 return out;
 }
 function atom(depth,wide=false){
 if(depth>18)throw Error();
 spaces();const c=input[i++];
 if(c===undefined)throw Error();
 if(c==='{'){const a=group(depth+1);if(input[i++]!=='}'||!a.children.length)throw Error();return a;}
 if(c==='\\'){
 if(input[i]===' '||input[i]===','){i++;const e=node('mspace');e.setAttribute('width','0.167em');return e;}
 const cmd=input.slice(i).match(/^[a-zA-Z]+/)?.[0];if(!cmd)throw Error();i+=cmd.length;
 if(cmd==='left'||cmd==='right')return null;
 if(cmd==='quad'){const e=node('mspace');e.setAttribute('width','1em');return e;}
 if(cmd==='frac'||cmd==='sqrt'||cmd==='mathrm'){
 const a=atom(depth+1);if(!a)throw Error();if(cmd==='mathrm'){a.setAttribute('mathvariant','normal');return a;}
 const el=node(cmd==='frac'?'mfrac':'msqrt');el.append(a);
 if(cmd==='frac'){const b=atom(depth+1);if(!b)throw Error();el.append(b);}
 return el;
 }
 if(functions.has(cmd))return node('mo',cmd);
 if(Object.hasOwn(glyph,cmd))return node(operators.has(cmd)?'mo':'mi',glyph[cmd]);
 throw Error();
 }
 if(/^[\p{L}]$/u.test(c))return node('mi',c);
 if(/\d/.test(c)){const tail=wide?(input.slice(i).match(/^\d*(?:\.\d+)?/)?.[0]??''):'';i+=tail.length;return node('mn',c+tail);}
 if(/[+×−.,=()\[\]/|−−<>!∠°≈±∝·′″∫∇∂∞≥≤≠%:'-]/.test(c))return node('mo',c);
 throw Error();
 }
 try{const math=node('math'),row=group();if(i!==input.length||!row.children.length)return null;math.setAttribute('display','inline');math.append(row);return math;}catch{return null;}
 }
 // Reviewed spans carry an exact substring and an authored formula. The stored
 // original value is always the fallback, including on unsupported browsers.
 function reviewedSpans(p,row,cls){
 const entries=row.mathSpans,source=row.value;
 if(!Array.isArray(entries)||!entries.length||entries.length>12||typeof source!=='string')return null;
 let at=0;const parts=[];
 for(const span of entries){
 if(typeof span?.source!=='string'||!span.source||typeof span?.tex!=='string')return null;
 const start=source.indexOf(span.source,at);if(start<at)return null;
 const math=nativeStep('\\('+span.tex+'\\)');if(!math)return null;
 math.setAttribute('aria-label',span.source);parts.push({text:source.slice(at,start),math});at=start+span.source.length;
 }
 const box=add(p,'p','','ve-worked-notation whitespace-pre-wrap [overflow-wrap:anywhere] '+cls);
 for(const part of parts){if(part.text)add(box,'span',part.text);box.append(part.math);}
 if(at<source.length)add(box,'span',source.slice(at));return box;
 }
 // Only format explicit scripts and simple numeric fractions in mixed study prose.
 // Never guess grouping or rewrite the stored expression. Unrecognized text remains literal.
 const superGlyphs='⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻⁼⁽⁾', subGlyphs='₀₁₂₃₄₅₆₇₈₉₊₋₌₍₎', scriptValues='0123456789+-=()';
 function workedNotation(p,text,cls){
 const source=String(text??'');
 if(/\\\(|\\\[|\$/.test(source))return null;
 const tokens=/(?<![\p{L}\p{N}_.\/÷^√⁰-⁹])\d+(?:\.\d+)?\/\d+(?:\.\d+)?(?![\p{L}\p{N}_\/÷^⁰-⁹(]|\.\d)|[⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻⁼⁽⁾]+|[₀₁₂₃₄₅₆₇₈₉₊₋₌₍₎]+|(?<![\p{L}\p{N}_][\p{L}])(?<=[\p{L}])_[A-Za-z0-9]{1,3}(?![\p{L}\p{N}_])/gu;
 const matches=[...source.matchAll(tokens)].filter(m=>{
   if(!m[0].includes('/'))return true;
   // Do not format one piece of a chain or a fraction with an implicit multiplier/denominator exponent.
   const before=source.slice(0,m.index),after=source.slice(m.index+m[0].length);
   return !/[\/÷]\s*$/.test(before)&&!/^\s*[\/÷^⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻(]/.test(after)&&!/[Ee][+−-]$/.test(before);
 });
 if(!matches.length)return null;
 const box=add(p,'p','','ve-worked-notation whitespace-pre-wrap [overflow-wrap:anywhere] '+cls);
 let at=0;
 for(const m of matches){
   if(m.index>at)add(box,'span',source.slice(at,m.index));
   const raw=m[0];
   if(raw.includes('/')&&globalThis.MathMLElement){
     const node=(t,v)=>{const e=document.createElementNS(ns,t);if(v!==undefined)e.textContent=v;return e;};
     const math=node('math'), frac=node('mfrac'), [a,b]=raw.split('/');
     math.setAttribute('aria-label',raw);math.setAttribute('display','inline');
     frac.append(node('mn',a),node('mn',b));math.append(frac);box.append(math);
   }else if(raw[0]==='_'){
     // Preserve multi-part identifiers (for example k_p k_d written as k_pk_d).
     if(/_\w+_$/.test(source.slice(0,m.index)))add(box,'span',raw);
     else add(box,'sub',raw.slice(1));
   }else if(superGlyphs.includes(raw[0])||subGlyphs.includes(raw[0])){
     const up=superGlyphs.includes(raw[0]),glyphs=up?superGlyphs:subGlyphs;
     add(box,up?'sup':'sub',[...raw].map(g=>scriptValues[glyphs.indexOf(g)]).join(''));
   }else add(box,'span',raw);
   at=m.index+raw.length;
 }
 if(at<source.length)add(box,'span',source.slice(at));
 return box;
 }
 function workedExample(p,v){
 const rows=v.workedSteps;
 if(/^Classroom arithmetic only/i.test(String(v.phase2ReviewScope??'')))add(p,'p','Classroom calculation only. Official code requirements and equipment selection are not verified.','mb-2 text-xs font-semibold text-amber-300');
 // Render the entire vetted worked solution, or use the complete original summary. Never show a partial derivation.
 if(Array.isArray(rows)&&rows.length>0&&rows.length<=10&&rows.every(r=>typeof r?.label==='string'&&r.label.trim()&&typeof r.value==='string'&&r.value.trim())){
 const converted=rows.map(r=>/^\s*(?:\$\$|\\\(|\\\[)/.test(r.value)?nativeStep(r.value.trim()):r.value);
 if(converted.every(Boolean)){
 const list=add(p,'dl','','mt-3 space-y-3 text-sm text-slate-200');list.dataset.veWorkedSteps='';
 rows.forEach((r,i)=>{
 const row=add(list,'div','','border-l-2 border-slate-700 pl-3');
 add(row,'dt',r.label,'font-bold text-xs text-slate-300');
 const val=add(row,'dd','','mt-1 min-w-0 whitespace-pre-wrap [overflow-wrap:anywhere]'+(r.label==='Final answer'?' text-emerald-200 font-semibold':''));
 if(typeof converted[i]==='string'){
 if(!reviewedSpans(val,r,'text-sm')&&!studyFormula(val,converted[i],'text-sm')&&!workedNotation(val,converted[i],'text-sm'))studyRows(val,converted[i],'text-sm');
 }else{
 val.classList.add('overflow-x-auto','ve-study-formula');
 val.append(converted[i]);
 }
 });
 return;
 }
 }
 studyRows(p,v.solution,'mt-3 text-sm text-slate-200');
 }
 function practiceExplanation(p,x){
 const style='text-sm text-slate-200';
 if(typeof x==='string'){studyRows(p,x,style);return;}
 for(const key of ['solution','formula','steps','calTech']){
 const value=readable(x?.[key]);if(!value)continue;
 if(key==='formula'&&readable(x?.solution).split(/\r?\n/).some(row=>row.trim()===value.trim()))continue;
 if(key==='calTech'){add(p,'p',value,style+' whitespace-pre-wrap [overflow-wrap:anywhere]');continue;}
 studyRows(p,value,style);
 }
 }
 function btn(p,t,fn){const b=add(p,'button',t,'rounded-lg border border-slate-600 px-3 py-2 text-sm text-slate-100');b.type='button';b.onclick=fn;return b;}
 async function open(trigger,action){
 const root=trigger.closest('[data-ve-practice-root]'),p=root?.querySelector('[data-ve-practice-panel]');if(!p||!veCanUsePractice())return;
 document.querySelectorAll('[data-ve-practice-panel]').forEach(other=>{if(other!==p){other.hidden=true;other.replaceChildren();}});
 const g=++generation,uid=currentAuthUser?.id;const alive=()=>g===generation&&p.isConnected&&uid===currentAuthUser?.id&&veCanUsePractice();
 const args={subject:root.dataset.subject,topic:root.dataset.topic,title:root.dataset.title};
 function header(){p.replaceChildren();btn(p,'‹ Back to topic',()=>{generation++;p.hidden=true;p.replaceChildren();if(trigger?.isConnected)trigger.focus({preventScroll:true});});}
 function error(e){if(!alive())return;header();add(p,'p',e.message,'text-sm text-amber-300');btn(p,'Retry',()=>open(trigger,action));}
 function render(v){
 if(!alive())return;header();
 if(action==='sample'){if(!v){add(p,'p','Worked example is awaiting approval.','text-sm text-slate-300');return;}typeset(add(p,'p',v.question,'text-sm text-slate-100 whitespace-pre-wrap'));const d=add(p,'details','');add(d,'summary','Show worked solution','text-sm font-bold text-emerald-300 cursor-pointer');d.addEventListener('toggle',()=>{if(d.open&&!d.querySelector('[data-ve-worked-content]')){const c=add(d,'div','');c.dataset.veWorkedContent='';workedExample(c,v);}});return;}
 if(!v?.attempt){add(p,'p',v?.reason||'No active practice.','text-sm text-slate-300');return;}
 typeset(add(p,'p',v.question,'text-sm font-semibold text-slate-100 whitespace-pre-wrap'));const locked=Number.isInteger(v.selected);
 v.choices.forEach((choice,i)=>{const b=btn(p,String.fromCharCode(65+i)+'. '+choice,async()=>{p.querySelectorAll('button').forEach(x=>x.disabled=true);try{render(await request({action:'answer',attempt:v.attempt,choice:i},uid));}catch(e){error(e);}});b.classList.add('block','w-full','text-left');typeset(b);b.disabled=locked;if(locked&&i===v.correctIndex)b.classList.add('border-emerald-500');if(locked&&i===v.selected&&i!==v.correctIndex)b.classList.add('border-red-500');});
 if(locked){add(p,'p',v.selected===v.correctIndex?'Correct':'Review the correct answer','text-sm font-bold text-emerald-300');practiceExplanation(p,v.explanation);btn(p,'Next practice',()=>open(trigger,'start'));}
 }
 p.hidden=false;header();add(p,'p','Loading practice…','text-sm text-slate-300');
 try{
 const canonical=root.dataset.group;
 // Match the authoritative learning-order group first; only retry the legacy
 // label when the server explicitly reports no approved calculation practice.
 const chosen=action==='start'&&canonical?canonical:args.topic;
 let result=await request({action,...args,topic:chosen},uid);
 if(action==='start'&&alive()&&chosen!==args.topic&&!result?.attempt&&result?.reason==='No approved calculation practice is available for this topic.'){
   result=await request({action,...args},uid);
 }
 render(result);
 }catch(e){error(e);}
 }
 document.addEventListener('click',e=>{const b=e.target.closest?.('[data-ve-practice-action]');if(!b)return;if(b.dataset.vePracticeAction==='train'){const host=b.closest('[data-ve-practice-root]');const user=getActiveUser();const item=veVaultData.find(x=>veHandbookKey(x)===host?.dataset.entryKey&&x.type==='FORMULA'&&!veLabsFormulaItems.has(x)&&x.phase1StudyReview!=='official-code-hold');if(user&&item&&veCanUsePractice()){const origin=veCaptureVaultTrainOrigin(item);if(!origin)return;globalThis.vePendingTrainTarget={uid:user.id,subject:item.cat,mode:'setup',entry:veHandbookKey(item),origin};switchTab('train');globalThis.veTrainApplyTarget?.();}return;}open(b,b.dataset.vePracticeAction);});
})();