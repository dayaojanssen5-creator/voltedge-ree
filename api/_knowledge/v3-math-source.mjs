// Source-only mathematical templates. Full stem matching; no printed option values
// participate in the plan. Unrecognized or qualified questions remain on the AI path.
const supers='⁰¹²³⁴⁵⁶⁷⁸⁹⁻⁺',plain='0123456789-+';
// Superscript normalization must not turn ordinary y(0) into y^0.
const stemOf=q=>{
 const raw=String(typeof q==='string'?q:q?.question??'');
 const marks=[...raw.matchAll(/(?:^|\n)\s*([A-D])[.)]\s+/g)];
 if(marks.length!==4||marks.map(m=>m[1]).join('')!=='ABCD')return '';
 return raw.slice(0,marks[0].index).trim().replace(/^\d+[.)]\s+/,'').replace(/[−–]/g,'-').replace(/[′’]/g,"'").replace(/[₀₁₂]/g,c=>String('₀₁₂'.indexOf(c))).replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁻⁺]+/g,m=>'^('+[...m].map(c=>plain[supers.indexOf(c)]).join('')+')').replace(/\s+/g,' ').replace(/\s*=\s*/g,'=').trim().replace(/[.?]$/,'');
};
const N='[+-]?(?:\\d+(?:\\.\\d+)?|\\.\\d+)';
const expr='[0-9xyie+*/().^ ln-]{1,100}';
const re=p=>new RegExp('^'+p+'[.?]?$','i');
const nums=s=>s.match(new RegExp(N,'g'))||[];
const words={one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10};
const numberWord=s=>String(words[s.toLowerCase()]??s);
const matrix=s=>{
 if(!/^(?:\(\s*[+-]?\d+(?:\.\d+)?(?:\s*,\s*[+-]?\d+(?:\.\d+)?){1,2}\s*\)(?:\s*,?\s*(?:and\s+)?|$)){2,3}$/i.test(s))return null;
 const rows=[...s.matchAll(/\(([^)]+)\)/g)].map(m=>nums(m[1]));
 return rows.length>=2&&rows.every(r=>r.length===rows.length)?rows:null;
};
const product=s=>/i/.test(s)&&/^\([^()]+\)\s*\*?\s*\([^()]+\)$/.test(s);
const p=(method,givens,output_unit='1')=>({model:'math_registered',method,givens,output_unit});
export function mathSourcePlan(q){
 if(typeof q!=='string'&&q?.needsImage!==false)return null;
 const s=stemOf(q); if(!s||s.length>400)return null;
 let m;
 if(m=s.match(re("(?:If|For) f\\(x\\)=("+expr+"), (?:find|evaluate) f'\\(("+N+")\\)")))return p('derivative',{expression:m[1],at:m[2]});
 if(m=s.match(re('(?:Evaluate|Find) the derivative of ('+expr+') at x=('+N+')')))return p('derivative',{expression:m[1],at:m[2]});
 if(m=s.match(re('Evaluate the definite integral of ('+expr+') from (?:x=)?('+expr+') to (?:x=)?('+expr+')')))return p('integral',{expression:m[1],lower:m[2],upper:m[3]});
 if(m=s.match(re('Find the (determinant|larger eigenvalue) of the (?:([23])×([23]) )?matrix with rows (.+)'))){const rows=matrix(m[4]);return rows&&(!m[2]||(Number(m[2])===rows.length&&Number(m[3])===rows.length))?p(m[1].toLowerCase()==='determinant'?'determinant':'larger_eigenvalue',{rows}):null;}
 if(m=s.match(re('The square matrix has rows (.+)\\. Determine its trace'))){const rows=matrix(m[1]);return rows?p('trace',{rows}):null;}
 if(m=s.match(re('(?:Evaluate|Find) the derivative of f\\(x\\)\\s*=\\s*('+expr+') at x\\s*=\\s*('+N+')')))return p('derivative',{expression:m[1],at:m[2]});
 if(m=s.match(re('Two fair dice are rolled\\. What is the probability that their sum is (\\d+)')))return p('dice_sum',{sum:m[1]});
 if(m=s.match(re('Find the magnitude of the complex number [a-z]\\s*=\\s*([0-9ij+ .-]+)')))return /[ij]/.test(m[1])&&!/i.*j|j.*i/.test(m[1])?p('complex_magnitude',{expression:m[1].replace(/j/g,'i')}):null;
 if(m=s.match(re('Evaluate ∫('+N+')\\^\\(('+N+')\\)\\s*('+expr+')\\s+dx')))return p('integral',{lower:m[1],upper:m[2],expression:m[3]});
 if(m=s.match(re('Two fair six-sided dice are rolled independently\\. What is the probability their sum equals (\\d+)')))return p('dice_sum',{sum:m[1]});
 if(m=s.match(re('A fair die is rolled twice independently\\. What is the probability of getting a ([1-6]) on exactly one roll')))return p('die_exactly_one',{face:m[1]});
 if(m=s.match(re('A bag contains (\\d+) red and (\\d+) blue balls\\. Two balls are drawn without replacement\\. Find the probability that both are red')))return p('two_red',{red:m[1],blue:m[2]});
 if(m=s.match(re('Compute the population (standard deviation|variance) of the (?:values|data) ('+N+'(?:,\\s*'+N+')+)')))return p(m[1].toLowerCase()==='variance'?'population_variance':'population_sd',{values:nums(m[2])});
 if(m=s.match(re('A sample consists of ('+N+'(?:,\\s*(?:and )?'+N+')+)\\. Find the sample variance, using denominator n-1')))return p('sample_variance',{values:nums(m[1])});
 if(m=s.match(re('Find the magnitude of ('+expr+')')))return /i/.test(m[1])?p('complex_magnitude',{expression:m[1]}):null;
 if(m=s.match(re('Find the product ('+expr+')')))return product(m[1])?p('complex_product',{expression:m[1]}):null;
 if(m=s.match(re('Determine ('+expr+')')))return /i/.test(m[1])?p('complex_real',{expression:m[1]}):null;
 if(m=s.match(re('Find the perpendicular distance from point \\(('+N+'),\\s*('+N+')\\) to line ('+expr+')=0')))return p('point_line_distance',{x:m[1],y:m[2],expression:m[3]});
 if(m=s.match(re('Find the distance between points \\(('+N+'),\\s*('+N+')\\) and \\(('+N+'),\\s*('+N+')\\)')))return p('point_distance',{x1:m[1],y1:m[2],x2:m[3],y2:m[4]});
 if(m=s.match(re('Find the slope of a line perpendicular to the line ('+expr+')=('+N+')')))return p('perpendicular_slope',{expression:m[1],rhs:m[2]});
 if(m=s.match(re('An arithmetic (?:progression|sequence) has first term ('+N+') and common difference ('+N+')\\. Find (?:the sum of its first (\\d+) terms|the (\\d+)(?:st|nd|rd|th) term)')))return p(m[3]?'ap_sum':'ap_term',{first:m[1],difference:m[2],n:m[3]||m[4]});
 if(m=s.match(re('A geometric series has first term ('+N+') and (?:common )?ratio ('+N+')\\. Find the sum of its first (\\w+) terms')))return p('gp_sum',{first:m[1],ratio:m[2],n:numberWord(m[3])});
 if(m=s.match(re('(?:For dy/dx|Solve y\')=('+N+')y with y\\(0\\)=('+N+')(?:, find y|\\. Evaluate y) at x=('+expr+')')))return p('exponential_ode',{rate:m[1],initial:m[2],at:m[3]});
 if(m=s.match(re("Solve y'([+-])("+N+")y=0, y\\(0\\)=("+N+")\\. Find y at x=("+expr+")")))return p('exponential_ode',{rate:String((m[1]==='+'?-1:1)*Number(m[2])),initial:m[3],at:m[4]});
 if(m=s.match(re('Two sides of a triangle are ('+N+') and ('+N+') (cm|m), enclosing an angle of ('+N+') degrees\\. Find the length of the opposite side')))return p('cosine_rule',{a:m[1],b:m[2],degrees:m[4]},m[3]);
 if(m=s.match(re('A triangle has sides ('+N+') and ('+N+') enclosing a ('+N+')-degree angle\\. Find the third side, nearest '+N)))return p('cosine_rule',{a:m[1],b:m[2],degrees:m[3]});
 if(m=s.match(re('A right triangle has hypotenuse ('+N+') (cm|m) and one leg ('+N+') \\2\\. Determine the other leg')))return p('right_leg',{hypotenuse:m[1],leg:m[3]},m[2]);
 if(m=s.match(re('How many distinct committees of (\\d+) can be selected from (\\d+) people(?: if order does not matter|, with order irrelevant)')))return p('combination',{n:m[2],k:m[1]});
 if(m=s.match(re('How many ordered (\\d+)-position arrangements can be formed from (\\d+) distinct objects without repetition')))return p('permutation',{n:m[2],k:m[1]});
 if(m=s.match(re('(?:For positive x, solve|Solve) log base ('+N+') of \\(('+expr+')\\)=('+N+')')))return p('log_equation',{base:m[1],expression:m[2],power:m[3],positive:s.startsWith('For positive')});
 if(m=s.match(re('Find the (?:real )?roots of ('+expr+')\\s*=\\s*0')))return p('quadratic_roots',{expression:m[1]});
 if(m=s.match(re('Find the sum of the first (\\d+) terms of an arithmetic progression with first term ('+N+') and common difference ('+N+')')))return p('ap_sum',{n:m[1],first:m[2],difference:m[3]});
 if(m=s.match(re('Find the positive root of ('+expr+')=0')))return p('positive_root',{expression:m[1]});
 if(m=s.match(re('A rectangle has perimeter ('+N+') (cm|m)\\. (?:What is|Determine) its maximum possible area')))return p('rectangle_max',{perimeter:m[1]},m[2]+'²');
 if(m=s.match(re('Starting with x0=('+N+'), perform one Newton-Raphson iteration for ('+expr+')=0')))return p('newton_step',{at:m[1],expression:m[2]});
 if(m=s.match(re('Using one Newton-Raphson iteration for f\\(x\\)=('+expr+') from x0=('+N+'), find x1')))return p('newton_step',{expression:m[1],at:m[2]});
 if(m=s.match(re('For f\\(x\\)=('+expr+') over all real x, find the minimum value')))return p('quadratic_min',{expression:m[1]});
 if(m=s.match(re('Apply one bisection step to f\\(x\\)=('+expr+') on \\[('+N+'),('+N+')\\]\\. What is the midpoint evaluated in that first step')))return p('bisection_mid',{expression:m[1],lower:m[2],upper:m[3]});
 if(m=s.match(re('Solve ('+expr+')=('+N+') and ('+expr+')=('+N+')\\. Find x')))return p('linear_system_x',{left1:m[1],right1:m[2],left2:m[3],right2:m[4]});


 // Explicit alternate wording; mathematical targets are selected from stems alone.
 if(m=s.match(re('How many distinct unordered groups of (\\d+) can be selected from (\\d+) people')))return p('combination',{n:m[2],k:m[1]});
 if(m=s.match(re('Two sides of a triangle are ('+N+') (cm|m) and ('+N+') \\2 with included angle ('+N+')(?:°| degrees)\\. Determine the opposite side')))return p('cosine_rule',{a:m[1],b:m[3],degrees:m[4]},m[2]);
 if(m=s.match(re('A bag (?:has|contains) (\\d+) red balls and (\\d+) blue balls\\. Draw two without replacement\\. Find the probability that both are (blue|red)')))return p(m[3].toLowerCase()==='blue'?'two_blue':'two_red',{red:m[1],blue:m[2]});
 if(m=s.match(re('Apply one Newton-Raphson iteration from x0=('+N+') to f\\(x\\)=('+expr+')\\. Find x1')))return p('newton_step',{at:m[1],expression:m[2]});
 if(m=s.match(re('Find the larger root of ('+expr+')=0')))return p('larger_root',{expression:m[1]});
 if(m=s.match(re('A geometric series (?:begins with|has first term) ('+N+') and common ratio ('+N+')\\. Determine the sum of its first (\\d+) terms')))return p('gp_sum',{first:m[1],ratio:m[2],n:m[3]});
 if(m=s.match(re('Solve dy/dx=('+N+')y with y\\(0\\)=('+N+')\\. Find y at x=('+expr+')')))return p('exponential_ode',{rate:m[1],initial:m[2],at:m[3]});
 if(m=s.match(re('Determine the modulus of the complex number ([0-9ij+ .-]+)')))return /[ij]/.test(m[1])&&!/i.*j|j.*i/.test(m[1])?p('complex_magnitude',{expression:m[1].replace(/j/g,'i')}):null;
 if(m=s.match(re('For the data ('+N+'(?:,\\s*'+N+')+), compute the sample variance using denominator n-1')))return p('sample_variance',{values:nums(m[1])});
 if(m=s.match(re('Find the distance between \\(('+N+'),\\s*('+N+')\\) and \\(('+N+'),\\s*('+N+')\\)')))return p('point_distance',{x1:m[1],y1:m[2],x2:m[3],y2:m[4]});
 if(m=s.match(re('An arithmetic (?:sequence|progression) has first term ('+N+') and common difference ('+N+')\\. Find term number (\\d+)')))return p('ap_term',{first:m[1],difference:m[2],n:m[3]});
 if(m=s.match(re('Find the perpendicular distance from point \\(('+N+'),\\s*('+N+')\\) to the line ('+expr+')=0')))return p('point_line_distance',{x:m[1],y:m[2],expression:m[3]});
 // Alternative source structures for the same bounded mathematical methods.
 if(m=s.match(re('Differentiate f\\(x\\)=('+expr+') and evaluate the result at x=('+N+')')))return p('derivative',{expression:m[1],at:m[2]});
 if(m=s.match(re('Find the definite integral of ('+expr+') between x=('+expr+') and x=('+expr+')')))return p('integral',{expression:m[1],lower:m[2],upper:m[3]});
 if(m=s.match(re('Calculate the determinant for matrix rows (.+)'))){const rows=matrix(m[1]);return rows?p('determinant',{rows}):null;}
 if(m=s.match(re('Find the population variance for the numbers ('+N+'(?:,\\s*'+N+')+)')))return p('population_variance',{values:nums(m[1])});
 if(m=s.match(re('Calculate the distance from \\(('+N+'),\\s*('+N+')\\) to \\(('+N+'),\\s*('+N+')\\)')))return p('point_distance',{x1:m[1],y1:m[2],x2:m[3],y2:m[4]});
 if(m=s.match(re('Find term (\\d+) of an arithmetic sequence with initial term ('+N+') and difference ('+N+')')))return p('ap_term',{n:m[1],first:m[2],difference:m[3]});
 if(m=s.match(re('Find the number of unordered selections of (\\d+) distinct members from (\\d+) people')))return p('combination',{n:m[2],k:m[1]});
 if(m=s.match(re('From a rectangle of perimeter ('+N+') (cm|m), find the largest possible area')))return p('rectangle_max',{perimeter:m[1]},m[2]+'²');
 if(m=s.match(re('Compute a single Newton-Raphson step from x0=('+N+') for f\\(x\\)=('+expr+')')))return p('newton_step',{at:m[1],expression:m[2]});
 if(m=s.match(re('Compute the minimum over real x of ('+expr+')')))return p('quadratic_min',{expression:m[1]});
 if(m=s.match(re('Calculate the product of ('+expr+')')))return product(m[1])?p('complex_product',{expression:m[1]}):null;
 return null;
}
export function mathEvidence(plan,question){
 const rebuilt=mathSourcePlan(question);
 return !!rebuilt&&JSON.stringify(rebuilt)===JSON.stringify(plan);
}
