import {errorCode} from "./audit.mjs";
import {parseDocument, DomUtils} from "htmlparser2";
import {active, deliver} from "./delivery.mjs";

export async function queueQQ(env, epoch, mails) {
  if (!env.TRANS_TO_MAIL?.trim()) return 0;
  const db = env.MAIL_STATE.withSession("first-primary");
  await db.prepare("CREATE TABLE IF NOT EXISTS qq_queue(mid TEXT PRIMARY KEY, epoch INTEGER, metadata TEXT, attempt INTEGER DEFAULT 0)").run();
  await db.prepare("DELETE FROM qq_queue WHERE epoch < ?").bind(epoch).run();
  const enqueue = db.prepare("INSERT OR IGNORE INTO qq_queue(mid,epoch,metadata) SELECT ?,?,? WHERE NOT EXISTS (SELECT 1 FROM mail_notifications WHERE mail_id=?)");
  for (const mail of mails) {
    const {mailid,mailsubject,mailpostername,mailposttime,received,attached,userId} = mail;
    if (!attached || !(received > epoch)) continue;
    const id = String(mailid);
    await enqueue.bind(id,epoch,JSON.stringify({mailid,mailsubject,mailpostername,mailposttime,received,attached,userId}),id).run();
  }
}
export async function processQQ(env, epoch, load, log) {
  if (!env.TRANS_TO_MAIL?.trim()) return 0;
  const db = env.MAIL_STATE.withSession("first-primary");
  const pending = await db.prepare("SELECT mid,metadata FROM qq_queue WHERE epoch=? AND EXISTS (SELECT 1 FROM mail_notifications WHERE mail_id=qq_queue.mid AND status='sent') ORDER BY attempt,rowid LIMIT 20").bind(epoch).all();
  let failures = 0;
  for (const {mid,metadata} of pending.results) {
    if (!await active(env,epoch)) break;
    const mail = JSON.parse(metadata);
    try {
      const sent = await deliver(env,epoch,{id:mid,received:mail.received,load:()=>load(mail)});
      if (!sent) break;
      await db.prepare("DELETE FROM qq_queue WHERE mid=? AND epoch=?").bind(mid,epoch).run();
      log.add("QQ 转发已提交 " + mid);
    } catch (e) {
      failures++;
      await db.prepare("UPDATE qq_queue SET attempt=? WHERE mid=? AND epoch=?").bind(Date.now(),mid,epoch).run();
      log.add("QQ 转发待重试 " + mid + " " + errorCode(e));
    }
  }
  return failures;
}

