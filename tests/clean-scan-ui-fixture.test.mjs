import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {runInNewContext} from "node:vm";
import {extract,createCooldowns} from "../api/_scan/providers.mjs";
import {renderItem} from "../api/_scan/orchestrator.mjs";
const source=readFileSync(new URL("../js/app.js",import.meta.url),"utf8");
const renderer=source.slice(source.indexOf("function renderCleanTextResults(data)"),source.indexOf("async function solveCleanText()"));
class Node {
 constructor(tag){this.tag=tag;this.children=[];this.style={};this.textContent="";}
 append(...nodes){this.children.push(...nodes);}
 after(node){this.next=node;}
 setAttribute(k,v){this[k]=v;}
}
const flatten=n=>[n,...n.children.flatMap(flatten)];
test("actual frontend renderer respects all five output states in DOM fixture",()=>{
 const host=new Node("div"),document={getElementById:id=>id==="new-item-prompt"?{parentElement:host}:null,createElement:tag=>new Node(tag)};
 const item={id:"fixture",stem:"Example <script> literal",choices:[{letter:"A",text:"90 A"},{letter:"B",text:"4 A"}],type:"numeric"};
 const results=[
 renderItem(item,{status:"verified",letter:"B",result:{value:4,unit:"A"},source_binding:{method_id:"ohms_law_current"}}),
 renderItem(item,{status:"review",letter:"A",reviewPrompt:"Review: line or phase?",conditionalBranches:[{assumption:"both-line",value:13.8564,unit:"kW"},{assumption:"both-phase",value:24,unit:"kW"}]}),
 renderItem(item,{status:"near-match",letter:"A",result:{value:89.1,unit:"A",choice:{nearest:"A",delta:0.9}}}),
 renderItem(item,{status:"no-match",letter:"A",result:{value:7,unit:"A"}}),
 renderItem({...item,type:"theory"},{status:"study",letter:"A",reason:"Theory guidance"})
 ];
 runInNewContext(renderer+"\nrenderCleanTextResults(data);",{document,data:{results}});
 const cards=host.next.children.filter(n=>n.tag==="article");
 assert.equal(cards.length,5);
 assert.equal(flatten(cards[0]).filter(n=>n.style.fontWeight==="bold")[0].textContent,"B. 4 A");
 for(const c of cards.slice(1))assert.equal(flatten(c).filter(n=>n.style.fontWeight==="bold").length,0);
 const notes=flatten(cards[1]).filter(n=>n.textContent.includes("line values")||n.textContent.includes("phase values"));
 assert.equal(notes[0].textContent,"Likely: line values — 13.8564 kW");assert.equal(notes[1].textContent,"Alternative: phase values — 24 kW");
 assert.ok(flatten(cards[2]).some(n=>n.textContent.includes("Nearest choice: A")));
 assert.ok(flatten(cards[2]).some(n=>n.textContent==="89.1 A"));
 assert.ok(flatten(cards[3]).some(n=>n.textContent==="7 A"));
 assert.ok(flatten(cards[4]).some(n=>n.textContent==="Theory Guide"));
});
test("actual fallback traverses 503 and AbortError, parses retry header",async()=>{
 const c=createCooldowns();let n=0;
 const r=await extract({text:"fixture"},{freeKeys:{gemini:"fake",openrouter:"fake",groq:"fake"},cooldowns:c,now:()=>1000,fetcher:async()=>{
 n++;if(n===1)return {status:503,headers:{get:()=>"60"},json:async()=>({})};
 if(n===2)throw new DOMException("aborted","AbortError");
 return {status:429,headers:{get:()=>"120"},json:async()=>({error:{code:429}})};
 }});
 assert.equal(n,3);assert.deepEqual(r.attempts.map(a=>a.status),[503,"timeout",429]);
 assert.equal(r.attempts[0].retryAfter,60);assert.equal(c.check("gemini",1001).until,61000);
 assert.equal(c.check("openrouter",1001).until,16000);assert.equal(c.check("groq",1001).until,121000);
});
