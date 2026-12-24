import {audit,errorCode} from "./audit.mjs";
import {readControl} from "./control.mjs";

export async function active(env, epoch) {
  const s = await readControl(env);
  return Boolean(s.enabled && s.changed === epoch);
}

export async function forward(env, message) {
  const to = env.TRANS_TO_MAIL?.trim();
  if (!/^[a-z0-9_.+-]+@qq\.com$/i.test(to || "") || !env.MAIL_FROM || !env.EMAIL) throw Error("QQ_CONFIG");
  let size=0;
  const attachments = message.files.map(file => {
    if (!file.content || !Number.isFinite(file.content.byteLength) || file.content.byteLength===0) throw Error("ATTACHMENT_INVALID");
    size += file.content.byteLength;
    if (size > 16*1024*1024) throw Error("MAIL_TOO_LARGE");
    return {filename:(file.filename || "附件").replace(/[\x00-\x1f\\/]/g,"_").slice(0,180),
      type:file.mimeType || "application/octet-stream",disposition:"attachment",content:attachmentBase64(file.content)};
  });
  const subject = ("转发："+(message.subject || "新收件附件")).replace(/[\r\n]/g," ").slice(0,150);
  let result;
  try { result = await env.EMAIL.send({from:env.MAIL_FROM,to,subject,
    html:message.html || undefined,text:message.text || "原邮件没有纯文本正文，请查看附件。",attachments}); } catch(e){ await audit(env,"email_failed",{mailId:message.id,code:errorCode(e)}); throw e; }
  if (!result?.messageId) throw Error("QQ_UNCONFIRMED");
  await audit(env,"email_accepted",{mailId:message.id,messageId:result.messageId,attachments:attachments.length,bytes:size});
  return result;
}

export async function deliver(env, epoch, message) {
  if (!env.TRANS_TO_MAIL?.trim() || message.received <= epoch || !await active(env,epoch)) return false;
  if (!Number.isFinite(message.received) || !message.id) throw Error("MESSAGE_INVALID");
  const db = await deliveryDB(env);
  const lease = Date.now()+300000;
  const key = [epoch,String(message.id),"qq"];
  const claimed = await db.prepare(`INSERT INTO mail_delivery_v2(epoch,mid,channel,lease)
    VALUES(?,?,?,?) ON CONFLICT(epoch,mid,channel) DO UPDATE SET lease=excluded.lease
    WHERE done=0 AND lease<? RETURNING lease`).bind(...key,lease,Date.now()).first();
  if (!claimed) {
    const prior = await db.prepare("SELECT done FROM mail_delivery_v2 WHERE epoch=? AND mid=? AND channel=?").bind(...key).first();
    if (!prior?.done) throw Error("QQ_BUSY");
    return true;
  }
  let done = 0;
  try {
    const payload = message.load ? await message.load() : message;
    if (!await active(env,epoch)) return false;
    await forward(env,payload);
    done = 1;
    return true;
  } finally {
    await db.prepare("UPDATE mail_delivery_v2 SET done=?,lease=0 WHERE epoch=? AND mid=? AND channel=? AND lease=?").bind(done,...key,lease).run();
  }
}

export async function deliveryDB(env){  const db=env.MAIL_STATE.withSession("first-primary");
  await db.prepare("CREATE TABLE IF NOT EXISTS mail_delivery_v2(epoch INTEGER,mid TEXT,channel TEXT,lease INTEGER,done INTEGER DEFAULT 0,PRIMARY KEY(epoch,mid,channel))").run();
return db;}
export function attachmentBase64(content) {
 const bytes=content instanceof ArrayBuffer ? new Uint8Array(content) : new Uint8Array(content.buffer,content.byteOffset,content.byteLength);
 let binary="";
 for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.subarray(i,i+8192));
 return btoa(binary);
}