export async function loadQQ(mail, base, request, record=async()=>{}) {
  const params = new URLSearchParams({mailid:mail.mailid,mailuserid:mail.userId || "",detailType:"receive",cloudcontrol:"null",openFlag:"listYes",sourceType:"push"});
  const detail = new URL("defaultroot/mail/receiveMailDetail.controller?"+params,base);
  const raw = await (await request(detail)).text();
  const json = /^\s*[{[]/.test(raw) ? JSON.parse(raw) : null;
  const obj = json?.data0?.[0] ?? json?.data ?? json?.[0] ?? json;
  const html = obj ? obj.bodyHtml ?? obj.html ?? obj.content ?? obj.mailContent ?? obj.body ?? obj.context : raw;
  const doc = parseDocument(html || "");
  const links = new Map();
  function add(file) {
    if (file.url || file.fileName) links.set(file.url || file.path+"/"+file.fileName,file);
  }
  const list = obj?.attachments || obj?.files || obj?.attachmentList || obj?.fileList || [];
  for (const f of list) add({url:f.downloadUrl || f.url || f.fileUrl,fileName:f.fileName,name:f.displayName || f.name || f.fileName,path:f.path || "innerMailbox"});
  for (const node of DomUtils.findAll(()=>true,doc.children)) {
    const {onclick="",href="",type=""} = node.attribs;
    if (type==="password") throw Error("DETAIL_LOGIN");
    if (["script","style","head","iframe","button","noscript","input","select","textarea","object","embed"].includes(node.name)) DomUtils.removeElement(node);
    const call = /downFile1?\s*\((.*)\)/i.exec(onclick || href);
    if (call) {
      const args = [...call[1].matchAll(/(?:^|,)\s*(?:'([^']*)'|"([^"]*)"|([^,]*))/g)].map(m=>m[1]??m[2]??m[3]);
      add({fileName:args[0],name:args[1] || args[0],path:args[4] || "innerMailbox"});
    } else if (node.name==="a" && /(?:^|\/)(?:defaultroot\/)?download\//i.test(href)) {
      add({url:href,name:DomUtils.textContent(node).trim()});
    }
  }
  const body = DomUtils.findOne(n=>/^(mailcontent|mailbody)$/i.test(n.attribs.id || ""),doc.children) || doc;
  for(const node of DomUtils.findAll(()=>true,doc.children)){
    const attrs=node.attribs;
    if("hidden" in attrs || attrs["aria-hidden"]==="true" || /display\s*:\s*none/i.test(attrs.style||"") ||
       ["nav","footer","template"].includes(node.name)) DomUtils.removeElement(node);
  }
  const esc=v=>String(v||"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
  function readable(n){
    if(n.type==="text")return n.data;
    if(["script","style","head","input","button","select","textarea"].includes(n.name))return "";
    return (n.children||[]).map(readable).join(n.name==="tr"?" ":"")+(["p","div","br","tr","li","h1","h2","h3"].includes(n.name)?"\n":"");
  }
  const flags=/紧\s*急[\s:：]*回\s*执[\s:：]*签\s*名[\s:：]*匿\s*名/;
  const page=readable(doc);
  const boundary=flags.exec(page);
  let content=boundary ? page.slice(boundary.index+boundary[0].length) : readable(body);
  if(!boundary && body===doc && !obj && /mailanonymous|mailneedrevert|发件人\s*[：:]/i.test(raw)){
    throw Error("DETAIL_BODY_UNRECOGNIZED");
  }
  const lines=content.split(/-+\s*来源信息\s*-+/)[0].split(/\n+/).map(t=>t.trim()).filter(Boolean);
  while(lines.length && /^(?:回复全部|回复|转发|删除|更多|返回|关闭|下载附件|\s)+$/.test(lines.at(-1)))lines.pop();
  const text=lines.join("\n");
  const htmlBody=lines.map(t=>"<p style='margin:10px 0'>"+esc(t)+"</p>").join("");
  if (mail.attached && !links.size) throw Error("ATTACHMENT_MISSING");
  if (!boundary && !links.size && (!text || (!obj && body===doc && !/发件人|来源信息|mailid|maillevel|收件人/i.test(raw)))) throw Error("DETAIL_INVALID");
  await record("detail_loaded",{mailId:String(mail.mailid),attachments:links.size,bodyCharacters:text.length});
  const files = [];
  let bytes = 0;
  for (const file of links.values()) {
    let url = file.url;
    if (!url) {
      const form = new URLSearchParams({fileName:file.fileName,name:(file.name||file.fileName).replace(/\s+/g,""),path:file.path||"innerMailbox"});
      const res = await request(new URL("defaultroot/download/getOpenFileUrl_New.controller",base),form.toString());
      const data = await res.json();
      url = await resolveAttachment(data,form,base,request);
    }
    if (!url) throw Error("ATTACHMENT_INVALID");
    const target = new URL(url,detail);
    if (target.origin!==new URL(base).origin || !/^\/defaultroot\/(?:encrydownload\/filedownload[.]controller|download|upload|temp|tmp)/i.test(target.pathname)) throw Error("ATTACHMENT_URL");
    const response = await request(target);
    const mimeType = response.headers.get("content-type")?.split(";")[0];
    if (/html|json/i.test(mimeType)) throw Error("ATTACHMENT_INVALID");
    if (!response.ok || response.status===206) throw Error("ATTACHMENT_HTTP");
    const content = await response.arrayBuffer();
    await record("attachment_response",{mailId:String(mail.mailid),name:file.name,status:response.status,bytes:content.byteLength,mimeType,path:target.pathname});
    if (!content.byteLength || !new Uint8Array(content).some(b=>b>32)) throw Error("ATTACHMENT_EMPTY");
    const name=file.name || file.fileName || "";
    const sig=new Uint8Array(content);
    if (/\.(docx|xlsx|pptx|zip|ofd)$/i.test(name) && !(sig[0]===80&&sig[1]===75&&content.byteLength>=22)) throw Error("ATTACHMENT_SIGNATURE");
    if (/\.pdf$/i.test(name) && new TextDecoder().decode(content.slice(0,5))!=="%PDF-") throw Error("ATTACHMENT_SIGNATURE");
    const length=response.headers.get("content-length");
    if(length && !response.headers.get("content-encoding") && Number(length)!==content.byteLength) throw Error("ATTACHMENT_TRUNCATED");
    const prefix=new TextDecoder().decode(content.slice(0,256)).trim();
    if (/^(<!doctype|<html|<script|<\?xml.*error|\{\s*"(error|message|success)")/i.test(prefix)) throw Error("ATTACHMENT_INVALID");
    bytes += content.byteLength;
    if (bytes>16*1024*1024) throw Error("MAIL_TOO_LARGE");
    await record("attachment_downloaded",{mailId:String(mail.mailid),name:file.name,bytes:content.byteLength,mimeType});
    files.push({filename:file.name,mimeType,content});
  }
  return {id:String(mail.mailid),subject:mail.mailsubject,html:'<div style="padding:20px;background:#f8f9fa;font-family:Microsoft YaHei,Arial,sans-serif;line-height:1.8;color:#2d3748"><h2 style="font-size:18px;text-align:center">'+esc(mail.mailsubject)+'</h2>'+(htmlBody?'<div style="background:#fff;padding:16px;border-radius:8px">'+htmlBody+'</div>':'')+'</div>',text:[mail.mailsubject,text].filter(Boolean).join("\n\n"),files};
}
export async function resolveAttachment(data,form,base,request){
  if(!data.tmpurl || !data.downloadKey) return data.url || data.downloadUrl || data.fileUrl || data.path;
  const view=new URL("defaultroot/encrydownload/filedownloadview.controller",base);
  const key=data.downloadKey;
  const tmp=new URLSearchParams("url="+data.tmpurl).get("url");
  view.search=new URLSearchParams({saveFileName:form.get("fileName"),moduleName:form.get("path"),
    url:tmp,realtime:"0",name:form.get("name"),downloadkey:key}).toString();
  const res=await request(view);
  const doc=parseDocument(await res.text());
  const node=DomUtils.findOne(n=>n.name==="form"&&n.attribs.id==="form1",doc.children);
  if(!node)throw Error("ATTACHMENT_FORM");
  const target=new URL("defaultroot/encrydownload/filedownload.controller",base);
  for(const input of DomUtils.findAll(n=>n.name==="input"&&n.attribs.name&&n.attribs.type==="hidden",node.children)){
    target.searchParams.append(input.attribs.name,input.attribs.value||"");
  }
  if(!target.searchParams.get("downloadkey"))throw Error("ATTACHMENT_KEY");
  return target.href;
}
