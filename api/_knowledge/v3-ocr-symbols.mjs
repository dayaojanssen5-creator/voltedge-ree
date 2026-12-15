
function veV3SymbolCanonical(value){
 const sup='⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻',sub='₀₁₂₃₄₅₆₇₈₉₊₋',plain='0123456789+-';
 const letters={'ₐ':'a','ₑ':'e','ₕ':'h','ᵢ':'i','ⱼ':'j','ₖ':'k','ₗ':'l','ₘ':'m','ₙ':'n','ₒ':'o','ₚ':'p','ᵣ':'r','ₛ':'s','ₜ':'t','ᵤ':'u','ᵥ':'v','ₓ':'x'};
 return String(value??'').normalize('NFC').replace(/μ/g,'µ').replace(/−/g,'-')
  .replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻]+/g,x=>'^'+[...x].map(c=>plain[sup.indexOf(c)]).join(''))
  .replace(/[₀₁₂₃₄₅₆₇₈₉₊₋ₐₑₕᵢⱼₖₗₘₙₒₚᵣₛₜᵤᵥₓ]+/g,x=>'_'+[...x].map(c=>letters[c]??plain[sub.indexOf(c)]).join(''));
}
function veV3OcrEvidencePart(value){
 const source=veV3SymbolCanonical(value).replace(/^\s*(?:[vVtT][.]?\s+)?\d{1,4}[.)]\s+/,'');
 // Case-sensitive SI units and explicit compound-unit notation.
 const atom=/(?:°[CF]|[°′″%]|(?:da|[QRYZEPTGMkhdcmunpµfazyrq])?(?:ohms?|Wb|Hz|VA|var|Wh|Ah|Pa|Bq|Gy|Sv|kat|mol|rad|sr|lm|lx|eV|cd|bit|V|A|W|F|H|Ω|S|T|J|N|C|K|L|l|m|s|g)|dBm|dBW|dB|rpm|rps|min|hr|h|day|turns?|bar|atm|psi|hp|BTU|btu|cal|ft|in|yd|lb)(?:\^[+-]?\d+|[23])?/u.source;
 const unit=atom+'(?:[ \\t]*[·⋅*/×][ \\t]*'+atom+')*';
 const mantissa=/[+-]?(?:(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?|\.\d+)/u.source;
 const numeric=new RegExp('(?<![\\p{L}\\p{N}_.^])('+mantissa+')(?:(?:[eE]([+-]?\\d+))|(?:[ \\t]*[×xX*][ \\t]*10[ \\t]*\\^[ \\t]*([+-]?\\d+)))?(?:[ \\t]*('+unit+')(?![\\p{L}\\p{N}_^]))?','gu');
 const tokens=[...source.matchAll(numeric)].map(m=>{
   const exponent=m[2]??m[3],number=Number(m[1].replace(/,/g,'')+(exponent===undefined?'':'e'+exponent));
   const u=(m[4]||'').replace(/\s+/g,'').replace(/(?:^|(?<=[·⋅*/×]))u(?=[A-Za-zΩ])/g,'µ').replace(/[⋅×]/g,'·')
     .replace(/(?:^|(?<=[·*/]))([A-Za-zµΩ]+)([23])(?=$|[·*/])/g,'$1^$2').replace(/\bturns?\b/g,'turns').replace(/(^|[·*/])([QRYZEPTGMkhdcmunpµfazyrq]?)(?:ohms?)(?=$|[·*/^])/g,'$1$2Ω');
   return {value:Number.isFinite(number)&&!(number===0&&Number(m[1].replace(/,/g,''))!==0)?number:null,unit:u};
 });
 // Do not let a malformed or partial exponent masquerade as a valid literal.
 if(/(?:\d|\.)[eE][+-](?!\d)|(?:\d|\.)[eE](?![\p{L}\p{N}+-])/u.test(source))tokens.push({value:null,unit:''});
 const rest=source.replace(numeric,' ');
 const symbols=[...rest.matchAll(/[\p{Script=Greek}µ]|(?:\^|_)[+-]?(?:\d+|[A-Za-z])|[∠∡∫∮∑∏√∛∜∂∇∞≤≥≠≈≡±∓×÷·⋅∥⊥∈∉∪∩⊂⊆⊃⊇∧∨¬⇒⇔→←↔⟨⟩∝∴∵∆°′″=<>/]/gu)].map(m=>m[0]);
 const qualifiers=[...source.toLowerCase().matchAll(/\b(?:not|except|leading|lagging|primary|secondary|series|parallel|increase|decrease|minimum|maximum)\b/g)].map(m=>m[0]);
 return {tokens,symbols,qualifiers};
}
function veV3OcrTokens(value){return veV3OcrEvidencePart(value).tokens;}
function veV3OcrSignature(value){
 const s=veV3SymbolCanonical(value),sections=s.split(/(?:^|\s)([A-D])[.)]\s*/);
 if(sections.length===9&&[sections[1],sections[3],sections[5],sections[7]].join('')==='ABCD')return JSON.stringify([veV3OcrEvidencePart(sections[0]),...[2,4,6,8].map(i=>veV3OcrEvidencePart(sections[i]))]);
 return JSON.stringify(veV3OcrEvidencePart(s));
}

export {veV3OcrSignature};
