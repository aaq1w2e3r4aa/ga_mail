import { connect } from "cloudflare:sockets";

const API_BASE = "http://117.66.188.138:8800/interface/zyxrmzfzs/";
const PORTAL_BASE = "http://117.66.188.138:9091/";
const API_ANDROID_UA = "Mozilla/5.0 (Linux; U; Android 15; zh-cn; 25053RT47C Build/AQ3A.240912.001) AppleWebKit/533.1 (KHTML, like Gecko) Version/5.0 Mobile Safari/533.1";
const WEBVIEW_ANDROID_UA = "Mozilla/5.0 (Linux; Android 15; 25053RT47C Build/AQ3A.240912.001; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/144.0.7559.109 Mobile Safari/537.36 EMP-v3.x";

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method === "OPTIONS") return optionsResponse();
    if (url.pathname.startsWith("/__proxy/clear-session")) return clearSessionResponse();
    if (url.pathname.startsWith("/__proxy/open-file")) return openFile(request, url);
    if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/portal/")) return proxy(request, url);
    return serveAsset(request, env);
  },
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

function withAssetHeaders(response) {
  const headers = new Headers(response.headers);
  headers.set("Cache-Control", "no-store");
  headers.set("X-ZYZW-Version", "material-responsive-20260608");
  return new Response(response.body, { status: response.status, headers });
}

function optionsResponse() {
  return new Response("", {
    status: 204,
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type,Emp-Info,did,language,X-Proxy-Manual-Redirect,X-Requested-With",
      "Access-Control-Expose-Headers": "Location,Content-Disposition,X-Proxy-Target",
    },
  });
}

function clearSessionResponse() {
  return new Response(JSON.stringify({ ok: true }), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Set-Cookie": "JSESSIONID=; Max-Age=0; Path=/; Secure; SameSite=Lax",
    },
  });
}

async function proxy(request, input) {
  const isPortal = input.pathname.startsWith("/portal/");
  const rawPath = input.pathname.replace(isPortal ? /^\/portal\/?/ : /^\/api\/?/, "");
  const target = new URL(rawPath + input.search, isPortal ? PORTAL_BASE : API_BASE);
  const body = request.method === "GET" || request.method === "HEAD" ? undefined : await request.arrayBuffer();
  const manualRedirect = request.headers.get("X-Proxy-Manual-Redirect") === "1";
  const headers = buildProxyHeaders(request, isPortal);
  try {
    const proxyRes = await tcpFetch(target.toString(), { method: request.method, headers, body, redirect: manualRedirect ? "manual" : "follow" });
    if (manualRedirect && proxyRes.status >= 300 && proxyRes.status < 400) {
      return jsonResponse({ __proxyRedirect: { status: proxyRes.status, location: proxyRes.headers.get("location") || "", target: target.toString() } });
    }
    return copyResponse(proxyRes, target.toString());
  } catch (error) {
    return proxyErrorResponse(error, target.toString());
  }
}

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

async function openFile(request, input) {
  const displayName = input.searchParams.get("name") || input.searchParams.get("fileName") || "download";
  const form = new URLSearchParams({ fileName: input.searchParams.get("fileName") || "", name: displayName, path: input.searchParams.get("path") || "innerMailbox" });
  const target = new URL("defaultroot/download/getOpenFileUrl_New.controller", PORTAL_BASE);
  applyPortalRuntimeParams(target.searchParams, input.searchParams);
  const headers = buildProxyHeaders(new Request(request.url, { headers: request.headers, method: "POST" }), true);
  headers.set("Content-Type", "application/x-www-form-urlencoded; charset=UTF-8");
  headers.set("X-Requested-With", "XMLHttpRequest");
  try {
    const res = await tcpFetch(target.toString(), { method: "POST", headers, body: form.toString() });
    const text = await res.text();
    const data = parseLooseJson(text) || {};
    const fileUrl = data.url || data.downloadUrl || data.fileUrl || data.tmpurl || data.path || "";
    if (!fileUrl) return new Response(text || "无法获取附件下载地址", { status: 502, headers: { "Content-Type": "text/plain; charset=utf-8" } });
    return downloadResolvedFile(fileUrl, displayName, request);
  } catch (error) {
    return proxyErrorResponse(error, target.toString());
  }
}

async function downloadResolvedFile(fileUrl, displayName, request) {
  const source = new URL(request.url);
  const target = new URL(fileUrl, PORTAL_BASE);
  applyPortalRuntimeParams(target.searchParams, source.searchParams);
  const headers = buildProxyHeaders(request, true);
  headers.set("X-Requested-With", "net.whir.emp.enduser");
  try {
    const res = await tcpFetch(target.toString(), { method: "GET", headers, redirect: "follow" });
    if (shouldRejectAttachmentResponse(res, displayName)) {
      const text = await res.text();
      return attachmentErrorResponse(text, res.status, target.toString());
    }
    const outHeaders = new Headers();
    outHeaders.set("Content-Type", res.headers.get("content-type") || "application/octet-stream");
    outHeaders.set("Content-Disposition", "attachment; filename*=UTF-8''" + encodeURIComponent(sanitizeFileName(displayName)));
    outHeaders.set("Access-Control-Allow-Origin", "*");
    return new Response(res.body, { status: res.status, headers: outHeaders });
  } catch (error) {
    return proxyErrorResponse(error, target.toString());
  }
}

function shouldRejectAttachmentResponse(res, displayName) {
  if (res.status < 200 || res.status >= 300) return true;
  const contentType = res.headers.get("content-type") || "";
  if (/text\/html|application\/xhtml\+xml/i.test(contentType) && !/\.html?$/i.test(displayName || "")) return true;
  return false;
}

