import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const f=readFileSync(new URL('../js/app.js',import.meta.url),'utf8');
const api=new Function(f.slice(f.indexOf('    function veV3CreatePerformanceMonitor('),f.indexOf('    async function handleImageScanAndSolve('))+'return {veV3CreatePerformanceMonitor,veV3PerformanceText};')();
const {veV3CreatePerformanceMonitor,veV3PerformanceText}=api;
const response={performanceV3:{schemaVersion:1,requestMs:55,providerCalls:1,providerHeaderWaitMs:20,planSelectionMs:2,pythonRoundTripMs:10,answerVerificationMs:1,quotaReservations:1}};
test('wall and active processing differ only by inter-run waiting; freeze on completion',()=>{
 let clock=0;const m=veV3CreatePerformanceMonitor(()=>clock);
 m.startRun();clock=100;const stop=m.begin('imagePreparation');clock=150;stop();clock=170;stop();clock=200;m.finishRun();
 clock=900;assert.equal(m.snapshot().wallMs,200);m.startRun();clock=1000;m.finishRun();clock=2000;
 const s=m.snapshot();assert.equal(s.wallMs,1000);assert.equal(s.activeMs,300);assert.equal(s.retryWaitMs,700);assert.equal(s.browserStagesMs.imagePreparation,50);assert.equal(s.counts.runs,2);
});
test('nested server times are not added to client active time',async()=>{
 let clock=0;const m=veV3CreatePerformanceMonitor(()=>clock);m.startRun();
 await m.request('solveRequest',async()=>{clock+=100;return response;});m.finishRun();
 const s=m.snapshot();assert.equal(s.activeMs,100);assert.equal(s.browserStagesMs.solveRequest,100);assert.equal(s.otherActiveMs,0);assert.equal(s.serverWithinRequests.requestMs,55);assert.equal(s.serverWithinRequests.providerCalls,1);assert.equal(s.counts.browserRequests,1);assert.ok(veV3PerformanceText(s).includes('0.10 s'));
});
test('missing telemetry is not reported as zero actual provider usage',async()=>{
 let clock=0;const m=veV3CreatePerformanceMonitor(()=>clock);m.startRun();
 await m.request('extractionRequest',async()=>{clock+=120;return {};});m.finishRun();const s=m.snapshot();assert.equal(s.serverWithinRequests.missingResponses,1);assert.equal(s.serverWithinRequests.responses,0);assert.ok(veV3PerformanceText(s).includes('Provider calls dispatched: Unknown'));
});
test('failed request counts once and retains returned timing',async()=>{
 let clock=0;const m=veV3CreatePerformanceMonitor(()=>clock);m.startRun();
 try{await m.request('rereadRequest',async()=>{clock=80;throw Object.assign(new Error('unavailable'),response);});}catch{}
 m.finishRun();const s=m.snapshot();assert.equal(s.counts.failedBrowserRequests,1);assert.equal(s.counts.browserRequests,1);assert.equal(s.serverWithinRequests.responses,1);assert.equal(s.browserStagesMs.rereadRequest,80);
});
test('invalid server measurements are unavailable, not trusted',async()=>{
 let clock=0;const m=veV3CreatePerformanceMonitor(()=>clock);m.startRun();
 await m.request('solveRequest',async()=>{clock=20;return {performanceV3:{...response.performanceV3,providerCalls:-1}};});m.finishRun();assert.equal(m.snapshot().serverWithinRequests.missingResponses,1);
});
test('unexecuted phases are distinct from measured zero',()=>{
 const m=veV3CreatePerformanceMonitor(()=>0);m.startRun();m.begin('imagePreparation')();m.finishRun();const s=m.snapshot();assert.equal(s.browserStagesMs.imagePreparation,0);assert.equal(s.browserStagesMs.localOcr,undefined);assert.ok(veV3PerformanceText(s).includes('Local OCR (setup, rotations, cleanup): Not measured'));
});
test('separate uploads do not inherit counters',()=>{
 const a=veV3CreatePerformanceMonitor(()=>0),b=veV3CreatePerformanceMonitor(()=>0);a.count('localOcrPasses');assert.equal(b.snapshot().counts.localOcrPasses,undefined);
});
