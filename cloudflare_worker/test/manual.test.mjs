import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import {forward} from "../delivery.mjs";
import {loadQQ} from "../qq.mjs";
const read=f=>fs.readFileSync(new URL("../"+f,import.meta.url),"utf8");
const sent=[];
const ctx={audit:async()=>{},errorCode:e=>e.message,URL,URLSearchParams,Headers,Response,DurableObject:class{},loadQQ,forward,connect:null,
  readControl:async()=>({enabled:1,changed:7}),
  audit:async()=>{},errorCode:e=>e.message};
vm.runInNewContext(read("worker.js").replace(/^import .*$/gm,"").split("\nexport {")[0],ctx);
ctx.tcpFetch=async url=>{
  const path=new URL(url);
  if(path.pathname.endsWith("receiveBox.controller")){
    assert.equal(path.searchParams.get("curpage"),"2");
    return Response.json({result:1,data0:[{mailid:4,mailsubject:"测试",mailposttime:"2020-01-01"}]});
  }
  if(path.pathname.endsWith("receiveMailDetail.controller"))return Response.json({content:"正文",attachments:[{url:"/defaultroot/download/a",name:"test.bin"}]});
  if(path.pathname.endsWith("/download/a"))return new Response(new Uint8Array([65,66]));
  throw Error("unexpected");
};
const env={TRANS_TO_MAIL:"123@qq.com",MAIL_FROM:"notify@example.com",EMAIL:{send:async m=>{sent.push(m);return {messageId:"ok"}}}};
const post=(extra={},cookie="JSESSIONID=fake",origin="https://test.invalid")=>ctx.worker_default.fetch(new Request("https://test.invalid/__send-qq",{method:"POST",headers:{origin,cookie,"content-type":"application/json","Emp-Info":JSON.stringify({usertoken:"session"})},body:JSON.stringify({token:"session",id:"4",page:2,count:1,...extra})}),env);
assert.equal((await post({},"")).status,401);
assert.equal((await post({},undefined,"https://else.invalid")).status,403);
assert.equal((await post({id:"5"})).status,409);
assert.equal((await post({count:2})).status,422);
assert.equal(sent.length,0);
const response=await post({to:"else@qq.com"});
assert.equal(response.status,200,await response.text());
assert.equal(sent.length,1);
assert.equal(sent[0].to,env.TRANS_TO_MAIL);
assert.match(sent[0].text,/正文/);
assert.ok(sent[0].attachments[0].content instanceof ArrayBuffer);
assert.equal(sent[0].attachments[0].content.byteLength,2);
const app=read("public/app.js");
const button={},result={classList:{toggle(){}}},head={querySelector:s=>s===".qq-send"?button:result},detail={};
const ui={document:{querySelector:s=>s==="#mailDetail"?detail:head},state:{mailPageNo:2,token:"session"},escapeHtml:String,confirm:()=>true,makeEmpInfo:()=>"{}",getCurrentDeptId:()=>"",fetch:async(url,opts)=>{
  assert.equal(url,"/__send-qq");
  assert.equal(JSON.parse(opts.body).id,"4");
  return Response.json({message:"accepted"});
}};
vm.runInNewContext(app.slice(app.indexOf("function renderMailDetail("),app.indexOf("function sanitizeHtml(")),ui);
ui.renderMailDetail({id:4,subject:"历史邮件"});
assert.match(detail.innerHTML,/转发正文和附件到 QQ 邮箱/);
await button.onclick();
assert.equal(result.textContent,"accepted");
assert.equal(button.disabled,false);
