import assert from "node:assert/strict";
import {loadQQ} from "../qq.mjs";
import {forward} from "../delivery.mjs";
import fs from "node:fs";
import {DatabaseSync} from "node:sqlite";
const db=new DatabaseSync(":memory:");
const samples=new Map();
if(process.env.MAIL_FIXTURES){
  const dir=process.env.MAIL_FIXTURES;
  for(const name of fs.readdirSync(dir)) samples.set(name,fs.readFileSync(dir+"/"+name));
}else{
  // Exercise byte transport with signatures and arbitrary binary data.
  for(const ext of ["docx","xlsx","pptx","zip","ofd","pdf","doc","xls","png","jpg","rar","7z","bin"]){
    const prefix=ext==="pdf"?"%PDF-1.7":"PK";
    samples.set("附件 "+ext+"."+ext,Buffer.concat([Buffer.from(prefix),Buffer.from(Array.from({length:32769},(_,i)=>i%256))]));
  }
  samples.set("文本.txt",Buffer.from("中文正文\r\n"));
  samples.set("原本就是编码文本.txt",Buffer.from("UEsDBAoAAAAA"));
}
const names=[...samples.keys()];
for(const group of [...names.map(name=>[name]),names]){
 const files=group.map((name,i)=>({name,url:"/defaultroot/download/"+i}));
 const payload=await loadQQ({mailid:"fixture",attached:true,mailsubject:"通知"},"https://example.invalid/",async url=>{
   if(url.pathname.includes("Detail"))return Response.json({content:"请查收附件",files});
   const name=group[Number(url.pathname.split("/").pop())];
   return new Response(samples.get(name),{headers:{"content-type":name.endsWith(".pdf")?"application/pdf":"application/octet-stream"}});
 });
 let sent;
 await forward({MAIL_FROM:"a@example.invalid",TRANS_TO_MAIL:"123@qq.com",MAIL_STATE:{withSession:()=>({prepare:sql=>({bind:(...args)=>({run:()=>db.prepare(sql).run(...args)}),run:()=>db.exec(sql)})})},EMAIL:{send:async m=>{sent=m;return {messageId:"mock"}}}},payload);
 assert.equal(sent.text,"通知\n\n请查收附件");
 assert.equal(sent.html,payload.html);
 assert.deepEqual(sent.attachments.map(a=>a.filename),group);
 for(const a of sent.attachments){
   assert.ok(a.content instanceof ArrayBuffer);
   assert.deepEqual(Buffer.from(a.content),samples.get(a.filename));
   assert.equal(a.type,a.filename.endsWith(".pdf")?"application/pdf":"application/octet-stream");
 }
}
