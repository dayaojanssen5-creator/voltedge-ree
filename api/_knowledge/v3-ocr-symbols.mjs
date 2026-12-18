
function veV3SymbolCanonical(value){
 const sup='⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻',sub='₀₁₂₃₄₅₆₇₈₉₊₋',plain='0123456789+-';
 const letters={'ₐ':'a','ₑ':'e','ₕ':'h','ᵢ':'i','ⱼ':'j','ₖ':'k','ₗ':'l','ₘ':'m','ₙ':'n','ₒ':'o','ₚ':'p','ᵣ':'r','ₛ':'s','ₜ':'t','ᵤ':'u','ᵥ':'v','ₓ':'x'};
 return String(value??'').normalize('NFC').replace(/μ/g,'µ').replace(/−/g,'-')
  .replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻]+/g,x=>'^'+[...x].map(c=>plain[sup.indexOf(c)]).join(''))
  .replace(/[₀₁₂₃₄₅₆₇₈₉₊₋ₐₑₕᵢⱼₖₗₘₙₒₚᵣₛₜᵤᵥₓ]+/g,x=>'_'+[...x].map(c=>letters[c]??plain[sub.indexOf(c)]).join(''))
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
 symbols.push(...labels,...operators);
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

export {veV3OcrSignature};
