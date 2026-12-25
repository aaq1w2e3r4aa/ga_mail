import assert from "node:assert/strict";
import vm from "node:vm";
import fs from "node:fs";
const ctx={crypto,URL,Headers,readControl:async()=>({enabled:true,changed:1}),DurableObject:class{constructor(ctx){this.ctx=ctx}}};
const source=fs.readFileSync(new URL("../worker.js",import.meta.url),"utf8");
vm.runInNewContext(source.replace(/^import .*$/gm,"").split("\nexport {")[0],ctx);
const data=new Map();
const storage={transaction:fn=>fn({get:k=>data.get(k),put:(k,v)=>data.set(k,v),delete:k=>data.delete(k)})};
let count=0;
ctx.createNotificationSession=async()=>({usertoken:String(++count),jsessionid:"cookie",empInfo:"{}"});
const ok=()=>Response.json({result:true,data0:[]});
const expired=()=>new Response(null,{status:302,headers:{location:"/defaultroot/login.jsp"}});
async function run(...responses){
 const store=new ctx.MailRetryCoordinator({storage});
 const key="[1]";
 const scan=await store.beginScan(key);
 assert.equal(await store.beginScan(key),null);
 ctx.tcpFetch=async()=>responses.shift()();
 try{await ctx.readWithSession({},store,scan,key,false,{add(){}})}
 finally{await store.endScan(scan.id)}
}
await run(ok);
await run(ok);
assert.equal(count,1);
await assert.rejects(run(()=>new Response("error",{status:503})),/503/);
await run(ok);
assert.equal(count,1);
await run(expired,ok);
assert.equal(count,2);
await assert.rejects(run(expired,expired),/OA_SESSION_EXPIRED/);
assert.equal(count,3);
assert.equal(data.has("mailSession"),false);
