
const APK_CONFIG = {
  appName: "邮件助手",
  packageName: "net.whir.emp.enduser",
  version: "5.0.1",
  apiVersion: "2.0",
  baseUrl: "http://117.66.188.138:8800/interface/zyxrmzfzs/",
  portalOrigin: "http://117.66.188.138:9091/",
  homePath: "defaultroot/portal/portalMain.controller",
  proxyApiBase: "/api/",
  proxyPortalBase: "/portal/",
  endpoints: {
    login: "am/sec/auth",
    deviceRegister: "am/device/register",
    userInfo: "i/user/userInfo",
    logout: "i/user/logout",
  },
  mail: {
    listPath: "defaultroot/mail/receiveBox.controller?curpage={pageNo}",
    listBody: "subject=&readFlag=0",
    detailPath: "defaultroot/mail/receiveMailDetail.controller?mailid={mailId}&mailuserid={mailUserId}&detailType=receive&cloudcontrol=null&openFlag=listYes&sourceType=push",
  },
};

const DEVICE_PROFILE = {
  deviceId: "6722966b77e9421b",
  productName: "Redmi 25053RT47C",
  modelName: "REDMI Turbo 4 Pr",
  osName: "android",
  osVersion: "15",
  imeiAndMeid: "0,0,0,null",
  pixels: "2780x1264",
  pushType: "JIGUANG",
};

const icons = {
  home: ["./assets/tab_work.png", "./assets/tab_work_pressed.png"],
  mail: ["./assets/tab_contact.png", "./assets/tab_contact_pressed.png"],
  more: ["./assets/tab_more.png", "./assets/tab_more_pressed.png"],
};

const AUTO_MAIL_CANDIDATES = [
  "defaultroot/mail/new.controller",
  "defaultroot/mail/mailBox.controller",
  "defaultroot/mail/receiveBox.controller",
  "defaultroot/mail/receive.controller",
  "defaultroot/mail/receiveList.controller",
  "defaultroot/mail/getReceiveList.controller",
  "defaultroot/innerMail/receiveMailList.controller",
  "defaultroot/innerMail/getReceiveMailList.controller",
  "defaultroot/innerMail/mailList.controller",
  "defaultroot/innerMail/receiveBox.controller",
  "defaultroot/modules/innerMail/receiveMailList.controller",
  "defaultroot/modules/innerMail/mailList.controller",
  "defaultroot/mail/receiveMailList.controller",
  "defaultroot/mail/getReceiveMailList.controller",
  "defaultroot/mail/mailList.controller",
  "defaultroot/Information!mailList.action",
  "defaultroot/InnerMail!receiveMailList.action",
  "defaultroot/InnerMail!mailList.action",
];

const MAIL_ENTRY_RE = /邮件|内邮|邮箱|收件|发件|附件|收文|发文|公文|待办|待阅|阅件|办件|oa|mail|receive|document|official|workflow|flow/i;

const APP_DISCOVERY_SOURCES = [
  { text: "新版应用入口", path: "i/appstore/query.token", payload: { timestamp: "0" } },
  { text: "首页栏目列表", path: "i/homepage/list.token", payload: {}, homepageDetails: true },
  { text: "工作台应用列表", path: "i/work/query.token", payload: { timestamp: "0" } },
  { text: "工作台提醒入口", path: "i/work/reminder.token", payload: { timestamp: "0" } },
  { text: "已安装应用", path: "i/appstore/getInstalleds", payload: { keyword: "" } },
  { text: "应用商店列表", path: "i/appstore/getAppList", payload: { timestamp: "0" } },
];

const APP_ADDRESS_FIELDS = [
  "accessUrl",
  "address",
  "appAddress",
  "pcAddress",
  "url",
  "href",
  "link",
  "openUrl",
  "viewUrl",
  "detailUrl",
  "mobileUrl",
  "wapUrl",
  "h5Url",
  "androidUrl",
  "redirectUrl",
  "openAddress",
  "openPath",
  "schema",
  "scheme",
  "route",
  "uri",
  "target",
];

const APP_LABEL_FIELDS = [
  "name",
  "title",
  "headerName",
  "appName",
  "entryName",
  "moduleName",
  "text",
  "label",
  "displayName",
  "applicationName",
  "serviceName",
  "categoryName",
  "groupName",
];

const APP_ID_FIELDS = ["entryId", "appId", "applicationId", "moduleId", "extendId", "entryExtendId", "id"];

const state = {
  baseUrl: localStorage.getItem("zy.baseUrl") || APK_CONFIG.baseUrl,
  transportMode: localStorage.getItem("zy.transportMode") || "proxy",
  empInfo: localStorage.getItem("zy.empInfo") || "",
  token: localStorage.getItem("zy.token") || "",
  did: localStorage.getItem("zy.did") || getDeviceId(),
  user: JSON.parse(localStorage.getItem("zy.user") || "null"),
  mailListPath: localStorage.getItem("zy.mailListPath") || "",
  mailListMethod: localStorage.getItem("zy.mailListMethod") || "GET",
  mailListBody: localStorage.getItem("zy.mailListBody") || "",
  mailDetailPath: localStorage.getItem("zy.mailDetailPath") || "",
  mailDetailMethod: localStorage.getItem("zy.mailDetailMethod") || "GET",
  mailDetailBody: localStorage.getItem("zy.mailDetailBody") || "",
  mailPageNo: Number(localStorage.getItem("zy.mailPageNo") || 1),
  mailPageSize: Number(localStorage.getItem("zy.mailPageSize") || 20),
  mailTotal: 0,
  mailHasNext: false,
  mailLoading: false,
  mails: [],
  selectedMail: null,
  rememberedUsername: localStorage.getItem("zy.rememberUsername") || "",
  rememberedPassword: localStorage.getItem("zy.rememberPassword") || "",
};

if (state.did !== DEVICE_PROFILE.deviceId) {
  state.did = DEVICE_PROFILE.deviceId;
  state.token = "";
  state.user = null;
  state.empInfo = "";
  localStorage.setItem("zy.did", state.did);
  localStorage.removeItem("zy.token");
  localStorage.removeItem("zy.user");
  localStorage.removeItem("zy.empInfo");
}

function getDeviceId() {
  let did = localStorage.getItem("zy.did");
  if (!did || /^web-|^35/.test(did)) {
    did = DEVICE_PROFILE.deviceId;
    localStorage.setItem("zy.did", did);
  }
  return did;
}

function getAndroidDevice() {
  return {
    deviceId: state.did,
    imeiAndMeid: DEVICE_PROFILE.imeiAndMeid,
    latitude: "",
    longitude: "",
    modelName: DEVICE_PROFILE.modelName,
    osName: DEVICE_PROFILE.osName,
    osVersion: DEVICE_PROFILE.osVersion,
    platform: "aPhone",
    productName: DEVICE_PROFILE.productName,
  };
}

function getDeviceRegisterBody() {
  const device = getAndroidDevice();
  return {
    deviceId: device.deviceId,
    productName: device.productName,
    modelName: device.modelName,
    osName: device.osName,
    osVersion: device.osVersion,
    imeiAndMeid: device.imeiAndMeid,
    pixels: DEVICE_PROFILE.pixels,
    pushToken: device.deviceId,
    pushType: DEVICE_PROFILE.pushType,
  };
}

function makeEmpInfo({ guest = false } = {}) {
  if (!guest && state.empInfo.trim()) return state.empInfo.trim();
  return JSON.stringify({
    buildTime: "",
    codeVersion: "latest",
    deviceId: state.did,
    emp_version: "latest",
    language: "zh_CN",
    platform: "aPhone",
    usertoken: guest ? "" : state.token,
    version: APK_CONFIG.version,
  });
}

function isPortalPath(path) {
  if (!path) return false;
  return path.startsWith("defaultroot/") || path.startsWith("/defaultroot/") || path.startsWith(APK_CONFIG.portalOrigin);
}

