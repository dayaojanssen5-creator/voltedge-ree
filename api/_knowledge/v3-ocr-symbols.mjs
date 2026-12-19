
function veV3SymbolCanonical(value){
 const {scripts}=veV3Registry();
 return String(value??'').normalize('NFC').replace(/μ/g,'µ').replace(/−/g,'-')
  .replace(/([A-Za-z])[’'](?=\s*\()/g,'$1′').replace(/([A-Za-z])(?:['’′]{2})(?=\s*\()/g,'$1″')
  .replace(/<=/g,'≤').replace(/>=/g,'≥').replace(/!=/g,'≠')
  .replace(/([_^])\{([+-]?(?:\d+|[a-zA-Z]))\}/g,'$1$2')
  .replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻ⁿⁱ]+|[₀₁₂₃₄₅₆₇₈₉₊₋ₐₑₕᵢⱼₖₗₘₙₒₚᵣₛₜᵤᵥₓ]+/g,x=>scripts[x[0]][0]+[...x].map(c=>scripts[c][1]).join(''))
  .replace(/\bX(?:_?[lLcC]|ₗ)(?=\s*=)/g,m=>'X_'+(/c/i.test(m)?'C':'L'))
  .replace(/([+-])[ \t]+(?=\d|\.\d)/g,'$1')
  .replace(/(?<![\p{L}\p{N}.,])(\d+(?:\.\d+)?)\s*%\s*(?=(?:(?:leading|lagging)\s+)?(?:power factor|PF)\b)/giu,(m,n)=>String(Number(n)/100)+' ');
}
function veV3OcrEvidencePart(value){
 const source=veV3SymbolCanonical(value).replace(/^\s*(?:[vVtT][.]?\s+)?\d{1,4}[.)]\s+/,'');
 // Case-sensitive SI units and explicit compound-unit notation.
 const atom=/(?:°[CF]|[°′″%]|(?:da|[QRYZEPTGMkhdcmunpµfazyrq])?(?:ohms?|Wb|Hz|VA|var|Wh|Ah|Pa|Bq|Gy|Sv|kat|mol|rad|sr|lm|lx|eV|cd|bit|V|A|W|F|H|Ω|S|T|J|N|C|K|L|l|m|s|g)|volts?|amperes?|amps?|watts?|hertz|farads?|henries|henry|joules?|newtons?|dBm|dBW|dB|pu|rpm|rps|min|hr|h|day|turns?|bar|atm|psi|hp|BTU|btu|cal|ft|in|yd|lb)(?:\^[+-]?\d+|[23])?/u.source;
 const unit=atom+'(?:[ \\t]*[·⋅*/×][ \\t]*'+atom+')*';
 const mantissa=/[+-]?(?:(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?|\.\d+)/u.source;
 const numeric=new RegExp('(?<![\\p{L}\\p{N}_.^])('+mantissa+')(?:(?:[eE]([+-]?\\d+))|(?:[ \\t]*[×xX*][ \\t]*10[ \\t]*\\^[ \\t]*([+-]?\\d+)))?(?:[ \\t]*('+unit+')(?![\\p{L}\\p{N}_^]))?','gu');
 const tokens=[...source.matchAll(numeric)].map(m=>{
   const exponent=m[2]??m[3],number=Number(m[1].replace(/,/g,'')+(exponent===undefined?'':'e'+exponent));
   const u=(m[4]||'').replace(/\s+/g,'').replace(/(?:^|(?<=[·⋅*/×]))u(?=[A-Za-zΩ])/g,'µ').replace(/[⋅×*]/g,'·')
     .replace(/(?:^|(?<=[·*/]))([A-Za-zµΩ]+)([23])(?=$|[·*/])/g,'$1^$2').replace(/\bturns?\b/g,'turns').replace(/(^|[·*/])(volts?|amperes?|amps?|watts?|hertz|farads?|henries|henry|joules?|newtons?)(?=$|[·*/^])/g,(_,lead,word)=>lead+({volt:'V',volts:'V',ampere:'A',amperes:'A',amp:'A',amps:'A',watt:'W',watts:'W',hertz:'Hz',farad:'F',farads:'F',henry:'H',henries:'H',joule:'J',joules:'J',newton:'N',newtons:'N'})[word]).replace(/(^|[·*/])([QRYZEPTGMkhdcmunpµfazyrq]?)(?:ohms?)(?=$|[·*/^])/g,'$1$2Ω');
   return {value:Number.isFinite(number)&&!(number===0&&Number(m[1].replace(/,/g,''))!==0)?number:null,unit:u};
 });
 // Do not let a malformed or partial exponent masquerade as a valid literal.
 if(/(?:\d|\.)[eE][+-](?!\d)|(?:\d|\.)[eE](?![\p{L}\p{N}+-])/u.test(source))tokens.push({value:null,unit:''});
 const rest=source.replace(numeric,' ');
 const symbols=[...rest.matchAll(/[\p{Script=Greek}µ]|(?:\^|_)[+-]?(?:\d+|[A-Za-z])|[∠∡∫∮∑∏√∛∜∂∇∞≤≥≠≈≡±∓×÷·⋅∥⊥∈∉∪∩⊂⊆⊃⊇∧∨¬⇒⇔→←↔⟨⟩∝∴∵∆°′″=<>/]/gu)].map(m=>m[0]);
 // Preserve source quantity labels and binary operators as comparison evidence.
 const labels=[...source.matchAll(/(?<![\p{L}\p{N}_])([A-Za-z](?:_[A-Za-z0-9]+|[A-Za-z0-9]{0,4})?)\s*(?==)/gu)].map(m=>'label:'+m[1]);
 const operators=[...source.matchAll(/(?<=\d)[+-](?=\d)/g)].map(m=>'operator:'+m[0]);
 const structural=[...rest.matchAll(/\b(?:sin|cos|tan|cot|sec|csc|sinh|cosh|tanh|arcsin|arccos|arctan|log|ln|lim|det|exp|max|min)\b|[∬∭≃≅∅∣\u0305\u0307\u20d7]|(?<![\p{L}\p{N}])([a-zA-Z])(?=\s*(?:[′″]?\(|[+*/^=]|-\s*\w\b))|(?<=[a-zA-Z)])\s*[+*-](?=\s*(?:[a-zA-Z]\b|\())/gu)].map(m=>'math:'+m[0].trim());
 const expressions=[...rest.matchAll(/(?<![\p{L}\p{N}])(?:[A-Za-z][′″]?\([a-zA-Z]\)|[a-zA-Z](?:\s*[+*/=-]\s*[A-Za-z])+(?![\p{L}\p{N}])|[a-zA-Z](?=\s*\^)|[a-zA-Z]\s*[+*-]\s*\d+\b)/gu)].map(m=>'expr:'+m[0].replace(/\s/g,''));
 symbols.push(...labels,...operators,...structural,...expressions);
 const qualifiers=[...source.toLowerCase().matchAll(/\b(?:star|wye|delta|y[- ]connected|balanced|unbalanced|line[- ]to[- ]line|line[- ]to[- ]neutral|peak[- ]to[- ]peak|normally\s+(?:open|closed)|(?:in|out of)\s+phase|(?:line|phase)\s+(?:voltage|current)|not|except|leading|lagging|primary|secondary|series|parallel|increase|decrease|minimum|maximum|gauge|absolute|atmospheric|pressurized|semimajor|semiminor|semitransverse|semiconjugate|nonlinear|linear|irreversible|reversible|instantaneous|ideal|nonideal|non-ideal|joint|conditional|ac|dc|rms|peak)\b/g)].map(m=>m[0].replace(/\s+/g,' '));
 return {tokens,symbols,qualifiers};
}
function veV3OcrTokens(value){return veV3OcrEvidencePart(value).tokens;}
// Locate a complete A-D suffix, not a unit such as "5 A." in the stem.
function veV3OcrSections(value){
 const s=veV3SymbolCanonical(value),marks=[...s.matchAll(/(?:^|\s)([A-D])[.)]\s*/g)];
 const tail=marks.slice(-4);
 if(tail.length===4&&tail.map(x=>x[1]).join('')==='ABCD'){
  const parts=[s.slice(0,tail[0].index),...tail.map((m,i)=>s.slice(m.index+m[0].length,tail[i+1]?.index??s.length))];
  if(parts.every(x=>x.trim()))return parts;
 }
 return [s];
}
function veV3OcrSignature(value){
 const parts=veV3OcrSections(value);
 return JSON.stringify(parts.length===5?parts.map(veV3OcrEvidencePart):veV3OcrEvidencePart(parts[0]));
}

