import {DatabaseSync} from "node:sqlite";
import assert from "node:assert/strict";
import {queueQQ,processQQ,loadQQ} from "../qq.mjs";
const db=new DatabaseSync(":memory:");
db.exec("CREATE TABLE mail_notifications(mail_id TEXT PRIMARY KEY,status TEXT); INSERT INTO mail_notifications VALUES('old','sent'); CREATE TABLE program_control(id INTEGER,enabled INTEGER,changed INTEGER); INSERT INTO program_control VALUES(1,1,1)");
const session={prepare(sql){
  const p=db.prepare(sql);
  const bind=(...args)=>({run:()=>p.run(...args),first:()=>p.get(...args),all:()=>({results:p.all(...args)})});
  return {...bind(),bind};
}};
const sent=[];
const env={MAIL_STATE:{withSession:()=>session},MAIL_FROM:"test@test.invalid",TRANS_TO_MAIL:"123@qq.com",EMAIL:{send:async m=>{sent.push(m);return {messageId:"ok"}}}};
const run=async(ids,loader=load)=>{
  await queueQQ(env,1,ids.map(mailid=>({mailid,received:2,attached:mailid!=="new",mailsubject:"标题"})));
  for(const id of ids) if(id!=="waiting") db.prepare("INSERT OR IGNORE INTO mail_notifications VALUES(?,'sent')").run(id);
  return processQQ(env,1,loader,{add:()=>{}});
};
const load=mail=>loadQQ(mail,"http://example.invalid/",async url=>{
  if(url.pathname.includes("getOpen"))return Response.json({url:"/defaultroot/download/a"});
  if(url.pathname.endsWith("/a"))return new Response(new Uint8Array([65,66]));
  return new Response('<div id="mailContent">正文</div>'+(mail.mailid!=="new" ? '<a onclick="downFile1(\'a\',\'附件.bin\',0,0,\'innerMailbox\')">附件</a>':""));
});
assert.equal(await run(["old","new","file","waiting"]),0);
assert.equal(sent.length,1);
assert.match(sent[0].text,/正文/);
assert.equal(sent[0].attachments[0].filename,"附件.bin");
assert.equal(Buffer.from(sent[0].attachments[0].content,"base64").byteLength,2);
await run(["new","file"]);
assert.equal(sent.length,1);
env.EMAIL.send=async()=>({});
assert.equal(await run(["retry"]),1);

env.EMAIL.send=async m=>{sent.push(m);return {messageId:"ok"}};
await run([]);
assert.equal(sent.length,2);
await run(["off"],async mail=>{db.exec("UPDATE program_control SET enabled=0");return load(mail)});
assert.equal(sent.length,2);

const {forward}=await import("../delivery.mjs");
assert.ok(sent[0].attachments[0].content instanceof ArrayBuffer);
assert.deepEqual([...new Uint8Array(sent[0].attachments[0].content)],[65,66]);
await assert.rejects(forward(env,{files:[{content:new ArrayBuffer(0)}]}),/ATTACHMENT_INVALID/);
await assert.rejects(loadQQ({mailid:"empty"},"http://example.invalid/",async url=>{
 if(url.pathname.includes("Detail"))return Response.json({content:"正文",files:[{url:"/defaultroot/download/a",name:"a.pdf"}]});
 return new Response(new Uint8Array());
}),/ATTACHMENT_EMPTY/);

await assert.rejects(loadQQ({mailid:"blank"},"http://example.invalid/",async url=>{
 if(url.pathname.includes("Detail"))return Response.json({content:"body",files:[{url:"/defaultroot/download/a",name:"bad.docx"}]});
 return new Response(new Uint8Array([13]));
}),/ATTACHMENT_EMPTY/);

for(const real of ["","<p>请查收。</p><p>回复截止明天。</p>"]){
 const payload=await loadQQ({mailid:1,mailsubject:"标题"},"http://example.invalid/",async()=>new Response(
 '<table><tr><td>收件人：</td><td>某某单位</td></tr><tr><td>附件：</td><td>文件.pdf</td></tr></table>'+
 '<div><label>紧急</label> 回执 <span>签名</span><input id="mailanonymous">匿名</div>'+real+'<footer>返回</footer>'));
 assert.equal(payload.text,real?"标题\n\n请查收。\n回复截止明天。":"标题");
 assert.doesNotMatch(payload.html,/某某单位|文件.pdf|匿名|紧急|收件人|返回/);
}
