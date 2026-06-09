const http = require("http");
const { URL } = require("url");
const path = require("path");

const PORT = Number(process.env.PORT || 8097);
const HOST = process.env.HOST || "0.0.0.0";
const ROOT = path.join(__dirname, "public");
const API_BASE = "http://117.66.188.138:8800/interface/zyxrmzfzs/";
const PORTAL_BASE = "http://117.66.188.138:9091/";
const API_ANDROID_UA =
  "Mozilla/5.0 (Linux; U; Android 15; zh-cn; 25053RT47C Build/AQ3A.240912.001) AppleWebKit/533.1 (KHTML, like Gecko) Version/5.0 Mobile Safari/533.1";
const WEBVIEW_ANDROID_UA =
  "Mozilla/5.0 (Linux; Android 15; 25053RT47C Build/AQ3A.240912.001; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/144.0.7559.109 Mobile Safari/537.36 EMP-v3.x";
const cookieJar = new Map();

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".png": "image/png",
  ".json": "application/json; charset=utf-8",
  ".md": "text/markdown; charset=utf-8",
};

function send(res, status, body, headers = {}) {
  res.writeHead(status, headers);
  res.end(body);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on("data", (chunk) => chunks.push(chunk));
    req.on("end", () => resolve(Buffer.concat(chunks)));
    req.on("error", reject);
  });
}

function getCookie(origin) {
  const values = cookieJar.get(origin);
  return values ? [...values.values()].join("; ") : "";
}

function storeCookies(origin, setCookie) {
  if (!setCookie) return;
  const values = cookieJar.get(origin) || new Map();
  for (const cookie of Array.isArray(setCookie) ? setCookie : [setCookie]) {
    const first = String(cookie).split(";")[0];
    const name = first.split("=")[0];
    if (name) values.set(name, first);
  }
  cookieJar.set(origin, values);
}

function formEncode(data) {
  return new URLSearchParams(data).toString();
}