// Source of truth. Generate the embedded browser copy and Python aliases with tools/sync-symbols.mjs.
function veV3Registry(){
 if(veV3Registry.cache)return veV3Registry.cache;
 const tex={};
 const pair=(chars,names)=>{const keys=[...chars],values=names.split(' ');if(keys.length!==values.length)throw Error(chars);keys.forEach((k,i)=>tex[k]='\\'+values[i])};
 pair('αβγδεζηθικλμνξπρστυφχψω','alpha beta gamma delta varepsilon zeta eta theta iota kappa lambda mu nu xi pi rho sigma tau upsilon varphi chi psi omega');
 pair('ΓΔΘΛΞΠΣΥΦΨΩ','Gamma Delta Theta Lambda Xi Pi Sigma Upsilon Phi Psi Omega');
 pair('×÷·⋅±∓≤≥≠≈≡∝∞∑∏∫∬∭∮∂∇∠∥⊥∈∉∪∩⊂⊆⊃⊇∧∨¬⇒⇔→←↔∴∵','times div cdot cdot pm mp leq geq neq approx equiv propto infty sum prod int iint iiint oint partial nabla angle parallel perp in notin cup cap subset subseteq supset supseteq land lor neg Rightarrow Leftrightarrow to leftarrow leftrightarrow therefore because');
 Object.assign(tex,{'µ':'\\mu','−':'-','°':'{}^{\\circ}','′':'\\prime','″':'\\prime\\prime','√':'\\sqrt{}','∛':'\\sqrt[3]{}','∜':'\\sqrt[4]{}','%':'\\%','≃':'\\simeq','≅':'\\cong','∅':'\\emptyset','∧':'\\wedge','∣':'\\mid','ϕ':'\\phi'});
 for(const op of 'sin cos tan cot sec csc sinh cosh tanh log ln lim det max min exp arcsin arccos arctan'.split(' '))tex[op]='\\'+op;
 const scripts={};
 for(const [chars,plain,mark] of [['⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻ⁿⁱ','0123456789+-ni','^'],['₀₁₂₃₄₅₆₇₈₉₊₋ₐₑₕᵢⱼₖₗₘₙₒₚᵣₛₜᵤᵥₓ','0123456789+-aehijklmnoprstuvx','_']])
  [...chars].forEach((c,i)=>{scripts[c]=mark+plain[i];tex[c]=mark+'{'+plain[i]+'}'});
 const unitAliases={'Ω':'Ω','kΩ':'kΩ','MΩ':'MΩ'};
 for(const unit of ['F','H','A','V','W','Ω','s','m','C'])unitAliases['u'+unit]='µ'+unit;
 return veV3Registry.cache=Object.freeze({tex:Object.freeze(tex),scripts:Object.freeze(scripts),unitAliases:Object.freeze(unitAliases)});
}
function veV3SymbolRisks(value){
 const s=String(value??'');
 const checks=[
 ['uncertain-unit',/\bm\?\/s\b|\d\s*(?:iF|[kM]?Q|kw|m\?\/s|kg\/m[’'?]|m\/s\?)(?!\p{L})/u],
 ['uncertain-power',/(?:\b[jx]\?\s*=|\be[~*]\s*\(|\^\s*(?:[+−-]\s*)?$)/m],
 ['decimal-separator',/\b\d+,\d{1,2}\b(?=\s*(?:kvar|[kMµmun]?[VAWFHΩ]|Hz|%)(?![a-zA-Z]))/],
 ['uncertain-operator',/\)\s*\(\s*\d[^()\n]{0,20}\bj\b/],
 ['check-derivative',/\bdifferentiable\b/i.test(s)?/\bf\(\w\)\s*=\s*0\b/:null],
 ['choice-label',/^[ \t]*(?:[A-D][a-d]\.|\d[A-D]\.|[A-D]\d+\s*$|[a-d]\.\s+tl\b)/m]
 ];
 return checks.filter(([,re])=>re?.test(s)).map(([name])=>name);
}

function veV3MarkSymbols(q){
 if(q.scanStatus!=='OK')return q;
 const symbolIssues=veV3SymbolRisks(q.question);
 return symbolIssues.length?{...q,scanStatus:'UNREADABLE',symbolIssues,ocrEvidence:'uncertain symbols — review original'}:q;
}
export {veV3MarkSymbols,veV3OcrSignature,veV3Registry,veV3SymbolRisks,veV3SymbolCanonical};
