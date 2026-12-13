// Local lexical retrieval; no embedding calls or external database.
export function createVaultIndex(references){
 const stop=new Set('what which where when how much many find calculate determine compute given the an of in to for is are was with at on by from and or has have if its it be value using use following equal total will can per question answer one two three four five six seven eight nine ten eleven twelve first second third'.split(' '));
 const tokens=s=>[...new Set(String(s??'').toLowerCase().normalize('NFKD').replace(/\bpf\b/g,'power factor').replace(/\bstar\b/g,'wye').replace(/\bslg\b/g,'single line ground fault').replace(/\bisc\b/g,'fault current').replace(/\bdefective\b/g,'defective probability').replace(/\bwithout replacement\b/g,'without replacement probability hypergeometric combinations conditional').replace(/\b(?:rotor current frequency|slip frequency)\b/g,'rotor frequency slip').replace(/\b(?:shaft input|hydraulic power)\b/g,'pump hydraulic shaft power').replace(/[^a-z0-9]+/g,' ').split(/\s+/).filter(x=>x.length>=2&&!stop.has(x)&&!/^\d+$/.test(x)))];
 const entries=references.filter(e=>e&&typeof e.title==='string'&&(e.formula||e.note)&&!/PEC|RA\s*7920|code|law|electrical safety|electrical wiring design/i.test(e.topic+' '+e.title)).map(e=>({e,title:new Set(tokens(e.title)),topic:new Set(tokens(e.topic)),body:new Set(tokens([e.formula,e.note,e.condition].join(' ')))}));
 const df=new Map();for(const x of entries){for(const t of new Set([...x.title,...x.topic,...x.body]))df.set(t,(df.get(t)||0)+1);}
 const weight=t=>1+Math.log((entries.length+1)/((df.get(t)||0)+1));
 const cache=new Map();
 return function retrieve(questions,quick=false){
  const budget=quick?3200:4800;
  const lists=questions.slice(0,10).map(question=>{
   const stem=String(question??'').split(/(?:^|\n)\s*A[.)]\s*/i)[0].slice(0,12000);
   const terms=tokens(stem);
   // Topic-specific retrieval hints supplement word overlap; not answer or formula selection.
   const hints=[];
   if(/without replacement|defective components/i.test(stem))hints.push('probability');
   if(/ideal gas|rigid vessel/i.test(stem))hints.push('thermodynamics');
   if(/power factor|\bkvar\b/i.test(stem))hints.push('circuits');
   if(/transformer.*fault|fault.*transformer/i.test(stem))hints.push('power systems','transformers');
   const key=terms.join(' ')+'|'+hints.join('|');
   if(cache.has(key))return cache.get(key);
   const ranked=entries.map(x=>{let score=0, hits=0, strong=0;for(const t of terms){const a=x.title.has(t),b=x.topic.has(t),c=x.body.has(t);if(a||b||c){hits++;if(a||b)strong++;score+=weight(t)*(a?4:b?2:1);}}return {e:x.e,score:score+(x.e.verification==='equation-crosschecked'?1:0)+((hints.includes(String(x.e.topic).toLowerCase())&&hits>0)?12:0),hits,strong};}).filter(x=>x.hits>=2&&x.strong>=1||x.hits>=3).sort((a,b)=>b.score-a.score||a.e.title.localeCompare(b.e.title)).slice(0,4);
   if(cache.size>=64)cache.delete(cache.keys().next().value);cache.set(key,ranked);return ranked;
  });
  let result='';const chosen=new Set();
  // Round robin: every question gets a chance before adding more candidates.
  for(let rank=0;rank<(quick?2:4);rank++)for(let i=0;i<lists.length;i++){
   const hit=lists[i][rank];if(!hit)continue;const e=hit.e;const key=[e.topic,e.title,e.formula,e.note].join('|');if(chosen.has(key))continue;
   const line='- '+e.title+' ['+e.topic+'; '+(e.verification==='equation-crosschecked'?'equation cross-checked':'provisional study reference')+']: '+[e.formula,e.note,e.condition].filter(Boolean).join(' ').replace(/\s+/g,' ').trim().slice(0,650)+'\n';
   if(result.length+line.length>budget)continue;chosen.add(key);result+=line;
  }
  return result;
 };
}
