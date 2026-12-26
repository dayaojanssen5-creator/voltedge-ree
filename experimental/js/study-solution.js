/* Presentation only. Never evaluates expressions or changes the quiz payload. */
(function(){
  'use strict';
  const esc = s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const row = s=>'<mrow>'+s+'</mrow>';
  const op = s=>'<mo>'+esc(s)+'</mo>';
  const mi = s=>'<mi>'+esc(s)+'</mi>';
  const mn = s=>'<mn>'+esc(s)+'</mn>';
  const fraction = (a,b)=>'<mfrac>'+row(a)+row(b)+'</mfrac>';
  const power = (a,b)=>'<msup>'+row(a)+row(b)+'</msup>';
  const parens = s=>row(op('(')+s+op(')'));
  const math = (s,label)=>'<math class="ve-study-math tex2jax_ignore" display="block" aria-label="'+esc(label)+'">'+row(s)+'</math>';
  const nativeMath = ()=>!globalThis.CSS?.supports || globalThis.CSS.supports('math-style','normal');
  const numberRx = /^(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?$/;
  const integerGroup = s=>s.replace(/\B(?=(\d{3})+(?!\d))/g,',');
  const grouped = v=>v.replace(/,/g,'').replace(/^\d+/,integerGroup);
  const percentDecimal = v=>{
    const [whole,part='']=v.replace(/,/g,'').split('.');
    const digits=whole.padStart(3,'0');
    return digits.slice(0,-2).replace(/^0+(?=\d)/,'')+'.'+digits.slice(-2)+part;
  };
  const simple = s=>/^[iI]\s*=\s*[pP]\s*[iIrR]\s*[tT]\.?$/.test(s);
  const tokenize = s=>{
    // Times, division and variables must be explicit; ambiguous prose is left intact.
    const re=/\s*(\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?|[A-Za-zΑ-Ωα-ω](?:_[A-Za-z0-9]{1,5}|\d{1,2})?|[()+\-−×*·÷/^=≈])\s*/gy;
    let m,cursor=0;const tokens=[];
    while(cursor<s.length){
      re.lastIndex=cursor;
      if(!(m=re.exec(s)))return null;
      tokens.push(m[1]);cursor=re.lastIndex;
      if(tokens.length>64)return null;
    }
    return tokens;
  };
  function equation(s){
    if(!/[\/÷^]/.test(s)||s.length>125)return null;
    const t=tokenize(s);if(!t)return null;
    let i=0,depth=0;
    const take=()=>t[i++];
    const fail=()=>{throw Error('Unsupported notation');};
    function atom(){
      const v=take();if(!v)return fail();
      if(v==='('){
        if(++depth>8)return fail();
        const x=sum();--depth;
        if(take()!==')')return fail();
        return parens(x);
      }
      if(numberRx.test(v))return mn(v);
      const m=v.match(/^([A-Za-zΑ-Ωα-ω])(?:_?([A-Za-z0-9]{1,5}))?$/);
      if(m)return m[2]?'<msub>'+mi(m[1])+(/^\d+$/.test(m[2])?mn(m[2]):mi(m[2]))+'</msub>':mi(v);
      return fail();
    }
    function expo(){
      const a=atom();
      if(t[i]!=='^')return a;
      take();
      // Do not infer grouping for unparenthesized chains of powers.
      const negative=t[i]==='-'||t[i]==='−';
      if(negative)take();
      const b=atom();if(t[i]==='^')return fail();
      return power(a,(negative?op('−'):'')+b);
    }
    function signed(){
      if(!['-','−','+'].includes(t[i]))return expo();
      const v=take();return op(v==='+'?'+':'−')+expo();
    }
    function term(){
      let a=signed();
      let divided=false;
      while(['×','*','·','/','÷'].includes(t[i])){
        const v=take(),b=signed();
        // The generated fraction must not visually change ambiguous chained division.
        if(v==='/'||v==='÷'){
          if(divided)return fail();
          divided=true;
          a=fraction(a,b);
        }else a+=op(v==='·'?'·':'×')+b;
      }
      return a;
    }
    function sum(){
      let a=term();
      while(['+','-','−'].includes(t[i])){
        const v=take();a+=op(v==='+'?'+':'−')+term();
      }
      return a;
    }
    try{
      let a=sum();
      if(t[i]==='='||t[i]==='≈')a+=op(take())+sum();
      return i===t.length?a:null;
    }catch{return null;}
  }
  const sub=(a,b)=>'<msub>'+mi(a)+(/^\d+$/.test(b)?mn(b):mi(b))+'</msub>';
  const square=a=>power(a,mn('2'));
  const radical=a=>'<msqrt>'+row(a)+'</msqrt>';
  const prod=(...factors)=>factors.join('');
  const fn=(name,arg)=>mi(name)+parens(arg);
  const eq=(a,b)=>a+op('=')+b;
  const mul=(...s)=>s.map(mi).join('');
  const q=[
    ['c=√(a²+b²−2ab cos C)',()=>eq(mi('c'),radical(square(mi('a'))+op('+')+square(mi('b'))+op('−')+mn('2')+mul('a','b')+fn('cos',mi('C'))))],
    ['S=VI',()=>eq(mi('S'),mul('V','I'))],
    ['P=VI PF',()=>eq(mi('P'),mul('V','I','PF'))],
    ['PF=P/S=P/(VI)',()=>eq(mi('PF'),eq(fraction(mi('P'),mi('S')),fraction(mi('P'),mul('V','I'))))],
    ['P=√3 VL IL PF',()=>eq(mi('P'),prod(radical(mn('3')),sub('V','L'),sub('I','L'),mi('PF')))],
    ['Qc=P[tan(arccos PF1)−tan(arccos PF2)]',()=>eq(sub('Q','c'),mi('P')+op('[')+fn('tan',fn('arccos',sub('PF','1')))+op('−')+fn('tan',fn('arccos',sub('PF','2')))+op(']'))],
    ['V=IR',()=>eq(mi('V'),mul('I','R'))],
    ['Pmax=Vth²/(4Rth)',()=>eq(sub('P','max'),fraction(square(sub('V','th')),mn('4')+sub('R','th')))],
    ['Vs=Vp Ns/Np',()=>eq(sub('V','s'),sub('V','p')+fraction(sub('N','s'),sub('N','p')))],
    ['Ns=Np Vs/Vp',()=>eq(sub('N','s'),sub('N','p')+fraction(sub('V','s'),sub('V','p')))],
    ['Ip=Is Ns/Np',()=>eq(sub('I','p'),sub('I','s')+fraction(sub('N','s'),sub('N','p')))],
    ['I_secondary=S_rated/V_secondary',()=>eq(sub('I','secondary'),fraction(sub('S','rated'),sub('V','secondary')))],
    ['x=(c−b d)/(a−b e)',()=>eq(mi('x'),fraction(mi('c')+op('−')+mul('b','d'),mi('a')+op('−')+mul('b','e')))],
    ['c=√(a²+b²)',()=>eq(mi('c'),radical(square(mi('a'))+op('+')+square(mi('b'))))],
    ['b=√(c²−a²)',()=>eq(mi('b'),radical(square(mi('c'))+op('−')+square(mi('a'))))],
    ['h=d tan θ',()=>eq(mi('h'),mi('d')+fn('tan',mi('θ')))],
    ['A=ab sin C/2',()=>eq(mi('A'),fraction(mul('a','b')+fn('sin',mi('C')),mn('2')))],
    ['t=I/(Pi)',()=>eq(mi('t'),fraction(mi('I'),mul('P','i')))],
    ['P=I/(it)',()=>eq(mi('P'),fraction(mi('I'),mul('i','t')))],
    ['P=A[1−(1+i)^−n]/i',()=>eq(mi('P'),fraction(mi('A')+op('[')+mn('1')+op('−')+power(parens(mn('1')+op('+')+mi('i')),op('−')+mi('n'))+op(']'),mi('i')))],
    ['Q=Av',()=>eq(mi('Q'),mul('A','v'))],
    ['v=ṁ/(ρA)',()=>eq(mi('v'),fraction(mi('ṁ'),mul('ρ','A')))],
    ['v₂=v₁(d₁/d₂)²',()=>eq(sub('v','2'),sub('v','1')+square(parens(fraction(sub('d','1'),sub('d','2')))))],
    ['v₂=(Q−Q₁)/(πd₂²/4)',()=>eq(sub('v','2'),fraction(mi('Q')+op('−')+sub('Q','1'),fraction(mi('π')+square(sub('d','2')),mn('4'))))],
    ['F=ma',()=>eq(mi('F'),mul('m','a'))],
    ['v=√(v₀²+2(F−f)d/m)',()=>eq(mi('v'),radical(square(sub('v','0'))+op('+')+fraction(mn('2')+parens(mi('F')+op('−')+mi('f'))+mi('d'),mi('m'))))]
  ];
  const curated=new Map(q.map(([key,render])=>[key.replace(/\s+/g,''),render]));
  globalThis.veStudyMathHtml=function(text){
    if(!nativeMath())return null;
    const s=String(text??'').trim();
    if(simple(s)){
      const letters=s.match(/[a-z]/gi);
      return math(mi(letters[0])+op('=')+letters.slice(1).map(mi).join(''),s.replace(/\.$/,''));
    }
    if(/^a\s*=\s*\(\s*F\s*[-−]\s*[µμ]\s*m\s*g\s*\)\s*\/\s*m\.?$/.test(s)) {
      return math(mi('a')+op('=')+fraction(mi('F')+op('−')+mi('μ')+mi('m')+mi('g'),mi('m')),s);
    }
    const exact=curated.get(s.replace(/\.$/,'').replace(/\s+/g,''));
    if(exact)return math(exact(),s.replace(/\.$/,''));
    const expression=s.replace(/\.$/,'').replace(/ⁿ/g,'^n').replace(/²/g,'^2').replace(/³/g,'^3')
      .replace(/([A-Za-zΑ-Ωα-ω])([₀-₉]+)/g,(_,a,n)=>a+'_'+[...n].map(c=>'₀₁₂₃₄₅₆₇₈₉'.indexOf(c)).join(''));
    const html=equation(expression);
    return html?math(html,s.replace(/\.$/,'')):null;
  };
  globalThis.veStudySubstitution=function(text){
    const s=String(text??'').trim();
    const parts=s.match(/^(Substitute|Substitution|Calculate|Calculation)\s*:\s*([^=\n≈]+?)\s*([=≈])\s*([+\-−]?\d[\d,]*(?:\.\d+)?(?:\s+[^<>\r\n]{1,32})?)\.?$/i);
    if(!parts)return null;
    const display=globalThis.veStudyMathHtml(parts[2]);
    if(!display)return null;
    return {label:parts[1],expression:display,relation:parts[3],result:parts[4].replace(/\.$/,'')};
  };
  globalThis.veStudyFinanceStep=function(line){
    if(!nativeMath())return null;
    const s=String(line??'').trim();
    const basic=s.match(/^Substitut(?:e|ion)\s*:\s*([\d,]+(?:\.\d+)?)\s*[×*]\s*([\d,]+(?:\.\d+)?)\s*\/\s*100\s*[×*]\s*(\d+(?:\.\d+)?)\s*(?:=|≈)\s*([\d,]+(?:\.\d+)?)\s*PHP\.?$/i);
    if (basic && basic.slice(1).every(v=>numberRx.test(v))) {
      const rate=percentDecimal(basic[2]), number=v=>Number(v.replace(/,/g,''));
      const value=number(basic[1])*Number(rate)*number(basic[3]), stated=number(basic[4]);
      const places=(basic[4].split('.')[1]??'').length;
      if(Number.isFinite(value)&&Math.abs(value-stated)<=0.50001*10**(-places)){
        const num='<mtext>₱</mtext>'+mn(grouped(basic[1]));
        return {intro:grouped(basic[2])+'% = '+rate, expression:math(num+op('×')+mn(rate)+op('×')+mn(basic[3]),'Substitute: '+grouped(basic[1])+' pesos times '+rate+' times '+basic[3]), result:(Math.abs(value-stated)>Number.EPSILON*Math.max(Math.abs(value),1)*4?'≈ ':'= ')+'₱'+grouped(basic[4])};
      }
    }
    const m=s.match(/^Substitut(?:e|ion)\s*:\s*([\d,]+(?:\.\d+)?)\s*\/\s*\(\s*1\s*\+\s*([\d,]+(?:\.\d+)?)\s*(\/\s*100)?\s*\)\s*\^\s*(\d+)\s*(?:=|≈)\s*([\d,]+(?:\.\d+)?)\s*PHP\.?$/i);
    if(!m||![m[1],m[2],m[5]].every(v=>numberRx.test(v)))return null;
    const rate=m[3]?percentDecimal(m[2]):m[2];
    const value=Number(m[1].replace(/,/g,''))/(1+Number(rate))**Number(m[4]);
    const stated=Number(m[5].replace(/,/g,''));
    const rounded=Math.abs(value-stated)>Number.EPSILON*Math.max(Math.abs(value),1)*4;
    const places=(m[5].split('.')[1]??'').length;
    if(!Number.isFinite(value)||Math.abs(value-stated)>0.50001*10**(-places))return null;
    const label='Substitute: '+grouped(m[1])+' pesos over (1 + '+rate+') to the power '+m[4];
    return {expression:math(fraction('<mtext>₱</mtext>'+mn(grouped(m[1])),power(parens(mn('1')+op('+')+mn(rate)),mn(m[4]))),label), result:(rounded?'≈ ':'= ')+'₱'+grouped(m[5])};
  };
  globalThis.veStudyAnswerText=function(answer){
    const s=String(answer??'').trim();
    const m=s.match(/^([\d,]+(?:\.\d+)?)\s*PHP$/i);
    return m&&numberRx.test(m[1])?'₱'+grouped(m[1]):s;
  };
})();
