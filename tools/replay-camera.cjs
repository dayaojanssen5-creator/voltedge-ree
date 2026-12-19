// Local, no uploads or transcript logging. Pass an image path. ImageMagick and Tesseract CLI required.
const {execFileSync:run}=require('node:child_process'),fs=require('node:fs');
const src=fs.readFileSync('js/app.js','utf8');
const [maps,flat,anchors,margin,digits]=Function(src.slice(src.indexOf('    function veV3PageMaps('),src.indexOf('    async function veV3ReadSpread('))+';return [veV3PageMaps,veV3FlattenPage,veV3PageAnchors,veV3MarginEvidence,veV3DigitEvidence]')();
const file=require('node:path').resolve(process.argv[2]);
const raw=run('convert',[file,'-auto-orient','-resize','2400x2400>','-depth','8','pgm:-'],{maxBuffer:12000000});
const header=/^P5\s+(\d+)\s+(\d+)\s+255\s/.exec(raw.subarray(0,128).toString('ascii'));
if(!header)throw Error('Expected binary graymap');
const w=+header[1],h=+header[2],gray=raw.subarray(header[0].length);
if(gray.length!==w*h)throw Error('Invalid dimensions');
const parts=maps(gray,w,h);
const read=(input,psm)=>run('tesseract',['stdin','stdout','--psm',String(psm)],{input,env:{...process.env,OMP_THREAD_LIMIT:'1'}}).toString();
const baselineText=read(raw,3);
const report={w,h,baseline:anchors(baselineText),columns:[]};
// Optional synthetic fixture ground truth. Report counts, not source text.
const expected=process.argv[3]?JSON.parse(fs.readFileSync(process.argv[3],'utf8')):null;
const score=(text,rows)=>{
 const blocks=Function(src.slice(src.indexOf('    function veV3LocalBlocks('),src.indexOf('    function veV3CameraIssues('))+';return veV3LocalBlocks')()(text,rows.map(r=>r.id));
 const matches=rows.map(r=>{
   const actual=blocks.get(r.id)||'';
   const values=actual.match(/supplies\s*([0-9.]+)\s*V\s*across\s*([0-9.]+)\s*ohms/i);
   return {id:r.id,voltage:!!values&&Number(values[1])===Number(r.voltage),resistance:!!values&&Number(values[2])===Number(r.resistance)};
 });
 return {items:rows.length,voltage:matches.filter(r=>r.voltage).length,resistance:matches.filter(r=>r.resistance).length,both:matches.filter(r=>r.voltage&&r.resistance).length,missed:matches.filter(r=>!r.voltage||!r.resistance).map(r=>r.id)};
};
if(expected)report.baselineQuantities=score(baselineText,expected);
const columnText=[];
(async()=>{
for(const part of parts){
 const {pixels,W,H}=flat(part,w,h);
 const pgm=({pixels,W,H})=>Buffer.concat([Buffer.from('P5\n'+W+' '+H+'\n255\n'),Buffer.from(pixels)]);
 const ocr=(crop,args)=>run('tesseract',['stdin','stdout',...args],{input:pgm(crop),env:{...process.env,OMP_THREAD_LIMIT:'1'}}).toString();
 const dir=fs.mkdtempSync(require('node:path').join(require('node:os').tmpdir(),'ve-ocr-'));
 let text,tsv;
 try{
   const base=require('node:path').join(dir,'column');
   run('tesseract',['stdin',base,'--psm','6','txt','tsv'],{input:pgm({pixels,W,H}),env:{...process.env,OMP_THREAD_LIMIT:'1'}});
   text=fs.readFileSync(base+'.txt','utf8');
   tsv=fs.readFileSync(base+'.tsv','utf8');
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
 const evidence=await margin({tsv},anchors(text),pixels,W,H,crop=>ocr(crop,['--psm','8','-c','tessedit_char_whitelist=0123456789']),()=>false);
 const digitEvidence=await digits({tsv},anchors(text),pixels,W,H,crop=>ocr(crop,['--psm','8','-c','tessedit_char_whitelist=0123456789.-']),()=>false);
 columnText.push(text);
 report.columns.push({start:part.l,end:part.a,anchors:anchors(text),evidence,digitEvidence});
}
if(expected)report.columnQuantities=score(columnText.join('\n'),expected);
console.log(JSON.stringify(report,null,2));

})().catch(err=>{console.error(err);process.exitCode=1});
