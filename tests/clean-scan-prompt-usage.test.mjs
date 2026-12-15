import test from "node:test";
import assert from "node:assert/strict";
import {extractionPrompt,groqPayload} from "../api/_scan/contract.mjs";
import {requestFor,reportedUsage,extract} from "../api/_scan/providers.mjs";
test("task-specific extraction instructions are scoped without changing the schema",()=>{
 const text="The SI unit of magnetic flux is ____.";
 const basic=extractionPrompt({text});
 assert.ok(basic.includes("do not solve"));
 assert.ok(basic.includes("never infer givens from choices"));
 assert.ok(!basic.includes("inductive_reactance"));
 assert.ok(!basic.includes("unreadable"));
 assert.ok(extractionPrompt({text:"Series RLC circuit"}).includes("inductive_reactance"));
 const image={mimeType:"image/png",data:"fixture"};
 assert.ok(extractionPrompt({image}).includes("unreadable"));
 assert.equal(groqPayload(text).messages[0].content,basic);
 assert.equal(groqPayload(text).reasoning_effort,"low");
 assert.equal(requestFor("gemini",{text},"fake").body.systemInstruction.parts[0].text,basic);
 assert.equal(requestFor("openrouter",{text,image},"fake").body.messages[0].content,extractionPrompt({text,image}));
});
test("provider usage is preserved without inventing totals or counting reasoning twice",()=>{
 assert.deepEqual(reportedUsage("groq",{usage:{prompt_tokens:180,completion_tokens:90,completion_tokens_details:{reasoning_tokens:20},total_tokens:270}}),{inputTokens:180,outputTokens:90,reasoningTokens:20,totalTokens:270});
 assert.deepEqual(reportedUsage("gemini",{usageMetadata:{promptTokenCount:100,candidatesTokenCount:20,thoughtsTokenCount:5,totalTokenCount:125}}),{inputTokens:100,outputTokens:20,reasoningTokens:5,totalTokens:125});
 assert.equal(reportedUsage("groq",{}),null);
 assert.equal(reportedUsage("openrouter",{usage:{prompt_tokens:-1,completion_tokens:"5"}}),null);
 assert.deepEqual(reportedUsage("groq",{usage:{prompt_tokens:0}}),{inputTokens:0,outputTokens:null,reasoningTokens:null,totalTokens:null});
});
test("usage reaches scan attempt diagnostics even for invalid output",async()=>{
 const result=await extract({text:"fixture"},{only:"groq",freeKeys:{groq:"fake"},fetcher:async()=>({status:200,json:async()=>({usage:{prompt_tokens:10,completion_tokens:5,total_tokens:15},choices:[{message:{content:"invalid"}}]})})});
 assert.equal(result.attempts[0].usage.totalTokens,15);
 assert.equal(result.attempts[0].status,"invalid-provider-output");
});
