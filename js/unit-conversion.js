'use strict';
const veUnits=(function units(){
 const exps={p:-12,n:-9,"µ":-6,m:-3,c:-2,d:-1,"":0,k:3,M:6,G:9,T:12},eng=[-12,-9,-6,-3,0,3,6,9,12],sup={"-":"⁻","+":"⁺","0":"⁰","1":"¹","2":"²","3":"³","4":"⁴","5":"⁵","6":"⁶","7":"⁷","8":"⁸","9":"⁹"};
 const fmt=n=>{const t=Number(n.toPrecision(11));return String(t).includes("e")?sci(t):t.toLocaleString("en-US",{useGrouping:false,maximumSignificantDigits:11});};
 const sci=n=>{if(n===0)return "0";const [c,e]=n.toExponential(10).split("e");return Number(c)+" × 10"+String(Number(e)).split("").map(c=>sup[c]).join("");};
 const numeric="(?:[+-]?(?:\\d{1,3}(?:,\\d{3})+|\\d+)(?:\\.\\d*)?|[+-]?\\.\\d+)(?:[eE][+-]?\\d+|\\s*(?:×|x|\\*)\\s*10\\s*(?:(?:\\^|\\*\\*)\\s*[+−-]?\\d+|[⁻⁺⁰¹²³⁴⁵⁶⁷⁸⁹]+))?";
 const unitPattern="(?:km/h|m/s|rad/s|rpm|kWh|MWh|Wh|mechanical\\s+hp|%|°|[pnµμmcdkMGT]?(?:m²|m³|Ω|Wb|Hz|VA|var|Pa|N|V|A|F|H|W|J|C|S|T|s|m|g))";
 const normalize=s=>String(s).trim().replaceAll("μ","µ").replaceAll("−","-").replace(/(?<=\d),(?=\d{3}(?:\D|$))/g,"");
 function number(s){const t=normalize(s).replace(/[⁻⁺⁰¹²³⁴⁵⁶⁷⁸⁹]+/g,x=>"^"+Array.from(x).map(c=>Object.keys(sup).find(k=>sup[k]===c)).join("")).replace(/(?:×|x|\*)\s*10\s*(?:\^|\*\*)\s*([+-]?\d+)/g,"e$1");return Number(t.replaceAll(" ",""));}
 function parse(source){const m=String(source).trim().match(new RegExp("^("+numeric+")\\s*("+unitPattern+")$","u"));if(!m)return null;const n=number(m[1]),rawUnit=normalize(m[2]);if(!Number.isFinite(n)||Math.abs(n)>1e24)return null;
 const special={"km/h":[1/3.6,"m/s"],"Wh":[3600,"J"],"kWh":[3600000,"J"],"MWh":[3600000000,"J"],"rpm":[Math.PI/30,"rad/s"],"°":[Math.PI/180,"rad"],"%":[.01,""],"mechanical hp":[745.6998715822702,"W"]};if(special[rawUnit]){const [scale,unit]=special[rawUnit];return {n,rawUnit,unit,value:n*scale,special:true};}
 const r=rawUnit.match(/^([pnµmcdkMGT]?)(m²|m³|Ω|Wb|Hz|VA|var|Pa|N|V|A|F|H|W|J|C|S|T|s|m|g)$/u);if(!r)return null;const power=r[2].endsWith("²")?2:r[2].endsWith("³")?3:1;const exp=exps[r[1]]*power;const value=n*10**exp;if(!Number.isFinite(value))return null;return {n,exp,prefix:r[1],rawUnit,unit:r[2],power,value};}
 function chain(source){const p=parse(source);if(!p||p.value===0||Math.abs(p.value)<1e-24||Math.abs(p.value)>1e24)return null;const u=p.unit,v=p.value;
 if(p.special){const first=fmt(p.n)+(p.rawUnit==="%"||p.rawUnit==="°"?"":" ")+p.rawUnit;if(p.rawUnit==="rpm"||p.rawUnit==="°"||p.rawUnit==="mechanical hp")return first+" ≈ "+fmt(v)+" "+u;if(p.rawUnit==="%")return first+" = "+fmt(v);if(["Wh","kWh","MWh"].includes(p.rawUnit))return first+" = "+fmt(v/1e6)+" MJ = "+sci(v)+" J";return first+" ≈ "+fmt(v)+" "+u;}
 const {n,exp,prefix,power}=p;const explicit=/[eE][+-]?\d|[×x*]\s*10/.test(String(source));if(!prefix&&!explicit&&Math.abs(v)>=1&&Math.abs(v)<1000)return null;if(prefix==="k"&&u==="g"&&!explicit)return null;
 let alt;if(power>1){alt=prefix==="m"?-2*power:prefix==="c"?-3*power:0;}else if(exp===-3)alt=-6;else if(exp<0)alt=exp+3;else if(exp>0)alt=exp-3;else alt=Math.floor((Math.log10(Math.abs(v))+1e-11)/3)*3;
 if(!prefix)alt=Math.floor((Math.log10(Math.abs(v))+1e-11)/(3*power))*3*power;
 const ap=Object.keys(exps).find(k=>exps[k]*power===alt),first=prefix?fmt(n)+" "+prefix+u:explicit?sci(v)+" "+u:fmt(v)+" "+u,middle=ap!==undefined&&ap!==prefix&&ap!==""?fmt(v/10**alt)+" "+ap+u:null,last=sci(v)+" "+u;
 return [...new Set([first,middle,last].filter(Boolean))].join(" = ");
 }
 function fromText(source){const re=new RegExp("(?<![\\w.,])("+numeric+")\\s*("+unitPattern+")(?![\\w²³/·^])","gu"),out=[];for(const m of String(source||"").matchAll(re)){const line=chain(m[0]);if(line&&!out.includes(line)&&line.includes(" "))out.push(line);if(out.length>=8)break;}return out;}
 return {parse,chain,fromText};})();
function veConversionHTML(question){const lines=veUnits.fromText(question);return lines.length?'<div class="ve-conversion-block"><strong>Unit conversion</strong>'+lines.map(s=>'<div>'+escapeHtml(s)+'</div>').join('')+'</div>':'';}
