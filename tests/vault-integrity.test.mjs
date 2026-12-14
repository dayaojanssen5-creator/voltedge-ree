import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const content=readFileSync(new URL('../data/vault.js',import.meta.url),'utf8');
function parseVault(text){
 const marker='const vaultData = [';
 const i=text.indexOf(marker);
 assert.ok(i>=0,'Vault data declaration missing');
 const tail=text.slice(i+'const vaultData = '.length);
 const end=tail.search(/\r?\n\s*\];/);
 assert.ok(end>=0,'Vault data terminator missing');
 return JSON.parse(tail.slice(0,end)+']');
}
const entries=parseVault(content);
const normalize=s=>s.normalize('NFKC').trim().toLowerCase().replace(/\s+/g,' ');
test('Vault contains valid EE, ESAS and Math entries',()=>{
 assert.ok(Array.isArray(entries)&&entries.length>0);
 for(const entry of entries){
  assert.ok(['EE','ESAS','MATH'].includes(entry.cat),'Invalid subject');
  assert.ok(['FORMULA','THEORY'].includes(entry.type),'Invalid entry type');
  assert.ok(typeof entry.title==='string'&&entry.title.trim(),'Missing title');
 }
 for(const subject of ['EE','ESAS','MATH'])for(const type of ['FORMULA','THEORY'])
  assert.ok(entries.some(e=>e.cat===subject&&e.type===type),subject+' '+type+' missing');
});
test('Vault has no normalized duplicate subject/title entries',()=>{
 const keys=entries.map(e=>e.cat+'|'+normalize(e.title));
 assert.equal(new Set(keys).size,keys.length);
});
test('Formula and theory entries contain required content',()=>{
 for(const e of entries){
  const value=e.type==='FORMULA'?e.formula:e.answer;
  assert.ok(typeof value==='string'&&value.trim(),'Missing content: '+e.title);
 }
});