function guessRequestKind(path, fallback = "api") {
  if (!path) return fallback;
  const clean = String(path).trim();
  if (isPortalPath(clean)) return "portal";
  if (/^https?:\/\//i.test(clean)) {
    const url = new URL(clean);
    if (url.origin === new URL(APK_CONFIG.portalOrigin).origin) return "portal";
    if (url.origin === new URL(APK_CONFIG.baseUrl).origin) return "api";
    return fallback;
  }
  if (/^(am|i|interface|api)\//i.test(clean.replace(/^\//, ""))) return "api";
  if (/defaultroot|\.controller|\.action|\.jsp|download|upload|attach|file/i.test(clean)) return "portal";
  return fallback;
}

function makeUrl(path, kind = "api") {
  if (!path) return "";
  if (state.transportMode === "proxy") {
    if (/^https?:\/\//i.test(path)) {
      const url = new URL(path);
      if (url.origin === new URL(APK_CONFIG.portalOrigin).origin) return `${location.origin}${APK_CONFIG.proxyPortalBase}${url.pathname.replace(/^\//, "")}${url.search}`;
      if (url.origin === new URL(APK_CONFIG.baseUrl).origin) {
        const apiPrefix = "/interface/zyxrmzfzs/";
        const apiPath = url.pathname.startsWith(apiPrefix) ? url.pathname.slice(apiPrefix.length) : url.pathname.replace(/^\/+/, "");
        return `${location.origin}${APK_CONFIG.proxyApiBase}${apiPath}${url.search}`;
      }
      return path;
    }
    const base = kind === "portal" || isPortalPath(path) ? APK_CONFIG.proxyPortalBase : APK_CONFIG.proxyApiBase;
    return new URL(path.replace(/^\//, ""), `${location.origin}${base}`).toString();
  }
  if (/^https?:\/\//i.test(path)) return path;
  return new URL(path.replace(/^\//, ""), isPortalPath(path) ? APK_CONFIG.portalOrigin : state.baseUrl).toString();
}

function getHeaders(withJson = true, { authMode = "session" } = {}) {
  const headers = { did: state.did, language: "zh_CN" };
  if (withJson) headers["Content-Type"] = "application/json;charset=UTF-8";
  const empInfo = makeEmpInfo({ guest: authMode === "guest" });
  if (empInfo) headers["Emp-Info"] = empInfo;
  return headers;
}

async function requestPath(path, { method = "GET", payload = null, target = "#probeOutput", kind = "api", authMode = "session", contentType = "", requestedWith = "" } = {}) {
  const output = target ? document.querySelector(target) : null;
  const url = makeUrl(path, kind);
  if (output) output.textContent = `[进行中] 请求已发送，正在等待响应...\n${method} ${formatPathForOutput(url)}`;
  const options = { method, headers: getHeaders(method !== "GET", { authMode }), credentials: "include", redirect: "manual" };
  if (state.transportMode === "proxy") options.headers["X-Proxy-Manual-Redirect"] = "1";
  if (requestedWith) options.headers["X-Requested-With"] = requestedWith;
  if (contentType) options.headers["Content-Type"] = contentType;
  if (method !== "GET") {
    if (payload == null) {
      options.body = "";
    } else if (typeof payload === "string") {
      if (!contentType && payload.includes("=")) options.headers["Content-Type"] = "application/x-www-form-urlencoded;charset=UTF-8";
      options.body = payload;
    } else {
      options.body = JSON.stringify(payload);
    }
  }

  try {
    const res = await fetch(url, options);
    const text = await res.text();
    const data = parseMaybeJson(text);
    const redirectedTo = data?.__proxyRedirect?.location || res.headers.get("location") || "";
    const proxyRedirectStatus = data?.__proxyRedirect?.status || 0;
    const redirectFailure = Boolean(redirectedTo && (isOaAuthTipsRedirect(redirectedTo) || isOaLoginRedirect(redirectedTo)));
    const response = { ok: res.ok && !redirectFailure, status: redirectFailure ? proxyRedirectStatus || res.status : res.status, text, data, url, redirectedTo, proxyRedirectStatus, redirectFailure };
    if (output) {
      output.textContent = `${formatResponseHint(response, "请求")}\n${method} ${formatPathForOutput(url)}\nHTTP ${res.status}${redirectedTo ? `\nLocation: ${formatPathForOutput(redirectedTo)}` : ""}\n\n${formatResponse(data || text)}`;
    }
    return response;
  } catch (error) {
    const response = { ok: false, status: 0, text: error.message, data: null, url, redirectedTo: "", error: error.message };
    if (output) output.textContent = `${formatResponseHint(response, "请求")}\n${method} ${formatPathForOutput(url)}\n${error.message}`;
    return response;
  }
}

async function ensureMailSession() {
  if (!state.token) return null;
  const path = appendOaRuntimeParams("defaultroot/mail/mailBox.controller");
  return requestPath(path, {
    method: "GET",
    target: null,
    kind: "portal",
  });
}

function parseMaybeJson(text) {
  try {
    return JSON.parse(text);
  } catch {
    return parseLooseJson(text);
  }
}

function parseLooseJson(text) {
  if (typeof text !== "string") return null;
  const trimmed = text.trim();
  if (!/^[{[]/.test(trimmed)) return null;
  try {
    const normalized = trimmed
      .replace(/([{,]\s*)([A-Za-z_$][\w$]*)\s*:/g, '$1"$2":')
      .replace(/'([^'\\]*(?:\\.[^'\\]*)*)'/g, (_, value) => JSON.stringify(value.replace(/\\'/g, "'")));
    return JSON.parse(normalized);
  } catch {
    return null;
  }
}

function formatResponse(value) {
  const safeValue = redactSecrets(value);
  if (typeof safeValue === "string") return safeValue.slice(0, 1800);
  return JSON.stringify(safeValue, null, 2).slice(0, 2200);
}

function formatPathForOutput(value) {
  return redactSecrets(String(value || ""));
}

function redactSecrets(value) {
  if (typeof value === "string") {
    return value
      .replace(/(["']?(?:user)?token["']?\s*[:=]\s*["']?)([^"',&\s}]+)/gi, "$1***")
      .replace(/(["']?password["']?\s*[:=]\s*["']?)([^"',&\s}]+)/gi, "$1***")
      .replace(/([?&](?:user)?token=)([^&\s]+)/gi, "$1***")
      .replace(/([?&]password=)([^&\s]+)/gi, "$1***");
  }
  if (Array.isArray(value)) return value.map((item) => redactSecrets(item));
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => {
      if (/^(?:user)?token$|password|pwd/i.test(key)) return [key, "***"];
      return [key, redactSecrets(item)];
    }));
  }
  return value;
}

function writeOutput(selector, text) {
  const output = document.querySelector(selector);
  if (output) output.textContent = text;
}

function appendOutput(selector, text) {
  const output = document.querySelector(selector);
  if (output) output.textContent += text;
}

let toastTimer = 0;
function showToast(message) {
  const toast = document.querySelector("#toast");
  if (!toast) return;
  window.clearTimeout(toastTimer);
  toast.textContent = message;
  toast.classList.add("show");
  toastTimer = window.setTimeout(() => toast.classList.remove("show"), 2200);
}

function formatStep(label, response) {
  return `${formatResponseHint(response, label)}\n${label}\n${formatPathForOutput(response.url)}\nHTTP ${response.status}${response.redirectedTo ? `\nLocation: ${formatPathForOutput(response.redirectedTo)}` : ""}\n${formatResponse(response.data || response.text)}\n`;
}

function formatResponseHint(response, action = "请求") {
  const message = extractResponseMessage(response);
  if (response?.redirectFailure) return `[失败] ${action}失败：门户会话失效或缺少 usertoken${message ? `，${message}` : ""}`;
  if (!response?.ok) return `[失败] ${action}失败：HTTP ${response?.status || 0}${message ? `，${message}` : ""}`;
  const code = getResponseCode(response?.data);
  if (isBusinessFailureCode(code, response?.data)) return `[失败] ${action}失败：${message || `业务码 ${code}`}`;
  if (code != null && !isKnownSuccessCode(code)) return `[注意] ${action}已响应：${message || `业务码 ${code}`}`;
  return `[成功] ${action}成功${message ? `：${message}` : ""}`;
}

function extractResponseMessage(response) {
  const redirectedTo = response?.redirectedTo || response?.data?.__proxyRedirect?.location || "";
  if (isOaAuthTipsRedirect(redirectedTo)) return decodeURIComponentSafe(String(redirectedTo).split("resultContent=")[1] || "userToken is null").replace(/\+/g, " ");
  if (isOaLoginRedirect(redirectedTo)) return "跳转到门户登录页";
  const data = response?.data;
  if (data && typeof data === "object") return data.msg || data.message || data.errmsg || data.error || data.desc || "";
  return response?.error || "";
}

function getFriendlyLoginMessage(response) {
  const raw = extractResponseMessage(response) || "";
  if (/密码|password|pwd/i.test(raw)) return "账号或密码不正确";
  if (/用户|账号|账户|不存在|停用|禁用|username|user/i.test(raw)) return "账号不存在或不可用";
  if (/设备未注册|注册绑定/.test(raw)) return "设备注册中，请稍后重试";
  return raw || "登录失败，请检查账号和密码";
}

function getResponseCode(data) {
  if (!data || typeof data !== "object") return null;
  return data.code ?? data.status ?? data.resultCode ?? data.errcode ?? null;
}

function isKnownSuccessCode(code) {
  return code === null || code === undefined || code === 0 || code === "0" || code === 1 || code === "1" || code === 200 || code === "200" || code === "success";
}

function isBusinessFailureCode(code, data) {
  if (data?.success === false || data?.ok === false) return true;
  if (code === null || code === undefined) return false;
  return !isKnownSuccessCode(code) && /^\d+$/.test(String(code));
}

function parseLoginData(responseJson) {
  const data = responseJson && responseJson.data ? responseJson.data : null;
  if (!data) return null;
  const user = data.user || {};
  const token = data.usertoken || user.usertoken || responseJson.usertoken || "";
  const did = data.deviceId || data.did || state.did;
  return { user, token, did };
}

function getCurrentDeptId() {
  const user = state.user || {};
  return user.extra?.orgId || user.orgId || user.oaOrgId || user.departmentId || user.currentDeptId || user.currentUserDeptId || user.deptId || "";
}

function isDeviceUnregistered(response) {
  const msg = response?.data?.msg || response?.text || "";
  return response?.data?.code === 1400 && /设备未注册|注册绑定/.test(String(msg));
}

async function registerDevice() {
  return requestPath(APK_CONFIG.endpoints.deviceRegister, {
    method: "POST",
    payload: getDeviceRegisterBody(),
    target: null,
    authMode: "guest",
  });
}

async function logout() {
  if (state.token) await controlRequest("logout").catch(()=>{});
  const response = state.token
    ? await requestPath(APK_CONFIG.endpoints.logout, { method: "POST", payload: {}, target: null })
    : null;
  await clearProxySession();
  clearLocalSession(true);
  return response;
}

async function clearProxySession() {
  if (state.transportMode !== "proxy") return;
  try {
    await fetch("/__proxy/clear-session", { method: "POST", credentials: "include" });
  } catch {
    // Local cleanup still happens even if the helper endpoint is unavailable.
  }
}

function clearLocalSession(revoked = false) {
  if (!revoked && state.token) controlRequest("logout").catch(()=>{});
  state.token = "";
  state.user = null;
  state.empInfo = "";
  state.mails = [];
  state.selectedMail = null;
  state.mailTotal = 0;
  state.mailHasNext = false;
  state.mailLoading = false;
  localStorage.removeItem("zy.token");
  localStorage.removeItem("zy.user");
  localStorage.removeItem("zy.empInfo");
  updateSession();
  document.querySelector(".page[data-page='mail']")?.classList.remove("detail-open");
  renderMailList();
  updateSummary();
  document.querySelector("#mailDetail").innerHTML = `<p class="empty-state">选择一封邮件查看内容和附件。</p>`;
}

function returnToLogin(message = "登录状态已失效，请重新登录") {
  clearLocalSession();
  selectTab("login");
  showToast(message);
}

function md5Hex(text) {
  function rotateLeft(value, shift) { return (value << shift) | (value >>> (32 - shift)); }
  function addUnsigned(a, b) {
    const a4 = a & 0x40000000, b4 = b & 0x40000000, a8 = a & 0x80000000, b8 = b & 0x80000000;
    const result = (a & 0x3fffffff) + (b & 0x3fffffff);
    if (a4 & b4) return result ^ 0x80000000 ^ a8 ^ b8;
    if (a4 | b4) return result & 0x40000000 ? result ^ 0xc0000000 ^ a8 ^ b8 : result ^ 0x40000000 ^ a8 ^ b8;
    return result ^ a8 ^ b8;
  }
  function f(x, y, z) { return (x & y) | (~x & z); }
  function g(x, y, z) { return (x & z) | (y & ~z); }
  function h(x, y, z) { return x ^ y ^ z; }
  function i(x, y, z) { return y ^ (x | ~z); }
  function round(func, a, b, c, d, x, s, ac) { return addUnsigned(rotateLeft(addUnsigned(addUnsigned(a, func(b, c, d)), addUnsigned(x, ac)), s), b); }
  function words(input) {
    const utf8 = unescape(encodeURIComponent(input));
    const out = [];
    for (let index = 0; index < utf8.length; index += 1) out[index >> 2] |= utf8.charCodeAt(index) << ((index % 4) * 8);
    out[utf8.length >> 2] |= 0x80 << ((utf8.length % 4) * 8);
    out[(((utf8.length + 8) >> 6) << 4) + 14] = utf8.length * 8;
    return out;
  }
  function hex(value) {
    let output = "";
    for (let count = 0; count <= 3; count += 1) output += ((value >>> (count * 8)) & 255).toString(16).padStart(2, "0");
    return output;
  }
  const x = words(text);
  let a = 0x67452301, b = 0xefcdab89, c = 0x98badcfe, d = 0x10325476;
  for (let k = 0; k < x.length; k += 16) {
    const aa = a, bb = b, cc = c, dd = d;
    a = round(f, a, b, c, d, x[k], 7, 0xd76aa478); d = round(f, d, a, b, c, x[k + 1], 12, 0xe8c7b756); c = round(f, c, d, a, b, x[k + 2], 17, 0x242070db); b = round(f, b, c, d, a, x[k + 3], 22, 0xc1bdceee);
    a = round(f, a, b, c, d, x[k + 4], 7, 0xf57c0faf); d = round(f, d, a, b, c, x[k + 5], 12, 0x4787c62a); c = round(f, c, d, a, b, x[k + 6], 17, 0xa8304613); b = round(f, b, c, d, a, x[k + 7], 22, 0xfd469501);
    a = round(f, a, b, c, d, x[k + 8], 7, 0x698098d8); d = round(f, d, a, b, c, x[k + 9], 12, 0x8b44f7af); c = round(f, c, d, a, b, x[k + 10], 17, 0xffff5bb1); b = round(f, b, c, d, a, x[k + 11], 22, 0x895cd7be);
    a = round(f, a, b, c, d, x[k + 12], 7, 0x6b901122); d = round(f, d, a, b, c, x[k + 13], 12, 0xfd987193); c = round(f, c, d, a, b, x[k + 14], 17, 0xa679438e); b = round(f, b, c, d, a, x[k + 15], 22, 0x49b40821);
    a = round(g, a, b, c, d, x[k + 1], 5, 0xf61e2562); d = round(g, d, a, b, c, x[k + 6], 9, 0xc040b340); c = round(g, c, d, a, b, x[k + 11], 14, 0x265e5a51); b = round(g, b, c, d, a, x[k], 20, 0xe9b6c7aa);
    a = round(g, a, b, c, d, x[k + 5], 5, 0xd62f105d); d = round(g, d, a, b, c, x[k + 10], 9, 0x02441453); c = round(g, c, d, a, b, x[k + 15], 14, 0xd8a1e681); b = round(g, b, c, d, a, x[k + 4], 20, 0xe7d3fbc8);
    a = round(g, a, b, c, d, x[k + 9], 5, 0x21e1cde6); d = round(g, d, a, b, c, x[k + 14], 9, 0xc33707d6); c = round(g, c, d, a, b, x[k + 3], 14, 0xf4d50d87); b = round(g, b, c, d, a, x[k + 8], 20, 0x455a14ed);
    a = round(g, a, b, c, d, x[k + 13], 5, 0xa9e3e905); d = round(g, d, a, b, c, x[k + 2], 9, 0xfcefa3f8); c = round(g, c, d, a, b, x[k + 7], 14, 0x676f02d9); b = round(g, b, c, d, a, x[k + 12], 20, 0x8d2a4c8a);
    a = round(h, a, b, c, d, x[k + 5], 4, 0xfffa3942); d = round(h, d, a, b, c, x[k + 8], 11, 0x8771f681); c = round(h, c, d, a, b, x[k + 11], 16, 0x6d9d6122); b = round(h, b, c, d, a, x[k + 14], 23, 0xfde5380c);
    a = round(h, a, b, c, d, x[k + 1], 4, 0xa4beea44); d = round(h, d, a, b, c, x[k + 4], 11, 0x4bdecfa9); c = round(h, c, d, a, b, x[k + 7], 16, 0xf6bb4b60); b = round(h, b, c, d, a, x[k + 10], 23, 0xbebfbc70);
    a = round(h, a, b, c, d, x[k + 13], 4, 0x289b7ec6); d = round(h, d, a, b, c, x[k], 11, 0xeaa127fa); c = round(h, c, d, a, b, x[k + 3], 16, 0xd4ef3085); b = round(h, b, c, d, a, x[k + 6], 23, 0x04881d05);
    a = round(h, a, b, c, d, x[k + 9], 4, 0xd9d4d039); d = round(h, d, a, b, c, x[k + 12], 11, 0xe6db99e5); c = round(h, c, d, a, b, x[k + 15], 16, 0x1fa27cf8); b = round(h, b, c, d, a, x[k + 2], 23, 0xc4ac5665);
    a = round(i, a, b, c, d, x[k], 6, 0xf4292244); d = round(i, d, a, b, c, x[k + 7], 10, 0x432aff97); c = round(i, c, d, a, b, x[k + 14], 15, 0xab9423a7); b = round(i, b, c, d, a, x[k + 5], 21, 0xfc93a039);
    a = round(i, a, b, c, d, x[k + 12], 6, 0x655b59c3); d = round(i, d, a, b, c, x[k + 3], 10, 0x8f0ccc92); c = round(i, c, d, a, b, x[k + 10], 15, 0xffeff47d); b = round(i, b, c, d, a, x[k + 1], 21, 0x85845dd1);
    a = round(i, a, b, c, d, x[k + 8], 6, 0x6fa87e4f); d = round(i, d, a, b, c, x[k + 15], 10, 0xfe2ce6e0); c = round(i, c, d, a, b, x[k + 6], 15, 0xa3014314); b = round(i, b, c, d, a, x[k + 13], 21, 0x4e0811a1);
    a = round(i, a, b, c, d, x[k + 4], 6, 0xf7537e82); d = round(i, d, a, b, c, x[k + 11], 10, 0xbd3af235); c = round(i, c, d, a, b, x[k + 2], 15, 0x2ad7d2bb); b = round(i, b, c, d, a, x[k + 9], 21, 0xeb86d391);
    a = addUnsigned(a, aa); b = addUnsigned(b, bb); c = addUnsigned(c, cc); d = addUnsigned(d, dd);
  }
  return `${hex(a)}${hex(b)}${hex(c)}${hex(d)}`;
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char]));
}

function selectTab(target) {
  if (target !== "mail") document.querySelector(".page[data-page='mail']")?.classList.remove("detail-open");
  document.querySelectorAll(".tab-page").forEach((page) => page.classList.toggle("active", page.dataset.page === target));
  document.querySelectorAll(".page").forEach((page) => page.classList.toggle("active", page.dataset.page === target));
  document.querySelectorAll(".tab, .nav-item").forEach((tab) => {
    const active = tab.dataset.target === target;
    tab.classList.toggle("active", active);
  });
}

function renderLoadingPanel(selector, message) {
  const target = document.querySelector(selector);
  if (!target) return;
  target.innerHTML = `
    <div class="operation-panel">
      <span class="spinner" aria-hidden="true"></span>
      <p>${escapeHtml(message)}</p>
    </div>
  `;
}

function setLoginBusy(busy, message = "正在登录...") {
  const form = document.querySelector("#loginForm");
  if (!form) return;
  if (busy) {
    form.dataset.savedHtml = form.innerHTML;
    renderLoadingPanel("#loginForm", message);
  } else if (form.dataset.savedHtml) {
    form.innerHTML = form.dataset.savedHtml;
    delete form.dataset.savedHtml;
  }
}

function loadRememberedLogin() {
  const form = document.querySelector("#loginForm");
  if (!form || !state.rememberedUsername) return;
  form.elements.username.value = state.rememberedUsername;
  form.elements.password.value = state.rememberedPassword;
  form.elements.rememberLogin.checked = Boolean(state.rememberedPassword);
}

function saveRememberedLogin(username, password, remember) {
  if (remember) {
    localStorage.setItem("zy.rememberUsername", username);
    localStorage.setItem("zy.rememberPassword", password);
    state.rememberedUsername = username;
    state.rememberedPassword = password;
    return;
  }
  localStorage.removeItem("zy.rememberUsername");
  localStorage.removeItem("zy.rememberPassword");
  state.rememberedUsername = "";
  state.rememberedPassword = "";
}

async function login(username, password, rememberLogin) {
  setLoginBusy(true, "正在登录...");
  if (!rememberLogin) saveRememberedLogin("", "", false);
  const body = {
    username,
    password,
    loginType: "usernamePwd",
    platform: "aPhone",
    device: getAndroidDevice(),
  };
  writeOutput("#loginOutput", "[进行中] 正在注册模拟设备...\n");
  const registerResponse = await registerDevice();
  appendOutput("#loginOutput", `\n${formatStep("设备注册", registerResponse)}\n[进行中] 正在登录...\n`);

  let response = await requestPath(APK_CONFIG.endpoints.login, { method: "POST", payload: body, target: null, authMode: "guest" });
  appendOutput("#loginOutput", `\n${formatStep("登录", response)}`);

  if (isDeviceUnregistered(response)) {
    appendOutput("#loginOutput", "\n[注意] 服务端仍提示设备未注册，重新注册设备后重试登录...\n");
    const retryRegisterResponse = await registerDevice();
    appendOutput("#loginOutput", `\n${formatStep("二次设备注册", retryRegisterResponse)}\n`);
    response = await requestPath(APK_CONFIG.endpoints.login, { method: "POST", payload: body, target: null, authMode: "guest" });
    appendOutput("#loginOutput", `\n${formatStep("登录重试", response)}`);
  }

  const parsed = parseLoginData(response.data);
  if (!response.ok || !parsed || !parsed.token) {
    const message = getFriendlyLoginMessage(response);
    appendOutput("#loginOutput", `\n[失败] 登录未完成：${message}`);
    setLoginBusy(false);
    showToast(message);
    return;
  }
  state.token = parsed.token;
  state.did = parsed.did || state.did;
  state.user = parsed.user;
  state.empInfo = "";
  localStorage.setItem("zy.token", state.token);
  localStorage.setItem("zy.did", state.did);
  localStorage.setItem("zy.user", JSON.stringify(state.user || {}));
  localStorage.removeItem("zy.empInfo");
  saveRememberedLogin(username, password, rememberLogin);
  updateSession();
  showToast("登录成功");
  renderDeviceInfo();
  appendOutput("#loginOutput", "\n[成功] 登录成功，正在读取用户信息...");
  selectTab("mail");
  const userInfoResponse = await requestPath(APK_CONFIG.endpoints.userInfo, { method: "POST", payload: "", target: null });
  appendOutput("#loginOutput", `\n${formatStep("用户信息", userInfoResponse)}`);
  const userInfo = extractUserInfo(userInfoResponse.data);
  if (userInfo && typeof userInfo === "object") {
    state.user = { ...(state.user || {}), ...userInfo };
    localStorage.setItem("zy.user", JSON.stringify(state.user || {}));
    updateSession();
  }
  applyHarMailDefaults();
  appendOutput("#loginOutput", "\n[进行中] 正在自动获取邮件列表...");
  state.mailPageNo = 1;
  await autoLoadMail();
  setLoginBusy(false);
}

function applyHarMailDefaults() {
  state.mailListPath = APK_CONFIG.mail.listPath;
  state.mailListMethod = "POST";
  state.mailListBody = APK_CONFIG.mail.listBody;
  state.mailDetailPath = APK_CONFIG.mail.detailPath;
  state.mailDetailMethod = "GET";
  state.mailDetailBody = "";
  persistMailConfig();
}

function extractUserInfo(responseJson) {
  if (!responseJson || typeof responseJson !== "object") return null;
  const data = expandJsonValue(responseJson.data ?? responseJson.result ?? responseJson);
  if (!data || typeof data !== "object") return null;
  if (data.user && typeof data.user === "object") return data.user;
  if (data.userInfo && typeof data.userInfo === "object") return data.userInfo;
  return data;
}

function controlRequest(action) {
  return fetch("/__control",{method:"POST",redirect:"error",keepalive:action==="logout",
    headers:{Authorization:"Bearer "+state.token},body:action});
}

let controlRevision=0, draft=null;
const el=id=>document.getElementById(id);
async function showProgram(action="status"){
  const rev=++controlRevision, toggle=el("programToggle"), status=el("programStatus");
  el("programPanel").classList.toggle("hidden",!state.token);
  if(!state.token){draft=null;el("ruleEditor").hidden=true;el("resumeNow").hidden=true;return}
  toggle.disabled=true;
  el("resumeNow").disabled=true;
  try{
    const r=await controlRequest(action);
    if(rev!==controlRevision)return;
    if(r.status===400){el("ruleMsg").textContent="时间需从早到晚，且不能重叠";return}
    if(!r.ok)throw Error(r.status===403?"请用后台邮箱重新登录":"状态未确认，请刷新");
    const info=await r.json(), d=info.schedule;
    if(rev!==controlRevision)return;
    const active=info.enabled&&!info.paused;
    status.textContent=!info.enabled?"总开关已关闭":info.paused?"后台通知已停用":info.missing.length?"缺少配置 "+info.missing.join("、"):d.resumed?"临时开启至 "+d.end:d.allowed?"定时查信已开启":d.unknown?"日历不可用，暂缓查信":"按规则暂停至 "+d.end;
    el("scheduleStatus").textContent=d.date+" "+d.time+" · "+d.note+(info.last?" · 上次查信 "+info.last.scheduled_at+" "+(info.last.status==="error"?"失败":info.last.status==="success"?"成功":"已建立基线"):"");
    toggle.textContent=info.enabled?"停止后台任务":"开启后台任务";
    toggle.onclick=()=>showProgram(info.enabled?"off":"on");
    const resume=el("resumeNow");
    resume.hidden=!(active&&d.slot);
    resume.textContent=d.resumed?"恢复自动暂停":"临时开启至 "+d.end;
    resume.onclick=()=>showProgram(d.resumed?"cancel":"resume");
    el("ruleEditor").hidden=false;
    if(!draft||action.startsWith("rule:")){
      draft=info.rule;
      el("rulePeriods").replaceChildren();
      draft.periods.forEach(addPeriod);
      drawDates();
      if(action.startsWith("rule:"))el("ruleMsg").textContent="已保存";
    }
  }catch(e){
    if(rev!==controlRevision)return;
    status.textContent=e.message;
    el("scheduleStatus").textContent="";
    el("resumeNow").hidden=el("ruleEditor").hidden=true;
    toggle.textContent="刷新状态";toggle.onclick=()=>showProgram();
  }finally{if(rev===controlRevision)toggle.disabled=el("resumeNow").disabled=false}
}
function addPeriod([a,b]){
  const row=document.createElement("div");
  row.className="rule-period";
  row.innerHTML='<input aria-label="暂停时间" type="time"> 至 <input aria-label="恢复时间" type="time"><button type="button">删除</button>';
  const inputs=row.querySelectorAll("input");
  inputs[0].value=a;inputs[1].value=b;
  row.querySelector("button").onclick=()=>{row.remove();el("addRulePeriod").disabled=false};
  el("rulePeriods").append(row);
  el("addRulePeriod").disabled=el("rulePeriods").children.length>=3;
}
function drawDates(){
  el("dateList").replaceChildren();
  for(const key of ["openDates","closedDates"])for(const day of draft[key]){
    const btn=document.createElement("button");
    btn.type="button";btn.textContent=day+(key==="openDates"?" 工作日":" 休息日")+" ×";
    btn.onclick=()=>{draft[key]=draft[key].filter(d=>d!==day);drawDates()};
    el("dateList").append(btn);
  }
}
el("addRulePeriod").onclick=()=>addPeriod(["",""]);
el("setDay").onclick=()=>{
  const day=el("specialDay").value;
  if(!day)return;
  for(const k of ["openDates","closedDates"])draft[k]=draft[k].filter(d=>d!==day);
  draft[el("dayKind").value].push(day);
  drawDates();el("specialDay").value="";
};
el("saveRule").onclick=async()=>{
  if(el("specialDay").value)el("setDay").click();
  draft.periods=[...el("rulePeriods").children].map(r=>[...r.querySelectorAll("input")].map(i=>i.value));
  el("saveRule").disabled=true;
  await showProgram("rule:"+JSON.stringify(draft));
  el("saveRule").disabled=false;
};
setInterval(()=>{if(state.token&&!document.hidden&&!el("programToggle").disabled)showProgram()},30000);

function updateSession() {
  showProgram();
  const logged = Boolean(state.token);
  document.querySelector("#connectionLabel").textContent = logged ? "已登录 · 邮件模式" : "未登录";
  const chip = document.querySelector("#sessionChip");
  if (chip) chip.textContent = logged ? "已连接" : "未连接";
  document.querySelector("#loginForm").classList.toggle("hidden", logged);
  document.querySelector("#userCard").classList.toggle("hidden", !logged);
  document.querySelector("#mailSummary").classList.toggle("hidden", !logged);
  if (logged) {
    const user = state.user || {};
    const name = user.name || user.username || "已登录用户";
    document.querySelector("#userAvatar").textContent = name.slice(0, 1);
    document.querySelector("#userName").textContent = name;
    document.querySelector("#userMeta").textContent = "会话已连接";
  }
}

function renderDeviceInfo() {
  const device = getAndroidDevice();
  document.querySelector("#deviceInfo").innerHTML = `
    <dt>平台</dt><dd>${device.platform}</dd>
    <dt>机型</dt><dd>${device.productName}</dd>
    <dt>系统</dt><dd>${device.osName} ${device.osVersion}</dd>
    <dt>设备号</dt><dd>${state.did}</dd>
    <dt>请求模式</dt><dd>${state.transportMode === "proxy" ? "本地代理安卓 UA" : "浏览器直连"}</dd>
  `;
}

function loadSettings() {
  const form = document.querySelector("#apiForm");
  form.elements.transportMode.value = state.transportMode;
  form.elements.baseUrl.value = state.baseUrl;
  form.elements.mailListPath.value = state.mailListPath;
  form.elements.mailListMethod.value = state.mailListMethod;
  form.elements.mailListBody.value = state.mailListBody;
  form.elements.mailDetailPath.value = state.mailDetailPath;
  form.elements.mailDetailMethod.value = state.mailDetailMethod;
  form.elements.mailDetailBody.value = state.mailDetailBody;
  form.elements.mailPageSize.value = state.mailPageSize;
  form.elements.empInfo.value = state.empInfo || makeEmpInfo();
  updateSession();
  renderDeviceInfo();
  renderMailList();
  updateSummary();
}

function saveSettings() {
  const form = document.querySelector("#apiForm");
  state.transportMode = form.elements.transportMode.value;
  state.baseUrl = form.elements.baseUrl.value.trim() || APK_CONFIG.baseUrl;
  state.mailListPath = form.elements.mailListPath.value.trim();
  state.mailListMethod = form.elements.mailListMethod.value;
  state.mailListBody = form.elements.mailListBody.value.trim();
  state.mailDetailPath = form.elements.mailDetailPath.value.trim();
  state.mailDetailMethod = form.elements.mailDetailMethod.value;
  state.mailDetailBody = form.elements.mailDetailBody.value.trim();
  state.mailPageSize = clampPageSize(form.elements.mailPageSize.value);
  state.empInfo = form.elements.empInfo.value.trim();
  for (const key of ["transportMode", "baseUrl", "mailListPath", "mailListMethod", "mailListBody", "mailDetailPath", "mailDetailMethod", "mailDetailBody", "mailPageSize", "empInfo"]) {
    localStorage.setItem(`zy.${key}`, state[key]);
  }
  renderDeviceInfo();
  renderPager();
}

function clampPageSize(value) {
  const size = Number(value);
  if (!Number.isFinite(size)) return 20;
  return Math.min(100, Math.max(5, Math.floor(size)));
}

function getPageContext(extra = {}) {
  return {
    ...extra,
    pageNo: state.mailPageNo,
    page: state.mailPageNo,
    pageSize: state.mailPageSize,
    rows: state.mailPageSize,
    limit: state.mailPageSize,
    offset: (state.mailPageNo - 1) * state.mailPageSize,
  };
}

function parseJsonBody(template, context = {}) {
  const fullContext = getPageContext(context);
  if (!template.trim()) return "";
  const replaced = fillTemplate(template, fullContext);
  try {
    return JSON.parse(replaced);
  } catch {
    return replaced;
  }
}

function fillTemplate(template, context = {}) {
  return String(template)
    .replaceAll("{id}", encodeURIComponent(context.id || ""))
    .replaceAll("{mailId}", encodeURIComponent(context.mailId || context.id || ""))
    .replaceAll("{mailUserId}", encodeURIComponent(context.mailUserId || context.mailuserid || context.raw?.mailuserid || ""))
    .replaceAll("{href}", encodeURIComponent(context.href || ""))
    .replaceAll("{pageNo}", encodeURIComponent(context.pageNo || 1))
    .replaceAll("{page}", encodeURIComponent(context.page || context.pageNo || 1))
    .replaceAll("{pageSize}", encodeURIComponent(context.pageSize || state.mailPageSize))
    .replaceAll("{rows}", encodeURIComponent(context.rows || context.pageSize || state.mailPageSize))
    .replaceAll("{limit}", encodeURIComponent(context.limit || context.pageSize || state.mailPageSize))
    .replaceAll("{offset}", encodeURIComponent(context.offset || 0));
}

function buildPagedPath(path) {
  let templated = fillTemplate(path, getPageContext());
  if (!templated) return templated;
  if (guessRequestKind(templated, "api") === "portal") templated = appendOaRuntimeParams(templated);
  if (!/[?&](curpage|curPage|pageNo|page|pageIndex)=/i.test(templated) && /receiveBox\.controller/i.test(templated)) {
    templated += `${templated.includes("?") ? "&" : "?"}curpage=${state.mailPageNo}`;
  }
  if (/^https?:\/\//i.test(templated)) {
    const url = new URL(templated);
    setPagingParams(url.searchParams);
    return url.toString();
  }
  if (templated.includes("?")) {
    const [pathname, query] = templated.split("?");
    const params = new URLSearchParams(query);
    setPagingParams(params);
    return `${pathname}?${params.toString()}`;
  }
  return `${templated}?pageNo=${state.mailPageNo}&pageSize=${state.mailPageSize}`;
}

function setPagingParams(params) {
  const pageKey = ["curpage", "curPage", "pageNo", "page", "pageIndex"].find((key) => params.has(key)) || "pageNo";
  params.set(pageKey, state.mailPageNo);
  const sizeKey = ["pageSize", "rows", "limit"].find((key) => params.has(key));
  if (sizeKey) params.set(sizeKey, state.mailPageSize);
  else if (pageKey !== "curpage") params.set("pageSize", state.mailPageSize);
}

function buildPagedPayload() {
  const parsed = parseJsonBody(state.mailListBody);
  if (parsed === "" && state.mailListMethod !== "GET") {
    return "";
  }
  if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
    const payload = { ...parsed };
    if (!("pageNo" in payload) && !("page" in payload) && !("pageIndex" in payload) && !("curPage" in payload) && !("curpage" in payload)) {
      payload.pageNo = state.mailPageNo;
    }
    if (!("pageSize" in payload) && !("rows" in payload) && !("limit" in payload)) {
      payload.pageSize = state.mailPageSize;
    }
    return payload;
  }
  return parsed;
}

async function loadMailList(pageNo = state.mailPageNo) {
  if (state.mailLoading) return;
  state.mailPageNo = Math.max(1, Number(pageNo) || 1);
  localStorage.setItem("zy.mailPageNo", state.mailPageNo);
  state.mailPageSize = clampPageSize(state.mailPageSize);
  localStorage.setItem("zy.mailPageSize", state.mailPageSize);
  document.querySelector("#apiForm").elements.mailPageSize.value = state.mailPageSize;
  state.mailLoading = true;
  state.selectedMail = null;
  document.querySelector("#mailDetail").innerHTML = `<p class="empty-state">选择一封邮件查看内容和附件。</p>`;
  renderLoadingPanel("#mailList", "正在加载邮件列表...");
  renderMailList();
  renderPager();
  writeOutput("#mailOutput", `[进行中] 正在获取第 ${state.mailPageNo} 页邮件...`);
  try {
    if (!state.mailListPath) {
      await autoLoadMail();
      return;
    }
    if (guessRequestKind(state.mailListPath, "portal") === "portal") {
      const sessionResponse = await ensureMailSession();
      if (sessionResponse && !sessionResponse.ok) {
        renderLoadingPanel("#mailList", "登录状态已失效，正在返回登录...");
        window.setTimeout(() => returnToLogin(), 500);
        return;
      }
    }
    const path = buildPagedPath(state.mailListPath);
    const payload = buildPagedPayload();
    const response = await requestPath(path, {
      method: state.mailListMethod,
      payload,
      target: "#mailOutput",
      kind: guessRequestKind(path, "api"),
      requestedWith: state.mailListMethod !== "GET" && guessRequestKind(path, "portal") === "portal" ? "XMLHttpRequest" : "",
    });
    if (!response.ok) {
      appendOutput("#mailOutput", `\n${formatResponseHint(response, "获取邮件")}`);
      if (response.redirectFailure || /userToken is null|登录页|会话/i.test(extractResponseMessage(response))) {
        renderLoadingPanel("#mailList", "登录状态已失效，正在返回登录...");
        window.setTimeout(() => returnToLogin(), 500);
      }
      return;
    }
    applyMailResponse(response, path);
    updateSummary();
    appendOutput("#mailOutput", `\n[成功] 第 ${state.mailPageNo} 页邮件已加载，共 ${state.mails.length} 封。`);
  } catch (error) {
    writeOutput("#mailOutput", `[失败] 获取邮件失败：${error.message}`);
  } finally {
    state.mailLoading = false;
    renderMailList();
    updateSummary();
  }
}

async function discoverMailEntry() {
  await autoLoadMail();
}

async function autoLoadMail() {
  selectTab("mail");
  const output = document.querySelector("#mailOutput");
  output.textContent = "正在自动获取邮件列表...\n";

  if (state.mailListPath) {
    const before = state.mailListPath;
    output.textContent += `使用已保存接口：${before}\n`;
    await loadMailList(state.mailPageNo || 1);
    if (state.mails.length) return true;
    output.textContent += "\n已保存接口没有解析出邮件，继续探测门户候选入口...\n";
  }

  const appCandidates = await collectAppCandidates(output);
  const portalCandidates = await collectPortalCandidates();
  const candidates = uniqueCandidates([
    ...appCandidates,
    ...portalCandidates,
    ...AUTO_MAIL_CANDIDATES.map((path) => ({ path, text: "常见 OA 路径" })),
  ]);
  if (!candidates.length) {
    output.textContent += "未发现可尝试的邮件入口。";
    return false;
  }

  const queue = [...candidates];
  const tested = new Set();
  while (queue.length && tested.size < 42) {
    const candidate = queue.shift();
    const path = normalizeCandidatePath(candidate.path, candidate.basePath || APK_CONFIG.homePath, { trusted: candidate.trusted });
    if (!path || tested.has(path)) continue;
    tested.add(path);
    output.textContent += `尝试：${candidate.text || "邮件入口"} -> ${formatPathForOutput(path)}\n`;

    const response = await probeMailCandidate(path);
    output.textContent += `  HTTP ${response.status}${response.redirectedTo ? ` -> ${formatPathForOutput(response.redirectedTo)}` : ""}${response.error ? ` (${response.error})` : ""}\n`;
    if (isOaLoginRedirect(response.redirectedTo)) {
      output.textContent += "  提示：OA 网页会话未建立，服务端把入口转到登录页；该登录页目前指向内网地址，浏览器/本地代理无法直接访问。\n";
    }
    if (response.redirectedTo) {
      const redirectedPath = normalizeCandidatePath(response.redirectedTo, path, { trusted: candidate.trusted });
      if (redirectedPath && !tested.has(redirectedPath)) {
        queue.unshift({ path: redirectedPath, text: `${candidate.text || "邮件入口"}跳转`, basePath: path, trusted: candidate.trusted });
      }
    }
    const mails = normalizeMailList(response.data || response.text, path);
    if (mails.length) {
      state.mailListPath = stripPageParams(path);
      state.mailListMethod = "GET";
      state.mailListBody = "";
      persistMailConfig();
      applyMailResponse(response, path);
      renderMailList();
      updateSummary();
      output.textContent += `\n已识别邮件列表：${formatPathForOutput(state.mailListPath)}`;
      return true;
    }

    if (!response.ok || isErrorHtml(response.text)) continue;
    if (isMailEntryShell(response.text, path)) output.textContent += "  这是邮箱入口页，继续查找真正的收件列表...\n";
    const nested = extractMailCandidates(response.text, path);
    for (const item of nested) {
      const nestedPath = normalizeCandidatePath(item.path, path, { trusted: item.trusted });
      if (nestedPath && !tested.has(nestedPath)) queue.push({ ...item, path: nestedPath, basePath: path });
    }
  }

  state.mails = [];
  state.mailTotal = 0;
  state.mailHasNext = false;
  renderMailList();
  renderPager();
  updateSummary();
  output.textContent += "\n未自动识别到邮件列表。如果页面输出里有候选路径，可把真实列表接口填到“配置”里继续。";
  return false;
}

async function collectAppCandidates(output = document.querySelector("#mailOutput")) {
  const allCandidates = [];
  output.textContent += "正在读取工作台/应用商店入口...\n";
  for (const source of APP_DISCOVERY_SOURCES) {
    const response = await requestPath(source.path, {
      method: "POST",
      payload: source.payload,
      target: null,
      kind: "api",
    });
    const data = expandJsonValue(response.data);
    const entries = collectLikelyAppEntries(data);
    const candidates = extractAppCandidatesFromJson(data, source.text);
    output.textContent += `${source.text}: HTTP ${response.status}，应用样条目 ${entries.length}，候选 ${candidates.length}\n`;
    if (candidates.length) {
      output.textContent += candidates.slice(0, 8).map((item) => `  ${item.text} -> ${formatPathForOutput(item.path)}`).join("\n") + "\n";
      const appSummaries = summarizeMatchedAppEntries(entries);
      if (appSummaries.length) output.textContent += appSummaries.map((line) => `  应用字段: ${line}`).join("\n") + "\n";
    } else {
      output.textContent += `  返回摘要: ${summarizeResponseShape(data)}\n`;
    }
    allCandidates.push(...candidates);
    const detailCandidates = await collectAppDetailCandidates(entries, candidates, source.text, output);
    allCandidates.push(...detailCandidates);
    if (source.homepageDetails) {
      const homepageCandidates = await collectHomepageDetailCandidates(data, source.text, output);
      allCandidates.push(...homepageCandidates);
    }
  }
  if (!allCandidates.length) output.textContent += "工作台/应用商店未发现明显邮件入口。\n";
  return uniqueCandidates(allCandidates);
}

async function collectAppDetailCandidates(entries, knownCandidates, sourceText, output) {
  const knownKeys = new Set(knownCandidates.map((item) => item.entryKey).filter(Boolean));
  const detailTargets = [];
  for (const entry of entries.filter((item) => appEntryMatches(item))) {
    if (knownKeys.has(getEntryKey(entry))) continue;
    for (const id of getEntryIds(entry)) {
      detailTargets.push({ id, label: getEntryLabel(entry), entry });
    }
  }
  const detailCandidates = [];
  const seenIds = new Set();
  for (const target of detailTargets) {
    if (seenIds.has(target.id) || seenIds.size >= 8) continue;
    seenIds.add(target.id);
    const response = await requestPath("i/appstore/getAppDetail", {
      method: "POST",
      payload: { id: target.id },
      target: null,
      kind: "api",
    });
    const data = expandJsonValue(response.data);
    const candidates = extractAppCandidatesFromJson(data, `${sourceText}详情:${target.label || target.id}`, {
      fallbackLabel: target.label,
      fallbackEntry: target.entry,
    });
    output.textContent += `  应用详情 ${target.label || target.id}: HTTP ${response.status}，候选 ${candidates.length}\n`;
    if (candidates.length) {
      output.textContent += candidates.slice(0, 4).map((item) => `    ${item.text} -> ${formatPathForOutput(item.path)}`).join("\n") + "\n";
    } else if (response.ok) {
      output.textContent += `    返回摘要: ${summarizeResponseShape(data)}\n`;
    }
    detailCandidates.push(...candidates);
  }
  return detailCandidates;
}

async function collectHomepageDetailCandidates(value, sourceText, output) {
  const detailCandidates = [];
  const targets = collectHomepageTitleTargets(value).slice(0, 12);
  output.textContent += `  首页栏目候选 ${targets.length} 个\n`;
  for (const target of targets) {
    const response = await requestPath("i/homepage/detail", {
      method: "POST",
      payload: { id: target.id },
      target: null,
      kind: "api",
    });
    const data = expandJsonValue(response.data);
    const entries = collectLikelyAppEntries(data);
    const candidates = extractAppCandidatesFromJson(data, `首页栏目:${target.label}`, {
      fallbackLabel: target.label,
    });
    output.textContent += `  首页栏目 ${target.label || target.id}: HTTP ${response.status}，应用样条目 ${entries.length}，候选 ${candidates.length}\n`;
    if (candidates.length) {
      output.textContent += candidates.slice(0, 6).map((item) => `    ${item.text} -> ${formatPathForOutput(item.path)}`).join("\n") + "\n";
    } else if (response.ok) {
      output.textContent += `    返回摘要: ${summarizeResponseShape(data)}\n`;
    }
    detailCandidates.push(...candidates);
    detailCandidates.push(...await collectAppDetailCandidates(entries, candidates, `首页栏目:${target.label}`, output));
  }
  return uniqueCandidates(detailCandidates);
}

function collectHomepageTitleTargets(value) {
  const targets = [];
  walkJson(expandJsonValue(value), (node) => {
    if (!node || typeof node !== "object" || Array.isArray(node)) return;
    const id = node.id ?? node.widgetId ?? node.moduleId ?? node.homepageId;
    const label = node.title || node.name || node.headerName || node.moduleName || "";
    const hasAddress = APP_ADDRESS_FIELDS.some((field) => typeof node[field] === "string" && node[field].trim());
    const looksLikeTitle = id != null && String(id).trim() && typeof label === "string" && label.trim() && !hasAddress;
    const hasHomepageHint = "sortNo" in node || "modules" in node || "style" in node || "status" in node;
    if (looksLikeTitle && hasHomepageHint) targets.push({ id: String(id).trim(), label: label.trim() });
  });
  const seen = new Set();
  return targets.filter((item) => {
    const key = `${item.id}|${item.label}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function collectLikelyAppEntries(value, { allowAddressOnly = false } = {}) {
  const entries = [];
  walkJson(expandJsonValue(value), (node) => {
    if (!node || typeof node !== "object" || Array.isArray(node)) return;
    const hasLabel = APP_LABEL_FIELDS.some((field) => typeof node[field] === "string" && node[field].trim());
    const hasAddress = APP_ADDRESS_FIELDS.some((field) => typeof node[field] === "string" && node[field].trim());
    const hasId = APP_ID_FIELDS.some((field) => node[field] != null && String(node[field]).trim());
    if ((hasLabel && hasAddress) || (hasLabel && hasId) || (hasAddress && hasId) || (allowAddressOnly && hasAddress)) entries.push(node);
  });
  return entries;
}

function extractAppCandidatesFromJson(value, sourceText = "应用入口", { fallbackLabel = "", fallbackEntry = null } = {}) {
  const candidates = [];
  for (const entry of collectLikelyAppEntries(expandJsonValue(value), { allowAddressOnly: Boolean(fallbackLabel) })) {
    const label = getEntryLabel(entry) || fallbackLabel;
    const blob = `${stringifySmall(entry)} ${stringifySmall(fallbackEntry)}`;
    const labelMatched = MAIL_ENTRY_RE.test(`${label} ${blob}`);
    const entryKey = getEntryKey(entry);
    for (const field of APP_ADDRESS_FIELDS) {
      const raw = entry[field];
      if (typeof raw !== "string" || !raw.trim()) continue;
      const path = normalizeAppAddress(raw, entry);
      if (!path || isBadCandidatePath(path)) continue;
      const fieldMatched = MAIL_ENTRY_RE.test(`${field} ${path}`);
      if (!labelMatched && !fieldMatched) continue;
      candidates.push({
        path,
        text: `${sourceText}:${label || field}${field === "accessUrl" ? ":accessUrl" : field === "address" ? ":address" : ""}`,
        basePath: APK_CONFIG.homePath,
        trusted: labelMatched || fieldMatched,
        entryKey,
      });
    }
  }
  return uniqueCandidates(candidates).slice(0, 24);
}

function walkJson(value, visitor, seen = new Set()) {
  if (value == null) return;
  if (typeof value !== "object") return;
  if (seen.has(value)) return;
  seen.add(value);
  visitor(value);
  if (Array.isArray(value)) {
    for (const item of value) walkJson(item, visitor, seen);
    return;
  }
  for (const item of Object.values(value)) walkJson(item, visitor, seen);
}

function getEntryLabel(entry) {
  if (!entry || typeof entry !== "object") return "";
  for (const field of APP_LABEL_FIELDS) {
    const value = entry[field];
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return "";
}

function getEntryId(entry) {
  if (!entry || typeof entry !== "object") return "";
  const fromAddress = getAppStoreAddressEntryId(entry.address);
  if (fromAddress) return fromAddress;
  for (const field of APP_ID_FIELDS) {
    const value = entry[field];
    if (value != null && String(value).trim()) return String(value).trim();
  }
  return "";
}

function getEntryIds(entry) {
  if (!entry || typeof entry !== "object") return [];
  const ids = [];
  const fromAddress = getAppStoreAddressEntryId(entry.address);
  if (fromAddress) ids.push(fromAddress);
  for (const field of APP_ID_FIELDS) {
    const value = entry[field];
    if (value != null && String(value).trim()) ids.push(String(value).trim());
  }
  return [...new Set(ids)].filter(Boolean);
}

function getEntryKey(entry) {
  const id = getEntryId(entry);
  if (id) return `id:${id}`;
  const label = getEntryLabel(entry);
  const address = APP_ADDRESS_FIELDS.map((field) => entry?.[field]).find((item) => typeof item === "string" && item.trim()) || "";
  return label || address ? `${label}|${address}` : "";
}

function appEntryMatches(entry) {
  if (!entry || typeof entry !== "object") return false;
  return MAIL_ENTRY_RE.test(`${getEntryLabel(entry)} ${stringifySmall(entry)}`);
}

function stringifySmall(value) {
  try {
    return JSON.stringify(value).slice(0, 1800);
  } catch {
    return "";
  }
}

function expandJsonValue(value, depth = 0) {
  if (depth > 4 || value == null) return value;
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (!trimmed || !/^[{\[]/.test(trimmed)) return value;
    return expandJsonValue(parseMaybeJson(trimmed) || value, depth + 1);
  }
  if (Array.isArray(value)) return value.map((item) => expandJsonValue(item, depth + 1));
  if (typeof value === "object") {
    const out = {};
    for (const [key, item] of Object.entries(value)) out[key] = expandJsonValue(item, depth + 1);
    return out;
  }
  return value;
}

function summarizeResponseShape(value) {
  const data = expandJsonValue(value);
  const summary = [];
  if (data && typeof data === "object" && !Array.isArray(data)) {
    const keys = Object.keys(data).slice(0, 12);
    if ("code" in data) summary.push(`code=${data.code}`);
    if ("msg" in data) summary.push(`msg=${String(data.msg).slice(0, 60)}`);
    summary.push(`keys=${keys.join(",") || "无"}`);
    const nested = data.data ?? data.result ?? data.rows ?? data.list ?? data.records ?? data.items ?? data.apps;
    if (Array.isArray(nested)) summary.push(`主数组=${nested.length}`);
    else if (nested && typeof nested === "object") summary.push(`dataKeys=${Object.keys(nested).slice(0, 10).join(",")}`);
  } else if (Array.isArray(data)) {
    summary.push(`数组=${data.length}`);
  } else {
    summary.push(`类型=${typeof data}`);
  }
  const preview = summarizePreview(data);
  if (preview) summary.push(`预览=${preview}`);
  return formatPathForOutput(summary.join("；")).slice(0, 900);
}

function summarizeMatchedAppEntries(entries) {
  return entries
    .filter((entry) => appEntryMatches(entry))
    .slice(0, 4)
    .map((entry) => {
      const summary = {
        label: getEntryLabel(entry),
        id: getEntryId(entry),
        type: entry.type || entry.appType || "",
        accessUrl: entry.accessUrl || "",
        address: entry.address || "",
        schema: entry.schema || "",
        addressParam: entry.addressParam ?? entry.isAddressParam ?? "",
        userTokenAlias: entry.userTokenAlias || "",
      };
      return JSON.stringify(redactSecrets(summary));
    });
}

function summarizePreview(value) {
  const samples = [];
  walkJson(value, (node) => {
    if (samples.length >= 3 || !node || typeof node !== "object" || Array.isArray(node)) return;
    const label = getEntryLabel(node) || node.title || node.name || node.headerName || "";
    const id = getEntryId(node) || node.id || node.entryId || "";
    const address = APP_ADDRESS_FIELDS.map((field) => node[field]).find((item) => typeof item === "string" && item.trim()) || "";
    if (label || id || address) samples.push(JSON.stringify(redactSecrets({ label, id, address })).slice(0, 180));
  });
  return samples.join(" | ");
}

async function collectPortalCandidates() {
  const response = await requestPath(APK_CONFIG.homePath, { target: null, kind: "portal" });
  const candidates = extractMailCandidates(response.text);
  if (!candidates.length) {
    document.querySelector("#mailOutput").textContent += "门户首页未发现明显邮件链接。\n";
    return [];
  }
  document.querySelector("#mailOutput").textContent += `门户候选入口：\n${candidates.map((item) => `${item.text || "邮件"} -> ${item.path}`).join("\n")}\n`;
  return candidates;
}

async function probeMailCandidate(path) {
  const runtimePath = guessRequestKind(path, "portal") === "portal" ? appendOaRuntimeParams(path) : path;
  const response = await requestPath(runtimePath, {
    method: "GET",
    target: null,
    kind: guessRequestKind(runtimePath, "portal"),
  });
  return response;
}

function persistMailConfig() {
  for (const key of ["mailListPath", "mailListMethod", "mailListBody", "mailDetailPath", "mailDetailMethod", "mailDetailBody", "mailPageSize"]) {
    localStorage.setItem(`zy.${key}`, state[key]);
  }
  const form = document.querySelector("#apiForm");
  form.elements.mailListPath.value = state.mailListPath;
  form.elements.mailListMethod.value = state.mailListMethod;
  form.elements.mailListBody.value = state.mailListBody;
  form.elements.mailPageSize.value = state.mailPageSize;
}

function uniqueCandidates(items) {
  const seen = new Set();
  const out = [];
  for (const item of items) {
    const basePath = typeof item === "string" ? APK_CONFIG.homePath : item.basePath || APK_CONFIG.homePath;
    const trusted = typeof item === "string" ? false : Boolean(item.trusted);
    const path = normalizeCandidatePath(typeof item === "string" ? item : item.path, basePath, { trusted });
    if (!path || seen.has(path)) continue;
    seen.add(path);
    out.push({
      path,
      text: typeof item === "string" ? "" : item.text,
      basePath,
      trusted,
      entryKey: typeof item === "string" ? "" : item.entryKey,
    });
  }
  return out;
}

function normalizeCandidatePath(value, basePath = APK_CONFIG.homePath, { trusted = false } = {}) {
  if (!value) return "";
  let path = decodeHtml(String(value)).trim();
  if (!path || path === "#" || /^mailto:|^tel:/i.test(path)) return "";
  if (/^javascript:/i.test(path)) {
    path = extractPathFromScript(path);
    if (!path) return "";
  }
  path = cleanCandidatePath(path);
  if (isBadCandidatePath(path)) return "";
  path = normalizeAppAddress(path);
  if (!path || isBadCandidatePath(path)) return "";
  if (!trusted && !/邮件|mail|收件|发件|附件|收文|待阅|inner|receive|document|official|workflow|flow|defaultroot|\.controller|\.action|\.jsp/i.test(path)) return "";
  if (isPortalRootPath(path)) return normalizePortalRootPath(path);
  try {
    const resolved = new URL(path, new URL(String(basePath || APK_CONFIG.homePath).replace(/^\//, ""), APK_CONFIG.portalOrigin));
    if (resolved.origin === new URL(APK_CONFIG.portalOrigin).origin) {
      return normalizePortalRootPath(`${resolved.pathname.replace(/^\//, "")}${resolved.search}`);
    }
    if (resolved.origin === new URL(APK_CONFIG.baseUrl).origin) return resolved.toString();
    if (/^https?:\/\//i.test(path)) return path;
  } catch {
    return normalizePortalRootPath(path);
  }
  return normalizePortalRootPath(path);
}

function normalizeAppAddress(value, entry = null) {
  if (!value) return "";
  let path = cleanCandidatePath(decodeHtml(String(value)));
  if (!path || path === "#") return "";
  path = fillRuntimePlaceholders(path);
  if (/^(?:mailto|tel|sms|file|content|android-app):/i.test(path)) return "";
  if (/^system:\/\//i.test(path)) return "";
  if (/^AppStore:/i.test(path)) return "";
  if (/\.(?:png|jpe?g|gif|webp|svg|ico|apk)(?:[?#].*)?$/i.test(path)) return "";

  const portalIndex = path.toLowerCase().indexOf("portal://");
  if (portalIndex >= 0) {
    path = path.slice(portalIndex + "portal://".length);
    path = decodeURIComponentSafe(path);
  }

  path = path.replace(/^zyxrmzfzs(?=defaultroot\/)/i, "");
  const defaultrootIndex = path.toLowerCase().indexOf("defaultroot/");
  if (defaultrootIndex > 0 && !/^https?:\/\//i.test(path)) path = path.slice(defaultrootIndex);
  if (/^\/?portal\//i.test(path)) path = `defaultroot/${path.replace(/^\/+/, "")}`;
  if (entry) path = appendEntryRuntimeParams(path, entry);
  return cleanCandidatePath(path);
}

function getAppStoreAddressEntryId(value) {
  if (typeof value !== "string") return "";
  const match = value.trim().match(/^AppStore:([^?#\s]+)/i);
  return match ? match[1].trim() : "";
}

function fillRuntimePlaceholders(value) {
  const token = encodeURIComponent(state.token || "");
  return String(value)
    .replace(/\$\{ecode\}|\{ecode\}|%7Becode%7D/gi, "zyxrmzfzs")
    .replace(/\$\{did\}|\{did\}/gi, encodeURIComponent(state.did || ""))
    .replace(/\$\{(?:user)?token\}|\{(?:user)?token\}/gi, token);
}

function appendEntryRuntimeParams(path, entry) {
  const shouldAppend = entry.addressParam === true || entry.isAddressParam === true || entry.addressParam === "true" || entry.isAddressParam === "true";
  if (!state.token || !shouldAppend) return appendOaRuntimeParams(path, entry);
  const alias = entry.userTokenAlias || "usertoken";
  try {
    if (/^https?:\/\//i.test(path)) {
      const url = new URL(path);
      if (!url.searchParams.has(alias)) url.searchParams.set(alias, state.token);
      return appendOaRuntimeParams(url.toString(), entry);
    }
    if (isPortalRootPath(path)) {
      const url = new URL(path.replace(/^\//, ""), APK_CONFIG.portalOrigin);
      if (!url.searchParams.has(alias)) url.searchParams.set(alias, state.token);
      return appendOaRuntimeParams(normalizePortalRootPath(`${url.pathname.replace(/^\//, "")}${url.search}`), entry);
    }
  } catch {
    return path;
  }
  return appendOaRuntimeParams(path, entry);
}

function appendOaRuntimeParams(path, entry = null) {
  if (!state.token || !path) return path;
  const alias = entry?.userTokenAlias || "usertoken";
  try {
    const isAbsolutePortal = /^https?:\/\//i.test(path) && new URL(path).origin === new URL(APK_CONFIG.portalOrigin).origin;
    if (!isAbsolutePortal && !isPortalRootPath(path)) return path;
    const url = new URL(path.replace(/^\//, ""), APK_CONFIG.portalOrigin);
    applyOaRuntimeSearchParams(url.searchParams, alias);
    const resolved = `${url.pathname.replace(/^\//, "")}${url.search}`;
    return isAbsolutePortal ? url.toString() : normalizePortalRootPath(resolved);
  } catch {
    return path;
  }
}

function buildOaRuntimeSearchParams(initial = {}, alias = "usertoken") {
  const params = new URLSearchParams(initial);
  applyOaRuntimeSearchParams(params, alias);
  return params;
}

function applyOaRuntimeSearchParams(params, alias = "usertoken") {
  if (!state.token) return params;
  if (!params.has(alias)) params.set(alias, state.token);
  if (!params.has("usertoken")) params.set("usertoken", state.token);
  const deptId = getCurrentDeptId();
  if (deptId && !params.has("orgid")) params.set("orgid", deptId);
  if (!params.has("skin")) params.set("skin", "theme-whblue");
  if (params.has("empParams")) params.delete("empParams");
  return params;
}

function decodeURIComponentSafe(value) {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function cleanCandidatePath(path) {
  return String(path)
    .replace(/\\\//g, "/")
    .replace(/^['"]|['"]$/g, "")
    .replace(/&amp;/g, "&")
    .trim();
}

function isPortalRootPath(path) {
  return /^\/?defaultroot(?:\/|$)/i.test(String(path || ""));
}

function normalizePortalRootPath(path) {
  let clean = cleanCandidatePath(path).replace(/^\/+/, "");
  clean = clean.replace(/^(?:defaultroot\/portal\/)+(defaultroot\/)/i, "$1");
  while (/^defaultroot\/portal\/defaultroot\//i.test(clean)) {
    clean = clean.replace(/^defaultroot\/portal\/defaultroot\//i, "defaultroot/");
  }
  return clean;
}

function isErrorHtml(text) {
  if (!text || typeof text !== "string") return false;
  return /Type\s+Status\s+Report|HTTP\s+Status\s+404|Apache\s+Tomcat|The origin server did not find|%3E%3Cp%3E|Status%20Report/i.test(text);
}

function isOaLoginRedirect(value) {
  return /\/defaultroot\/login\.jsp/i.test(String(value || ""));
}

function isOaAuthTipsRedirect(value) {
  return /\/defaultroot\/clientview\/common\/authTips\.jsp|userToken\+?is\+?null|usertoken\+?is\+?null|resultContent=.*(?:userToken|usertoken)/i.test(String(value || ""));
}

function isBadCandidatePath(path) {
  if (!path) return true;
  return /<|>|%3C|%3E|Status\s+Report|Status%20Report|Description|origin server did not find|Apache\s+Tomcat/i.test(String(path));
}

function stripPageParams(path) {
  if (!path || !path.includes("?")) return path;
  const [pathname, query] = path.split("?");
  const params = new URLSearchParams(query);
  ["page", "pageNo", "pageIndex", "curPage", "curpage", "pageSize", "rows", "limit", "offset"].forEach((key) => params.delete(key));
  const next = params.toString();
  return next ? `${pathname}?${next}` : pathname;
}

function decodeHtml(value) {
  const textarea = document.createElement("textarea");
  textarea.innerHTML = value;
  return textarea.value;
}

function extractPathFromScript(script) {
  const decoded = decodeHtml(script);
  const direct = decoded.match(/(?:href|url|open|load|location|window\.open)[^(='"]*[(=]\s*['"]([^'"]+)['"]/i)?.[1];
  if (direct) return direct;
  return decoded.match(/['"]([^'"]*(?:mail|邮件|收件|收文|defaultroot|\.controller|\.action)[^'"]*)['"]/i)?.[1] || "";
}

function extractMailCandidates(html, basePath = APK_CONFIG.homePath) {
  if (!html || typeof html !== "string") return [];
  if (isErrorHtml(html)) return [];
  const candidates = [];
  const linkRegex = /<a\b([^>]*)>([\s\S]*?)<\/a>/gi;
  let match;
  while ((match = linkRegex.exec(html))) {
    const attrs = match[1];
    const href = attrs.match(/\bhref=["']([^"']+)["']/i)?.[1] || "";
    const onclick = attrs.match(/\bonclick=["']([^"']+)["']/i)?.[1] || "";
    const text = match[2].replace(/<[^>]+>/g, "").trim();
    if (/邮件|mail|收件|发件|附件|收文|待阅/i.test(`${href} ${onclick} ${text}`)) {
      candidates.push({ path: normalizeCandidatePath(href, basePath) || normalizeCandidatePath(onclick, basePath), text });
    }
  }
  const scriptRegex = /["']([^"']*(?:mail|邮件|收件|收文|defaultroot|\.controller|\.action)[^"']*)["']/gi;
  while ((match = scriptRegex.exec(html))) candidates.push({ path: normalizeCandidatePath(match[1], basePath), text: "脚本候选" });
  const controllerRegex = /["']([^"']*(?:mail|receive|inbox|box|list|detail|file|doc)[^"']*\.(?:controller|action|jsp)(?:\?[^"']*)?)["']/gi;
  while ((match = controllerRegex.exec(html))) {
    const raw = match[1];
    candidates.push({
      path: normalizeCandidatePath(raw, basePath, { trusted: /mail|receive|inbox|邮件|收件/i.test(raw) }),
      text: "页面接口候选",
      trusted: /mail|receive|inbox|邮件|收件/i.test(raw),
    });
  }
  return uniqueCandidates(candidates).slice(0, 16);
}

function resolveRelativePath(value, basePath = APK_CONFIG.homePath) {
  if (!value) return "";
  let path = cleanCandidatePath(decodeHtml(String(value)));
  if (!path || path === "#" || /^mailto:|^tel:/i.test(path)) return path;
  if (/^javascript:/i.test(path)) path = extractPathFromScript(path);
  if (!path) return "";
  if (/^https?:\/\//i.test(path)) return path;
  if (isPortalRootPath(path)) return normalizePortalRootPath(path);
  try {
    const resolved = new URL(path, new URL(String(basePath || APK_CONFIG.homePath).replace(/^\//, ""), APK_CONFIG.portalOrigin));
    if (resolved.origin === new URL(APK_CONFIG.portalOrigin).origin) {
      return normalizePortalRootPath(`${resolved.pathname.replace(/^\//, "")}${resolved.search}`);
    }
    return resolved.toString();
  } catch {
    return normalizePortalRootPath(path);
  }
}

function normalizeMailList(value, basePath = state.mailListPath || APK_CONFIG.homePath) {
  const raw = typeof value === "string" ? parseMaybeJson(value) || value : value;
  if (typeof raw === "string" && isMailEntryShell(raw, basePath)) return [];
  const list = findArray(raw);
  const mails = !list.length && typeof raw === "string"
    ? parseMailsFromHtml(raw, basePath)
    : list
      .map((item, index) => normalizeMail(item, index, basePath))
      .filter((mail) => mail && looksLikeMailJsonItem(mail.raw, mail));
  return sortMailsNewestFirst(mails);
}

function findArray(value) {
  if (Array.isArray(value)) return value;
  const data = value?.data0 ?? value?.data ?? value?.result ?? value?.rows ?? value?.list ?? value?.records ?? value?.items ?? value?.datas ?? value?.page?.list ?? value?.page?.rows;
  if (Array.isArray(data)) return data;
  if (data && typeof data === "object") return findArray(data);
  return [];
}

function applyMailResponse(response, sourcePath = state.mailListPath) {
  const value = response.data || response.text;
  state.mails = normalizeMailList(value, sourcePath).map((mail, index) => ({ ...mail, order: index }));
  const total = extractTotal(value);
  state.mailTotal = total || 0;
  state.mailHasNext = hasNextPage(value, state.mails.length);
  renderPager();
}

function extractTotal(value) {
  const raw = typeof value === "string" ? parseMaybeJson(value) : value;
  if (!raw || typeof raw !== "object") return 0;
  const direct = raw.data3 ?? raw.data2Total ?? raw.total ?? raw.totalCount ?? raw.count ?? raw.recordsTotal ?? raw.rowCount ?? raw.page?.total ?? raw.page?.totalCount;
  const numeric = Number(direct);
  if (Number.isFinite(numeric) && numeric > 0) return numeric;
  const data = raw.data ?? raw.result;
  if (data && typeof data === "object" && data !== raw) return extractTotal(data);
  return 0;
}

function hasNextPage(value, currentCount) {
  const raw = typeof value === "string" ? parseMaybeJson(value) : value;
  if (raw?.data1 === "true" || raw?.data1 === true) return true;
  if (raw?.data1 === "false" || raw?.data1 === false) return false;
  const totalPages = Number(raw?.totalPages ?? raw?.pageCount ?? raw?.pages ?? raw?.page?.totalPages ?? raw?.page?.pageCount);
  if (Number.isFinite(totalPages) && totalPages > 0) return state.mailPageNo < totalPages;
  const explicit = raw?.hasNext ?? raw?.hasNextPage ?? raw?.page?.hasNext ?? raw?.page?.hasNextPage;
  if (typeof explicit === "boolean") return explicit;
  if (state.mailTotal > state.mailPageNo * state.mailPageSize) return true;
  return currentCount > 0 && !state.mailTotal;
}

function sortMailsNewestFirst(mails) {
  return mails
    .map((mail, index) => ({ ...mail, order: mail.order ?? index, timeValue: parseMailTime(mail.time) }))
    .sort((a, b) => {
      if (a.timeValue && b.timeValue && a.timeValue !== b.timeValue) return b.timeValue - a.timeValue;
      if (a.timeValue && !b.timeValue) return -1;
      if (!a.timeValue && b.timeValue) return 1;
      return a.order - b.order;
    });
}

function parseMailTime(value) {
  if (value == null || value === "") return 0;
  if (typeof value === "number") return value < 10000000000 ? value * 1000 : value;
  const text = String(value).trim();
  if (/^\d{10,13}$/.test(text)) {
    const numeric = Number(text);
    return numeric < 10000000000 ? numeric * 1000 : numeric;
  }
  const normalized = text
    .replace(/[年月]/g, "-")
    .replace(/[日]/g, "")
    .replace("T", " ")
    .replace(/\.\d+Z?$/, "")
    .trim();
  const matched = normalized.match(/(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:\s+(\d{1,2}):(\d{1,2})(?::(\d{1,2}))?)?/);
  if (!matched) {
    const parsed = Date.parse(text);
    return Number.isNaN(parsed) ? 0 : parsed;
  }
  const [, year, month, day, hour = "0", minute = "0", second = "0"] = matched;
  return new Date(Number(year), Number(month) - 1, Number(day), Number(hour), Number(minute), Number(second)).getTime();
}

function normalizeMail(item, index, basePath = state.mailListPath || APK_CONFIG.homePath) {
  if (!item || typeof item !== "object") return null;
  const id = item.id || item.mailid || item.mailId || item.emailId || item.infoId || item.receiveId || item.documentId || item.workId || item.recordId || item.uuid || item.receiveFileId || item.fileId || `${index}`;
  const mailUserId = item.mailuserid || item.mailUserId || item.mail_user_id || item.receiveUserId || "";
  const subject = item.mailsubject || item.subject || item.title || item.mailTitle || item.emailTitle || item.bt || item.name || item.documentTitle || item.docTitle || item.fileTitle || "无标题邮件";
  const sender = item.mailpostername || item.postOrgName || item.sender || item.from || item.fromName || item.sendUserName || item.createUserName || item.author || item.sendUser || item.sendUserFullName || item.userName || "";
  const time = item.mailposttime || item.sendTime || item.createTime || item.date || item.receiveTime || item.time || item.sendDate || item.createDate || item.updateTime || "";
  const to = normalizeNullText(item.mailto || item.to || item.receiver || item.receiveUserName || item.receiveUserNames || item.recipient || item.recipients || "");
  const cc = normalizeNullText(item.mailcc || item.cc || item.copyTo || item.copyUserName || item.copyUserNames || "");
  const snippet = item.summary || item.contentText || item.content || item.body || item.remark || item.mailContent || item.mailintro || "";
  const attachments = normalizeAttachments(item.attachments || item.attachmentList || item.files || item.fileList || item.accessory || item.annexList || item.attachList || []);
  const attachmentHint = getAttachmentHint(item, attachments);
  const explicitHref = item.href || item.url || item.detailUrl || item.link || item.viewUrl || item.openUrl || "";
  const href = explicitHref
    ? resolveRelativePath(explicitHref, basePath)
    : id && mailUserId
      ? `defaultroot/mail/receiveMailDetail.controller?mailid=${encodeURIComponent(id)}&mailuserid=${encodeURIComponent(mailUserId)}&detailType=receive&cloudcontrol=null&openFlag=listYes&sourceType=push`
      : "";
  return { id: String(id), mailId: item.mailid || item.mailId || id, mailUserId, mailuserid: mailUserId, subject, sender, time, to, cc, snippet, attachments, attachmentHint, raw: item, href, order: index };
}

function normalizeNullText(value) {
  const text = String(value ?? "").trim();
  return /^(?:null|undefined)$/i.test(text) ? "" : text;
}

function getAttachmentHint(item, attachments = []) {
  if (attachments.length) return "有附件";
  const size = Number(item.accessorySize ?? item.attachmentSize ?? item.fileSize ?? item.attachSize ?? item.fileCount ?? item.attachmentCount ?? item.attachCount ?? 0);
  if (Number.isFinite(size) && size > 0) return "有附件";
  const flag = item.hasAttachment ?? item.hasAttach ?? item.accessory ?? item.attachmentFlag ?? item.attachFlag ?? item.isAccessory ?? item.isAttach ?? "";
  if (flag === true || flag === "true" || flag === "1" || flag === 1 || flag === "Y" || flag === "y" || flag === "yes") return "有附件";
  return "";
}

function getHtmlAttachmentHint(html) {
  const text = String(html || "");
  return extractAttachmentsFromHtml(text).length ? "有附件" : "";
}

function looksLikeMailJsonItem(item, mail) {
  if (!item || typeof item !== "object") return false;
  const keyText = Object.keys(item).join(" ");
  const valueText = [
    item.subject,
    item.mailTitle,
    item.emailTitle,
    item.documentTitle,
    item.docTitle,
    item.fileTitle,
    item.bt,
  ].filter(Boolean).join(" ");
  const hasMailField = /mail|email|subject|sender|sendUser|receive|document|official|workflow|attachment|annex|content|body|fileTitle|docTitle/i.test(keyText);
  const hasTime = Boolean(item.mailposttime || item.sendTime || item.createTime || item.date || item.receiveTime || item.time || item.sendDate || item.createDate || item.updateTime);
  const hasSender = Boolean(item.mailpostername || item.postOrgName || item.sender || item.from || item.fromName || item.sendUserName || item.createUserName || item.author || item.sendUser || item.sendUserFullName || item.userName);
  const hasContent = Boolean(item.summary || item.contentText || item.content || item.body || item.remark || item.mailContent);
  const hasDetail = Boolean(item.href || item.detailUrl || item.link || item.viewUrl || item.openUrl);
  const hasAttachment = Boolean(
    item.attachments ||
    item.attachmentList ||
    item.files ||
    item.fileList ||
    item.accessory ||
    item.annexList ||
    item.attachList ||
    (mail.attachments && mail.attachments.length),
  );
  const appLike = APP_ADDRESS_FIELDS.some((field) => typeof item[field] === "string" && item[field].trim()) &&
    (item.bundleId || item.appId || item.entryId || item.appType || item.icon || item.logo || item.schema || item.type);
  const evidence = hasMailField || hasTime || hasSender || hasContent || hasDetail || hasAttachment || MAIL_ENTRY_RE.test(valueText);
  return evidence && !(appLike && !hasMailField && !hasTime && !hasSender && !hasContent && !hasAttachment);
}

function parseMailsFromHtml(html, basePath = state.mailListPath || APK_CONFIG.homePath) {
  if (isMailEntryShell(html, basePath)) return [];
  const rows = [...html.matchAll(/<tr[\s\S]*?<\/tr>/gi)];
  const parsedRows = rows.map((row, index) => {
    const text = row[0].replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
    const href = row[0].match(/href=["']([^"']+)["']/i)?.[1] || "";
    const onclick = row[0].match(/onclick=["']([^"']+)["']/i)?.[1] || "";
    const cells = [...row[0].matchAll(/<t[dh]\b[^>]*>([\s\S]*?)<\/t[dh]>/gi)]
      .map((cell) => cell[1].replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim())
      .filter(Boolean);
    const time = text.match(/\d{4}[-/年]\d{1,2}[-/月]\d{1,2}(?:[日\s]+\d{1,2}:\d{1,2}(?::\d{1,2})?)?/)?.[0] || "";
    const resolvedHref = resolveRelativePath(href || extractPathFromScript(onclick), basePath);
    if (!text || !isLikelyMailListRow(text, resolvedHref, cells, time)) return null;
    const attachments = extractAttachmentsFromHtml(row[0], basePath);
    const attachmentHint = attachments.length ? "有附件" : "";
    const subject = pickMailSubject(cells, text, time);
    return { id: resolvedHref || `${index}`, mailId: resolvedHref || `${index}`, subject, sender: pickMailSender(cells), time, snippet: text, attachments, attachmentHint, href: resolvedHref, raw: { html: row[0] }, order: index };
  }).filter(Boolean);
  if (parsedRows.length) return parsedRows;
  const links = [...html.matchAll(/<a\b([^>]*)href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi)];
  return links.map((link, index) => {
    const attrs = link[1] || "";
    const href = resolveRelativePath(link[2], basePath);
    const text = link[3].replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
    const blob = `${href} ${attrs} ${text}`;
    if (!text || !isLikelyMailDetailHref(blob)) return null;
    const attachments = extractAttachmentsFromHtml(link[0], basePath);
    const attachmentHint = attachments.length ? "有附件" : "";
    return { id: href || `${index}`, mailId: href || `${index}`, subject: text.slice(0, 80), sender: "", time: "", snippet: text, attachments, attachmentHint, href, raw: { html: link[0] }, order: index };
  }).filter(Boolean);
}

function isMailEntryShell(html, basePath = "") {
  const path = String(basePath || "");
  const text = String(html || "");
  if (/mailBox\.controller/i.test(path) && !/receiveMailDetail|mailid\s*=|mailuserid\s*=|detailType\s*=\s*receive/i.test(text)) return true;
  const hasMailboxTabs = /receiveBox\.controller|sendBox\.controller|draftBox\.controller|trashBox\.controller|邮件首页|收件箱|发件箱|草稿箱/i.test(text);
  const hasDetailEvidence = /receiveMailDetail|mailid\s*=|mailuserid\s*=|detailType\s*=\s*receive/i.test(text);
  return /mailBox\.controller/i.test(text) && hasMailboxTabs && !hasDetailEvidence;
}

function isLikelyMailListRow(text, href, cells, time) {
  const blob = `${href || ""} ${text || ""}`;
  if (isLikelyMailDetailHref(blob)) return true;
  if (/mailBox\.controller|sendBox\.controller|draftBox\.controller|trashBox\.controller|邮件首页|收件箱|发件箱|草稿箱|写邮件|通讯录/i.test(blob)) return false;
  if (!time) return false;
  if (cells.length >= 3 && /发件|发送|标题|主题|附件|未读|已读|日期|时间/i.test(text)) return true;
  return false;
}

function isLikelyMailDetailHref(value) {
  return /receiveMailDetail|readMail|viewMail|showMail|mailid\s*=|mailuserid\s*=|detailType=receive|openFlag=listYes/i.test(String(value || ""));
}

function pickMailSubject(cells, text, time) {
  return cells.find((cell) => !/^\d+$/.test(cell) && cell !== time && cell.length > 3 && !/^(发件人|发送人|主题|标题|附件|时间|日期)$/.test(cell)) || text.slice(0, 80);
}

function pickMailSender(cells) {
  return cells.find((cell) => cell && cell.length <= 30 && !/\d{4}[-/年]\d{1,2}[-/月]\d{1,2}/.test(cell) && !/^(发件人|发送人|主题|标题|附件|时间|日期)$/.test(cell)) || "";
}

function normalizeAttachments(value) {
  const list = Array.isArray(value) ? value : typeof value === "string" ? parseAttachmentString(value) : [];
  return list.map((item, index) => {
    if (typeof item === "string") return { name: item, url: item, id: item };
    return {
      id: item.id || item.fileId || item.attachmentId || item.uuid || `${index}`,
      name: item.name || item.fileName || item.attachmentName || item.realName || `附件${index + 1}`,
      url: item.url || item.downloadUrl || item.fileUrl || item.path || item.href || "",
      size: item.size || item.fileSize || "",
      raw: item,
    };
  }).filter((item) => isRealAttachment(item));
}

function parseAttachmentString(text) {
  if (!text) return [];
  return String(text).split(/[;,，；]/).map((item) => item.trim()).filter(Boolean);
}

function renderMailList(filter = document.querySelector("#mailSearch")?.value || "") {
  if (state.mailLoading) {
    renderLoadingPanel("#mailList", "正在加载邮件列表...");
    renderPager();
    return;
  }
  const keyword = filter.trim().toLowerCase();
  const rows = state.mails.filter((mail) => [mail.subject, mail.sender, mail.snippet].join(" ").toLowerCase().includes(keyword));
  document.querySelector("#mailList").innerHTML = rows.map((mail) => `
    <article class="mail-row ${state.selectedMail?.id === mail.id ? "active" : ""}" data-mail-id="${escapeHtml(mail.id)}" role="button" tabindex="0">
      <span class="mail-row-title">${escapeHtml(mail.subject)}</span>
      <span class="mail-row-meta">${escapeHtml(mail.sender || "未知发件人")} · ${escapeHtml(mail.time || "")}</span>
      ${mail.attachmentHint || mail.attachments.length ? `<span class="mail-row-attach">有附件</span>` : ""}
    </article>
  `).join("") || `<p class="empty-state">暂无邮件。请登录后点击获取。</p>`;
  renderPager();
}

async function openMail(mailId) {
  const mail = state.mails.find((item) => item.id === mailId);
  if (!mail) return;
  if (mail.loadingDetail) return;
  state.selectedMail = mail;
  mail.loadingDetail = true;
  document.querySelector(".page[data-page='mail']")?.classList.add("detail-open");
  renderMailDetail(mail, { loading: true });
  renderMailList();
  if (!state.mailDetailPath && !mail.href) {
    mail.loadingDetail = false;
    renderMailDetail(mail);
    renderMailList();
    return;
  }
  appendOutput("#mailOutput", `\n[进行中] 正在获取邮件详情：${mail.subject || "无标题邮件"}`);
  const rawPath = state.mailDetailPath ? fillTemplate(state.mailDetailPath, mail) : mail.href;
  const path = guessRequestKind(rawPath, "portal") === "portal" ? appendOaRuntimeParams(rawPath) : rawPath;
  const payload = parseJsonBody(state.mailDetailBody, mail);
  const response = await requestPath(path, {
    method: state.mailDetailPath ? state.mailDetailMethod : "GET",
    payload,
    target: "#mailOutput",
    kind: guessRequestKind(path, "portal"),
  });
  mail.loadingDetail = false;
  if (!response.ok) {
    appendOutput("#mailOutput", `\n${formatResponseHint(response, "获取详情")}`);
    if (response.redirectFailure || /userToken is null|登录页|会话/i.test(extractResponseMessage(response))) {
      renderMailDetail({ ...mail, detailError: "登录状态已失效，正在返回登录..." });
      window.setTimeout(() => returnToLogin(), 500);
      return;
    }
    renderMailDetail({ ...mail, detailError: extractResponseMessage(response) || `HTTP ${response.status || 0}` });
    return;
  }
  appendOutput("#mailOutput", `\n${formatResponseHint(response, "获取详情")}`);
  const detail = normalizeMailDetail(response.data || response.text, mail, path);
  state.selectedMail = detail;
  Object.assign(mail, detail);
  renderMailDetail(detail);
  updateSummary();
}

function normalizeMailDetail(value, fallback, basePath = fallback.href || state.mailDetailPath || APK_CONFIG.homePath) {
  const data = typeof value === "string" ? parseMaybeJson(value) || value : value;
  if (typeof data === "string") {
    const parsed = parseMailDetailHtml(data, fallback);
    const attachments = mergeAttachments(fallback.attachments, extractAttachmentsFromHtml(data, basePath));
    return {
      ...fallback,
      ...parsed,
      detailBase: basePath,
      attachments,
      attachmentHint: attachments.length ? "有附件" : (getHtmlAttachmentHint(data) || fallback.attachmentHint || ""),
      raw: { html: data },
    };
  }
  const obj = data?.data || data?.result || data || {};
  const attachments = mergeAttachments(
    fallback.attachments,
    normalizeAttachments(obj.attachments || obj.attachmentList || obj.files || obj.fileList || obj.annexList || obj.attachList || []),
  );
  return {
    ...fallback,
    subject: obj.subject || obj.title || obj.mailTitle || fallback.subject,
    sender: obj.sender || obj.fromName || obj.sendUserName || fallback.sender,
    time: obj.sendTime || obj.createTime || obj.receiveTime || fallback.time,
    to: obj.to || obj.receiver || obj.receiveUserName || obj.receiveUserNames || obj.recipient || obj.recipients || fallback.to || "",
    cc: obj.cc || obj.copyTo || obj.copyUserName || obj.copyUserNames || fallback.cc || "",
    bodyHtml: buildCleanMailBodyHtml(obj.bodyHtml || obj.html || obj.content || obj.mailContent || obj.context || fallback.bodyHtml || fallback.snippet, fallback),
    detailBase: basePath,
    attachments,
    attachmentHint: attachments.length ? "有附件" : (getAttachmentHint(obj, attachments) || fallback.attachmentHint || ""),
    raw: obj,
  };
}

function parseMailDetailHtml(html, fallback = {}) {
  const doc = new DOMParser().parseFromString(String(html || ""), "text/html");
  const flags = extractCheckedMailFlags(doc);
  stripNoisyDetailNodes(doc);
  const fields = extractMailDetailFields(doc);
  const sourceInfo = extractSourceInfo(getDocumentText(doc));
  return {
    subject: fields.subject || sourceInfo.subject || fallback.subject || "无标题邮件",
    sender: fields.sender || sourceInfo.from || fallback.sender || "",
    time: fields.time || sourceInfo.sendTime || fallback.time || "",
    to: fields.to || sourceInfo.to || fallback.to || "",
    cc: fields.cc || sourceInfo.cc || fallback.cc || "",
    sourceInfo: { ...sourceInfo, to: fields.to || sourceInfo.to, cc: fields.cc || sourceInfo.cc, flags },
    bodyHtml: buildCleanMailBodyHtmlFromDoc(doc, { ...fallback, ...fields, sourceInfo }),
  };
}

function extractCheckedMailFlags(doc) {
  const items = [
    ["#maillevel", "紧急"],
    ["#mailneedrevert", "回执"],
    ["#mailSign", "签名"],
    ["#mailanonymous", "匿名"],
  ];
  return items
    .filter(([selector]) => {
      const input = doc.querySelector(selector);
      return input && (input.hasAttribute("checked") || input.checked);
    })
    .map(([, label]) => label);
}

function stripNoisyDetailNodes(doc) {
  doc.querySelectorAll("script,style,iframe,object,embed,form,input,button,select,textarea").forEach((node) => node.remove());
  doc.querySelectorAll("a").forEach((node) => {
    const blob = `${node.getAttribute("href") || ""} ${node.getAttribute("onclick") || ""} ${node.textContent || ""}`;
    if (/reply|forward|回复|转发|更多|close|delete|print|javascript:/i.test(blob) && !/downFile1?\(/i.test(blob)) node.remove();
  });
  doc.querySelectorAll("img[src*='loading'],img[src*='close'],img[src*='del'],img[src*='back']").forEach((node) => node.remove());
}

function extractMailDetailFields(doc) {
  const fields = {};
  const assign = (label, value) => {
    const cleanLabel = label.replace(/\s|[:：]/g, "");
    const cleanValue = normalizeDetailText(value);
    if (!cleanValue) return;
    if (/^(发件人|发送人|来自|寄件人)$/.test(cleanLabel) && !fields.sender) {
      const parsed = cleanValue.match(/^(.+?)(?:\s+)?((?:20|19)\d{2}[-/年]\d{1,2}[-/月]\d{1,2}(?:[日\s]+\d{1,2}:\d{1,2}(?::\d{1,2})?)?)(?:\s*发送)?$/);
      fields.sender = normalizeDetailText(parsed?.[1] || cleanValue);
      if (parsed?.[2] && !fields.time) fields.time = normalizeDetailText(parsed[2]);
      return;
    }
    if (/^(收件人|接收人|给|收件)$/.test(cleanLabel) && !fields.to) fields.to = cleanValue;
    if (/^(抄送|抄送人)$/.test(cleanLabel) && !fields.cc) fields.cc = cleanValue;
    if (/^(主题|标题)$/.test(cleanLabel) && !fields.subject) fields.subject = cleanValue;
    if (/^(时间|发送时间|发件时间|日期|发送日期)$/.test(cleanLabel) && !fields.time) fields.time = cleanValue;
  };

  doc.querySelectorAll("tr").forEach((row) => {
    const cells = [...row.querySelectorAll("td,th")].map((cell) => normalizeDetailText(cell.textContent)).filter(Boolean);
    if (cells.length < 2) return;
    assign(cells[0], cells.slice(1).join(" "));
  });

  getDocumentText(doc).split(/\n+/).forEach((line) => {
    const match = line.match(/^\s*(发\s*件\s*人|发件人|发送人|主\s*题|主题|发送时间|发件时间|时\s*间|时间|收\s*件\s*人|收件人|接收人|给|抄送)\s*[:：]\s*(.+)$/);
    if (match) assign(match[1], match[2]);
  });
  return fields;
}

function extractSourceInfo(text) {
  const normalized = normalizeDetailText(text).replace(/\n/g, " ");
  const sourceMatch = normalized.match(/-+\s*来源信息\s*-+([\s\S]*)$/);
  const sourceText = sourceMatch ? sourceMatch[1] : normalized;
  const pick = (label, nextLabels) => {
    const next = nextLabels.length ? `(?=\\s*(?:${nextLabels.join("|")})\\s*[:：]|$)` : "$";
    const match = sourceText.match(new RegExp(`${label}\\s*[:：]\\s*([\\s\\S]*?)${next}`));
    return normalizeDetailText(match?.[1] || "");
  };
  const rawTo = pick("给", ["抄送", "发送时间", "主题"]);
  const urgent = /(?:^|\s)紧急(?:\s|$)/.test(normalized);
  const receipt = /(?:^|\s)回执(?:\s|$)/.test(normalized);
  const sign = /(?:^|\s)签名(?:\s|$)/.test(normalized);
  const anonymous = /(?:^|\s)匿名(?:\s|$)/.test(normalized);
  return {
    from: pick("来自", ["给", "抄送", "发送时间", "主题"]),
    to: rawTo,
    toCount: rawTo ? rawTo.split(/[,，]/).map((item) => item.trim()).filter(Boolean).length : 0,
    cc: pick("抄送", ["发送时间", "主题"]),
    sendTime: pick("发送时间", ["主题"]),
    subject: pick("主题", []),
    flags: [
      urgent ? "紧急" : "",
      receipt ? "回执" : "",
      sign ? "签名" : "",
      anonymous ? "匿名" : "",
    ].filter(Boolean),
  };
}

function buildCleanMailBodyHtml(value, fallback = {}) {
  if (!value) return escapeHtml(fallback.snippet || "暂无正文");
  const doc = new DOMParser().parseFromString(String(value), "text/html");
  stripNoisyDetailNodes(doc);
  return buildCleanMailBodyHtmlFromDoc(doc, fallback);
}

function buildCleanMailBodyHtmlFromDoc(doc, fallback = {}) {
  const originalText = getDocumentText(doc);
  doc.querySelectorAll("tr").forEach((row) => {
    const text = normalizeDetailText(row.textContent);
    const compact = text.replace(/\s/g, "");
    if (/^(发件人|发送人|主题|标题|附件|时间|发送时间|发件时间)/.test(compact)) row.remove();
    if (/回复全部|回复|转发|删除|返回|更多/.test(compact)) row.remove();
  });
  doc.querySelectorAll("[style]").forEach((node) => node.removeAttribute("style"));
  doc.querySelectorAll("[class]").forEach((node) => node.removeAttribute("class"));

  let text = getDocumentText(doc);
  text = text.replace(/-+\s*来源信息\s*-+[\s\S]*$/, "");
  const lines = text
    .split(/\n+/)
    .map((line) => normalizeDetailText(line))
    .filter(Boolean)
    .filter((line) => !isDetailNoiseLine(line, fallback));

  const unique = [];
  const seen = new Set();
  for (const line of lines) {
    const key = line.replace(/\s/g, "");
    if (!key || seen.has(key)) continue;
    seen.add(key);
    unique.push(line);
  }
  if (!unique.length) {
    const fallbackLines = extractReadableBodyLines(originalText, fallback);
    if (fallbackLines.length) return fallbackLines.map((line) => `<p>${escapeHtml(line)}</p>`).join("");
    return escapeHtml(fallback.snippet || "暂无正文");
  }
  return unique.map((line) => `<p>${escapeHtml(line)}</p>`).join("");
}

function extractReadableBodyLines(text, fallback = {}) {
  return stripLeadingRecipientText(String(text || ""), fallback)
    .replace(/-+\s*来源信息\s*-+[\s\S]*$/, "")
    .split(/\n+/)
    .map((line) => normalizeDetailText(line))
    .filter(Boolean)
    .filter((line) => !isDetailNoiseLine(line, fallback))
    .filter((line) => line.length > 1)
    .slice(0, 80);
}

function stripLeadingRecipientText(text, fallback = {}) {
  const recipient = fallback.sourceInfo?.to || fallback.to || "";
  if (!recipient) return text;
  const compactText = String(text || "").replace(/\s/g, "");
  const compactRecipient = String(recipient).replace(/\s/g, "");
  if (!compactRecipient || !compactText.startsWith(compactRecipient)) return text;
  return String(text || "").slice(String(recipient).length).replace(/^[:：,，\s]+/, "");
}

function getDocumentText(doc) {
  const blockTags = new Set(["ADDRESS", "ARTICLE", "ASIDE", "BLOCKQUOTE", "BR", "DD", "DIV", "DL", "DT", "FIELDSET", "FIGCAPTION", "FIGURE", "FOOTER", "FORM", "H1", "H2", "H3", "H4", "H5", "H6", "HEADER", "HR", "LI", "MAIN", "NAV", "OL", "P", "PRE", "SECTION", "TABLE", "TBODY", "TD", "TFOOT", "TH", "THEAD", "TR", "UL"]);
  const chunks = [];
  const walk = (node) => {
    if (!node) return;
    if (node.nodeType === Node.TEXT_NODE) {
      const text = node.nodeValue.replace(/\s+/g, " ").trim();
      if (text) chunks.push(text);
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return;
    const isBlock = blockTags.has(node.tagName);
    if (isBlock) chunks.push("\n");
    [...node.childNodes].forEach(walk);
    if (isBlock) chunks.push("\n");
  };
  walk(doc.body);
  return normalizeDetailText(chunks.join(" ").replace(/\s*\n\s*/g, "\n"));
}

function normalizeDetailText(value) {
  return String(value || "")
    .replace(/\u00a0/g, " ")
    .replace(/\r/g, "\n")
    .replace(/[ \t\f\v]+/g, " ")
    .replace(/\n[ \t]+/g, "\n")
    .replace(/[ \t]+\n/g, "\n")
    .trim();
}

function isDetailNoiseLine(line, fallback = {}) {
  const compact = line.replace(/\s/g, "");
  if (!compact) return true;
  if (/^(收件人|发件人|发送人|来自|给|抄送|主题|标题|附件|时间|发送时间|发件时间)[:：]?/.test(compact)) return true;
  if (fallback.sourceInfo?.to && compact === String(fallback.sourceInfo.to).replace(/\s/g, "")) return true;
  if (fallback.to && compact === String(fallback.to).replace(/\s/g, "")) return true;
  if (/^(紧急|回执|签名|匿名|更多|回复全部|回复全部（带附件）|回复|转发|删除|返回|关闭|打印)$/.test(compact)) return true;
  if (/^-+来源信息-+/.test(compact)) return true;
  if (/downFile1?\(|menuFileLink|menuHtmlLink|function|var\s|\.controller|javascript:/i.test(line)) return true;
  if (fallback.subject && compact === String(fallback.subject).replace(/\s/g, "")) return true;
  if (fallback.sender && compact === String(fallback.sender).replace(/\s/g, "")) return true;
  if (fallback.time && compact === String(fallback.time).replace(/\s/g, "")) return true;
  return false;
}

function extractAttachmentsFromHtml(html, basePath = state.mailDetailPath || state.mailListPath || APK_CONFIG.homePath) {
  const links = [...html.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi)];
  const hrefAttachments = links
    .map((match, index) => {
      const attrs = match[1] || "";
      const href = attrs.match(/\bhref=["']([^"']+)["']/i)?.[1] || "";
      const onclick = attrs.match(/\bonclick=["']([^"']+)["']/i)?.[1] || "";
      if (/downFile1?\(/i.test(onclick)) return null;
      const name = match[2].replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim() || `附件${index + 1}`;
      const url = resolveRelativePath(href, basePath);
      return { url, name, id: href };
    })
    .filter(Boolean)
    .filter((item) => isRealAttachment(item) && !/^javascript:/i.test(item.url));
  const downFileAttachments = extractDownFileArgs(html).map((args, index) => {
    const fileName = args[0] || "";
    const displayName = args[1] || fileName || `附件${index + 1}`;
    const path = args[4] || "innerMailbox";
    return {
      id: `${fileName}|${path}`,
      name: displayName,
      url: `__openfile__${encodeURIComponent(fileName)}|${encodeURIComponent(displayName)}|${encodeURIComponent(path)}`,
      raw: { fileName, displayName, path },
    };
  }).filter((item) => item.raw.fileName && isRealAttachment(item));
  return mergeAttachments(hrefAttachments, downFileAttachments);
}

function extractDownFileArgs(source) {
  const calls = [];
  const text = String(source || "");
  const regex = /downFile1?\s*\(/gi;
  let match;
  while ((match = regex.exec(text))) {
    const argsText = extractCallArgs(text, regex.lastIndex - 1);
    if (argsText) calls.push(parseJsArgs(argsText));
  }
  return calls;
}

function extractCallArgs(text, openParenIndex) {
  let quote = "";
  let escaped = false;
  let depth = 0;
  let start = -1;
  for (let index = openParenIndex; index < text.length; index += 1) {
    const char = text[index];
    if (escaped) {
      escaped = false;
      continue;
    }
    if (char === "\\") {
      escaped = true;
      continue;
    }
    if (quote) {
      if (char === quote) quote = "";
      continue;
    }
    if (char === '"' || char === "'") {
      quote = char;
      continue;
    }
    if (char === "(") {
      if (depth === 0) start = index + 1;
      depth += 1;
      continue;
    }
    if (char === ")") {
      depth -= 1;
      if (depth === 0 && start >= 0) return text.slice(start, index);
    }
  }
  return "";
}

function isRealAttachment(file) {
  const text = `${file?.url || ""} ${file?.name || ""}`;
  if (!text.trim()) return false;
  if (/reply|forward|回复|转发|menuFileLink|javascript:void|replyAll/i.test(text)) return false;
  return /__openfile__|download|getOpenFile|fileName=|attach|accessory|\.(?:docx?|xlsx?|pptx?|pdf|ofd|wps|png|jpe?g|zip|rar)(?:$|[?&\s])/i.test(text);
}

function parseJsArgs(text) {
  const out = [];
  String(text || "").replace(/"([^"\\]*(?:\\.[^"\\]*)*)"|'([^'\\]*(?:\\.[^'\\]*)*)'|([^,\s][^,]*)/g, (_, doubleValue, singleValue, bareValue) => {
    out.push((doubleValue ?? singleValue ?? bareValue ?? "").trim());
    return "";
  });
  return out;
}

function mergeAttachments(...groups) {
  const seen = new Set();
  const files = [];
  for (const group of groups) {
    for (const file of normalizeAttachments(group || [])) {
      const key = `${file.url || file.id}|${file.name}`;
      if (seen.has(key)) continue;
      seen.add(key);
      files.push(file);
    }
  }
  return files;
}

function renderMailDetail(mail, { loading = false } = {}) {
  const attachments = (mail.attachments || []).filter((file) => isRealAttachment(file));
  const hasAttachmentHint = Boolean(mail.attachmentHint) || attachments.length > 0;
  const source = mail.sourceInfo || {};
  const recipientText = source.to || mail.to || mail.receiver || mail.receiveUserName || mail.recipient || "";
  if (loading) {
    document.querySelector("#mailDetail").innerHTML = `
      <header class="mail-detail-head">
        <button class="mail-detail-back" type="button" data-detail-back>返回</button>
        <span class="detail-label">正在加载详情</span><button type="button" class="qq-send" disabled>正文加载后可转发到 QQ 邮箱</button>
        <h3>${escapeHtml(mail.subject)}</h3>
        <dl class="mail-meta">
          <dt>发件人</dt><dd>${escapeHtml(mail.sender || "未知发件人")}</dd>
          <dt>时间</dt><dd>${escapeHtml(mail.time || "未提供")}</dd>
        </dl>
      </header>
      <section class="mail-body loading-state">
        <span class="spinner" aria-hidden="true"></span>
        <p>正在读取邮件正文和附件...</p>
      </section>
    `;
    return;
  }
  document.querySelector("#mailDetail").innerHTML = `
    <header class="mail-detail-head">
      <button class="mail-detail-back" type="button" data-detail-back>返回</button>
      <div class="qq-actions">
        <span class="detail-label">邮件详情</span>
        <button type="button" class="qq-send" ${mail.detailError ? "disabled" : ""}>转发正文和附件到 QQ 邮箱</button>
      </div>
      <div class="qq-result" role="status"></div>
      <h3>${escapeHtml(mail.subject)}</h3>
      <dl class="mail-meta">
        <dt>发件人</dt><dd>${escapeHtml(mail.sender || "未知发件人")}</dd>
        <dt>时间</dt><dd>${escapeHtml(mail.time || "未提供")}</dd>
        ${recipientText ? `<dt>收件人</dt><dd>${escapeHtml(recipientText)}</dd>` : source.toCount ? `<dt>收件人</dt><dd>${source.toCount} 位</dd>` : ""}
        ${source.cc ? `<dt>抄送</dt><dd>${escapeHtml(source.cc)}</dd>` : ""}
      </dl>
      ${source.flags?.length ? `<div class="mail-flags">${source.flags.map((flag) => `<span>${escapeHtml(flag)}</span>`).join("")}</div>` : ""}
    </header>
    <section class="mail-body">${mail.detailError ? `<p>${escapeHtml(`详情加载失败：${mail.detailError}`)}</p>` : mail.bodyHtml ? sanitizeHtml(mail.bodyHtml, mail.detailBase || mail.href || state.mailListPath) : `<p>${escapeHtml(mail.snippet || "暂无正文")}</p>`}</section>
    ${attachments.length ? `<section class="attachment-list">
      <div class="attachment-head">
        <h3>附件</h3>
        <span>${attachments.length} 个</span>
      </div>
      ${attachments.map((file) => `
        <a class="attachment" href="${makeDownloadUrl(file.url || file.id)}" download="${escapeHtml(file.name)}" aria-label="下载附件 ${escapeHtml(file.name)}">
          <span class="attachment-icon">↓</span>
          <span class="attachment-name">${escapeHtml(file.name)}</span>
        </a>
      `).join("")}
    </section>` : ""}
  `;
  const head = document.querySelector("#mailDetail > .mail-detail-head");
  const button = head.querySelector(".qq-send");
  const result = head.querySelector(".qq-result");
  const id = String(mail.mailId || mail.id);
  const page = state.mailPageNo || 1;
  button.onclick = async () => {
    if (button.disabled || !confirm("将《"+mail.subject+"》的正文和全部可读取附件发送到后台配置的 QQ 邮箱？")) return;
    button.disabled = true;
    button.textContent = "发送中…";
    result.textContent = "正在读取正文和附件，请稍候";
    try {
      const response = await fetch("/__send-qq",{
        method:"POST",credentials:"same-origin",redirect:"error",
        headers:{"Content-Type":"application/json","Emp-Info":makeEmpInfo()},
        body:JSON.stringify({id,page,token:state.token,orgId:getCurrentDeptId(),
          count:attachments.length,expected:hasAttachmentHint})
      });
      const data = await response.json();
      result.textContent = data.message;
      result.classList.toggle("failed",!response.ok);
    } catch {
      result.textContent = "未收到发送结果，请先查看 QQ 收件箱";
      result.classList.add("failed");
    } finally {
      button.disabled = false;
      button.textContent = "发送到 QQ 邮箱";
    }
  };
}

function sanitizeHtml(html, basePath = state.mailDetailPath || state.mailListPath || APK_CONFIG.homePath) {
  const doc = new DOMParser().parseFromString(String(html), "text/html");
  doc.querySelectorAll("script,style,iframe,object,embed").forEach((node) => node.remove());
  doc.querySelectorAll("a[onclick]").forEach((node) => {
    const onclick = node.getAttribute("onclick") || "";
    const args = extractDownFileArgs(onclick)[0];
    if (!args) return;
    const fileName = args[0] || "";
    const displayName = args[1] || fileName;
    const path = args[4] || "innerMailbox";
    if (!fileName) return;
    node.setAttribute("href", makeDownloadUrl(`__openfile__${encodeURIComponent(fileName)}|${encodeURIComponent(displayName)}|${encodeURIComponent(path)}`));
    node.removeAttribute("onclick");
  });
  doc.querySelectorAll("*").forEach((node) => [...node.attributes].forEach((attr) => {
    if (/^on/i.test(attr.name)) node.removeAttribute(attr.name);
  }));
  doc.querySelectorAll("a[href]").forEach((node) => {
    const href = node.getAttribute("href");
    if (/^javascript:/i.test(href || "")) {
      node.removeAttribute("href");
      return;
    }
    node.setAttribute("href", makeDownloadUrl(href, basePath));
    node.setAttribute("target", "_blank");
    node.setAttribute("rel", "noreferrer");
  });
  doc.querySelectorAll("img[src]").forEach((node) => {
    const src = node.getAttribute("src");
    node.setAttribute("src", makeDownloadUrl(src, basePath));
  });
  return doc.body.innerHTML;
}

function makeDownloadUrl(url, basePath = state.mailDetailPath || state.mailListPath || APK_CONFIG.homePath) {
  if (!url) return "#";
  if (String(url).startsWith("__openfile__")) {
    const [fileName, name, path] = String(url).slice("__openfile__".length).split("|").map((item) => decodeURIComponent(item || ""));
    const query = buildOaRuntimeSearchParams({ fileName, name, path }).toString();
    return `/__proxy/open-file?${query}`;
  }
  let resolved = resolveRelativePath(url, basePath);
  if (guessRequestKind(resolved, "portal") === "portal") resolved = appendOaRuntimeParams(resolved);
  return makeUrl(resolved, guessRequestKind(resolved, "portal"));
}

async function downloadAttachment(link) {
  const name = link.querySelector(".attachment-name")?.textContent?.trim() || link.getAttribute("download") || "附件";
  const url = link.href;
  showToast(`开始下载：${name}`);
  try {
    const res = await fetch(url, { credentials: "include" });
    const contentType = res.headers.get("content-type") || "";
    const textLikeError = !res.ok || /text\/html|application\/json|text\/plain/i.test(contentType);
    if (textLikeError) {
      const text = await res.text();
      const data = parseMaybeJson(text);
      const message = data?.error || stripTags(text).slice(0, 120) || `HTTP ${res.status}`;
      throw new Error(message);
    }
    const blob = await res.blob();
    if(!blob.size)throw Error("附件为空，下载已取消");
    const objectUrl = URL.createObjectURL(blob);
    const download = document.createElement("a");
    download.href = objectUrl;
    download.download = name;
    document.body.appendChild(download);
    download.click();
    download.remove();
    URL.revokeObjectURL(objectUrl);
  } catch (error) {
    showToast(`附件下载失败：${error.message}`);
  }
}

function stripTags(value) {
  return String(value || "")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function updateSummary() {
  const total = state.mailTotal || state.mails.length;
  const attachCount = state.mails.reduce((sum, mail) => sum + (mail.attachments?.length || (mail.attachmentHint ? 1 : 0)), 0);
  document.querySelector("#summaryTotal").textContent = total || "--";
  document.querySelector("#summaryAttach").textContent = attachCount || "--";
  document.querySelector("#summarySource").textContent = state.mailListPath ? (guessRequestKind(state.mailListPath, "api") === "portal" ? "门户" : "接口") : "--";
  renderPager();
}

function renderPager() {
  const totalText = state.mailTotal ? ` / 共 ${state.mailTotal} 条` : "";
  const loading = Boolean(state.mailLoading);
  document.querySelector("#mailPageLabel").textContent = `第 ${state.mailPageNo || 1} 页${totalText}${loading ? " · 正在加载" : ""}`;
  document.querySelector("#prevMailPage").disabled = loading || (state.mailPageNo || 1) <= 1;
  const noNextByTotal = state.mailTotal ? state.mailPageNo * state.mailPageSize >= state.mailTotal : false;
  document.querySelector("#nextMailPage").disabled = loading || state.mails.length === 0 || (!state.mailHasNext && noNextByTotal);
  const loadButton = document.querySelector("#loadMailButton");
  if (loadButton) loadButton.disabled = loading;
}

document.querySelectorAll(".tab, .nav-item").forEach((tab) => tab.addEventListener("click", () => selectTab(tab.dataset.target)));
document.querySelector("#refreshButton")?.addEventListener("click", () => {
  selectTab("mail");
  loadMailList(state.mailPageNo || 1);
});
document.querySelector("#mailSearch").addEventListener("input", (event) => renderMailList(event.target.value));
document.querySelector("#loadMailButton").addEventListener("click", () => loadMailList(state.mailPageNo || 1));
document.querySelector("#prevMailPage").addEventListener("click", () => loadMailList((state.mailPageNo || 1) - 1));
document.querySelector("#nextMailPage").addEventListener("click", () => loadMailList((state.mailPageNo || 1) + 1));
document.querySelector("#mailList").addEventListener("click", (event) => {
  const id = event.target.closest("[data-mail-id]")?.dataset.mailId;
  if (id) openMail(id);
});
document.querySelector("#mailList").addEventListener("keydown", (event) => {
  if (event.key !== "Enter" && event.key !== " ") return;
  const id = event.target.closest("[data-mail-id]")?.dataset.mailId;
  if (!id) return;
  event.preventDefault();
  openMail(id);
});
document.querySelector("#mailDetail").addEventListener("click", (event) => {
  const attachment = event.target.closest(".attachment");
  if (attachment) {
    event.preventDefault();
    downloadAttachment(attachment);
    return;
  }
  if (!event.target.closest("[data-detail-back]")) return;
  document.querySelector(".page[data-page='mail']")?.classList.remove("detail-open");
});

document.querySelector("#apiForm").addEventListener("submit", (event) => {
  event.preventDefault();
  saveSettings();
  document.querySelector("#probeOutput").textContent = "配置已保存。回到“邮件”Tab 点击获取。";
});

document.querySelector("#loginForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  try {
    await login(form.elements.username.value.trim(), form.elements.password.value, form.elements.rememberLogin.checked);
  } catch (error) {
    setLoginBusy(false);
    document.querySelector("#loginOutput").textContent = error.message;
  }
});

document.querySelector("#logoutButton").addEventListener("click", async () => {
  const output = document.querySelector("#loginOutput");
  document.querySelector("#userCard")?.classList.add("busy");
  output.textContent = "正在退出登录...\n";
  try {
    const response = await logout();
    output.textContent += response
      ? `\n${formatStep("退出登录", response)}\n已清理本地会话。`
      : "当前没有登录态，已清理本地会话。";
    showToast("已退出登录");
  } catch (error) {
    clearLocalSession();
    output.textContent += `\n退出接口调用异常：${error.message}\n已清理本地会话。`;
    showToast("已退出登录");
  } finally {
    document.querySelector("#userCard")?.classList.remove("busy");
  }
});

loadSettings();
loadRememberedLogin();

    
