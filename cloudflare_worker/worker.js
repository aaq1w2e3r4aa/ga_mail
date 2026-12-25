import {audit,errorCode} from "./audit.mjs";
import {forward} from "./delivery.mjs";

import {queueQQ,processQQ,loadQQ,resolveAttachment} from "./qq.mjs";
import {control,readControl,registerLogin,DEFAULT_RULE,plan} from "./control.mjs";
var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// worker.js
import { connect } from "cloudflare:sockets";
import { DurableObject } from "cloudflare:workers";
var API_BASE = "http://117.66.188.138:8800/interface/zyxrmzfzs/";
var PORTAL_BASE = "http://117.66.188.138:9091/";
var API_ANDROID_UA = "Mozilla/5.0 (Linux; U; Android 15; zh-cn; 25053RT47C Build/AQ3A.240912.001) AppleWebKit/533.1 (KHTML, like Gecko) Version/5.0 Mobile Safari/533.1";
var WEBVIEW_ANDROID_UA = "Mozilla/5.0 (Linux; Android 15; 25053RT47C Build/AQ3A.240912.001; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/144.0.7559.109 Mobile Safari/537.36 EMP-v3.x";
var SCHEDULER_API_UA = "Mozilla/5.0 (Linux; U; Android 15; zh-cn; 24049RAA4C Build/UP1A.231005.007) AppleWebKit/533.1 (KHTML, like Gecko) Version/5.0 Mobile Safari/533.1";
var SCHEDULER_PORTAL_UA = "Mozilla/5.0 (Linux; Android 15; 24049RAA4C Build/UP1A.231005.007; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/126.0.0.0 Mobile Safari/537.36 EMP-v3.x";
var SCHEDULER_DEVICE_ID = "6722966b77e9421b";
var SCHEDULER_ORG_ID = "8961";
var SCHEDULER_SKIN = "theme-whblue";
var MAX_TCP_RESPONSE_BYTES = 20 * 1024 * 1024;
var PENDING_DELIVERY_LEASE_MS = 20 * 60 * 1e3;
var DELAYED_RETRY_DELAY_MS = 2 * 60 * 1e3;
var RUN_LOG_RETENTION_DAYS = 90;
var LOGIN_MAX_ATTEMPTS = 1;
var PORTAL_SESSION_MAX_ATTEMPTS = 1;
var MAIL_RETRY_OBJECT_NAME = "mail-notifier";
var worker_default = {
  async fetch(request, env) {
    if (new URL(request.url).pathname === "/__send-qq") return sendDetailQQ(request,env);
    const admin=await control(request,env);
    if(admin)return admin;
    const url = new URL(request.url);
    if (request.method === "OPTIONS") return optionsResponse(request, env);
    if (url.pathname.startsWith("/__proxy/clear-session")) return clearSessionResponse(request, env);
    if (url.pathname.startsWith("/__proxy/open-file")) return openFile(request, url, env);
    if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/portal/")) return proxy(request, url, env);
    return serveAsset(request, env);
  },
  async scheduled(controller, env, ctx) {
    ctx.waitUntil(runIfAllowed(env, controller.scheduledTime));
  }
};
var MailRetryCoordinator = class extends DurableObject {
  static {
    __name(this, "MailRetryCoordinator");
  }
  async beginScan(key) {
    return this.ctx.storage.transaction(async tx=>{
      const lock=await tx.get("scanLock");
      if(lock?.until>Date.now())return null;
      const id=crypto.randomUUID();
      await tx.put("scanLock",{id,until:Date.now()+9*60000});
      const cached=await tx.get("mailSession");
      if(cached && cached.key!==key)await tx.delete("mailSession");
      return {id,session:cached?.key===key ? cached.session : null};
    });
  }
  async saveSession(id,key,session) {
    await this.ctx.storage.transaction(async tx=>{
      if((await tx.get("scanLock"))?.id!==id)throw Error("SCAN_EXPIRED");
      if(session)await tx.put("mailSession",{key,session});
      else await tx.delete("mailSession");
    });
  }
  async endScan(id) {
    await this.ctx.storage.transaction(async tx=>{
      if((await tx.get("scanLock"))?.id===id)await tx.delete("scanLock");
    });
  }
  async scheduleRetry() {
    const existingAlarm = await this.ctx.storage.getAlarm();
    if (existingAlarm && existingAlarm > Date.now()) return false;
    await this.ctx.storage.setAlarm(Date.now() + DELAYED_RETRY_DELAY_MS);
    return true;
  }
  async alarm() {
    try {
      await runIfAllowed(this.env, Date.now(), { allowDelayedRetry: false, isDelayedRetry: true, coordinator:this });
    } catch (error) {
      console.error("Mail notifier delayed retry failed", String(error?.message || error));
    }
  }
};
async function serveAsset(request, env) {
  if (env?.ASSETS?.fetch) {
    const response = await env.ASSETS.fetch(request);
    if (response.status !== 404) return withAssetHeaders(response);
    const fallback = new Request(new URL("/index.html", request.url), request);
    return withAssetHeaders(await env.ASSETS.fetch(fallback));
  }
  return new Response("Static assets binding is not configured", { status: 500 });
}
__name(serveAsset, "serveAsset");
function withAssetHeaders(response) {
  const headers = new Headers(response.headers);
  headers.set("Cache-Control", "no-store");
  headers.set("X-ZYZW-Version", "material-responsive-20260608");
  return new Response(response.body, { status: response.status, headers });
}
__name(withAssetHeaders, "withAssetHeaders");
function optionsResponse(request, env) {
  const headers = new Headers({
    "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type,Emp-Info,did,language,X-Proxy-Manual-Redirect,X-Requested-With",
    "Access-Control-Expose-Headers": "Location,Content-Disposition,X-Proxy-Target"
  });
  applyCorsHeaders(headers, request, env);
  return new Response("", {
    status: 204,
    headers
  });
}
__name(optionsResponse, "optionsResponse");
function clearSessionResponse(request, env) {
  const headers = new Headers({
    "Content-Type": "application/json; charset=utf-8",
    "Set-Cookie": "JSESSIONID=; Max-Age=0; Path=/; Secure; SameSite=None"
  });
  applyCorsHeaders(headers, request, env);
  return new Response(JSON.stringify({ ok: true }), {
    headers
  });
}
__name(clearSessionResponse, "clearSessionResponse");
async function proxy(request, input, env) {
  const isPortal = input.pathname.startsWith("/portal/");
  const rawPath = input.pathname.replace(isPortal ? /^\/portal\/?/ : /^\/api\/?/, "");
  const target = new URL(rawPath + input.search, isPortal ? PORTAL_BASE : API_BASE);
  const body = request.method === "GET" || request.method === "HEAD" ? void 0 : await request.arrayBuffer();
  const manualRedirect = request.headers.get("X-Proxy-Manual-Redirect") === "1";
  const headers = buildProxyHeaders(request, isPortal);
  try {
    const proxyRes = await tcpFetch(target.toString(), { method: request.method, headers, body, redirect: manualRedirect ? "manual" : "follow" });
    if (manualRedirect && proxyRes.status >= 300 && proxyRes.status < 400) {
      return jsonResponse({ __proxyRedirect: { status: proxyRes.status, location: proxyRes.headers.get("location") || "", target: target.toString() } }, 200, request, env);
    }
    if (input.pathname==="/api/am/sec/auth" && request.method==="POST" && proxyRes.ok &&
        request.headers.get("Origin")===input.origin && manualRedirect) {
      try {
        const credentials = JSON.parse(new TextDecoder().decode(body));
        const result = parseLooseJson(await proxyRes.clone().text());
        await registerLogin(env,credentials,result);
      } catch {
        console.warn("Control session unavailable");
      }
    }
    return copyResponse(proxyRes, target.toString(), request, env);
  } catch (error) {
    return proxyErrorResponse(error, target.toString(), request, env);
  }
}
__name(proxy, "proxy");
function buildProxyHeaders(request, isPortal) {
  const contentType = request.headers.get("content-type") || (request.method === "GET" ? "" : "application/json; charset=UTF-8");
  const headers = new Headers();
  headers.set("User-Agent", isPortal ? WEBVIEW_ANDROID_UA : API_ANDROID_UA);
  headers.set("Accept", request.headers.get("accept") || "*/*");
  headers.set("Accept-Language", "zh-CN,zh;q=0.9,en-US;q=0.8,en;q=0.7");
  headers.set("X-Requested-With", request.headers.get("x-requested-with") || "net.whir.emp.enduser");
  headers.set("Origin", isPortal ? PORTAL_BASE.replace(/\/$/, "") : API_BASE.replace(/\/interface\/zyxrmzfzs\/$/, ""));
  headers.set("Referer", isPortal ? new URL("defaultroot/mail/mailBox.controller", PORTAL_BASE).toString() : API_BASE);
  if (contentType) headers.set("Content-Type", contentType);
  for (const key of ["Emp-Info", "did", "language"]) {
    const value = request.headers.get(key);
    if (value) headers.set(key, value);
  }
  const cookie = request.headers.get("cookie");
  if (cookie) headers.set("Cookie", cookie);
  return headers;
}
__name(buildProxyHeaders, "buildProxyHeaders");
async function openFile(request, input, env) {
  const displayName = input.searchParams.get("name") || input.searchParams.get("fileName") || "download";
  const form = new URLSearchParams({ fileName: input.searchParams.get("fileName") || "", name: displayName.replace(/\s+/g,""), path: input.searchParams.get("path") || "innerMailbox" });
  const target = new URL("defaultroot/download/getOpenFileUrl_New.controller", PORTAL_BASE);
  applyPortalRuntimeParams(target.searchParams, input.searchParams);
  const headers = buildProxyHeaders(new Request(request.url, { headers: request.headers, method: "POST" }), true);
  headers.set("Content-Type", "application/x-www-form-urlencoded; charset=UTF-8");
  headers.set("X-Requested-With", "XMLHttpRequest");
  try {
    const res = await tcpFetch(target.toString(), { method: "POST", headers, body: form.toString() });
    const text = await res.text();
    const data = parseLooseJson(text) || {};
    const fileUrl = await resolveAttachment(data,form,PORTAL_BASE,async view=>{
      applyPortalRuntimeParams(view.searchParams,input.searchParams);
      const res=await tcpFetch(view.href,{headers:buildProxyHeaders(request,true),redirect:"manual"});
      if(!res.ok)throw Error("ATTACHMENT_VIEW");
      return res;
    });
    if(fileUrl && new URL(fileUrl,PORTAL_BASE).origin!==new URL(PORTAL_BASE).origin)throw Error("ATTACHMENT_ORIGIN");
    if (!fileUrl) return textResponse(text || "\u65E0\u6CD5\u83B7\u53D6\u9644\u4EF6\u4E0B\u8F7D\u5730\u5740", 502, request, env);
    return downloadResolvedFile(fileUrl, displayName, request, env);
  } catch (error) {
    return proxyErrorResponse(error, target.toString(), request, env);
  }
}
__name(openFile, "openFile");
async function downloadResolvedFile(fileUrl, displayName, request, env) {
  const source = new URL(request.url);
  const target = new URL(fileUrl, PORTAL_BASE);
  applyPortalRuntimeParams(target.searchParams, source.searchParams);
  const headers = buildProxyHeaders(request, true);
  headers.set("X-Requested-With", "net.whir.emp.enduser");
  try {
    const res = await tcpFetch(target.toString(), { method: "GET", headers, redirect: "follow" });
    if (shouldRejectAttachmentResponse(res, displayName)) {
      const text = await res.text();
      return attachmentErrorResponse(text, res.status, target.toString(), request, env);
    }
    const content=await res.arrayBuffer();
    if(!new Uint8Array(content).some(b=>b>32))return textResponse("源站返回空附件，请重新打开邮件后下载",502,request,env);
    const outHeaders = new Headers();
    outHeaders.set("Content-Type", res.headers.get("content-type") || "application/octet-stream");
    outHeaders.set("Content-Disposition", "attachment; filename*=UTF-8''" + encodeURIComponent(sanitizeFileName(displayName)));
    applyCorsHeaders(outHeaders, request, env);
    return new Response(content, { status: res.status, headers: outHeaders });
  } catch (error) {
    return proxyErrorResponse(error, target.toString(), request, env);
  }
}
__name(downloadResolvedFile, "downloadResolvedFile");
function shouldRejectAttachmentResponse(res, displayName) {
  if (res.status < 200 || res.status >= 300) return true;
  const contentType = res.headers.get("content-type") || "";
  if (/text\/html|application\/xhtml\+xml/i.test(contentType) && !/\.html?$/i.test(displayName || "")) return true;
  return false;
}
__name(shouldRejectAttachmentResponse, "shouldRejectAttachmentResponse");
function attachmentErrorResponse(text, status, target, request, env) {
  const excerpt = stripHtml(text).slice(0, 500);
  return jsonResponse({
    ok: false,
    error: excerpt || "\u9644\u4EF6\u4E0B\u8F7D\u5931\u8D25\uFF0C\u8FDC\u7AEF\u6CA1\u6709\u8FD4\u56DE\u6587\u4EF6\u5185\u5BB9\u3002",
    status,
    target
  }, status >= 400 ? status : 502, request, env);
}
__name(attachmentErrorResponse, "attachmentErrorResponse");
function stripHtml(value) {
  return String(value || "").replace(/<script[\s\S]*?<\/script>/gi, " ").replace(/<style[\s\S]*?<\/style>/gi, " ").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
}
__name(stripHtml, "stripHtml");
function copyResponse(res, target, request, env) {
  const headers = new Headers();
  headers.set("Content-Type", res.headers.get("content-type") || "text/plain; charset=utf-8");
  headers.set("Access-Control-Expose-Headers", "Location,Content-Disposition,X-Proxy-Target");
  headers.set("X-Proxy-Target", target);
  for (const key of ["location", "content-disposition", "cache-control", "last-modified", "etag"]) {
    const value = res.headers.get(key);
    if (value) headers.set(key, value);
  }
  const setCookie = res.headers.get("set-cookie");
  if (setCookie) headers.set("Set-Cookie", rewriteSetCookie(setCookie));
  applyCorsHeaders(headers, request, env);
  return new Response(res.body, { status: res.status, headers });
}
__name(copyResponse, "copyResponse");
function proxyErrorResponse(error, target, request, env) {
  return jsonResponse({
    ok: false,
    error: String(error?.message || error),
    name: error?.name || "Error",
    target
  }, 502, request, env);
}
__name(proxyErrorResponse, "proxyErrorResponse");
async function tcpFetch(url, { method = "GET", headers = new Headers(), body = void 0, redirect = "follow" } = {}, depth = 0) {
  const target = new URL(url);
  if (target.protocol !== "http:") throw new Error(`TCP proxy only supports HTTP origins: ${target.protocol}`);
  if (depth > 5) throw new Error("Too many redirects");
  const requestHeaders = new Headers(headers);
  requestHeaders.set("Host", target.host);
  requestHeaders.set("Connection", "close");
  requestHeaders.set("Accept-Encoding", "identity");
  const bodyBytes = toBytes(body);
  if (bodyBytes.length && !requestHeaders.has("Content-Length")) {
    requestHeaders.set("Content-Length", String(bodyBytes.length));
  }
  const socket = connect({ hostname: target.hostname, port: Number(target.port || 80) });
  const chunks = [];
  let total = 0;
  try {
    await socket.opened;
    const writer = socket.writable.getWriter();
    try {
      let head = `${method} ${target.pathname}${target.search} HTTP/1.1\r
`;
      for (const [key, value] of requestHeaders) head += `${key}: ${value}\r
`;
      head += "\r\n";
      await writer.write(new TextEncoder().encode(head));
      if (bodyBytes.length) await writer.write(bodyBytes);
    } finally {
      writer.releaseLock();
    }
    const reader = socket.readable.getReader();
    try {
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        total += value.length;
        if (total > MAX_TCP_RESPONSE_BYTES) {
          throw new Error(`Remote response exceeds the ${MAX_TCP_RESPONSE_BYTES / (1024 * 1024)} MiB proxy limit`);
        }
        chunks.push(value);
      }
    } finally {
      reader.releaseLock();
    }
  } finally {
    try {
      await socket.close();
    } catch {
    }
  }
  const parsed = parseHttpResponse(concatBytes(chunks, total));
  const location = parsed.headers.get("location");
  if (redirect === "follow" && parsed.status >= 300 && parsed.status < 400 && location) {
    return tcpFetch(new URL(location, target).toString(), { method: parsed.status === 303 ? "GET" : method, headers, body: parsed.status === 303 ? void 0 : body, redirect }, depth + 1);
  }
  return new Response(parsed.body, { status: parsed.status, headers: parsed.headers });
}
__name(tcpFetch, "tcpFetch");
function toBytes(value) {
  if (value == null) return new Uint8Array();
  if (value instanceof Uint8Array) return value;
  if (value instanceof ArrayBuffer) return new Uint8Array(value);
  if (typeof value === "string") return new TextEncoder().encode(value);
  return new Uint8Array(value);
}
__name(toBytes, "toBytes");
function concatBytes(chunks, total) {
  const out = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.length;
  }
  return out;
}
__name(concatBytes, "concatBytes");
function parseHttpResponse(raw) {
  let offset = 0;
  let parsed;
  do {
    parsed = parseHttpResponseHead(raw, offset);
    offset = parsed.bodyOffset;
  } while (parsed.status >= 100 && parsed.status < 200 && parsed.status !== 101);
  let body = raw.slice(offset);
  if (/chunked/i.test(parsed.headers.get("transfer-encoding") || "")) {
    body = decodeChunked(body);
    parsed.headers.delete("transfer-encoding");
  }
  parsed.headers.delete("content-length");
  return { status: parsed.status, headers: parsed.headers, body };
}
__name(parseHttpResponse, "parseHttpResponse");
function parseHttpResponseHead(raw, offset) {
  const boundary = findHeaderEnd(raw, offset);
  if (!boundary) {
    throw new Error(`Invalid HTTP response: no complete header received (${raw.length} bytes)`);
  }
  const head = new TextDecoder().decode(raw.slice(offset, boundary.index));
  const lines = head.split(/\r?\n/);
  const status = Number(lines.shift()?.match(/^HTTP\/\d(?:\.\d)?\s+(\d{3})(?:\s|$)/i)?.[1] || 0);
  if (status < 100 || status > 599) {
    throw new Error(`Invalid HTTP response: malformed status line (${raw.length} bytes)`);
  }
  const headers = new Headers();
  for (const line of lines) {
    const index = line.indexOf(":");
    if (index > 0) headers.append(line.slice(0, index).trim(), line.slice(index + 1).trim());
  }
  return { status, headers, bodyOffset: boundary.index + boundary.length };
}
__name(parseHttpResponseHead, "parseHttpResponseHead");
function findHeaderEnd(bytes, start = 0) {
  for (let index = start; index < bytes.length - 1; index += 1) {
    if (bytes[index] === 10 && bytes[index + 1] === 10) return { index, length: 2 };
    if (index <= bytes.length - 4 && bytes[index] === 13 && bytes[index + 1] === 10 && bytes[index + 2] === 13 && bytes[index + 3] === 10) {
      return { index, length: 4 };
    }
  }
  return null;
}
__name(findHeaderEnd, "findHeaderEnd");
function decodeChunked(bytes) {
  const chunks = [];
  let offset = 0;
  let total = 0;
  while (offset < bytes.length) {
    const lineEnd = findCrlf(bytes, offset);
    if (lineEnd < 0) break;
    const sizeText = new TextDecoder().decode(bytes.slice(offset, lineEnd)).split(";")[0].trim();
    const size = Number.parseInt(sizeText, 16);
    if (!Number.isFinite(size) || size < 0) break;
    offset = lineEnd + 2;
    if (size === 0) break;
    const chunk = bytes.slice(offset, offset + size);
    chunks.push(chunk);
    total += chunk.length;
    offset += size + 2;
  }
  return concatBytes(chunks, total);
}
__name(decodeChunked, "decodeChunked");
function findCrlf(bytes, start) {
  for (let index = start; index <= bytes.length - 2; index += 1) {
    if (bytes[index] === 13 && bytes[index + 1] === 10) return index;
  }
  return -1;
}
__name(findCrlf, "findCrlf");
function rewriteSetCookie(value) {
  return String(value).replace(/;\s*Domain=[^;]*/gi, "").replace(/;\s*Path=[^;]*/gi, "") + "; Path=/; Secure; SameSite=None";
}
__name(rewriteSetCookie, "rewriteSetCookie");
function applyPortalRuntimeParams(targetParams, sourceParams) {
  for (const key of ["usertoken", "orgid", "skin"]) {
    const value = sourceParams.get(key);
    if (value && !targetParams.has(key)) targetParams.set(key, value);
  }
}
__name(applyPortalRuntimeParams, "applyPortalRuntimeParams");
function textResponse(value, status, request, env) {
  const headers = new Headers({ "Content-Type": "text/plain; charset=utf-8" });
  applyCorsHeaders(headers, request, env);
  return new Response(value, { status, headers });
}
__name(textResponse, "textResponse");
function jsonResponse(value, status = 200, request, env) {
  const headers = new Headers({ "Content-Type": "application/json; charset=utf-8" });
  applyCorsHeaders(headers, request, env);
  return new Response(JSON.stringify(value), { status, headers });
}
__name(jsonResponse, "jsonResponse");
function applyCorsHeaders(headers, request, env) {
  const origin = request?.headers?.get("Origin");
  if (!origin) return;
  const workerOrigin = request ? new URL(request.url).origin : "";
  if (origin !== workerOrigin && origin !== env?.PAGES_ORIGIN) return;
  headers.set("Access-Control-Allow-Origin", origin);
  headers.set("Access-Control-Allow-Credentials", "true");
  headers.append("Vary", "Origin");
}
__name(applyCorsHeaders, "applyCorsHeaders");
function parseLooseJson(text) {
  try {
    return JSON.parse(text);
  } catch {
  }
  try {
    return JSON.parse(String(text || "").replace(/([{,]\s*)([A-Za-z_$][\w$]*)\s*:/g, '$1"$2":').replace(/'([^'\\]*(?:\\.[^'\\]*)*)'/g, (_, value) => JSON.stringify(value.replace(/\\'/g, "'"))));
  } catch {
    return null;
  }
}
__name(parseLooseJson, "parseLooseJson");
function sanitizeFileName(name) {
  return String(name || "download").replace(/[\\/:*?"<>|]/g, "_").trim() || "download";
}
__name(sanitizeFileName, "sanitizeFileName");
// Manual delivery uses the visible inbox session, never the scheduler credentials or queues.
async function sendDetailQQ(request,env) {
  let logContext=null;
  const reply = async (message,status=200)=>{
    if(logContext)await audit(env,"manual_response",{...logContext,status,message});
    return Response.json({message},{status,headers:{"Cache-Control":"no-store"}});
  };
  if (request.method!=="POST") return reply("仅支持 POST",405);
  if (request.headers.get("origin")!==new URL(request.url).origin ||
      request.headers.get("content-type")!=="application/json") return reply("请从邮件详情页发送",403);
  const data = await request.json().catch(()=>null);
  const jsessionid = extractCookie(request.headers.get("cookie"),"JSESSIONID");
  if (!jsessionid || typeof data?.token!=="string" || !data.token.trim()) return reply("请重新登录邮箱",401);
  if (!Number.isSafeInteger(data.page) || data.page<1 || typeof data.id!=="string" || !data.id ||
      !Number.isSafeInteger(data.count) || data.count<0) return reply("请刷新邮件列表",400);
  logContext={mailId:data.id,page:data.page};
  const started=Date.now();
  await audit(env,"manual_start",{mailId:data.id,page:data.page,expectedAttachments:data.count});
  const gate = await readControl(env);
  if (!gate.enabled) return reply("程序已停止",503);
  const user = env.TRANS_TO_MAIL?.trim();
  if (!user || !env.MAIL_FROM || !env.EMAIL) return reply("请配置 Cloudflare 发信绑定、MAIL_FROM 和 TRANS_TO_MAIL",503);
  const session = {jsessionid,usertoken:data.token,empInfo:request.headers.get("Emp-Info"),
    orgId:data.orgId || env.MAIL_ORG_ID || SCHEDULER_ORG_ID,skin:env.MAIL_SKIN || SCHEDULER_SKIN};
  let stage = "无法核对收件箱，请刷新或重新登录";
  try {
    if (JSON.parse(session.empInfo)?.usertoken!==data.token) return reply("请重新登录邮箱",401);
    const rows = await fetchMailPage(session,data.page);
    const mail = rows.find(row=>row?.mailid && String(row.mailid)===data.id);
    if (!mail) return reply("当前页已变化，请刷新列表后重试",409);
    stage = "无法完整读取正文或附件，未发送";
    const requestFile = async (url,body)=>{
      const headers = notificationPortalHeaders(session.empInfo,jsessionid);
      headers.set("Referer",new URL("defaultroot/mail/mailBox.controller",PORTAL_BASE).toString());
      headers.set("Origin",new URL(PORTAL_BASE).origin);
      applyPortalRuntimeParams(url.searchParams,new URLSearchParams({
        usertoken:session.usertoken,orgid:session.orgId,skin:session.skin
      }));
      if (body!==undefined) {
        headers.set("Content-Type","application/x-www-form-urlencoded; charset=UTF-8");
        headers.set("X-Requested-With","XMLHttpRequest");
      }
      const response = await tcpFetch(url.toString(),{headers,method:body?"POST":"GET",body,redirect:"manual"});
      if (!response.ok) throw Error("QQ_FETCH_FAILED");
      return response;
    };
    const payload = await loadQQ({...mail,attached:hasMailAttachment(mail)||data.expected===true,
      userId:mail.mailuserid || mail.mailUserId || mail.mail_user_id || mail.receiveUserId},PORTAL_BASE,requestFile,(event,detail)=>audit(env,event,{source:"manual",...detail}));
    if (payload.files.length<data.count) return reply("附件未取全，未发送",422);
    const now = await readControl(env);
    if (!now.enabled || now.changed!==gate.changed) return reply("总开关已变更，发送取消",409);
    stage = "未收到 QQ 邮箱确认，请先查看收件箱再重试";
    await forward(env,payload);
    await audit(env,"manual_success",{mailId:data.id,durationMs:Date.now()-started,attachments:payload.files.length});
    return reply("QQ 邮箱已接受邮件，附件 "+payload.files.length+" 个");
  } catch (error) {
    await audit(env,"manual_failed",{mailId:data.id,stage,code:errorCode(error),durationMs:Date.now()-started});
    if (error.message==="MAIL_TOO_LARGE") return reply("附件合计超过 16 MiB，未发送",413);
    if (error.message==="QQ_CONFIG") return reply("请检查 Cloudflare 发信配置",502);
    return reply(stage,502);
  }
}

async function runIfAllowed(env,scheduledTime,options={}){
 const state=await readControl(env)
 const now=Date.now()
 const midnight=!options.isDelayedRetry && new Date(scheduledTime).toISOString().slice(11,16)==="16:00"
 // Keep calendar retries active even when mail checks are disabled.
 const db=env.MAIL_STATE.withSession("first-primary")
 await db.prepare("CREATE TABLE IF NOT EXISTS program_rules (id INTEGER PRIMARY KEY, config TEXT NOT NULL, updated INTEGER NOT NULL)").run()
 const row=await db.prepare("SELECT config FROM program_rules WHERE id=1").first()
 const rule=row?JSON.parse(row.config):DEFAULT_RULE
 const decision=await plan(db,rule,now,midnight)
 if(state.enabled && decision.allowed)return runMailNotification(env,scheduledTime,options)
}
async function runMailNotification(env, scheduledTime, { allowDelayedRetry = true, isDelayedRetry = false, coordinator } = {}) {
  const gate=await readControl(env);
  if(!gate.enabled || scheduledTime<gate.changed)return;
  const runLog = createRunLog(scheduledTime);
  let session = null;
  let status = "success";
  let scannedCount = 0;
  let sentCount = 0;
  let failure = null;
  try {
    if (isDelayedRetry) runLog.add("\u672C\u6B21\u4E3A OA \u8FDE\u901A\u5931\u8D25\u540E\u7684\u4E24\u5206\u949F\u8865\u507F\u4EFB\u52A1");
    if (env.MAIL_NOTIFIER_ENABLED === "false") {
      runLog.add("\u90AE\u4EF6\u63A8\u9001\u5DF2\u505C\u7528\uFF0C\u672A\u767B\u5F55\u90AE\u7BB1\u6216\u53D1\u9001\u901A\u77E5");
      return;
    }
    requireNotificationConfig(env);
    const isInitialized = await notificationBaselineExists(env.MAIL_STATE);
    const store=coordinator || env.MAIL_RETRY.getByName(MAIL_RETRY_OBJECT_NAME);
    const key=JSON.stringify([gate.changed,env.MAIL_USERNAME,env.MAIL_ORG_ID,env.MAIL_SKIN,env.MAIL_LOGIN_TYPE]);
    const scan=await store.beginScan(key);
    if(!scan){runLog.add("已有查信任务运行，跳过本轮");return}
    let mails;
    try {
      ({session,mails}=await readWithSession(env,store,scan,key,isInitialized,runLog));
    } finally {
      await store.endScan(scan.id);
    }
    scannedCount = mails.length;
    runLog.add(`\u672C\u8F6E\u5171\u626B\u63CF\u5230 ${scannedCount} \u5C01\u90AE\u4EF6`);
    if (!isInitialized) {
      if (env.MAIL_NOTIFY_EXISTING !== "true" && await initializeNotificationBaseline(env.MAIL_STATE, mails, scheduledTime)) {
        console.log("Mail notifier: initial mail baseline recorded", { count: mails.length });
        status = "baseline";
        runLog.add("\u9996\u6B21\u8FD0\u884C\uFF0C\u5DF2\u5EFA\u7ACB\u90AE\u4EF6\u57FA\u7EBF\uFF0C\u4E0D\u63A8\u9001\u5386\u53F2\u90AE\u4EF6");
        try {
          const startup = await sendStartupNotification(env, scheduledTime);
          sentCount += 1;
          runLog.add(`\u542F\u52A8\u901A\u77E5\u5DF2\u53D1\u9001\uFF0CWxPusher HTTP ${startup.status}`);
        } catch (error) {
          console.warn("Mail notifier: startup notification failed", String(error?.message || error));
          runLog.add(`\u542F\u52A8\u901A\u77E5\u53D1\u9001\u5931\u8D25\uFF1A${sanitizeLogDetail(error)}`);
        }
        return;
      }
      await markNotificationInitialized(env.MAIL_STATE, scheduledTime);
    }
    const requestQQ = async (url, body) => {
      const headers = notificationPortalHeaders(session.empInfo, session.jsessionid);
      headers.set("Referer",new URL("defaultroot/mail/mailBox.controller",PORTAL_BASE).toString());
      headers.set("Origin",new URL(PORTAL_BASE).origin);
      applyPortalRuntimeParams(url.searchParams, new URLSearchParams({
        usertoken:session.usertoken, orgid:session.orgId, skin:session.skin
      }));
      if (body!==undefined) {
        headers.set("Content-Type","application/x-www-form-urlencoded; charset=UTF-8");
        headers.set("X-Requested-With","XMLHttpRequest");
      }
      const response = await tcpFetch(url.toString(), {headers, method:body!==undefined ? "POST" : "GET", body, redirect:"manual"});
      if (!response.ok) throw Error("QQ_FETCH_FAILED");
      return response;
    };
    const qqEnv = {
      MAIL_STATE:env.MAIL_STATE, MAIL_FROM:env.MAIL_FROM, TRANS_TO_MAIL:env.TRANS_TO_MAIL, EMAIL:env.EMAIL
    };
    await queueQQ(qqEnv,gate.changed,mails.map(mail=>({
      ...mail, received:parseMailTimestamp(mail.mailposttime), attached:hasMailAttachment(mail),
      userId:mail.mailuserid || mail.mailUserId || mail.mail_user_id || mail.receiveUserId
    })));
    try {
    if (!mails.length) {
      console.log("Mail notifier: no unseen mail in scanned pages", { scheduledTime });
      runLog.add("\u672A\u83B7\u53D6\u5230\u90AE\u4EF6\uFF0C\u65E0\u9700\u63A8\u9001");
      return;
    }
    for (const mail of mails) {
      const current=await readControl(env);
      if(!current.enabled || current.changed!==gate.changed)return;
      const claimed = await claimMailForDelivery(env.MAIL_STATE, mail, scheduledTime);
      if (!claimed) {
        runLog.add(`\u90AE\u4EF6 ${formatMailForLog(mail)} \u5DF2\u5904\u7406\uFF0C\u8DF3\u8FC7\u63A8\u9001`);
        continue;
      }
      try {
        const push = await sendWxPusherNotification(env, mail);
        const sentAt = Date.now();
        await env.MAIL_STATE.prepare("UPDATE mail_notifications SET status = 'sent', sent_at = ? WHERE mail_id = ?").bind(formatShanghaiTimestamp(sentAt), String(mail.mailid)).run();
        console.log("Mail notifier: notification sent", { mailId: mail.mailid });
        sentCount += 1;
        runLog.add(`\u90AE\u4EF6\u63A8\u9001\u6210\u529F\uFF1A${formatMailForLog(mail)}\uFF0C\u63A8\u9001\u65F6\u95F4\uFF1A${formatLogTime(sentAt)}\uFF0CWxPusher HTTP ${push.status}`);
      } catch (error) {
        runLog.add(`\u90AE\u4EF6\u63A8\u9001\u5931\u8D25\uFF1A${formatMailForLog(mail)}\uFF0C\u5931\u8D25\u65F6\u95F4\uFF1A${formatLogTime(/* @__PURE__ */ new Date())}\uFF0C\u539F\u56E0\uFF1A${sanitizeLogDetail(error)}`);
        await env.MAIL_STATE.prepare("DELETE FROM mail_notifications WHERE mail_id = ? AND status = 'pending'").bind(String(mail.mailid)).run();
        throw error;
      }
    }
    } finally {
      const qqFailures = await processQQ(qqEnv,gate.changed,mail=>loadQQ(mail,PORTAL_BASE,requestQQ,(event,detail)=>audit(env,event,{source:"automatic",...detail})),runLog);
      if (qqFailures) status = "error";
    }
    runLog.add(`\u672C\u8F6E\u63A8\u9001\u5B8C\u6210\uFF0C\u6210\u529F ${sentCount} \u5C01`);
  } catch (error) {
    failure = error;
    status = "error";
    runLog.add(`\u4EFB\u52A1\u5F02\u5E38\uFF1A${sanitizeLogDetail(error)}`);
    console.error("Mail notifier failed", String(error?.message || error));
  } finally {
    if (failure && allowDelayedRetry && isRetryableMailConnectivityFailure(failure)) {
      try {
        const scheduled = await env.MAIL_RETRY.getByName(MAIL_RETRY_OBJECT_NAME).scheduleRetry();
        runLog.add(scheduled ? "OA \u8FDE\u901A\u5931\u8D25\uFF0C\u5DF2\u5B89\u6392\u4E24\u5206\u949F\u540E\u7684\u8865\u507F\u4EFB\u52A1" : "OA \u8FDE\u901A\u5931\u8D25\uFF0C\u4E24\u5206\u949F\u8865\u507F\u4EFB\u52A1\u5DF2\u5728\u7B49\u5F85\u4E2D");
      } catch (error) {
        console.warn("Mail notifier: unable to schedule delayed retry", String(error?.message || error));
        runLog.add(`\u65E0\u6CD5\u5B89\u6392\u4E24\u5206\u949F\u8865\u507F\u4EFB\u52A1\uFF1A${sanitizeLogDetail(error)}`);
      }
    }
    runLog.add("===== \u4EFB\u52A1\u6267\u884C\u7ED3\u675F =====");
    await writeRunLog(env, {
      scheduledTime,
      status,
      scannedCount,
      sentCount,
      detail: failure ? sanitizeLogDetail(failure) : status === "baseline" ? "Initial mailbox state recorded" : `Sent ${sentCount} notification(s)`,
      logText: runLog.toString()
    });
  }
  if (failure) throw failure;
}
__name(runMailNotification, "runMailNotification");
function isRetryableMailConnectivityFailure(error) {
  const message = String(error?.message || error || "");
  return /Invalid HTTP response|Mail notifier login failed \(HTTP 5\d\d\)|Mail notifier login failed after|portal session failed|list request failed: HTTP 5\d\d|list response has an unexpected format/.test(message);
}
__name(isRetryableMailConnectivityFailure, "isRetryableMailConnectivityFailure");
function createRunLog(scheduledTime) {
  const lines = [`===== \u4EFB\u52A1\u5F00\u59CB\u6267\u884C\uFF1A${formatShanghaiTimestamp(scheduledTime)} =====`];
  return {
    add(message) {
      lines.push(message);
    },
    toString() {
      return lines.join("\n");
    }
  };
}
__name(createRunLog, "createRunLog");
function formatMailForLog(mail) {
  const subject = String(mail?.mailsubject || "\u65E0\u6807\u9898").slice(0, 160);
  const time = String(mail?.mailposttime || "\u65F6\u95F4\u672A\u77E5");
  return `\u6807\u9898\uFF1A${subject}\uFF0C\u53D1\u9001\u65F6\u95F4\uFF1A${time}`;
}
__name(formatMailForLog, "formatMailForLog");
function formatLogTime(value) {
  return formatShanghaiTimestamp(value);
}
__name(formatLogTime, "formatLogTime");
function formatShanghaiTimestamp(value = Date.now()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Shanghai",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23"
  }).formatToParts(new Date(value));
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day} ${values.hour}:${values.minute}:${values.second}`;
}
__name(formatShanghaiTimestamp, "formatShanghaiTimestamp");
async function writeRunLog(env, { scheduledTime, status, scannedCount = 0, sentCount = 0, detail = "", logText = "" }) {
  if (!env?.MAIL_STATE) return;
  try {
    await env.MAIL_STATE.prepare(
      "INSERT INTO mail_run_logs (scheduled_at, status, scanned_count, sent_count, detail, log_text) VALUES (?, ?, ?, ?, ?, ?)"
    ).bind(formatShanghaiTimestamp(scheduledTime || Date.now()), status, scannedCount, sentCount, String(detail || "").slice(0, 500), String(logText || "").slice(0, 1e4)).run();
  } catch (error) {
    console.warn("Mail notifier: unable to persist run log", String(error?.message || error));
    return;
  }
  try {
    await removeExpiredRunLogs(env.MAIL_STATE);
  } catch (error) {
    console.warn("Mail notifier: unable to remove expired run logs", String(error?.message || error));
  }
}
__name(writeRunLog, "writeRunLog");
async function removeExpiredRunLogs(db) {
  const now = Date.now();
  const today = formatShanghaiTimestamp(now).slice(0, 10);
  const cleanupMarker = await db.prepare(
    "SELECT value FROM mail_notification_meta WHERE key = 'run_log_cleanup_date'"
  ).first();
  if (cleanupMarker?.value === today) return;
  const cutoff = formatShanghaiTimestamp(now - RUN_LOG_RETENTION_DAYS * 24 * 60 * 60 * 1e3);
  await db.prepare("DELETE FROM mail_run_logs WHERE scheduled_at < ?").bind(cutoff).run();
  await db.prepare(
    "INSERT INTO mail_notification_meta (key, value) VALUES ('run_log_cleanup_date', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value"
  ).bind(today).run();
}
__name(removeExpiredRunLogs, "removeExpiredRunLogs");
function sanitizeLogDetail(error) {
  return String(error?.message || error || "Unknown error").replace(/(password|token|authorization)\s*[=:]\s*[^,\s]+/gi, "$1=***").slice(0, 500);
}
__name(sanitizeLogDetail, "sanitizeLogDetail");
function requireNotificationConfig(env) {
  const required = ["MAIL_USERNAME", "MAIL_PASSWORD", "WXPUSHER_APP_TOKEN", "WXPUSHER_UID"];
  const missing = required.filter((key) => !env[key]);
  if (!env.MAIL_STATE) missing.push("MAIL_STATE D1 binding");
  if (missing.length) throw new Error(`Mail notifier is not configured: ${missing.join(", ")}`);
}
__name(requireNotificationConfig, "requireNotificationConfig");
async function createNotificationSession(env) {
  const guestEmpInfo = JSON.stringify({ deviceId: SCHEDULER_DEVICE_ID, platform: "aPhone" });
  const { loginRes, usertoken } = await loginNotification(env, guestEmpInfo);
  const empInfo = makeNotificationEmpInfo(usertoken);
  const portalTarget = new URL("defaultroot/portal/portalMain.controller", PORTAL_BASE);
  portalTarget.searchParams.set("usertoken", usertoken);
  const orgId = env.MAIL_ORG_ID || SCHEDULER_ORG_ID;
  const skin = env.MAIL_SKIN || SCHEDULER_SKIN;
  portalTarget.searchParams.set("orgid", orgId);
  portalTarget.searchParams.set("skin", skin);
  let portalError;
  for (let attempt = 1; attempt <= PORTAL_SESSION_MAX_ATTEMPTS; attempt += 1) {
    try {
      const portalRes = await tcpFetch(portalTarget.toString(), {
        headers: notificationPortalHeaders(empInfo),
        redirect: "manual"
      });
      const jsessionid = extractCookie(portalRes.headers.get("set-cookie"), "JSESSIONID");
      if (jsessionid) {
        return { usertoken, jsessionid, empInfo, orgId, skin, loginStatus: loginRes.status, portalStatus: portalRes.status };
      }
      portalError = new Error(`Mail notifier portal session was not created (HTTP ${portalRes.status})`);
    } catch (error) {
      portalError = error;
    }
    if (attempt < PORTAL_SESSION_MAX_ATTEMPTS) await waitForRetry(attempt * 1e3);
  }
  throw new Error(`Mail notifier portal session failed after ${PORTAL_SESSION_MAX_ATTEMPTS} attempt(s): ${sanitizeLogDetail(portalError)}`);
}
__name(createNotificationSession, "createNotificationSession");
async function loginNotification(env, guestEmpInfo) {
  const loginTarget = new URL("am/sec/auth", API_BASE);
  let loginError;
  for (let attempt = 1; attempt <= LOGIN_MAX_ATTEMPTS; attempt += 1) {
    try {
      const loginRes = await tcpFetch(loginTarget.toString(), {
        method: "POST",
        headers: new Headers({
          "User-Agent": SCHEDULER_API_UA,
          "Content-Type": "application/json;charset=UTF-8",
          "Emp-Info": guestEmpInfo,
          did: SCHEDULER_DEVICE_ID,
          language: "zh_CN"
        }),
        body: JSON.stringify({
          loginType: env.MAIL_LOGIN_TYPE || "usernamePwd",
          username: env.MAIL_USERNAME,
          password: env.MAIL_PASSWORD
        })
      });
      const loginData = parseLooseJson(await loginRes.text());
      const usertoken = loginData?.data?.usertoken;
      if (loginRes.ok && usertoken) return { loginRes, usertoken };
      if (loginRes.status >= 400 && loginRes.status < 500) throw new Error("Mail notifier login was rejected");
      loginError = new Error(`Mail notifier login failed (HTTP ${loginRes.status})`);
    } catch (error) {
      if (String(error?.message || error) === "Mail notifier login was rejected") throw error;
      loginError = error;
    }
    if (attempt < LOGIN_MAX_ATTEMPTS) {
      console.warn("Mail notifier login attempt failed; retrying", { attempt, error: sanitizeLogDetail(loginError) });
      await waitForRetry(2 ** (attempt - 1) * 1e3);
    }
  }
  throw new Error(`Mail notifier login failed after ${LOGIN_MAX_ATTEMPTS} attempts: ${sanitizeLogDetail(loginError)}`);
}
__name(loginNotification, "loginNotification");
function waitForRetry(milliseconds) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}
__name(waitForRetry, "waitForRetry");
function makeNotificationEmpInfo(usertoken) {
  return JSON.stringify({
    buildTime: "",
    codeVersion: "latest",
    deviceId: SCHEDULER_DEVICE_ID,
    emp_version: "latest",
    language: "zh_CN",
    platform: "aPhone",
    usertoken,
    version: "5.0.1"
  });
}
__name(makeNotificationEmpInfo, "makeNotificationEmpInfo");
function notificationPortalHeaders(empInfo, jsessionid = "") {
  const headers = new Headers({
    "Accept": "*/*",
    "Upgrade-Insecure-Requests": "1",
    "User-Agent": SCHEDULER_PORTAL_UA,
    "Accept-Language": "zh-CN,zh;q=0.9,en-US;q=0.8,en;q=0.7",
    "Cache-Control": "max-age=0",
    DNT: "1",
    "X-Requested-With": "net.whir.emp.enduser",
    "Emp-Info": empInfo,
    did: SCHEDULER_DEVICE_ID,
    language: "zh_CN"
  });
  if (jsessionid) headers.set("Cookie", `JSESSIONID=${jsessionid}`);
  return headers;
}
__name(notificationPortalHeaders, "notificationPortalHeaders");
async function fetchMailboxMails(session, db, pageLimitValue, isInitialized, runLog) {
  const pageLimit = Math.min(Math.max(Number(pageLimitValue) || 1, 1), 50);
  const discoveredMails = /* @__PURE__ */ new Map();
  for (let page = 1; page <= pageLimit; page += 1) {
    const mails = await fetchMailPage(session, page);
    if (!mails.length) break;
    runLog?.add(`\u7B2C ${page} \u9875\u83B7\u53D6 ${mails.length} \u5C01\u90AE\u4EF6`);
    for (const mail of mails) {
      if (mail?.mailid) discoveredMails.set(String(mail.mailid), mail);
    }
    if (isInitialized && await pageContainsOnlyKnownMail(db, mails)) break;
  }
  return [...discoveredMails.values()].sort((left, right) => parseMailTimestamp(left.mailposttime) - parseMailTimestamp(right.mailposttime));
}
__name(fetchMailboxMails, "fetchMailboxMails");
async function fetchMailPage(session, page) {
  const target = new URL(`defaultroot/mail/receiveBox.controller?curpage=${page}`, PORTAL_BASE);
  const headers = notificationPortalHeaders(session.empInfo, session.jsessionid);
  headers.set("Accept", "text/plain, */*; q=0.01");
  headers.set("Content-Type", "application/x-www-form-urlencoded; charset=UTF-8");
  headers.set("X-Requested-With", "XMLHttpRequest");
  const referer = new URL("defaultroot/mail/mailBox.controller", PORTAL_BASE);
  referer.searchParams.set("usertoken", session.usertoken);
  referer.searchParams.set("orgid", session.orgId);
  referer.searchParams.set("skin", session.skin);
  headers.set("Origin", PORTAL_BASE.replace(/\/$/, ""));
  headers.set("Referer", referer.toString());
  const response = await tcpFetch(target.toString(), { method: "POST", headers, body: "", redirect:"manual" });
  const raw=await response.text();
  const data=parseLooseJson(raw);
  const valid=response.ok && data && typeof data.result!=="undefined" && Array.isArray(data.data0);
  if(!valid || data.success===false || !data.data0.length){
    if(expiredPortal(response,valid ? String(data.message||data.msg||data.resultContent||"") : raw))throw Error("OA_SESSION_EXPIRED");
    if(!response.ok)throw Error("Mail notifier list request failed: HTTP "+response.status);
    if(!valid || data.success===false)throw Error("Mail notifier list response has an unexpected format");
  }
  return data.data0;
}
__name(fetchMailPage, "fetchMailPage");
function parseMailTimestamp(value) {
  const normalized = String(value || "").trim().replace(/\.\d+$/, "").replace(" ", "T");
  const zoned = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(normalized) ? normalized : `${normalized}+08:00`;
  const timestamp = Date.parse(zoned);
  return Number.isFinite(timestamp) ? timestamp : 0;
}
__name(parseMailTimestamp, "parseMailTimestamp");
async function claimMailForDelivery(db, mail, scheduledTime) {
  const claimedAt = formatShanghaiTimestamp();
  const retryBefore = formatShanghaiTimestamp(Date.now() - PENDING_DELIVERY_LEASE_MS);
  const result = await db.prepare(
    `INSERT INTO mail_notifications (mail_id, mail_time, status, created_at)
     VALUES (?, ?, 'pending', ?)
     ON CONFLICT(mail_id) DO UPDATE SET
       status = 'pending',
       created_at = excluded.created_at,
       sent_at = NULL
     WHERE mail_notifications.status = 'pending'
       AND mail_notifications.created_at < ?`
  ).bind(String(mail.mailid), String(mail.mailposttime || ""), claimedAt, retryBefore).run();
  return result.meta.changes === 1;
}
__name(claimMailForDelivery, "claimMailForDelivery");
async function initializeNotificationBaseline(db, mails, scheduledTime) {
  if (await notificationBaselineExists(db)) return false;
  const timestamp = formatShanghaiTimestamp(scheduledTime);
  await db.batch([
    db.prepare("INSERT OR IGNORE INTO mail_notification_meta (key, value) VALUES ('initialized_at', ?)").bind(timestamp),
    ...mails.map((mail) => db.prepare(
      "INSERT OR IGNORE INTO mail_notifications (mail_id, mail_time, status, created_at, sent_at) VALUES (?, ?, 'sent', ?, ?)"
    ).bind(String(mail.mailid), String(mail.mailposttime || ""), timestamp, timestamp))
  ]);
  return true;
}
__name(initializeNotificationBaseline, "initializeNotificationBaseline");
async function notificationBaselineExists(db) {
  return Boolean(await db.prepare("SELECT 1 FROM mail_notification_meta WHERE key = 'initialized_at'").first());
}
__name(notificationBaselineExists, "notificationBaselineExists");
async function markNotificationInitialized(db, scheduledTime) {
  await db.prepare("INSERT OR IGNORE INTO mail_notification_meta (key, value) VALUES ('initialized_at', ?)").bind(formatShanghaiTimestamp(scheduledTime)).run();
}
__name(markNotificationInitialized, "markNotificationInitialized");
async function pageContainsOnlyKnownMail(db, mails) {
  const ids = [...new Set(mails.map((mail) => String(mail?.mailid || "")).filter(Boolean))];
  if (!ids.length) return true;
  const placeholders = ids.map(() => "?").join(", ");
  const known = await db.prepare(`SELECT mail_id FROM mail_notifications WHERE mail_id IN (${placeholders})`).bind(...ids).all();
  return known.results.length === ids.length;
}
__name(pageContainsOnlyKnownMail, "pageContainsOnlyKnownMail");
async function sendWxPusherNotification(env, mail) {
  return sendWxPusherMessage(env, {
    summary: `\u6700\u65B0\u90AE\u4EF6\uFF1A${String(mail.mailsubject || "\u65E0\u6807\u9898").slice(0, 80)}`,
    content: renderNotificationHtml(mail)
  });
}
__name(sendWxPusherNotification, "sendWxPusherNotification");
async function sendStartupNotification(env, scheduledTime) {
  const startedAt = formatShanghaiTimestamp(scheduledTime);
  return sendWxPusherMessage(env, {
    summary: "\u653F\u90AE\u52A9\u624B\u5DF2\u5F00\u59CB\u8FD0\u884C",
    content: `<div style="padding:12px;font-family:'Microsoft YaHei',sans-serif;line-height:1.6"><h2 style="margin:0 0 12px;color:#2c3e50">\u653F\u90AE\u52A9\u624B\u5DF2\u5F00\u59CB\u8FD0\u884C</h2><p>\u90AE\u4EF6\u5B9A\u65F6\u68C0\u67E5\u4EFB\u52A1\u5DF2\u6210\u529F\u542F\u52A8\u3002</p><p>\u542F\u52A8\u65F6\u95F4\uFF1A${escapeHtml(startedAt)}</p><p><a href="https://mail.afhaklfha.xyz/" style="color:#1767b1;text-decoration:none">\u6253\u5F00\u653F\u90AE\u52A9\u624B\u67E5\u770B\u90AE\u4EF6</a></p></div>`
  });
}
__name(sendStartupNotification, "sendStartupNotification");
async function sendWxPusherMessage(env, { summary, content }) {
  const uids = parseWxPusherUids(env.WXPUSHER_UID);
  if (!uids.length) throw new Error("WxPusher recipient UID is not configured");
  const response = await fetch("https://wxpusher.zjiecode.com/api/send/message", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      appToken: env.WXPUSHER_APP_TOKEN,
      uids,
      contentType: 2,
      summary,
      content,
      verifyPayType: 0
    })
  });
  const result = await response.json().catch(() => null);
  if (!response.ok || !result?.success) throw new Error(`WxPusher rejected notification: ${result?.msg || response.status}`);
  return { status: response.status };
}
__name(sendWxPusherMessage, "sendWxPusherMessage");
function parseWxPusherUids(value) {
  return [...new Set(String(value || "").split(/[,，\r\n]+/).map((uid) => uid.trim()).filter(Boolean))];
}
__name(parseWxPusherUids, "parseWxPusherUids");
function renderNotificationHtml(mail) {
  const row = /* @__PURE__ */ __name((label, value, extraStyle = "") => `<tr><td style="padding:10px;border-bottom:1px solid #f0f0f0;color:#4a5568;font-weight:bold">${escapeHtml(label)}</td><td style="padding:10px;border-bottom:1px solid #f0f0f0;color:#718096;${extraStyle}">${escapeHtml(displayMailValue(value))}</td></tr>`, "row");
  return `<div style="padding:12px;background-color:#f8f9fa;border-radius:10px;font-family:'Microsoft YaHei',sans-serif;line-height:1.6"><h2 style="color:#2c3e50;margin:0 0 15px;font-size:18px;text-align:center">\u6700\u65B0\u90AE\u4EF6\u901A\u77E5</h2><table style="width:100%;border-collapse:collapse;background:#fff;border-radius:8px;overflow:hidden"><tr style="background-color:#e8f4f8"><th style="padding:10px;text-align:left;color:#4299e1;font-weight:normal;border-bottom:1px solid #e2e8f0;width:30%">\u5B57\u6BB5</th><th style="padding:10px;text-align:left;color:#2d3748;font-weight:normal;border-bottom:1px solid #e2e8f0">\u5185\u5BB9</th></tr>` + row("\u53D1\u4EF6\u5355\u4F4D", mail.postOrgName) + row("\u90AE\u4EF6\u6807\u9898", mail.mailsubject, "color:#2d3748;font-size:15px") + row("\u53D1\u4EF6\u4EBA", mail.mailpostername) + row("\u53D1\u9001\u65F6\u95F4", mail.mailposttime) + row("\u9644\u4EF6\u5927\u5C0F", `${displayMailValue(mail.accessorySize)} Bytes`) + row("\u662F\u5426\u6709\u9644\u4EF6", hasMailAttachment(mail) ? "\u6709" : "\u65E0") + row("\u662F\u5426\u672A\u8BFB", mail.NotRead === "1" ? "\u662F" : "\u5426") + row("\u6536\u4EF6\u4EBA", mail.mailto) + row("\u90AE\u4EF6\u7B49\u7EA7", mail.maillevel) + `</table><p style="margin:10px 0 0;color:#94a3b8;font-size:12px;text-align:right">\u63A8\u9001\u65F6\u95F4\uFF1A${escapeHtml(formatShanghaiTimestamp())}</p><p style="margin:10px 0 0;font-size:14px"><a href="https://mail.afhaklfha.xyz/" style="color:#1767b1;text-decoration:none">\u6253\u5F00\u653F\u90AE\u52A9\u624B\u67E5\u770B\u90AE\u4EF6</a></p></div>`;
}
__name(renderNotificationHtml, "renderNotificationHtml");
function hasMailAttachment(mail) {
  const attachmentLists = [
    mail?.attachments,
    mail?.attachmentList,
    mail?.files,
    mail?.fileList,
    mail?.annexList,
    mail?.attachList
  ];
  if (attachmentLists.some((list) => Array.isArray(list) && list.length > 0)) return true;
  const size = Number(
    mail?.accessorySize ?? mail?.attachmentSize ?? mail?.fileSize ?? mail?.attachSize ?? mail?.fileCount ?? mail?.attachmentCount ?? mail?.attachCount ?? 0
  );
  if (Number.isFinite(size) && size > 0) return true;
  const flag = mail?.hasAttachment ?? mail?.hasAttach ?? mail?.attachmentFlag ?? mail?.attachFlag ?? mail?.isAccessory ?? mail?.isAttach ?? "";
  return flag === true || flag === 1 || /^(?:true|1|y|yes)$/i.test(String(flag));
}
__name(hasMailAttachment, "hasMailAttachment");
function displayMailValue(value) {
  return value && value !== "null" ? value : "\u65E0";
}
__name(displayMailValue, "displayMailValue");
function escapeHtml(value) {
  return String(value || "").replace(/[&<>\"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character]);
}
__name(escapeHtml, "escapeHtml");
async function readWithSession(env,store,scan,key,initialized,log) {
  let session=scan.session;
  const read=()=>fetchMailboxMails(session,env.MAIL_STATE,env.MAIL_PAGE_LIMIT,initialized,log);
  if(session){
    try {
      const mails=await read();
      log.add("后台会话复用成功");
      return {session,mails};
    } catch(error){
      if(error.message!=="OA_SESSION_EXPIRED")throw error;
      await store.saveSession(scan.id,key,null);
      log.add("后台会话失效，本轮重新登录一次");
    }
  }
  const state=await readControl(env);
  if(!state.enabled || state.changed!==JSON.parse(key)[0])throw Error("SCAN_CANCELLED");
  session=await createNotificationSession(env);
  log.add("后台登录成功，已建立门户会话");
  const mails=await read();
  await store.saveSession(scan.id,key,session);
  return {session,mails};
}
function expiredPortal(response,raw){
  const path=response.headers.get("location")||"";
  if(response.status===401 || /\/defaultroot\/(?:login\.jsp|clientview\/common\/authTips\.jsp)|usertoken(?:\+|%20)*is(?:\+|%20)*null/i.test(path))return true;
  if(response.status>=500)return false;
  return /userToken\s+is\s+null|(?:会话|登录状态|登录信息|令牌|token)(?:已)?(?:失效|过期|超时)|请重新登录|<input[^>]+type=["']?password/i.test(raw);
}
function extractCookie(setCookie, name) {
  const match = String(setCookie || "").match(new RegExp(`(?:^|[,;]\\s*)${name}=([^;,"]+)`, "i"));
  return match?.[1] || "";
}
__name(extractCookie, "extractCookie");
export {
  MailRetryCoordinator,
  worker_default as default
};
//# sourceMappingURL=worker.js.map
