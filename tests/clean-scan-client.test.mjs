import test from "node:test";
import assert from "node:assert/strict";
import {createHmac} from "node:crypto";
import {createPythonClient} from "../api/_scan/python-client.mjs";
const env={VERCEL_ENV:"preview",VERCEL_GIT_COMMIT_REF:"scan-clean-rebuild",CLEAN_SCAN_ENABLED:"true",CLEAN_SCAN_SECRET:"x".repeat(32),VERCEL_URL:"example.vercel.app"};
test("production and wrong branch disabled",()=>{assert.equal(createPythonClient({env:{...env,VERCEL_ENV:"production"}}),null);assert.equal(createPythonClient({env:{...env,VERCEL_GIT_COMMIT_REF:"main"}}),null);});
test("signed same-deployment request",async()=>{const client=createPythonClient({env,fetcher:async(url,opt)=>{assert.equal(url,"https://example.vercel.app/api/python-clean");assert.equal(opt.redirect,"error");assert.equal(opt.headers["X-Clean-Signature"],createHmac("sha256",env.CLEAN_SCAN_SECRET).update(opt.headers["X-Clean-Time"]+"."+opt.body).digest("hex"));return {status:200,json:async()=>({results:[{id:"item",result:{value:15}}]})};}});assert.deepEqual(await client({method:"test"}),{value:15});});
test("failed Python response stays failure",async()=>{const client=createPythonClient({env,fetcher:async()=>({status:403})});await assert.rejects(client({}),/python-http-403/);});