function attachmentErrorResponse(text, status, target) {
  const excerpt = stripHtml(text).slice(0, 500);
  return jsonResponse({
    ok: false,
    error: excerpt || "附件下载失败，远端没有返回文件内容。",
    status,
    target,
  }, status >= 400 ? status : 502);
}

function stripHtml(value) {
  return String(value || "")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function copyResponse(res, target) {
  const headers = new Headers();
  headers.set("Content-Type", res.headers.get("content-type") || "text/plain; charset=utf-8");
  headers.set("Access-Control-Allow-Origin", "*");
  headers.set("Access-Control-Expose-Headers", "Location,Content-Disposition,X-Proxy-Target");
  headers.set("X-Proxy-Target", target);
  for (const key of ["location", "content-disposition", "cache-control", "last-modified", "etag"]) {
    const value = res.headers.get(key);
    if (value) headers.set(key, value);
  }
  const setCookie = res.headers.get("set-cookie");
  if (setCookie) headers.set("Set-Cookie", rewriteSetCookie(setCookie));
  return new Response(res.body, { status: res.status, headers });
}

function proxyErrorResponse(error, target) {
  return jsonResponse({
    ok: false,
    error: String(error?.message || error),
    name: error?.name || "Error",
    target,
  }, 502);
}

async function tcpFetch(url, { method = "GET", headers = new Headers(), body = undefined, redirect = "follow" } = {}, depth = 0) {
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
  const writer = socket.writable.getWriter();
  let head = `${method} ${target.pathname}${target.search} HTTP/1.1\r\n`;
  for (const [key, value] of requestHeaders) head += `${key}: ${value}\r\n`;
  head += "\r\n";

  await writer.write(new TextEncoder().encode(head));
  if (bodyBytes.length) await writer.write(bodyBytes);
  writer.releaseLock();

  const reader = socket.readable.getReader();
  const chunks = [];
  let total = 0;
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    chunks.push(value);
    total += value.length;
  }
  reader.releaseLock();
  try {
    await socket.close();
  } catch {
    // Some socket implementations close automatically after Connection: close.
  }

  const parsed = parseHttpResponse(concatBytes(chunks, total));
  const location = parsed.headers.get("location");
  if (redirect === "follow" && parsed.status >= 300 && parsed.status < 400 && location) {
    return tcpFetch(new URL(location, target).toString(), { method: parsed.status === 303 ? "GET" : method, headers, body: parsed.status === 303 ? undefined : body, redirect }, depth + 1);
  }

  return new Response(parsed.body, { status: parsed.status, headers: parsed.headers });
}

function toBytes(value) {
  if (value == null) return new Uint8Array();
  if (value instanceof Uint8Array) return value;
  if (value instanceof ArrayBuffer) return new Uint8Array(value);
  if (typeof value === "string") return new TextEncoder().encode(value);
  return new Uint8Array(value);
}

function concatBytes(chunks, total) {
  const out = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.length;
  }
  return out;
}

function parseHttpResponse(raw) {
  const headerEnd = findHeaderEnd(raw);
  if (headerEnd < 0) throw new Error("Invalid HTTP response");
  const head = new TextDecoder().decode(raw.slice(0, headerEnd));
  const lines = head.split("\r\n");
  const status = Number(lines.shift()?.match(/^HTTP\/\d(?:\.\d)?\s+(\d+)/)?.[1] || 0);
  const headers = new Headers();
  for (const line of lines) {
    const index = line.indexOf(":");
    if (index > 0) headers.append(line.slice(0, index).trim(), line.slice(index + 1).trim());
  }
  let body = raw.slice(headerEnd + 4);
  if (/chunked/i.test(headers.get("transfer-encoding") || "")) {
    body = decodeChunked(body);
    headers.delete("transfer-encoding");
  }
  headers.delete("content-length");
  return { status, headers, body };
}

function findHeaderEnd(bytes) {
  for (let index = 0; index <= bytes.length - 4; index += 1) {
    if (bytes[index] === 13 && bytes[index + 1] === 10 && bytes[index + 2] === 13 && bytes[index + 3] === 10) return index;
  }
  return -1;
}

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

function findCrlf(bytes, start) {
  for (let index = start; index <= bytes.length - 2; index += 1) {
    if (bytes[index] === 13 && bytes[index + 1] === 10) return index;
  }
  return -1;
}

function rewriteSetCookie(value) {
  return String(value).replace(/;\s*Domain=[^;]*/gi, "").replace(/;\s*Path=[^;]*/gi, "") + "; Path=/; Secure; SameSite=Lax";
}

function applyPortalRuntimeParams(targetParams, sourceParams) {
  for (const key of ["usertoken", "orgid", "skin"]) {
    const value = sourceParams.get(key);
    if (value && !targetParams.has(key)) targetParams.set(key, value);
  }
}

function jsonResponse(value, status = 200) {
  return new Response(JSON.stringify(value), { status, headers: { "Content-Type": "application/json; charset=utf-8", "Access-Control-Allow-Origin": "*" } });
}

function parseLooseJson(text) {
  try { return JSON.parse(text); } catch {}
  try {
    return JSON.parse(String(text || "")
      .replace(/([{,]\s*)([A-Za-z_$][\w$]*)\s*:/g, '$1"$2":')
      .replace(/'([^'\\]*(?:\\.[^'\\]*)*)'/g, (_, value) => JSON.stringify(value.replace(/\\'/g, "'"))));
  } catch { return null; }
}

function sanitizeFileName(name) {
  return String(name || "download").replace(/[\\/:*?"<>|]/g, "_").trim() || "download";
}
