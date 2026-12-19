import fs from 'node:fs';
import {veV3Registry} from '../api/_knowledge/v3-ocr-symbols.mjs';
const module=fs.readFileSync('api/_knowledge/v3-ocr-symbols.mjs','utf8');
const ui=fs.readFileSync('js/app.js','utf8');
const start=ui.indexOf('function veV3SymbolCanonical('),end=ui.indexOf('    function veV3CompareTokenLists(',start);
if(start<0||end<start)throw Error('OCR section missing');
const updated=ui.slice(0,start)+module.slice(module.indexOf('function veV3SymbolCanonical('),module.indexOf('export {')).trimEnd()+'\n'+ui.slice(end);
const py='api/_knowledge/v3_engine.py',s=fs.readFileSync(py,'utf8');
const engine=s.replace(/^SYMBOL_UNIT_ALIASES=.*$/m,'SYMBOL_UNIT_ALIASES='+JSON.stringify(veV3Registry().unitAliases));
if(!engine.includes('SYMBOL_UNIT_ALIASES='))throw Error('Python registry marker missing');
if(process.argv.includes('--check')){
 if(ui!==updated||engine!==s)throw Error('Stale registry. Run node tools/sync-symbols.mjs');
}else{fs.writeFileSync('js/app.js',updated);fs.writeFileSync(py,engine)}