function parseLooseJson(text) {
  try {
    return JSON.parse(text);
  } catch {
    try {
      return JSON.parse(String(text || "")
        .replace(/([{,]\s*)([A-Za-z_$][\w$]*)\s*:/g, '$1"$2":')
        .replace(/'([^'\\]*(?:\\.[^'\\]*)*)'/g, (_, value) => JSON.stringify(value.replace(/\\'/g, "'"))));
    } catch {
      return null;
    }
  }
}

function proxyPortalUrl(portalPath) {
  const target = new URL(portalPath, PORTAL_BASE);
  return `/portal/${target.pathname.replace(/^\//, "")}${target.search}`;
}

function sanitizeFileName(name) {
  return String(name || "download").replace(/[\\/:*?"<>|]/g, "_").trim() || "download";
}

function applyPortalRuntimeParams(targetParams, sourceParams) {
  for (const key of ["usertoken", "orgid", "skin"]) {
    const value = sourceParams.get(key);
    if (value && !targetParams.has(key)) targetParams.set(key, value);
  }
}

function serveStatic(req, res) {
  const fs = require("fs");
  const nodePath = require("path");
  const url = new URL(req.url, `http://${req.headers.host}`);
  const clean = nodePath.normalize(decodeURIComponent(url.pathname)).replace(/^(\.\.[/\\])+/, "");
  const filePath = nodePath.join(ROOT, clean === "/" ? "index.html" : clean);
  if (!filePath.startsWith(ROOT)) return send(res, 403, "Forbidden");
  fs.readFile(filePath, (error, content) => {
    if (error) return send(res, 404, "Not found");
    send(res, 200, content, { "Content-Type": MIME[nodePath.extname(filePath)] || "application/octet-stream" });
  });
}

async function proxy(req, res) {
  const input = new URL(req.url, `http://${req.headers.host}`);
  const isPortal = input.pathname.startsWith("/portal/");
  const rawPath = input.pathname.replace(isPortal ? /^\/portal\/?/ : /^\/api\/?/, "");
  const empInfoFromQuery = input.searchParams.get("__empInfo") || "";
  const didFromQuery = input.searchParams.get("__did") || "";
  const refererFromQuery = input.searchParams.get("__referer") || "";
  input.searchParams.delete("__empInfo");
  input.searchParams.delete("__did");
  input.searchParams.delete("__referer");
  const target = new URL(rawPath + input.search, isPortal ? PORTAL_BASE : API_BASE);
  const body = await readBody(req);
  const storedCookie = getCookie(target.origin);
  const requestCookie = req.headers.cookie || "";
  const cookie = [requestCookie, storedCookie].filter(Boolean).join("; ");

  const headers = {
    "User-Agent": isPortal ? WEBVIEW_ANDROID_UA : API_ANDROID_UA,
    "Accept": req.headers.accept || "*/*",
    "Accept-Language": "zh-CN,zh;q=0.9",
    "Connection": "close",
    "X-Requested-With": req.headers["x-requested-with"] || "net.whir.emp.enduser",
    "Content-Type": req.headers["content-type"] || "application/json; charset=UTF-8",
    "Emp-Info": req.headers["emp-info"] || empInfoFromQuery,
    "did": req.headers.did || didFromQuery,
    "language": req.headers.language || "zh_CN",
    "Origin": isPortal ? PORTAL_BASE.replace(/\/$/, "") : API_BASE.replace(/\/interface\/zyxrmzfzs\/$/, ""),
    "Referer": isPortal ? (req.headers["x-proxy-referer"] || refererFromQuery || new URL("defaultroot/portal/portalMain.controller", PORTAL_BASE).toString()) : API_BASE,
    "Cookie": cookie,
  };

  Object.keys(headers).forEach((key) => {
    if (!headers[key]) delete headers[key];
  });

  const options = {
    method: req.method,
    headers,
  };

  const proxyReq = http.request(target, options, (proxyRes) => {
    storeCookies(target.origin, proxyRes.headers["set-cookie"]);
    const responseHeaders = {
      "Content-Type": proxyRes.headers["content-type"] || "text/plain; charset=utf-8",
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Expose-Headers": "Location,Content-Disposition,X-Proxy-Target",
      "X-Proxy-Target": target.toString(),
    };
    for (const header of ["location", "content-disposition", "content-length", "cache-control", "last-modified", "etag"]) {
      if (proxyRes.headers[header]) responseHeaders[header] = proxyRes.headers[header];
    }
    if ([301, 302, 303, 307, 308].includes(proxyRes.statusCode || 0) && req.headers["x-proxy-manual-redirect"] === "1") {
      const payload = JSON.stringify({
        __proxyRedirect: {
          status: proxyRes.statusCode || 302,
          location: proxyRes.headers.location || "",
          target: target.toString(),
        },
      });
      responseHeaders["Content-Type"] = "application/json; charset=utf-8";
      delete responseHeaders["content-length"];
      responseHeaders["Content-Length"] = Buffer.byteLength(payload);
      res.writeHead(200, responseHeaders);
      proxyRes.resume();
      res.end(payload);
      return;
    }
    res.writeHead(proxyRes.statusCode || 502, responseHeaders);
    proxyRes.pipe(res);
  });

  proxyReq.on("error", (error) => {
    send(res, 502, JSON.stringify({ error: error.message, target: target.toString() }), {
      "Content-Type": "application/json; charset=utf-8",
      "Access-Control-Allow-Origin": "*",
    });
  });

  if (body.length) proxyReq.write(body);
  proxyReq.end();
}

async function openFile(req, res) {
  const input = new URL(req.url, `http://${req.headers.host}`);
  const displayName = input.searchParams.get("name") || input.searchParams.get("fileName") || "download";
  const body = formEncode({
    fileName: input.searchParams.get("fileName") || "",
    name: displayName,
    path: input.searchParams.get("path") || "innerMailbox",
  });
  const target = new URL("defaultroot/download/getOpenFileUrl_New.controller", PORTAL_BASE);
  applyPortalRuntimeParams(target.searchParams, input.searchParams);
  const headers = {
    "User-Agent": WEBVIEW_ANDROID_UA,
    "Accept": "*/*",
    "Accept-Language": "zh-CN,zh;q=0.9,en-US;q=0.8,en;q=0.7",
    "Connection": "close",
    "X-Requested-With": "XMLHttpRequest",
    "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8",
    "Origin": PORTAL_BASE.replace(/\/$/, ""),
    "Referer": new URL("defaultroot/mail/mailBox.controller", PORTAL_BASE).toString(),
    "Cookie": getCookie(target.origin),
  };
  Object.keys(headers).forEach((key) => {
    if (!headers[key]) delete headers[key];
  });

  const fileReq = http.request(target, { method: "POST", headers }, (fileRes) => {
    storeCookies(target.origin, fileRes.headers["set-cookie"]);
    const chunks = [];
    fileRes.on("data", (chunk) => chunks.push(chunk));
    fileRes.on("end", () => {
      const text = Buffer.concat(chunks).toString("utf8");
      const data = parseLooseJson(text) || {};
      const url = data.url || data.downloadUrl || data.fileUrl || data.tmpurl || data.path || "";
      if (!url) {
        return send(res, 502, text || "无法获取附件下载地址", { "Content-Type": "text/plain; charset=utf-8" });
      }
      return downloadResolvedFile(url, displayName, req, res);
    });
  });
  fileReq.on("error", (error) => {
    send(res, 502, JSON.stringify({ error: error.message }), { "Content-Type": "application/json; charset=utf-8" });
  });
  fileReq.write(body);
  fileReq.end();
}

function downloadResolvedFile(fileUrl, displayName, req, res) {
  const source = new URL(req.url, `http://${req.headers.host}`);
  const target = new URL(fileUrl, PORTAL_BASE);
  applyPortalRuntimeParams(target.searchParams, source.searchParams);
  const headers = {
    "User-Agent": WEBVIEW_ANDROID_UA,
    "Accept": "*/*",
    "Accept-Language": "zh-CN,zh;q=0.9,en-US;q=0.8,en;q=0.7",
    "Connection": "close",
    "X-Requested-With": "net.whir.emp.enduser",
    "Referer": new URL("defaultroot/mail/mailBox.controller", PORTAL_BASE).toString(),
    "Cookie": getCookie(target.origin),
  };
  Object.keys(headers).forEach((key) => {
    if (!headers[key]) delete headers[key];
  });
  const downloadReq = http.request(target, { method: "GET", headers }, (downloadRes) => {
    storeCookies(target.origin, downloadRes.headers["set-cookie"]);
    if ([301, 302, 303, 307, 308].includes(downloadRes.statusCode || 0) && downloadRes.headers.location) {
      downloadRes.resume();
      return downloadResolvedFile(downloadRes.headers.location, displayName, req, res);
    }
    const contentType = downloadRes.headers["content-type"] || "application/octet-stream";
    if (shouldRejectAttachmentResponse(downloadRes.statusCode || 0, contentType, displayName)) {
      const chunks = [];
      downloadRes.on("data", (chunk) => chunks.push(chunk));
      downloadRes.on("end", () => {
        const text = Buffer.concat(chunks).toString("utf8");
        sendAttachmentError(res, text, downloadRes.statusCode || 502, target.toString());
      });
      return;
    }
    const filename = sanitizeFileName(displayName || path.basename(target.pathname));
    const responseHeaders = {
      "Content-Type": contentType,
      "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(filename)}`,
      "Access-Control-Allow-Origin": "*",
    };
    if (downloadRes.headers["content-length"]) responseHeaders["Content-Length"] = downloadRes.headers["content-length"];
    res.writeHead(downloadRes.statusCode || 200, responseHeaders);
    downloadRes.pipe(res);
  });
  downloadReq.on("error", (error) => {
    send(res, 502, JSON.stringify({ error: error.message, target: target.toString() }), { "Content-Type": "application/json; charset=utf-8" });
  });
  downloadReq.end();
}

function shouldRejectAttachmentResponse(status, contentType, displayName) {
  if (status < 200 || status >= 300) return true;
  if (/text\/html|application\/xhtml\+xml/i.test(contentType || "") && !/\.html?$/i.test(displayName || "")) return true;
  return false;
}

function sendAttachmentError(res, text, status, target) {
  const payload = JSON.stringify({
    ok: false,
    error: stripHtml(text).slice(0, 500) || "附件下载失败，远端没有返回文件内容。",
    status,
    target,
  });
  send(res, status >= 400 ? status : 502, payload, {
    "Content-Type": "application/json; charset=utf-8",
    "Access-Control-Allow-Origin": "*",
  });
}

function stripHtml(value) {
  return String(value || "")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const server = http.createServer(async (req, res) => {
  if (req.method === "OPTIONS") {
    return send(res, 204, "", {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type,Emp-Info,did,language,X-Proxy-Manual-Redirect,X-Requested-With",
      "Access-Control-Expose-Headers": "Location,Content-Disposition,X-Proxy-Target",
    });
  }

  if (req.method === "POST" && req.url.startsWith("/__proxy/clear-session")) {
    cookieJar.clear();
    return send(res, 200, JSON.stringify({ ok: true }), {
      "Content-Type": "application/json; charset=utf-8",
      "Access-Control-Allow-Origin": "*",
      "Set-Cookie": [
        "JSESSIONID=; Max-Age=0; Path=/",
        "SESSION=; Max-Age=0; Path=/",
      ],
    });
  }

  if (req.method === "GET" && req.url.startsWith("/__proxy/open-file")) {
    try {
      return await openFile(req, res);
    } catch (error) {
      return send(res, 500, JSON.stringify({ error: error.message }), { "Content-Type": "application/json; charset=utf-8" });
    }
  }

  if (req.url.startsWith("/api/") || req.url.startsWith("/portal/")) {
    try {
      return await proxy(req, res);
    } catch (error) {
      return send(res, 500, JSON.stringify({ error: error.message }), { "Content-Type": "application/json; charset=utf-8" });
    }
  }

  return serveStatic(req, res);
});

server.listen(PORT, HOST, () => {
  console.log(`邮件助手 Web: http://${HOST === "0.0.0.0" ? "设备IP" : HOST}:${PORT}/`);
  console.log("代理模式已启用：/api/* -> interface，/portal/* -> WebView 入口");
});
