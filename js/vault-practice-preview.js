/* Vault practice preview UI. Loaded as a classic script before app.js. */
(function(){
    // Owner-only, non-production practice preview. Answers never arrive in the start payload.
    let vePracticePreviewState=null;
    let vePracticePreviewGeneration=0;
    function veClosePracticePreview(){
      vePracticePreviewGeneration++;
      const state=vePracticePreviewState;
      vePracticePreviewState=null;
      if(state?.dialog){state.controller?.abort();try{window.MathJax?.typesetClear?.([state.dialog]);}catch{}try{state.dialog.close();}catch{}state.dialog.remove();}
      if(state?.returnTrigger?.isConnected && currentAuthUser?.id===state.uid){state.returnTrigger.focus({preventScroll:true});window.scrollTo({top:state.returnScroll,left:state.returnScrollX,behavior:'instant'});}
    }
    async function vePracticePreviewRequest(state,action,extra={}){
      if(!veCanUsePrivateFormulas()||currentAuthUser?.id!==state.uid||!supabaseClient)throw Error('Owner access required.');
      const {data,error}=await supabaseClient.auth.getSession();
      const token=data?.session?.access_token;
      if(error||!token||state!==vePracticePreviewState||state.uid!==currentAuthUser?.id||!veCanUsePrivateFormulas())throw Error('Owner session unavailable.');
      const controller=new AbortController();state.controller?.abort();state.controller=controller;
      const timer=setTimeout(()=>controller.abort(),20000);
      let response,result;
      try{
        response=await fetch('/api/vault-practice',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},cache:'no-store',signal:controller.signal,body:JSON.stringify({cat:state.cat,title:state.title,action,...extra})});
        result=await response.json();
      }catch(e){if(controller.signal.aborted)throw Error('Request interrupted or timed out. Please retry.');throw Error('Could not load practice. Check your connection and retry.');}
      finally{clearTimeout(timer);if(state.controller===controller)state.controller=null;}
      if(state!==vePracticePreviewState||state.uid!==currentAuthUser?.id||!veCanUsePrivateFormulas())throw Error('Preview closed.');
      if(!response.ok)throw Error(result.error||'Practice preview unavailable.');
      return result;
    }
    function vePracticePreviewElement(tag,text,style){
      const el=document.createElement(tag);
      if(text!==undefined)el.textContent=String(text);
      if(style)Object.assign(el.style,style);
      return el;
    }
    function vePracticeQuestionNotation(el,value){
      // Display plain-text exponents without altering the question, currency, or units.
      const source=String(value??'');
      const explicitMath=/(\$\$[\s\S]*?\$\$|\\\[[\s\S]*?\\\]|\\\([\s\S]*?\\\))/g;
      const pieces=source.split(explicitMath);
      const powers=/\^(\{[^{}\r\n<>\\^]+\}|\([^()\r\n<>\\^]+\)|[+\-−]?(?:\d+(?:\.\d+)?|\.\d+|[A-Za-z]))/g;
      for(let i=0;i<pieces.length;i++){
        const part=pieces[i];
        if(i%2){el.append(document.createTextNode(part));continue;}
        const plain=document.createElement('span');plain.className='no-theory-clean tex2jax_ignore';el.append(plain);
        let last=0;
        for(const match of part.matchAll(powers)){
          plain.append(document.createTextNode(part.slice(last,match.index)));
          const exp=match[1];const sup=document.createElement('sup');sup.className='ve-written-exponent';sup.textContent=/^[{(]/.test(exp)?exp.slice(1,-1):exp;plain.append(sup);
          last=match.index+match[0].length;
        }
        plain.append(document.createTextNode(part.slice(last)));
      }
    }
    function vePracticePreviewButton(text,callback){
      const b=vePracticePreviewElement('button',text,{display:'block',width:'100%',padding:'12px',textAlign:'left',font:'inherit',fontWeight:'600',border:'1px solid #365171',borderRadius:'10px',background:'#182e4b',color:'#f3f6fc',overflowWrap:'anywhere',cursor:'pointer',minHeight:'44px'});
      b.type='button';b.addEventListener('click',callback);return b;
    }
    async function veOpenVaultPracticePreview(cat,title,trigger=document.activeElement){
      if(!veCanUsePrivateFormulas()||!['EE','ESAS','MATH'].includes(cat))return;
      veClosePracticePreview();
      const dialog=vePracticePreviewElement('dialog',undefined,{position:'fixed',inset:'0',margin:'auto',width:'min(94vw, 720px)',maxHeight:'90dvh',overflow:'auto',padding:'clamp(12px,3vw,24px)',border:'1px solid #365171',borderRadius:'16px',background:'#0b1b31',color:'#e7eef9',boxSizing:'border-box',lineHeight:'1.55',fontSize:'16px',zIndex:'9999'});
      dialog.setAttribute('aria-label','Owner Vault practice preview');dialog.className='ve-vault-practice-dialog';
      const head=vePracticePreviewElement('div',undefined,{display:'flex',justifyContent:'space-between',alignItems:'center',gap:'12px'});head.className='ve-practice-header';
      const heading=vePracticePreviewElement('h2','Smart Guides · Practice',{fontSize:'20px',fontWeight:'700',margin:'0'});
      const backLabel=trigger?.closest('#ve-smart-guide-library')?'← Back to Smart Guides':'← Back to formula';
      const close=vePracticePreviewButton(backLabel,veClosePracticePreview);close.style.width='auto';close.className='ve-practice-back';head.append(heading,close);
      const info=vePracticePreviewElement('p','Owner preview · Not a quiz attempt.',{fontSize:'14px',color:'#a7bbd5',margin:'8px 0'});
      const body=vePracticePreviewElement('div','Loading questions…',{display:'grid',gap:'12px'});
      body.setAttribute('aria-live','polite');
      dialog.append(head,info,body);document.body.append(dialog);
      const state={uid:currentAuthUser.id,cat,title,dialog,body,questions:[],index:0,answers:new Map(),busy:false,generation:vePracticePreviewGeneration,backLabel,returnTrigger:trigger,returnScroll:window.scrollY,returnScrollX:window.scrollX};
      vePracticePreviewState=state;
      dialog.addEventListener('cancel',e=>{e.preventDefault();veClosePracticePreview();});
      try{dialog.showModal();}catch{veClosePracticePreview();return;}
      const load=async()=>{
        if(state!==vePracticePreviewState||state.busy)return;
        state.busy=true;body.textContent='Loading questions…';
        try{const result=await vePracticePreviewRequest(state,'start');if(!Array.isArray(result.questions)||![3,5].includes(result.questions.length))throw Error('Unexpected question count.');
          state.questions=result.questions;state.busy=false;veRenderVaultPracticePreview(state);
        }catch(e){if(state===vePracticePreviewState){state.busy=false;body.replaceChildren(vePracticePreviewElement('p',e.message),vePracticePreviewButton('Retry loading questions',load));}}
      };
      await load();
    }
    function veRenderVaultPracticePreview(state){
      if(state!==vePracticePreviewState||!veCanUsePrivateFormulas()||state.uid!==currentAuthUser?.id){veClosePracticePreview();return;}
      const q=state.questions[state.index];if(!q)return;
      const answer=state.answers.get(q.id);
      const body=state.body;try{window.MathJax?.typesetClear?.([body]);}catch{}body.replaceChildren();
      const topic=vePracticePreviewElement('div',state.title,{fontSize:'14px',color:'#a7bbd5',overflowWrap:'anywhere'});topic.className='ve-practice-topic-label';
      const counter=vePracticePreviewElement('div','Question '+(state.index+1)+' of '+state.questions.length);counter.className='ve-practice-counter';
      const prompt=vePracticePreviewElement('p');prompt.className='ve-practice-question';vePracticeQuestionNotation(prompt,String(q.question).replace(/^\s*(?:Question\s+\d+\s*[:.)-]\s*|\d+[.)]\s+)/i,''));
      const questionMeta=vePracticePreviewElement('div');questionMeta.className='ve-practice-question-meta';questionMeta.append(topic,counter);body.append(questionMeta,prompt);
      const choices=vePracticePreviewElement('div',undefined,{display:'grid',gap:'8px'});
      const message=vePracticePreviewElement('div','',{fontSize:'14px',color:'#fcd68a'});
      for(const c of q.choices){
        const b=vePracticePreviewButton('',async()=>{
          if(state.busy||state.answers.has(q.id))return;
          state.busy=true;for(const button of choices.querySelectorAll('button'))button.disabled=true;
          message.textContent='Checking answer…';
          try{const a=await vePracticePreviewRequest(state,'answer',{id:q.id,choice:c.key});if(a.id!==q.id||a.selectedChoice!==c.key)throw Error('Unexpected response. Try again.');
            state.answers.set(q.id,a);state.busy=false;veRenderVaultPracticePreview(state);
          }catch(e){if(state===vePracticePreviewState){state.busy=false;message.textContent=e.message;for(const button of choices.querySelectorAll('button'))button.disabled=false;}}
        });
        b.className='ve-practice-choice';
        const letter=vePracticePreviewElement('span',c.key+'.');letter.className='ve-practice-letter';
        const value=vePracticePreviewElement('span');value.className='ve-practice-choice-value';vePracticeQuestionNotation(value,c.text);
        b.append(letter,value);
        if(answer){b.disabled=true;b.style.cursor='default';b.setAttribute('aria-pressed',String(answer.selectedChoice===c.key));if(c.key===answer.correctChoice){b.style.background='#124936';b.style.borderColor='#43c999';value.append(vePracticePreviewElement('small','Correct answer'));}else if(c.key===answer.selectedChoice){b.style.background='#542c36';b.style.borderColor='#f28b96';value.append(vePracticePreviewElement('small','Your answer'));}}
        choices.append(b);
      }
      body.append(choices,message);
      if(answer){
        const panel=vePracticePreviewElement('section',undefined,{display:'grid',gap:'10px',padding:'12px',background:'#112744',borderRadius:'12px',border:'1px solid #365171'});panel.className='ve-practice-solution';
        const status=vePracticePreviewElement('strong',answer.correct?'Correct!':'Incorrect · Correct answer: '+answer.correctChoice,{color:answer.correct?'#8deac2':'#ffb4b9'});
        panel.append(status);
        function add(label,value){
          if(!value)return;
          const box=vePracticePreviewElement('div',undefined,{overflowWrap:'anywhere',minWidth:'0'});
          const content=vePracticePreviewElement('div',undefined,{whiteSpace:'pre-wrap'});content.textContent=String(value);
          if(['Formula used','Step-by-step solution','Final answer'].includes(label)){content.className='ve-practice-math';content.innerHTML=veVaultMathTextHtml(value);}
          box.append(vePracticePreviewElement('strong',label,{fontSize:'14px',color:'#9bc8ff',display:'block',marginBottom:'3px'}),content);panel.append(box);
        }
        add('How to approach',answer.howToApproach);
        add('Formula used',answer.formula);
        const definitions=globalThis.VE_FORMULA_SYMBOLS?.[state.title];
        if(Array.isArray(definitions)&&definitions.length){const glossary=vePracticePreviewElement('details');glossary.className='ve-vault-symbols';const summary=vePracticePreviewElement('summary','Topic symbols and units');const dl=document.createElement('dl');for(const item of definitions){const row=document.createElement('div');row.append(vePracticePreviewElement('dt',item.symbol),vePracticePreviewElement('dd',item.meaning));dl.append(row);}glossary.append(summary,dl);panel.append(glossary);}
        if(String(answer.howToUseFormula||'').trim()!==String(answer.howToApproach||'').trim())add('How to use the formula',answer.howToUseFormula);
        add('Step-by-step solution',answer.solutionSteps.map((step,i)=>(i+1)+'. '+step).join('\n'));
        add('Final answer',answer.finalAnswer);
        if(answer.answerExplanation&&answer.answerExplanation!==answer.finalAnswer)add('Answer explanation',answer.answerExplanation);
        const guide=answer.calculatorGuide;
        if(guide){
          const usageLabel=guide.usage==='verification-only'?'Calculator check · use the required written method':guide.usage==='direct-first-optional-solve'?'Calculator technique · direct method first':guide.usage==='direct-entry'?'Calculator input · direct calculation':'Calculator technique';
          add(usageLabel,[guide.mode,guide.technique,guide.angleMode,guide.note].filter(Boolean).join('\n'));
          if(guide.input)add('Calculator expression / sequence',veVaultCalculatorEntry(guide.input));
          if(guide.expected&&guide.expected!==answer.finalAnswer)add('Expected result',guide.expected);
          if(guide.modelModes){add('Calculator model modes',[guide.modelModes.canon?'Canon F-789SGA: '+guide.modelModes.canon:'',guide.modelModes.casio?'Casio fx-570MS: '+guide.modelModes.casio:'',guide.modelModes.note].filter(Boolean).join('\n'));}
          if(guide.solve){const x=guide.solve;const details=vePracticePreviewElement('details');const summary=vePracticePreviewElement('summary','Optional SHIFT SOLVE · practice or verify');details.className='ve-practice-solve-details';const content=vePracticePreviewElement('div',undefined,{whiteSpace:'pre-wrap',overflowWrap:'anywhere',minWidth:'0'});content.className='no-theory-clean tex2jax_ignore';content.textContent=[x.equation,x.zeroForm?'Equivalent input (expression = 0): '+x.zeroForm:'','Initial X: '+x.initialGuess+' (starting guess only)','Expected X: '+x.expected+' '+x.unit,x.note,x.canon?'Canon F-789SGA: '+x.canon:'',x.casio?'Casio fx-570MS: '+x.casio:'',x.caution].filter(Boolean).join('\n');details.append(summary,content);panel.append(details);}
        }
        add('Common mistakes',answer.commonMistake);
        body.append(panel);
      }
      const nav=vePracticePreviewElement('div',undefined,{display:'flex',gap:'8px'});
      const prev=vePracticePreviewButton('Previous',()=>{if(state.index>0&&!state.busy){state.index--;veRenderVaultPracticePreview(state);}});
      const next=vePracticePreviewButton(state.index===state.questions.length-1?'Finish':'Next question',()=>{if(!answer||state.busy)return;if(state.index===state.questions.length-1){try{window.MathJax?.typesetClear?.([body]);}catch{}const score=[...state.answers.values()].filter(a=>a.correct).length;body.replaceChildren(vePracticePreviewElement('h3','Practice complete',{fontWeight:'700'}),vePracticePreviewElement('p','Correct: '+score+' / '+state.questions.length),vePracticePreviewButton('Review questions',()=>{state.index=0;veRenderVaultPracticePreview(state);}),vePracticePreviewButton(state.backLabel,veClosePracticePreview));return;}state.index++;veRenderVaultPracticePreview(state);});
      prev.disabled=state.index===0;next.disabled=!answer;prev.style.textAlign=next.style.textAlign='center';
      prev.style.opacity=prev.disabled?'0.45':'1';next.style.opacity=next.disabled?'0.45':'1';
      nav.append(prev,next);body.append(nav);typesetMath(body);
    }




    let guideSubject='EE',guideSearch='',guideCategory='',guidePage=0,guideCatalogue=null,guideCatalogueSource=null,guideUid=null;
    const GUIDE_PAGE_SIZE=16;
    function veSmartGuideCatalogue(){
      const index=globalThis.VE_PRACTICE_INDEX||[];
      if(guideCatalogue&&guideCatalogueSource===index)return guideCatalogue;
      const lookup=new Map(vaultData.filter(x=>x.type==='FORMULA'&&!veLabsFormulaItems.has(x)).map(x=>[JSON.stringify([x.cat,x.title]),x]));
      guideCatalogue=index.map(e=>({e,formula:lookup.get(JSON.stringify([e.cat,e.title]))})).filter(x=>x.formula)
        .sort((a,b)=>veHandbookSort(a.formula,b.formula))
        .map(({e,formula})=>({...e,topic:veHandbookTopic(formula),search:(e.title+' '+veHandbookTopic(formula)).toLowerCase()}));
      guideCatalogueSource=index;
      return guideCatalogue;
    }
    function veRenderSmartGuideLibrary(reset=false){
      const root=document.getElementById('ve-smart-guide-library');if(!root)return;
      if(guideUid!==currentAuthUser?.id){guideUid=currentAuthUser?.id;guideSubject='EE';guideSearch='';guideCategory='';guidePage=0;root.replaceChildren();}
      if(!veCanUsePrivateFormulas()){
        root.replaceChildren(vePracticePreviewElement('p','Topic practice is currently in Owner preview. Your existing worked problems remain available in Saved Problems.'));
        return;
      }
      // Reuse the catalogue DOM and current filters when returning to the menu.
      if(root.querySelector('.ve-smart-guide-list'))return;
      root.replaceChildren();
      const index=veSmartGuideCatalogue();
      const filters=vePracticePreviewElement('div');filters.className='ve-smart-guide-filters';
      const search=vePracticePreviewElement('input');search.type='search';search.placeholder='Search a topic…';search.setAttribute('aria-label','Search practice topics');search.value=guideSearch;search.className='ve-smart-guide-search';
      const status=vePracticePreviewElement('p');status.className='ve-smart-guide-count';status.setAttribute('aria-live','polite');
      const list=vePracticePreviewElement('div');list.className='ve-smart-guide-list';
      const nav=vePracticePreviewElement('div');nav.className='ve-smart-guide-nav';
      let searchTimer;
      const render=()=>{
        if(!root.isConnected||!veCanUsePrivateFormulas()||guideUid!==currentAuthUser?.id)return;
        const query=guideSearch.toLowerCase().trim();
        const matching=index.filter(e=>e.cat===guideSubject&&e.search.includes(query));
        const categories=new Map();for(const e of matching){if(!categories.has(e.topic))categories.set(e.topic,[]);categories.get(e.topic).push(e);}
        if(!guideCategory){list.replaceChildren();nav.hidden=true;status.textContent=categories.size+' categories · '+matching.length+' topics';for(const [name,items] of categories){const b=vePracticePreviewButton('',()=>{guideCategory=name;guidePage=0;render();});b.className='ve-smart-guide-topic';const content=vePracticePreviewElement('span');content.append(vePracticePreviewElement('strong',name),vePracticePreviewElement('small',items.length+' topics'));b.append(content,vePracticePreviewElement('span','›'));list.append(b);}if(!categories.size)list.append(vePracticePreviewElement('p','No matching categories.'));return;}
        const entries=matching.filter(e=>e.topic===guideCategory);
        const pages=Math.max(1,Math.ceil(entries.length/GUIDE_PAGE_SIZE));guidePage=Math.min(guidePage,pages-1);
        const offset=guidePage*GUIDE_PAGE_SIZE;
        status.textContent=entries.length?('Showing '+(offset+1)+'–'+Math.min(offset+GUIDE_PAGE_SIZE,entries.length)+' of '+entries.length+' topics'):'No matching topics';
        const fragment=document.createDocumentFragment();
        for(const e of entries.slice(offset,offset+GUIDE_PAGE_SIZE)){
          const b=vePracticePreviewButton('',()=>veOpenVaultPracticePreview(e.cat,e.title,b));b.className='ve-smart-guide-topic';
          const content=vePracticePreviewElement('span');content.append(vePracticePreviewElement('strong',e.title));b.append(content,vePracticePreviewElement('span','›'));fragment.append(b);
        }
        const categoryBack=vePracticePreviewButton('← Back to categories · '+guideCategory,()=>{guideCategory='';guidePage=0;render();});categoryBack.className='ve-smart-guide-category-back';fragment.prepend(categoryBack);
        list.replaceChildren(fragment);
        nav.hidden=pages<=1;nav.replaceChildren();
        if(pages>1){
          const prev=vePracticePreviewButton('← Previous',()=>{guidePage--;render();status.scrollIntoView({block:'nearest'});});
          const next=vePracticePreviewButton('Next →',()=>{guidePage++;render();status.scrollIntoView({block:'nearest'});});
          prev.disabled=guidePage===0;next.disabled=guidePage>=pages-1;
          nav.append(prev,vePracticePreviewElement('span',(guidePage+1)+' / '+pages),next);
        }
      };
      for(const cat of ['EE','MATH','ESAS']){
        const b=vePracticePreviewButton(cat,()=>{clearTimeout(searchTimer);guideSubject=cat;guideCategory='';guideSearch='';search.value='';guidePage=0;for(const el of filters.children)el.setAttribute('aria-pressed',String(el.textContent===cat));render();});b.setAttribute('aria-pressed',String(cat===guideSubject));filters.append(b);
      }
      root.append(filters,search,status,list,nav);
      search.addEventListener('input',()=>{guideSearch=search.value;guideCategory='';guidePage=0;clearTimeout(searchTimer);searchTimer=setTimeout(render,100);});
      render();
    }
    window.veRenderSmartGuideLibrary=veRenderSmartGuideLibrary;

  window.veOpenVaultPracticePreview=veOpenVaultPracticePreview;
  window.veClosePracticePreview=veClosePracticePreview;
})();
