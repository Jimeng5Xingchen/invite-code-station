import {
  getStore,
  SCOPE,
  getEmailSettings,
  enqueueEmail,
  getUserPref,
  saveUserPref,
  listUserPrefs,
  sqlExec,
  sqlQuery
} from "./notify.js";
const TAB_STORAGE_KEY = "invite_station_tab";
const VALID_TABS = ["library", "publish", "activity", "profile"];
function restoreTab() {
  try {
    const t = window.localStorage.getItem(TAB_STORAGE_KEY);
    if (isGuestSession() && GUEST_TABS.indexOf(t) >= 0) return "library";
    return VALID_TABS.indexOf(t) >= 0 ? t : "library";
  } catch (e) {
    return "library";
  }
}
function persistTab(tab) {
  try {
    if (VALID_TABS.indexOf(tab) >= 0) {
      window.localStorage.setItem(TAB_STORAGE_KEY, tab);
    }
  } catch (e) {
  }
}
const SESSION_KEY = "invite_station_session_v1";
const GUEST_TABS = ["publish", "profile"];
const GUEST_USER = {
  id: "guest",
  username: "guest",
  nickname: "\u6E38\u5BA2",
  avatar: "",
  gender: "unset",
  bio: "",
  createdAt: 0
};
function isGuestSession() {
  try {
    const s = JSON.parse(window.localStorage.getItem(SESSION_KEY) || "null");
    return !!(s && s.id === "guest");
  } catch (e) {
    return false;
  }
}
function enterGuest() {
  try {
    window.localStorage.setItem(SESSION_KEY, JSON.stringify(GUEST_USER));
  } catch (e) {
  }
}
function exitGuest() {
  try {
    window.localStorage.removeItem(SESSION_KEY);
  } catch (e) {
  }
}
function isGuestBlockedTab(key) {
  return GUEST_TABS.indexOf(key) >= 0;
}
const OVERLAY_KEY = "invite_station_overlay";
function restoreOverlay(key) {
  try {
    return window.localStorage.getItem(OVERLAY_KEY) === key;
  } catch (e) {
    return false;
  }
}
function persistOverlay(key) {
  try {
    window.localStorage.setItem(OVERLAY_KEY, key);
  } catch (e) {
  }
}
function clearOverlay() {
  try {
    window.localStorage.removeItem(OVERLAY_KEY);
  } catch (e) {
  }
}
function restoreLegalPage() {
  try {
    const v = window.localStorage.getItem(OVERLAY_KEY) || "";
    if (v.indexOf("legal:") === 0) return v.slice(6);
  } catch (e) {
  }
  return null;
}
let rawJsx = null;
let Fragment = null;
let React = null;
let UI = null;
let API = null;
let FMT = null;
let useToast = null;
function h(type, props) {
  const children = Array.prototype.slice.call(arguments, 2);
  const next = props ? Object.assign({}, props) : {};
  if (children.length) {
    next.children = children.length === 1 ? children[0] : children;
  }
  return rawJsx(type, next);
}
const AGREEMENT_META = {
  privacy: {
    key: "privacy",
    label: "\u9690\u79C1\u534F\u8BAE",
    desc: "\u6211\u4EEC\u5982\u4F55\u6536\u96C6\u4E0E\u4F7F\u7528\u4F60\u7684\u4FE1\u606F",
    template: [
      "\u4E00\u3001\u6211\u4EEC\u6536\u96C6\u7684\u4FE1\u606F",
      "\u5F53\u4F60\u6CE8\u518C\u8D26\u53F7\u65F6\uFF0C\u6211\u4EEC\u4F1A\u4FDD\u5B58\u4F60\u7684\u7528\u6237\u540D\u3001\u90AE\u7BB1\u4E0E\u6CE8\u518C\u65F6\u95F4\uFF1B\u4F60\u53D1\u5E03\u7684\u9080\u8BF7\u7801\u4F1A\u5173\u8054\u5230\u8BE5\u8D26\u53F7\u3002",
      "",
      "\u4E8C\u3001\u4FE1\u606F\u7684\u7528\u9014",
      "\u4E0A\u8FF0\u4FE1\u606F\u4EC5\u7528\u4E8E\u8D26\u53F7\u767B\u5F55\u3001\u9080\u8BF7\u7801\u5F52\u5C5E\u5224\u5B9A\u4E0E\u7AD9\u5185\u901A\u77E5\uFF0C\u4E0D\u4F1A\u51FA\u552E\uFF0C\u4E5F\u4E0D\u4F1A\u5206\u4EAB\u7ED9\u7B2C\u4E09\u65B9\u3002",
      "",
      "\u4E09\u3001\u4F60\u7684\u63A7\u5236\u6743",
      "\u4F60\u53EF\u4EE5\u5728\u300C\u7528\u6237\u8BBE\u7F6E\u300D\u4E2D\u4FEE\u6539\u6635\u79F0\u4E0E\u7B80\u4ECB\uFF0C\u4E5F\u53EF\u4EE5\u6CE8\u9500\u8D26\u53F7\uFF1B\u90AE\u4EF6\u901A\u77E5\u8BA2\u9605\u53EF\u968F\u65F6\u5173\u95ED\u3002",
      "",
      "\u56DB\u3001\u8054\u7CFB\u65B9\u5F0F",
      "\u5982\u5BF9\u9690\u79C1\u5904\u7406\u6709\u7591\u95EE\uFF0C\u8BF7\u901A\u8FC7\u7AD9\u70B9\u8054\u7CFB\u65B9\u5F0F\u4E0E\u6211\u4EEC\u8054\u7CFB\u3002"
    ].join("\n")
  },
  usage: {
    key: "usage",
    label: "\u4F7F\u7528\u987B\u77E5",
    desc: "\u53D1\u5E03\u4E0E\u4F7F\u7528\u9080\u8BF7\u7801\u7684\u6CE8\u610F\u4E8B\u9879",
    template: [
      "\u4E00\u3001\u53D1\u5E03\u987B\u77E5",
      "\u8BF7\u52FF\u53D1\u5E03\u8FDD\u6CD5\u8FDD\u89C4\u3001\u6B3A\u8BC8\u3001\u4FB5\u6743\u6216\u542B\u6709\u5BB3\u4FE1\u606F\u7684\u9080\u8BF7\u7801\u4E0E\u94FE\u63A5\u3002",
      "",
      "\u4E8C\u3001\u4F7F\u7528\u987B\u77E5",
      "\u9080\u8BF7\u7801\u7684\u6709\u6548\u671F\u3001\u9650\u7528\u6B21\u6570\u4EE5\u5361\u7247\u4E0A\u6807\u6CE8\u4E3A\u51C6\uFF1B\u8FC7\u671F\u6216\u8FBE\u5230\u4E0A\u9650\u540E\u4E0D\u518D\u5C55\u793A\u4E0E\u590D\u5236\u3002",
      "",
      "\u4E09\u3001\u8D26\u53F7\u5B89\u5168",
      "\u8BF7\u59A5\u5584\u4FDD\u7BA1\u8D26\u53F7\u4E0E\u5BC6\u7801\uFF1B\u4E0D\u8981\u5728\u516C\u5171\u8BBE\u5907\u4E0A\u767B\u5F55\u540E\u5FD8\u8BB0\u9000\u51FA\u3002",
      "",
      "\u56DB\u3001\u8FDD\u89C4\u5904\u7406",
      "\u8FDD\u53CD\u53D1\u5E03\u987B\u77E5\u7684\u53D1\u5E03\u5185\u5BB9\u4F1A\u88AB\u79FB\u9664\uFF0C\u76F8\u5173\u8D26\u53F7\u53EF\u80FD\u88AB\u5C01\u7981\u3002"
    ].join("\n")
  },
  terms: {
    key: "terms",
    label: "\u670D\u52A1\u6761\u6B3E",
    desc: "\u4F7F\u7528\u672C\u7AD9\u670D\u52A1\u9700\u9075\u5B88\u7684\u6761\u6B3E",
    template: [
      "\u4E00\u3001\u670D\u52A1\u8BF4\u660E",
      "\u672C\u7AD9\u63D0\u4F9B\u9080\u8BF7\u7801\u7684\u53D1\u5E03\u3001\u5C55\u793A\u4E0E\u590D\u5236\u529F\u80FD\uFF0C\u4E0D\u4EE3\u53D1\u4EFB\u4F55\u5956\u52B1\u3002",
      "",
      "\u4E8C\u3001\u7528\u6237\u8D23\u4EFB",
      "\u7528\u6237\u5BF9\u81EA\u8EAB\u53D1\u5E03\u7684\u5185\u5BB9\u8D1F\u8D23\uFF0C\u5E76\u540C\u610F\u672C\u7AD9\u4F9D\u636E\u9690\u79C1\u534F\u8BAE\u5904\u7406\u5176\u8D26\u53F7\u4FE1\u606F\u3002",
      "",
      "\u4E09\u3001\u534F\u8BAE\u53D8\u66F4",
      "\u672C\u6761\u6B3E\u53EF\u80FD\u968F\u529F\u80FD\u8C03\u6574\u800C\u66F4\u65B0\uFF0C\u66F4\u65B0\u540E\u7684\u7248\u672C\u4E0E\u751F\u6548\u65F6\u95F4\u4F1A\u5728\u672C\u9875\u6807\u6CE8\u3002",
      "",
      "\u56DB\u3001\u7EC8\u6B62\u670D\u52A1",
      "\u8FDD\u53CD\u4F7F\u7528\u987B\u77E5\u7684\u8D26\u53F7\u5C06\u88AB\u9650\u5236\u4F7F\u7528\u6216\u5C01\u7981\u3002"
    ].join("\n")
  }
};
const AGREEMENT_KEYS = ["privacy", "usage", "terms"];
const DEFAULT_SITE = {
  siteName: "\u9080\u8BF7\u7801\u5206\u4EAB\u7AD9",
  siteLogo: "",
  siteIntro: "\u53D1\u5E03\u4F60\u624B\u4E2D\u7684\u9080\u8BF7\u7801\uFF0C\u4E5F\u8BA9\u522B\u4EBA\u5206\u4EAB\u7ED9\u4F60\u3002",
  showSiteBar: true,
  showIntroOnLogin: true,
  emailWhitelist: [],
  emailWhitelistOnly: false,
  aboutEnabled: true,
  aboutContent: "",
  aboutContact: "",
  // 关于本站：项目地址（站点访问地址）与友链地址列表
  aboutUrl: "",
  aboutLinks: [],
  // 演示模式：开启才展示内置的示例数据，默认关闭
  demoMode: false,
  // 验证码登录/注册：开启(且邮件通道可用)时在登录/注册页展示验证码入口
  otpLoginEnabled: true,
  agreements: {},
  initialized: false,
  updatedAt: 0
};
function defaultAgreement(key) {
  const meta = AGREEMENT_META[key];
  return {
    enabled: true,
    content: meta ? meta.template : "",
    version: "1.0",
    updatedAt: 0,
    history: []
  };
}
function normalizeSite(doc) {
  const base = { ...DEFAULT_SITE, ...doc || {} };
  const saved = doc && doc.agreements || {};
  const agreements = {};
  for (const key of AGREEMENT_KEYS) {
    const item = saved[key] || {};
    agreements[key] = {
      ...defaultAgreement(key),
      ...item,
      history: Array.isArray(item.history) ? item.history.slice(-10) : []
    };
  }
  base.agreements = agreements;
  return base;
}
const DEMO_RECORD_IDS = [
  "u-admin",
  "u-lin",
  "u-qi",
  "c-1",
  "c-2",
  "i-1",
  "i-2",
  "i-3",
  "i-4",
  "i-5",
  "a-1",
  "ac-1",
  "ac-2",
  "nt-1",
  "nt-2"
];
const DEMO_ID_SET = new Set(DEMO_RECORD_IDS);
const DEMO_USER_IDS = DEMO_RECORD_IDS.filter((id) => id.indexOf("u-") === 0);
function isDemoRecord(id) {
  const key = String(id || "");
  if (DEMO_ID_SET.has(key)) return true;
  const prefix = "ntf-expiry-";
  if (key.indexOf(prefix) === 0) return DEMO_ID_SET.has(key.slice(prefix.length));
  return false;
}
async function filterDemoRows(rows) {
  if (!Array.isArray(rows)) return rows;
  const s = await loadSiteSettings();
  if (s.demoMode) return rows;
  return rows.filter((row) => !isDemoRecord(row && row.id));
}
async function demoSqlFilter() {
  const s = await loadSiteSettings();
  const on = !!s.demoMode;
  return { on, binds: on ? [] : DEMO_RECORD_IDS.slice() };
}
let siteCache = null;
let siteCacheStamp = 0;
const siteListeners = [];
function notifySite(value) {
  siteCache = value;
  siteCacheStamp = Date.now();
  siteListeners.slice().forEach((fn) => fn(value));
}
async function loadSiteSettings(force) {
  if (!force && siteCache && Date.now() - siteCacheStamp < 2e3) return siteCache;
  const value = await getSiteSettings();
  notifySite(value);
  return value;
}
function fmtDate(ts) {
  if (!ts) return "";
  const d = new Date(ts);
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
function withAgreementUpdates(current, origin) {
  const next = { ...current, agreements: { ...current.agreements || {} } };
  for (const key of AGREEMENT_KEYS) {
    const item = current.agreements[key] || defaultAgreement(key);
    const old = origin && origin.agreements && origin.agreements[key] || {};
    const changed = String(item.content || "") !== String(old.content || "");
    const version = String(item.version || "").trim() || old.version || "1.0";
    const history = Array.isArray(old.history) ? old.history.slice() : [];
    if (changed) {
      history.push({ version, updatedAt: now() });
    }
    next.agreements[key] = {
      ...item,
      version,
      updatedAt: changed ? now() : old.updatedAt || 0,
      history: history.slice(-10)
    };
  }
  return next;
}
const OTP_TTL = 5 * 60 * 1e3;
const OTP_MAX_ATTEMPTS = 5;
const OTP_PURPOSES = {
  login: "\u767B\u5F55\u9A8C\u8BC1\u7801",
  register: "\u6CE8\u518C\u9A8C\u8BC1\u7801",
  reset: "\u5BC6\u7801\u91CD\u7F6E\u9A8C\u8BC1\u7801"
};
const now = () => Date.now();
function uid(prefix) {
  const rand = typeof crypto !== "undefined" && typeof crypto.randomUUID === "function" ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix || "sf"}-${rand}`;
}
function safeParse(text) {
  try {
    return typeof text === "string" ? JSON.parse(text) : text;
  } catch (e) {
    return null;
  }
}
function randomCode() {
  const n = Math.floor(Math.random() * 1e6);
  return String(n).padStart(6, "0");
}
function isEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value || "").trim());
}
async function getSiteSettings() {
  const store = await getStore();
  try {
    const doc = await store.get(SCOPE.SETTINGS, "site");
    return normalizeSite(doc);
  } catch (e) {
    return normalizeSite(null);
  }
}
async function saveSiteSettings(patch) {
  const store = await getStore();
  const current = await getSiteSettings();
  const next = { ...current, ...patch, updatedAt: now() };
  delete next.id;
  await store.put(SCOPE.SETTINGS, "site", next);
  notifySite(normalizeSite(next));
  return next;
}
async function isSiteInitialized() {
  const store = await getStore();
  try {
    const doc = await store.get(SCOPE.SETTINGS, "site");
    return !!(doc && doc.initialized);
  } catch (e) {
    return false;
  }
}
async function isMailReady() {
  const settings = await getEmailSettings();
  return !!(settings.enabled && settings.channel && settings.channel !== "queue");
}
function otpId(purpose, email) {
  return `${purpose}:${String(email || "").trim().toLowerCase()}`;
}
async function putOtp(purpose, email, code) {
  const store = await getStore();
  await store.put(SCOPE.SETTINGS, otpId(purpose, email), {
    purpose,
    email: String(email || "").trim().toLowerCase(),
    code,
    attempts: 0,
    expiresAt: now() + OTP_TTL,
    createdAt: now()
  });
}
async function readOtp(purpose, email) {
  const store = await getStore();
  try {
    return await store.get(SCOPE.SETTINGS, otpId(purpose, email));
  } catch (e) {
    return null;
  }
}
async function dropOtp(purpose, email) {
  const store = await getStore();
  try {
    await store.remove(SCOPE.SETTINGS, otpId(purpose, email));
  } catch (e) {
  }
}
async function sendOtp(purpose, email) {
  const target = String(email || "").trim();
  if (!isEmail(target)) return { ok: false, message: "\u8BF7\u8F93\u5165\u6B63\u786E\u7684\u90AE\u7BB1\u5730\u5740" };
  if (!await isMailReady()) {
    return { ok: false, message: "\u90AE\u4EF6\u901A\u9053\u672A\u542F\u7528\uFF0C\u6682\u4E0D\u652F\u6301\u9A8C\u8BC1\u7801\u529F\u80FD" };
  }
  const code = randomCode();
  await putOtp(purpose, target, code);
  const label = OTP_PURPOSES[purpose] || "\u9A8C\u8BC1\u7801";
  const site = await getSiteSettings();
  await enqueueEmail({
    recipient: target,
    subject: `\u3010${site.siteName || "\u9080\u8BF7\u7801\u5206\u4EAB\u7AD9"}\u3011${label}`,
    body: [
      `\u4F60\u7684${label}\u662F\uFF1A${code}`,
      "",
      "\u9A8C\u8BC1\u7801 5 \u5206\u949F\u5185\u6709\u6548\uFF0C\u4EC5\u53EF\u4F7F\u7528\u4E00\u6B21\u3002",
      "\u5982\u679C\u8FD9\u4E0D\u662F\u4F60\u672C\u4EBA\u7684\u64CD\u4F5C\uFF0C\u8BF7\u5FFD\u7565\u672C\u90AE\u4EF6\u3002"
    ].join("\n"),
    type: "announcement"
  });
  return { ok: true, message: `\u9A8C\u8BC1\u7801\u5DF2\u53D1\u9001\u81F3 ${target}` };
}
async function verifyOtp(purpose, email, code, options) {
  const record = await readOtp(purpose, email);
  if (!record) return { ok: false, message: "\u8BF7\u5148\u83B7\u53D6\u9A8C\u8BC1\u7801" };
  if (!record.expiresAt || record.expiresAt < now()) {
    await dropOtp(purpose, email);
    return { ok: false, message: "\u9A8C\u8BC1\u7801\u5DF2\u8FC7\u671F\uFF0C\u8BF7\u91CD\u65B0\u83B7\u53D6" };
  }
  if ((record.attempts || 0) >= OTP_MAX_ATTEMPTS) {
    await dropOtp(purpose, email);
    return { ok: false, message: "\u5C1D\u8BD5\u6B21\u6570\u8FC7\u591A\uFF0C\u8BF7\u91CD\u65B0\u83B7\u53D6\u9A8C\u8BC1\u7801" };
  }
  if (String(record.code) !== String(code || "").trim()) {
    await putOtpWithAttempts(purpose, email, record);
    return { ok: false, message: "\u9A8C\u8BC1\u7801\u4E0D\u6B63\u786E" };
  }
  if (!options || options.consume !== false) {
    await dropOtp(purpose, email);
  }
  return { ok: true };
}
async function consumeOtp(purpose, email) {
  await dropOtp(purpose, email);
  return true;
}
async function putOtpWithAttempts(purpose, email, record) {
  const store = await getStore();
  await store.put(SCOPE.SETTINGS, otpId(purpose, email), {
    ...record,
    attempts: (record.attempts || 0) + 1
  });
}
async function findPrefByEmail(email) {
  const target = String(email || "").trim().toLowerCase();
  if (!target) return null;
  const store = await getStore();
  let prefs = [];
  try {
    prefs = await store.list(SCOPE.PREF);
  } catch (e) {
    return null;
  }
  return prefs.find(
    (p) => p && p.email && String(p.email).trim().toLowerCase() === target
  ) || null;
}
async function findUserByEmail(email) {
  const pref = await findPrefByEmail(email);
  if (!pref) return null;
  return API.getUserById ? await API.getUserById(pref.id) : null;
}
async function loginByIdentifier(identifier, password) {
  const key = String(identifier || "").trim();
  if (!key) return { ok: false, message: "\u8BF7\u8F93\u5165\u7528\u6237\u540D\u6216\u90AE\u7BB1" };
  if (!password) return { ok: false, message: "\u8BF7\u8F93\u5165\u5BC6\u7801" };
  const hashed = await API.hashPassword(password);
  const cols = "id, username, nickname, avatar, gender, bio, created_at AS createdAt";
  let row = null;
  const byName = await sqlQuery(
    `SELECT ${cols} FROM users WHERE username = ? LIMIT 1`,
    [key]
  );
  if (byName && byName.data && byName.data.length) row = byName.data[0];
  if (!row && key.indexOf("@") >= 0) {
    const pref = await findPrefByEmail(key);
    if (pref) {
      const byId = await sqlQuery(
        `SELECT ${cols} FROM users WHERE id = ? LIMIT 1`,
        [pref.id]
      );
      if (byId && byId.data && byId.data.length) row = byId.data[0];
    }
  }
  if (!row) return { ok: false, message: "\u7528\u6237\u540D\u6216\u90AE\u7BB1\u4E0D\u6B63\u786E" };
  const ban = await getUserPref(row.id);
  if (ban && ban.banned) {
    return {
      ok: false,
      message: ban.banReason ? `\u8D26\u53F7\u5DF2\u88AB\u5C01\u7981\uFF1A${ban.banReason}` : "\u8D26\u53F7\u5DF2\u88AB\u5C01\u7981"
    };
  }
  const pwd = await sqlQuery(
    "SELECT password FROM users WHERE id = ? LIMIT 1",
    [row.id]
  );
  if (!pwd || !pwd.data || !pwd.data.length || pwd.data[0].password !== hashed) {
    return { ok: false, message: "\u7528\u6237\u540D\u6216\u5BC6\u7801\u4E0D\u6B63\u786E" };
  }
  const user = {
    id: String(row.id),
    username: String(row.username || ""),
    nickname: String(row.nickname || ""),
    avatar: String(row.avatar || ""),
    gender: String(row.gender || "unset"),
    bio: String(row.bio || ""),
    createdAt: Number(row.createdAt) || 0
  };
  API.setSession(user);
  return { ok: true, user };
}
async function registerAccount(payload) {
  const username = String(payload.username || "").trim();
  const password = String(payload.password || "");
  const nickname = String(payload.nickname || "").trim();
  const email = String(payload.email || "").trim();
  if (username.length < 3) return { ok: false, message: "\u7528\u6237\u540D\u81F3\u5C11 3 \u4F4D" };
  if (password.length < 6) return { ok: false, message: "\u5BC6\u7801\u81F3\u5C11 6 \u4F4D" };
  if (email && !isEmail(email)) return { ok: false, message: "\u8BF7\u8F93\u5165\u6B63\u786E\u7684\u90AE\u7BB1\u5730\u5740" };
  if (email) {
    const used = await findPrefByEmail(email);
    if (used) return { ok: false, message: "\u8BE5\u90AE\u7BB1\u5DF2\u88AB\u4F7F\u7528" };
  }
  const gate = await checkEmailWhitelist(email);
  if (!gate.ok) return gate;
  const res = await API.register(username, password, nickname);
  if (!res || !res.ok) return res || { ok: false, message: "\u6CE8\u518C\u5931\u8D25" };
  if (email) {
    await saveUserPref(res.user.id, { email });
    res.user.email = email;
  }
  return res;
}
async function loginByEmailCode(email, code) {
  const check = await verifyOtp("login", email, code);
  if (!check.ok) return check;
  const user = await findUserByEmail(email);
  if (!user) return { ok: false, message: "\u8BE5\u90AE\u7BB1\u672A\u7ED1\u5B9A\u8D26\u53F7" };
  const ban = await getUserPref(user.id);
  if (ban && ban.banned) {
    return {
      ok: false,
      message: ban.banReason ? `\u8D26\u53F7\u5DF2\u88AB\u5C01\u7981\uFF1A${ban.banReason}` : "\u8D26\u53F7\u5DF2\u88AB\u5C01\u7981"
    };
  }
  API.setSession(user);
  return { ok: true, user };
}
async function registerByEmailCode(payload) {
  const email = String(payload.email || "").trim();
  const check = await verifyOtp("register", email, payload.code);
  if (!check.ok) return check;
  const username = String(payload.username || "").trim();
  const password = String(payload.password || "");
  if (!username) return { ok: false, message: "\u8BF7\u8F93\u5165\u7528\u6237\u540D" };
  if (!password || password.length < 6) return { ok: false, message: "\u5BC6\u7801\u81F3\u5C11 6 \u4F4D" };
  const res = await API.register(username, password, String(payload.nickname || "").trim());
  if (!res.ok) return res;
  await saveUserPref(res.user.id, { email });
  API.setSession(res.user);
  return { ok: true, user: res.user };
}
async function requestPasswordReset(email) {
  const target = String(email || "").trim();
  if (!isEmail(target)) return { ok: false, message: "\u8BF7\u8F93\u5165\u6B63\u786E\u7684\u90AE\u7BB1\u5730\u5740" };
  if (!await isMailReady()) {
    return { ok: false, message: "\u90AE\u4EF6\u901A\u9053\u672A\u542F\u7528\uFF0C\u6682\u4E0D\u652F\u6301\u81EA\u52A9\u627E\u56DE\u5BC6\u7801" };
  }
  const user = await findUserByEmail(target);
  if (!user) return { ok: false, message: "\u8BE5\u90AE\u7BB1\u672A\u7ED1\u5B9A\u8D26\u53F7" };
  return sendOtp("reset", target);
}
async function completePasswordReset(email, code, newPassword) {
  const check = await verifyOtp("reset", email, code);
  if (!check.ok) return check;
  if (!newPassword || newPassword.length < 6) {
    return { ok: false, message: "\u65B0\u5BC6\u7801\u81F3\u5C11 6 \u4F4D" };
  }
  const user = await findUserByEmail(email);
  if (!user) return { ok: false, message: "\u8BE5\u90AE\u7BB1\u672A\u7ED1\u5B9A\u8D26\u53F7" };
  const hashed = await API.hashPassword(newPassword);
  const res = await setPassword(user.id, hashed);
  return res && res.ok ? { ok: true } : { ok: false, message: "\u5BC6\u7801\u91CD\u7F6E\u5931\u8D25\uFF0C\u8BF7\u7A0D\u540E\u91CD\u8BD5" };
}
async function setPassword(userId, hashed) {
  const res = await sqlExec(
    "UPDATE users SET password = ? WHERE id = ?",
    [hashed, userId],
    5e3
  );
  return res.ok ? { ok: true } : { ok: false, message: res.message || "\u5BC6\u7801\u66F4\u65B0\u5931\u8D25" };
}
async function verifyPassword(userId, plain) {
  const res = await sqlQuery(
    "SELECT password FROM users WHERE id = ? LIMIT 1",
    [userId],
    5e3
  );
  if (!res.ok || !res.data || !res.data.length) {
    return { ok: false, message: "\u8D26\u53F7\u4E0D\u5B58\u5728" };
  }
  const stored = res.data[0].password;
  const hashed = await API.hashPassword(plain);
  return stored === hashed ? { ok: true } : { ok: false, message: "\u539F\u5BC6\u7801\u4E0D\u6B63\u786E" };
}
async function changePassword(userId, oldPassword, newPassword) {
  if (!newPassword || newPassword.length < 6) {
    return { ok: false, message: "\u65B0\u5BC6\u7801\u81F3\u5C11 6 \u4F4D" };
  }
  if (oldPassword === newPassword) {
    return { ok: false, message: "\u65B0\u5BC6\u7801\u4E0D\u80FD\u4E0E\u539F\u5BC6\u7801\u76F8\u540C" };
  }
  const res = await verifyPassword(userId, oldPassword);
  if (!res.ok) return res;
  const hashed = await API.hashPassword(newPassword);
  const upd = await setPassword(userId, hashed);
  return upd && upd.ok ? { ok: true } : { ok: false, message: "\u5BC6\u7801\u4FEE\u6539\u5931\u8D25\uFF0C\u8BF7\u7A0D\u540E\u91CD\u8BD5" };
}
function Switch({ label, hint, checked, onChange, testId }) {
  return /* @__PURE__ */ h("div", { className: "flex items-center justify-between gap-3 rounded-2xl border border-neutral-100 bg-white px-3.5 py-3" }, /* @__PURE__ */ h("div", { className: "min-w-0 flex-1" }, /* @__PURE__ */ h("p", { className: "text-[14px] font-medium text-neutral-900" }, label), hint ? /* @__PURE__ */ h("p", { className: "mt-1 text-[12px] text-neutral-400" }, hint) : null), /* @__PURE__ */ h(
    "button",
    {
      type: "button",
      role: "switch",
      "aria-checked": checked ? "true" : "false",
      "data-testid": testId,
      onClick: () => onChange(!checked),
      className: `nf-switch ${checked ? "nf-switch-on" : ""}`
    },
    /* @__PURE__ */ h("span", { className: "nf-switch-knob" })
  ));
}
function EmptyState({ text }) {
  return /* @__PURE__ */ h("div", { className: "rounded-2xl border border-dashed border-neutral-200 py-8 text-center text-[13px] text-neutral-400" }, text);
}
function ImagePicker({ label, value, onChange, testId, ratio }) {
  const toastCtx = useToast();
  const toast = toastCtx.show;
  const [busy, setBusy] = React.useState(false);
  const pick = async () => {
    setBusy(true);
    try {
      const picked = await API.chooseImage({
        count: 1,
        sourceType: ["album", "camera"],
        sizeType: ["original"]
      });
      const file = picked && picked.tempFiles && picked.tempFiles[0] || picked && picked.files && picked.files[0] || null;
      const filePath = file && (file.path || file.filePath || file.url) || picked && picked.tempFilePaths && picked.tempFilePaths[0] || (typeof picked === "string" ? picked : "") || "";
      if (!filePath) {
        setBusy(false);
        return;
      }
      const size = file && Number(file.size);
      if (size && size > 2 * 1024 * 1024) {
        setBusy(false);
        if (toast) toast("\u56FE\u7247\u8F83\u5927\uFF0C\u8BF7\u9009\u62E9 2MB \u4EE5\u5185\u7684\u56FE\u7247");
        return;
      }
      if (/^(data:|https?:|blob:)/i.test(filePath)) {
        onChange(filePath);
        if (toast) toast("\u56FE\u7247\u5DF2\u9009\u62E9\uFF0C\u8BB0\u5F97\u4FDD\u5B58");
        setBusy(false);
        return;
      }
      const res = await API.uploadImage({ filePath, compress: "auto" });
      const url = res && typeof res === "string" && res || res && (res.url || res.link || res.path) || res && res.data && (res.data.url || res.data.link || res.data.path) || "";
      if (!url) throw new Error("no url");
      onChange(url);
      if (toast) toast("\u56FE\u7247\u5DF2\u4E0A\u4F20\uFF0C\u8BB0\u5F97\u4FDD\u5B58");
    } catch (e) {
      if (toast) toast("\u56FE\u7247\u4E0A\u4F20\u5931\u8D25\uFF0C\u8BF7\u91CD\u8BD5\u6216\u66F4\u6362\u56FE\u7247");
    } finally {
      setBusy(false);
    }
  };
  return /* @__PURE__ */ h("div", null, /* @__PURE__ */ h("span", { className: "mb-1.5 block text-[13px] font-medium text-neutral-700" }, label), /* @__PURE__ */ h("div", { className: "flex items-center gap-3" }, /* @__PURE__ */ h(
    "div",
    {
      className: `flex shrink-0 items-center justify-center overflow-hidden rounded-xl bg-neutral-100 ${ratio || "h-14 w-14"}`
    },
    value ? /* @__PURE__ */ h("img", { src: value, alt: label, className: "h-full w-full object-cover" }) : /* @__PURE__ */ h("span", { className: "text-[11px] text-neutral-400" }, "\u672A\u8BBE\u7F6E")
  ), /* @__PURE__ */ h("div", { className: "flex flex-col gap-2" }, /* @__PURE__ */ h(UI.Button, { variant: "secondary", onClick: pick, disabled: busy, testId }, busy ? "\u4E0A\u4F20\u4E2D\u2026" : value ? "\u66F4\u6362\u56FE\u7247" : "\u9009\u62E9\u56FE\u7247"), value ? /* @__PURE__ */ h(UI.Button, { variant: "ghost", onClick: () => onChange(""), testId: testId + "-clear" }, "\u79FB\u9664") : null)));
}
function SiteBrand({ variant, site }) {
  const [settings, setSettings] = React.useState(site || null);
  React.useEffect(() => {
    if (site) return;
    getSiteSettings().then(setSettings);
  }, [site]);
  const s = settings || DEFAULT_SITE;
  const hero = variant === "hero";
  return /* @__PURE__ */ h("div", { className: hero ? "mb-8" : "mb-4", "data-testid": "site-brand" }, s.siteLogo ? /* @__PURE__ */ h(
    "img",
    {
      src: s.siteLogo,
      alt: s.siteName,
      className: `mb-4 object-cover ${hero ? "h-16 w-16 rounded-2xl" : "h-9 w-9 rounded-xl"}`
    }
  ) : /* @__PURE__ */ h(
    "div",
    {
      className: `mb-4 flex items-center justify-center rounded-2xl bg-emerald-800 text-white ${hero ? "h-16 w-16 text-[24px]" : "h-9 w-9 text-[15px]"}`
    },
    (s.siteName || "\u7AD9").slice(0, 1).toUpperCase()
  ), /* @__PURE__ */ h(
    "h1",
    {
      className: `font-semibold leading-tight text-neutral-900 ${hero ? "text-[26px]" : "text-[18px]"}`,
      "data-testid": "site-name"
    },
    s.siteName || "\u9080\u8BF7\u7801\u5206\u4EAB\u7AD9"
  ), s.siteIntro && (hero ? s.showIntroOnLogin !== false : true) ? /* @__PURE__ */ h("p", { className: "mt-2 text-[14px] leading-relaxed text-neutral-500", "data-testid": "site-intro" }, s.siteIntro) : null);
}
function SiteBar() {
  const [settings, setSettings] = React.useState(null);
  React.useEffect(() => {
    getSiteSettings().then(setSettings);
  }, []);
  if (!settings) return null;
  if (settings.showSiteBar === false) return null;
  if (!settings.siteName && !settings.siteLogo) return null;
  return /* @__PURE__ */ h("div", { className: "nf-sitebar mb-4 flex items-center gap-2.5", "data-testid": "site-bar" }, settings.siteLogo ? /* @__PURE__ */ h("img", { src: settings.siteLogo, alt: "", className: "h-8 w-8 shrink-0 rounded-lg object-cover" }) : /* @__PURE__ */ h("span", { className: "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-800 text-[13px] font-medium text-white" }, (settings.siteName || "\u7AD9").slice(0, 1).toUpperCase()), /* @__PURE__ */ h("p", { className: "min-w-0 flex-1 truncate text-[15px] font-semibold text-neutral-900" }, settings.siteName || "\u9080\u8BF7\u7801\u5206\u4EAB\u7AD9"), settings.demoMode ? /* @__PURE__ */ h("span", { className: "nf-tag nf-tag-neutral shrink-0", "data-testid": "site-demo-badge" }, "\u6F14\u793A") : null);
}
function AppBar({ tabs, active, onSelect, icon, onSearch }) {
  const toastCtx = useToast();
  const toast = toastCtx.show;
  const [site, setSite] = React.useState(null);
  const [searchOpen, setSearchOpen] = React.useState(false);
  const [keyword, setKeyword] = React.useState("");
  React.useEffect(() => {
    getSiteSettings().then(setSite);
  }, []);
  const applyKeyword = (value) => {
    setKeyword(value);
    try {
      window.dispatchEvent(
        new CustomEvent("invite_station:search", { detail: value })
      );
    } catch (e) {
    }
  };
  const list = tabs || [];
  const guest = isGuestSession();
  const goLogin = () => {
    exitGuest();
    try {
      window.location.reload();
    } catch (e) {
    }
  };
  return /* @__PURE__ */ h(
    "nav",
    {
      className: "nf-appbar tabbar-safe-bottom fixed inset-x-0 bottom-0 z-50 border-t border-neutral-200/70 bg-white/95 backdrop-blur",
      "data-testid": "tabbar"
    },
    /* @__PURE__ */ h("div", { className: "nf-appbar-inner mx-auto flex max-w-[420px] items-stretch justify-around px-2 pt-1.5" }, /* @__PURE__ */ h("div", { className: "nf-appbar-left" }, guest ? /* @__PURE__ */ h(
      "button",
      {
        type: "button",
        onClick: goLogin,
        "data-testid": "appbar-login",
        className: "nf-appbar-login shrink-0"
      },
      "\u767B\u5F55"
    ) : null, site && (site.siteName || site.siteLogo) ? /* @__PURE__ */ h("span", { className: "nf-appbar-site flex min-w-0 items-center gap-2", "data-testid": "appbar-site" }, site.siteLogo ? /* @__PURE__ */ h("img", { src: site.siteLogo, alt: "", className: "h-8 w-8 shrink-0 rounded-lg object-cover" }) : /* @__PURE__ */ h("span", { className: "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-800 text-[12px] font-medium text-white" }, (site.siteName || "\u7AD9").slice(0, 1).toUpperCase()), /* @__PURE__ */ h("span", { className: "truncate text-[14px] font-semibold text-neutral-900" }, site.siteName || "\u9080\u8BF7\u7801\u5206\u4EAB\u7AD9"), site.demoMode ? /* @__PURE__ */ h("span", { className: "nf-tag nf-tag-neutral shrink-0", "data-testid": "appbar-demo-badge" }, "\u6F14\u793A") : null) : null, searchOpen ? /* @__PURE__ */ h("span", { className: "nf-appbar-searchbox" }, /* @__PURE__ */ h(
      "svg",
      {
        width: "16",
        height: "16",
        viewBox: "0 0 24 24",
        fill: "none",
        stroke: "currentColor",
        strokeWidth: "2",
        strokeLinecap: "round",
        strokeLinejoin: "round",
        className: "shrink-0"
      },
      /* @__PURE__ */ h("circle", { cx: "11", cy: "11", r: "7" }),
      /* @__PURE__ */ h("path", { d: "m21 21-4.3-4.3" })
    ), /* @__PURE__ */ h(
      "input",
      {
        value: keyword,
        onChange: (e) => applyKeyword(e.target.value),
        onKeyDown: (e) => {
          if (e.key === "Enter") e.currentTarget.blur();
        },
        placeholder: "\u641C\u7D22\u9879\u76EE\u6216\u9080\u8BF7\u7801",
        "data-testid": "appbar-search-input",
        autoFocus: true,
        className: "min-w-0 flex-1 bg-transparent text-[13px] text-neutral-900 outline-none placeholder:text-neutral-400"
      }
    ), /* @__PURE__ */ h(
      "button",
      {
        type: "button",
        onClick: () => {
          setSearchOpen(false);
          applyKeyword("");
        },
        "data-testid": "appbar-search-close",
        "aria-label": "\u5173\u95ED\u641C\u7D22",
        className: "shrink-0 text-neutral-400 transition-colors hover:text-neutral-700"
      },
      /* @__PURE__ */ h(
        "svg",
        {
          width: "16",
          height: "16",
          viewBox: "0 0 24 24",
          fill: "none",
          stroke: "currentColor",
          strokeWidth: "2",
          strokeLinecap: "round",
          strokeLinejoin: "round"
        },
        /* @__PURE__ */ h("path", { d: "M18 6 6 18M6 6l12 12" })
      )
    )) : /* @__PURE__ */ h(
      "button",
      {
        type: "button",
        onClick: () => {
          setSearchOpen(true);
          if (onSearch) onSearch();
        },
        "data-testid": "appbar-search",
        "aria-label": "\u641C\u7D22",
        title: "\u641C\u7D22",
        className: "nf-appbar-search"
      },
      /* @__PURE__ */ h(
        "svg",
        {
          width: "18",
          height: "18",
          viewBox: "0 0 24 24",
          fill: "none",
          stroke: "currentColor",
          strokeWidth: "2",
          strokeLinecap: "round",
          strokeLinejoin: "round"
        },
        /* @__PURE__ */ h("circle", { cx: "11", cy: "11", r: "7" }),
        /* @__PURE__ */ h("path", { d: "m21 21-4.3-4.3" })
      )
    )), /* @__PURE__ */ h("div", { className: "nf-appbar-right" }, /* @__PURE__ */ h("div", { className: "nf-appbar-nav" }, list.map((t) => /* @__PURE__ */ h(
      "button",
      {
        key: t.key,
        type: "button",
        onClick: () => {
          if (guest && isGuestBlockedTab(t.key)) {
            if (toast) toast("\u8BF7\u5148\u767B\u5F55\u540E\u518D\u4F7F\u7528\u8BE5\u529F\u80FD");
            return;
          }
          onSelect(t.key);
        },
        "data-testid": `tab-${t.key}`,
        className: `nf-appbar-tab flex flex-1 flex-col items-center gap-0.5 rounded-lg py-1.5 transition-colors ${active === t.key ? "text-emerald-800" : "text-neutral-400"}`
      },
      /* @__PURE__ */ h("span", { className: "flex h-6 w-6 items-center justify-center" }, icon ? icon({ name: t.icon, active: active === t.key }) : null),
      /* @__PURE__ */ h("span", { className: "text-[11px] font-medium" }, t.label)
    )))))
  );
}
function num(value) {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}
async function loadOverview() {
  const dayMs = 864e5;
  const bucket = (rows) => {
    const days = 7;
    const today = /* @__PURE__ */ new Date();
    today.setHours(0, 0, 0, 0);
    const base = today.getTime();
    const out = new Array(days).fill(0);
    for (const row of rows || []) {
      const ts = Number(row.created_at) || 0;
      const idx = days - 1 - Math.floor((base - ts) / dayMs);
      if (idx >= 0 && idx < days) out[idx] += 1;
    }
    return out;
  };
  const labels = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(Date.now() - i * dayMs);
    const p = (n) => `${n}`.padStart(2, "0");
    labels.push(`${p(d.getMonth() + 1)}-${p(d.getDate())}`);
  }
  const demo = await demoSqlFilter();
  const ex = demo.on ? "" : ` AND id NOT IN (${demo.binds.map(() => "?").join(",")})`;
  const binds = demo.on ? [] : demo.binds;
  const trend = (table) => sqlQuery(
    `SELECT created_at FROM ${table} WHERE 1=1${ex} ORDER BY created_at DESC LIMIT 500`,
    binds
  );
  return Promise.all([
    sqlQuery(`SELECT COUNT(*) AS total FROM users WHERE 1=1${ex}`, binds),
    sqlQuery(`SELECT COUNT(*) AS total, SUM(copy_count) AS copies FROM invites WHERE 1=1${ex}`, binds),
    sqlQuery(`SELECT COUNT(*) AS total FROM notifications WHERE 1=1${ex}`, binds),
    sqlQuery(`SELECT COUNT(*) AS total FROM categories WHERE 1=1${ex}`, binds),
    trend("invites"),
    trend("notifications"),
    trend("users")
  ]).then(([users, invites, notices, cats, inviteRows, noticeRows, userRows]) => {
    const u = users && users.data && users.data[0];
    const i = invites && invites.data && invites.data[0];
    const n = notices && notices.data && notices.data[0];
    const c = cats && cats.data && cats.data[0];
    const inviteTrend = bucket(inviteRows && inviteRows.data);
    const noticeTrend = bucket(noticeRows && noticeRows.data);
    const userTrend = bucket(userRows && userRows.data);
    const todayStart = /* @__PURE__ */ new Date();
    todayStart.setHours(0, 0, 0, 0);
    const todayTs = todayStart.getTime();
    const countToday = (rows) => (rows || []).filter((r) => (Number(r.created_at) || 0) >= todayTs).length;
    const inviteToday = countToday(inviteRows && inviteRows.data);
    const noticeToday = countToday(noticeRows && noticeRows.data);
    const userToday = countToday(userRows && userRows.data);
    return {
      users: num(u && u.total),
      invites: num(i && i.total),
      copies: num(i && i.copies),
      notices: num(n && n.total),
      categories: num(c && c.total),
      userToday,
      inviteToday,
      noticeToday,
      userTrend,
      inviteTrend,
      noticeTrend,
      userTotal: userTrend.reduce((a, b) => a + b, 0),
      inviteTotal: inviteTrend.reduce((a, b) => a + b, 0),
      noticeTotal: noticeTrend.reduce((a, b) => a + b, 0),
      labels
    };
  }).catch(() => null);
}
function TrendChart({ series, labels }) {
  const boxW = 600;
  const boxH = 180;
  const padL = 36;
  const padR = 14;
  const padT = 16;
  const padB = 10;
  const list = series || [];
  const all = [];
  list.forEach((s) => (s.values || []).forEach((v) => all.push(v)));
  const max = Math.max(1, ...all);
  const count = list[0] && list[0].values ? list[0].values.length : 0;
  const innerW = boxW - padL - padR;
  const innerH = boxH - padT - padB;
  const step = count > 1 ? innerW / (count - 1) : 0;
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => padT + innerH - t * innerH);
  const pointsOf = (values) => (values || []).map((v, i) => [
    padL + i * step,
    padT + innerH - v / max * innerH
  ]);
  const toPoints = (values) => pointsOf(values).map((p) => `${Math.round(p[0] * 10) / 10},${Math.round(p[1] * 10) / 10}`).join(" ");
  return /* @__PURE__ */ h("div", { className: "nf-trend", "data-testid": "trend-chart" }, /* @__PURE__ */ h("div", { className: "nf-trend-head" }, /* @__PURE__ */ h("p", { className: "text-[14px] font-semibold text-neutral-900" }, "\u8FD1 7 \u5929\u8D8B\u52BF"), /* @__PURE__ */ h("div", { className: "nf-trend-legend" }, list.map((s) => /* @__PURE__ */ h("span", { key: s.name, className: "nf-trend-legend-item" }, /* @__PURE__ */ h("i", { className: "nf-trend-dotmark", style: { background: s.color } }), /* @__PURE__ */ h("span", null, s.name), /* @__PURE__ */ h("b", null, s.total))))), /* @__PURE__ */ h("svg", { viewBox: `0 0 ${boxW} ${boxH}`, className: "nf-trend-svg", role: "img" }, ticks.map((y, i) => /* @__PURE__ */ h(
    "line",
    {
      key: i,
      x1: padL,
      x2: boxW - padR,
      y1: y,
      y2: y,
      className: "nf-trend-grid"
    }
  )), list.map((s) => /* @__PURE__ */ h(
    "polyline",
    {
      key: `line-${s.name}`,
      points: toPoints(s.values),
      fill: "none",
      stroke: s.color,
      strokeWidth: "2",
      strokeLinecap: "round",
      strokeLinejoin: "round"
    }
  )), list.map(
    (s) => pointsOf(s.values).map((p, i) => /* @__PURE__ */ h("circle", { key: `${s.name}-${i}`, cx: p[0], cy: p[1], r: "3", fill: s.color }))
  )), /* @__PURE__ */ h("div", { className: "nf-trend-labels" }, (labels || []).map((l, i) => /* @__PURE__ */ h("span", { key: i }, l))));
}
function DataCard({ label, value, hint, testId }) {
  return /* @__PURE__ */ h("div", { className: "rounded-2xl border border-neutral-100 bg-white p-4 shadow-sm", "data-testid": testId }, /* @__PURE__ */ h("p", { className: "text-[12px] text-neutral-400" }, label), /* @__PURE__ */ h("p", { className: "mt-1 text-[24px] font-semibold tabular-nums text-neutral-900" }, value), hint ? /* @__PURE__ */ h("p", { className: "mt-1 text-[11px] text-neutral-400" }, hint) : null);
}
function AdminOverviewPanel() {
  const [data, setData] = React.useState(null);
  React.useEffect(() => {
    let on = true;
    const load = () => {
      loadOverview().then((d) => {
        if (on && d) setData(d);
      });
    };
    load();
    const timer = window.setInterval(load, 6e4);
    return () => {
      on = false;
      window.clearInterval(timer);
    };
  }, []);
  if (!data) {
    return /* @__PURE__ */ h("div", { className: "mt-4 flex flex-col gap-3" }, /* @__PURE__ */ h("div", { className: "h-20 animate-pulse rounded-2xl bg-neutral-100" }), /* @__PURE__ */ h("div", { className: "h-32 animate-pulse rounded-2xl bg-neutral-100" }));
  }
  return /* @__PURE__ */ h("div", { className: "mt-4 flex flex-col gap-4", "data-testid": "admin-overview-panel" }, /* @__PURE__ */ h("div", { className: "nf-ov-cards" }, /* @__PURE__ */ h(
    DataCard,
    {
      label: "\u5F53\u65E5\u65B0\u589E\u7528\u6237",
      value: data.userToday,
      hint: `\u8FD1 7 \u5929 ${data.userTotal}`,
      testId: "ov-user-today"
    }
  ), /* @__PURE__ */ h(
    DataCard,
    {
      label: "\u9080\u8BF7\u7801",
      value: data.invites,
      hint: `\u4ECA\u65E5\u65B0\u589E ${data.inviteToday}`,
      testId: "ov-invites"
    }
  ), /* @__PURE__ */ h(
    DataCard,
    {
      label: "\u7D2F\u8BA1\u590D\u5236",
      value: data.copies,
      hint: `\u4EBA\u5747 ${data.users ? Math.round(data.copies / data.users) : 0} \u6B21`,
      testId: "ov-copies"
    }
  ), /* @__PURE__ */ h(
    DataCard,
    {
      label: "\u603B\u7528\u6237\u7EDF\u8BA1",
      value: data.users,
      hint: `\u4ECA\u65E5 + ${data.userToday} \xB7 \u8FD1 7 \u5929 + ${data.userTotal}`,
      testId: "ov-users"
    }
  ), /* @__PURE__ */ h(DataCard, { label: "\u5206\u7C7B", value: data.categories, testId: "ov-categories" }), /* @__PURE__ */ h(
    DataCard,
    {
      label: "\u4ECA\u65E5\u65B0\u589E",
      value: data.inviteToday,
      hint: `\u901A\u77E5 ${data.noticeToday}`,
      testId: "ov-today"
    }
  )), /* @__PURE__ */ h("div", { className: "nf-ov-charts" }, /* @__PURE__ */ h("div", { className: "rounded-2xl border border-neutral-100 bg-white p-4 shadow-sm" }, /* @__PURE__ */ h(
    TrendChart,
    {
      series: [
        {
          name: "\u9080\u8BF7\u7801\u65B0\u589E",
          values: data.inviteTrend,
          color: "#065f46",
          total: data.inviteTotal
        },
        {
          name: "\u901A\u77E5\u53D1\u5E03",
          values: data.noticeTrend,
          color: "#1d4ed8",
          total: data.noticeTotal
        },
        {
          name: "\u65B0\u589E\u7528\u6237",
          values: data.userTrend,
          color: "#b45309",
          total: data.userTotal
        }
      ],
      labels: data.labels
    }
  ))));
}
async function getUserRank(userId) {
  const me = await sqlQuery(
    "SELECT id, created_at FROM users WHERE id = ? LIMIT 1",
    [userId]
  );
  if (!me || !me.data || !me.data.length) return null;
  const row = me.data[0];
  const ts = Number(row.created_at) || 0;
  const s = await loadSiteSettings();
  const excludeDemo = !s.demoMode;
  const placeholders = DEMO_USER_IDS.map(() => "?").join(",");
  const notIn = excludeDemo && placeholders ? " AND id NOT IN (" + placeholders + ")" : "";
  const demoBinds = excludeDemo ? DEMO_USER_IDS.slice() : [];
  const counted = await sqlQuery(
    "SELECT COUNT(*) AS total FROM users WHERE (created_at < ? OR (created_at = ? AND id <= ?))" + notIn,
    [ts, ts, String(row.id)].concat(demoBinds)
  );
  const total = await sqlQuery(
    "SELECT COUNT(*) AS total FROM users WHERE 1=1" + notIn,
    demoBinds
  );
  return {
    rank: counted && counted.data && counted.data[0] ? Number(counted.data[0].total) || 0 : 0,
    total: total && total.data && total.data[0] ? Number(total.data[0].total) || 0 : 0
  };
}
function UserIdBadge({ user }) {
  const [info, setInfo] = React.useState(null);
  React.useEffect(() => {
    if (!user || !user.id) return;
    getUserRank(user.id).then(setInfo);
  }, [user && user.id]);
  if (!info || !info.rank) return null;
  const code = String(info.rank).padStart(4, "0");
  return /* @__PURE__ */ h(
    "span",
    {
      className: "nf-user-badge",
      "data-testid": "profile-user-id",
      title: `\u7B2C ${info.rank} \u4F4D\u6CE8\u518C\u7528\u6237 \xB7 \u5168\u7AD9\u5171 ${info.total} \u4EBA`
    },
    "UID ",
    code
  );
}
async function listBans() {
  const prefs = await listUserPrefs();
  const map = {};
  for (const p of prefs) {
    if (p && p.banned) {
      map[p.id] = { reason: p.banReason || "", at: p.bannedAt || 0 };
    }
  }
  return map;
}
async function setBanned(userId, banned, reason) {
  const cur = await getUserPref(userId);
  const next = {
    ...cur,
    banned: !!banned,
    banReason: banned ? String(reason || "") : "",
    bannedAt: banned ? now() : 0
  };
  await saveUserPref(userId, next);
  return { ok: true, banned: !!banned };
}
async function createUserByAdmin(payload) {
  const username = String(payload.username || "").trim();
  const password = String(payload.password || "");
  const nickname = String(payload.nickname || "").trim();
  const email = String(payload.email || "").trim();
  if (username.length < 3) return { ok: false, message: "\u7528\u6237\u540D\u81F3\u5C11 3 \u4F4D" };
  if (password.length < 6) return { ok: false, message: "\u5BC6\u7801\u81F3\u5C11 6 \u4F4D" };
  if (email && !isEmail(email)) return { ok: false, message: "\u8BF7\u8F93\u5165\u6B63\u786E\u7684\u90AE\u7BB1\u5730\u5740" };
  if (email) {
    const used = await findPrefByEmail(email);
    if (used) return { ok: false, message: "\u8BE5\u90AE\u7BB1\u5DF2\u88AB\u4F7F\u7528" };
  }
  const gate = await checkEmailWhitelist(email);
  if (!gate.ok) return gate;
  const res = await API.register(username, password, nickname);
  if (!res || !res.ok) return res || { ok: false, message: "\u521B\u5EFA\u5931\u8D25" };
  if (email) await saveUserPref(res.user.id, { email });
  return res;
}
async function updateUserByAdmin(userId, payload) {
  const hasNickname = payload.nickname !== void 0;
  const hasEmail = payload.email !== void 0;
  const nickname = hasNickname ? String(payload.nickname || "").trim() : "";
  const email = hasEmail ? String(payload.email || "").trim() : "";
  const password = payload.password ? String(payload.password) : "";
  if (hasEmail && email && !isEmail(email)) {
    return { ok: false, message: "\u8BF7\u8F93\u5165\u6B63\u786E\u7684\u90AE\u7BB1\u5730\u5740" };
  }
  if (password && password.length < 6) {
    return { ok: false, message: "\u5BC6\u7801\u81F3\u5C11 6 \u4F4D" };
  }
  if (hasEmail && email) {
    const used = await findPrefByEmail(email);
    if (used && used.id !== userId) return { ok: false, message: "\u8BE5\u90AE\u7BB1\u5DF2\u88AB\u4F7F\u7528" };
    const gate = await checkEmailWhitelist(email);
    if (!gate.ok) return gate;
  }
  if (hasNickname) {
    const r = await sqlExec(
      "UPDATE users SET nickname = ? WHERE id = ?",
      [nickname, userId],
      5e3
    );
    if (!r.ok) return { ok: false, message: r.message || "\u4FEE\u6539\u5931\u8D25" };
  }
  if (password) {
    const hashed = await API.hashPassword(password);
    const r = await sqlExec(
      "UPDATE users SET password = ? WHERE id = ?",
      [hashed, userId],
      5e3
    );
    if (!r.ok) return { ok: false, message: r.message || "\u4FEE\u6539\u5931\u8D25" };
  }
  if (hasEmail) await saveUserPref(userId, { email });
  return { ok: true };
}
async function deleteUserByAdmin(userId) {
  await sqlExec("DELETE FROM invites WHERE publisher_id = ?", [userId], 8e3);
  const r = await sqlExec("DELETE FROM users WHERE id = ?", [userId], 8e3);
  if (!r.ok) return { ok: false, message: r.message || "\u5220\u9664\u5931\u8D25\uFF0C\u8BF7\u7A0D\u540E\u91CD\u8BD5" };
  const store = await getStore();
  try {
    await store.remove(SCOPE.PREF, userId);
  } catch (e) {
  }
  return { ok: true };
}
function emailAllowed(email, list) {
  const target = String(email || "").trim().toLowerCase();
  if (!target) return false;
  return (list || []).some((raw) => {
    const item = String(raw || "").trim().toLowerCase();
    if (!item) return false;
    if (item.charAt(0) === "@") return target.endsWith(item);
    return target === item;
  });
}
async function checkEmailWhitelist(email) {
  const site = await getSiteSettings();
  if (!site.emailWhitelistOnly) return { ok: true };
  const list = Array.isArray(site.emailWhitelist) ? site.emailWhitelist : [];
  if (!list.length) return { ok: true };
  const target = String(email || "").trim();
  if (!target) {
    return { ok: false, message: "\u8BE5\u7AD9\u70B9\u4EC5\u5141\u8BB8\u767D\u540D\u5355\u90AE\u7BB1\u6CE8\u518C\uFF0C\u8BF7\u586B\u5199\u90AE\u7BB1" };
  }
  if (!emailAllowed(target, list)) {
    return { ok: false, message: "\u8BE5\u90AE\u7BB1\u4E0D\u5728\u5141\u8BB8\u6CE8\u518C\u7684\u767D\u540D\u5355\u5185" };
  }
  return { ok: true };
}
function AdminUsersPanel({ users, currentId, onChanged }) {
  const toastCtx = useToast();
  const toast = toastCtx.show;
  const list = users || [];
  const [bans, setBans] = React.useState({});
  const [creating, setCreating] = React.useState(false);
  const [form, setForm] = React.useState({
    username: "",
    password: "",
    nickname: "",
    email: ""
  });
  const [editing, setEditing] = React.useState(null);
  const [busy, setBusy] = React.useState(false);
  const [pendingDelete, setPendingDelete] = React.useState(null);
  const [banTarget, setBanTarget] = React.useState(null);
  const [banReason, setBanReason] = React.useState("");
  const reloadBans = React.useCallback(async () => {
    setBans(await listBans());
  }, []);
  React.useEffect(() => {
    reloadBans();
  }, [reloadBans]);
  const refresh = () => {
    reloadBans();
    if (onChanged) onChanged();
  };
  const createUser = async () => {
    setBusy(true);
    const res = await createUserByAdmin(form);
    setBusy(false);
    if (res.ok) {
      setCreating(false);
      setForm({ username: "", password: "", nickname: "", email: "" });
      toast("\u7528\u6237\u5DF2\u521B\u5EFA");
      refresh();
    } else if (toast) {
      toast(res.message || "\u521B\u5EFA\u5931\u8D25");
    }
  };
  const saveEdit = async () => {
    setBusy(true);
    const res = await updateUserByAdmin(editing.id, editing);
    setBusy(false);
    if (res.ok) {
      setEditing(null);
      toast("\u7528\u6237\u4FE1\u606F\u5DF2\u66F4\u65B0");
      refresh();
    } else if (toast) {
      toast(res.message || "\u4FEE\u6539\u5931\u8D25");
    }
  };
  const applyBan = async () => {
    setBusy(true);
    const res = await setBanned(banTarget.id, true, banReason);
    setBusy(false);
    if (res.ok) {
      setBanTarget(null);
      setBanReason("");
      toast("\u8D26\u53F7\u5DF2\u5C01\u7981");
      refresh();
    } else if (toast) {
      toast(res.message || "\u64CD\u4F5C\u5931\u8D25");
    }
  };
  const unban = async (u) => {
    await setBanned(u.id, false);
    toast("\u8D26\u53F7\u5DF2\u89E3\u5C01");
    refresh();
  };
  const doDelete = async () => {
    if (!pendingDelete) return;
    setBusy(true);
    const res = await deleteUserByAdmin(pendingDelete.id);
    setBusy(false);
    setPendingDelete(null);
    if (res.ok) {
      toast("\u7528\u6237\u5DF2\u5220\u9664");
      refresh();
    } else if (toast) {
      toast(res.message || "\u5220\u9664\u5931\u8D25");
    }
  };
  return /* @__PURE__ */ h("div", { className: "mt-4 flex flex-col gap-3", "data-testid": "admin-users-panel" }, creating ? /* @__PURE__ */ h("div", { className: "rounded-2xl border border-neutral-100 bg-white p-4 shadow-sm" }, /* @__PURE__ */ h("p", { className: "text-[14px] font-semibold text-neutral-900" }, "\u521B\u5EFA\u7528\u6237"), /* @__PURE__ */ h("div", { className: "mt-3 flex flex-col gap-3" }, /* @__PURE__ */ h(
    UI.Input,
    {
      label: "\u7528\u6237\u540D",
      value: form.username,
      onChange: (v) => setForm((p) => ({ ...p, username: v })),
      placeholder: "\u81F3\u5C11 3 \u4F4D",
      testId: "admin-user-new-username"
    }
  ), /* @__PURE__ */ h(
    UI.Input,
    {
      label: "\u6635\u79F0\uFF08\u9009\u586B\uFF09",
      value: form.nickname,
      onChange: (v) => setForm((p) => ({ ...p, nickname: v })),
      placeholder: "\u600E\u4E48\u79F0\u547C TA",
      testId: "admin-user-new-nickname"
    }
  ), /* @__PURE__ */ h(
    UI.Input,
    {
      label: "\u521D\u59CB\u5BC6\u7801",
      type: "password",
      value: form.password,
      onChange: (v) => setForm((p) => ({ ...p, password: v })),
      placeholder: "\u81F3\u5C11 6 \u4F4D",
      testId: "admin-user-new-password"
    }
  ), /* @__PURE__ */ h(
    UI.Input,
    {
      label: "\u90AE\u7BB1\uFF08\u9009\u586B\uFF09",
      type: "email",
      value: form.email,
      onChange: (v) => setForm((p) => ({ ...p, email: v })),
      placeholder: "\u53EF\u7528\u4E8E\u90AE\u7BB1\u767B\u5F55",
      testId: "admin-user-new-email"
    }
  )), /* @__PURE__ */ h("div", { className: "mt-4 flex gap-3" }, /* @__PURE__ */ h(
    UI.Button,
    {
      variant: "secondary",
      onClick: () => setCreating(false),
      testId: "admin-user-new-cancel"
    },
    "\u53D6\u6D88"
  ), /* @__PURE__ */ h(
    UI.Button,
    {
      full: true,
      onClick: createUser,
      disabled: busy,
      testId: "admin-user-new-submit"
    },
    busy ? "\u521B\u5EFA\u4E2D\u2026" : "\u521B\u5EFA\u7528\u6237"
  ))) : /* @__PURE__ */ h(UI.Button, { full: true, onClick: () => setCreating(true), testId: "admin-user-create" }, "\u521B\u5EFA\u7528\u6237"), list.length === 0 ? /* @__PURE__ */ h("div", { className: "rounded-2xl border border-dashed border-neutral-200 py-8 text-center text-[13px] text-neutral-400" }, "\u8FD8\u6CA1\u6709\u6CE8\u518C\u7528\u6237") : list.map((u) => {
    const ban = bans[u.id];
    const isSelf = u.id === currentId;
    return /* @__PURE__ */ h(
      "div",
      {
        key: u.id,
        className: "rounded-2xl border border-neutral-100 bg-white p-3.5 shadow-sm",
        "data-testid": `admin-user-card-${u.id}`
      },
      /* @__PURE__ */ h("div", { className: "flex items-center gap-3" }, /* @__PURE__ */ h("span", { className: "flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-neutral-100 text-[13px] font-medium text-neutral-500" }, (u.nickname || u.username || "U").slice(0, 1).toUpperCase()), /* @__PURE__ */ h("span", { className: "min-w-0 flex-1" }, /* @__PURE__ */ h("span", { className: "flex items-center gap-2" }, /* @__PURE__ */ h("span", { className: "truncate text-[14px] font-semibold text-neutral-900" }, u.nickname || u.username), ban ? /* @__PURE__ */ h("span", { className: "nf-tag nf-tag-danger" }, "\u5DF2\u5C01\u7981") : null, isSelf ? /* @__PURE__ */ h("span", { className: "shrink-0 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-medium text-emerald-800" }, "\u5F53\u524D\u8D26\u53F7") : null), /* @__PURE__ */ h("span", { className: "mt-0.5 block truncate text-[12px] text-neutral-400" }, "@", u.username, " \xB7 \u6CE8\u518C\u4E8E ", FMT && FMT.time ? FMT.time(u.createdAt) : ""))),
      ban && ban.reason ? /* @__PURE__ */ h("p", { className: "mt-2 text-[12px] text-red-600" }, "\u5C01\u7981\u539F\u56E0\uFF1A", ban.reason) : null,
      editing && editing.id === u.id ? /* @__PURE__ */ h("div", { className: "mt-3 flex flex-col gap-3" }, /* @__PURE__ */ h(
        UI.Input,
        {
          label: "\u6635\u79F0",
          value: editing.nickname,
          onChange: (v) => setEditing((p) => ({ ...p, nickname: v })),
          testId: "admin-user-edit-nickname"
        }
      ), /* @__PURE__ */ h(
        UI.Input,
        {
          label: "\u90AE\u7BB1",
          type: "email",
          value: editing.email,
          onChange: (v) => setEditing((p) => ({ ...p, email: v })),
          placeholder: "\u7559\u7A7A\u8868\u793A\u4E0D\u53D8",
          testId: "admin-user-edit-email"
        }
      ), /* @__PURE__ */ h(
        UI.Input,
        {
          label: "\u91CD\u7F6E\u5BC6\u7801\uFF08\u9009\u586B\uFF09",
          type: "password",
          value: editing.password,
          onChange: (v) => setEditing((p) => ({ ...p, password: v })),
          placeholder: "\u81F3\u5C11 6 \u4F4D",
          testId: "admin-user-edit-password"
        }
      ), /* @__PURE__ */ h("div", { className: "flex gap-3" }, /* @__PURE__ */ h(
        UI.Button,
        {
          variant: "secondary",
          onClick: () => setEditing(null),
          testId: "admin-user-edit-cancel"
        },
        "\u53D6\u6D88"
      ), /* @__PURE__ */ h(
        UI.Button,
        {
          full: true,
          onClick: saveEdit,
          disabled: busy,
          testId: "admin-user-edit-save"
        },
        busy ? "\u4FDD\u5B58\u4E2D\u2026" : "\u4FDD\u5B58\u4FEE\u6539"
      ))) : /* @__PURE__ */ h("div", { className: "mt-3 flex flex-wrap items-center justify-end gap-2" }, isSelf ? null : ban ? /* @__PURE__ */ h(
        UI.Button,
        {
          variant: "secondary",
          onClick: () => unban(u),
          testId: `admin-user-unban-${u.id}`
        },
        "\u89E3\u5C01"
      ) : /* @__PURE__ */ h(
        UI.Button,
        {
          variant: "secondary",
          onClick: () => {
            setBanTarget(u);
            setBanReason("");
          },
          testId: `admin-user-ban-${u.id}`
        },
        "\u5C01\u7981"
      ), /* @__PURE__ */ h(
        UI.Button,
        {
          variant: "secondary",
          onClick: () => setEditing({
            id: u.id,
            nickname: u.nickname || "",
            email: "",
            password: ""
          }),
          testId: `admin-user-edit-${u.id}`
        },
        "\u4FEE\u6539"
      ), isSelf ? null : /* @__PURE__ */ h(
        UI.Button,
        {
          variant: "danger",
          onClick: () => setPendingDelete(u),
          testId: `admin-user-delete-${u.id}`
        },
        "\u5220\u9664"
      ))
    );
  }), /* @__PURE__ */ h(
    UI.Confirm,
    {
      open: !!pendingDelete,
      title: "\u5220\u9664\u7528\u6237",
      desc: `\u786E\u5B9A\u5220\u9664\u300C${pendingDelete && (pendingDelete.nickname || pendingDelete.username) || ""}\u300D\u5417\uFF1F\u5176\u53D1\u5E03\u7684\u9080\u8BF7\u7801\u4E5F\u4F1A\u4E00\u5E76\u5220\u9664\uFF0C\u4E14\u4E0D\u53EF\u6062\u590D\u3002`,
      confirmText: "\u5220\u9664",
      onConfirm: doDelete,
      onClose: () => setPendingDelete(null),
      testIdPrefix: "confirm-admin-user-delete"
    }
  ), /* @__PURE__ */ h(
    UI.Confirm,
    {
      open: !!banTarget,
      title: "\u5C01\u7981\u7528\u6237",
      desc: "\u5C01\u7981\u540E\u8BE5\u8D26\u53F7\u5C06\u65E0\u6CD5\u767B\u5F55\u3002",
      confirmText: "\u786E\u8BA4\u5C01\u7981",
      onConfirm: applyBan,
      onClose: () => setBanTarget(null),
      testIdPrefix: "confirm-admin-user-ban"
    }
  ));
}
function OnboardingWizard({ onDone, mode }) {
  const toastCtx = useToast();
  const toast = toastCtx.show;
  const [step, setStep] = React.useState(0);
  const [site, setSite] = React.useState({ ...DEFAULT_SITE });
  const [admin, setAdmin] = React.useState({
    username: "",
    password: "",
    confirm: "",
    nickname: ""
  });
  const [busy, setBusy] = React.useState(false);
  const [finished, setFinished] = React.useState(false);
  React.useEffect(() => {
    getSiteSettings().then(setSite);
  }, []);
  const setSiteField = (patch) => setSite((prev) => ({ ...prev, ...patch }));
  const finish = async (skipAccount) => {
    setBusy(true);
    try {
      let created = null;
      if (!skipAccount && admin.username && admin.password) {
        if (admin.password !== admin.confirm) {
          setBusy(false);
          if (toast) toast("\u4E24\u6B21\u8F93\u5165\u7684\u5BC6\u7801\u4E0D\u4E00\u81F4");
          return;
        }
        if (admin.password.length < 6) {
          setBusy(false);
          if (toast) toast("\u5BC6\u7801\u81F3\u5C11 6 \u4F4D");
          return;
        }
        const res = await API.register(admin.username, admin.password, admin.nickname);
        if (!res.ok) {
          setBusy(false);
          if (toast) toast(res.message || "\u521B\u5EFA\u8D26\u53F7\u5931\u8D25");
          return;
        }
        created = res.user;
      }
      await saveSiteSettings({ ...site, initialized: true });
      if (created) {
        API.setSession(created);
        setFinished(true);
        setBusy(false);
        return;
      }
      setBusy(false);
      if (onDone) onDone(false);
    } catch (e) {
      setBusy(false);
      if (toast) toast("\u521D\u59CB\u5316\u5931\u8D25\uFF0C\u8BF7\u7A0D\u540E\u91CD\u8BD5");
    }
  };
  const steps = ["\u7AD9\u70B9\u4FE1\u606F", "\u7BA1\u7406\u5458\u8D26\u53F7", "\u5B8C\u6210"];
  if (finished) {
    return /* @__PURE__ */ h("div", { className: "page-safe-top fixed inset-0 z-[90] overflow-y-auto bg-[#F7F5F1] px-5 py-10" }, /* @__PURE__ */ h("div", { className: "mx-auto flex max-w-[420px] flex-col items-center pt-8 text-center" }, /* @__PURE__ */ h("div", { className: "mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-emerald-50 text-emerald-700" }, /* @__PURE__ */ h("svg", { width: "28", height: "28", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "2.5", strokeLinecap: "round", strokeLinejoin: "round" }, /* @__PURE__ */ h("path", { d: "M20 6 9 17l-5-5" }))), /* @__PURE__ */ h("h1", { className: "text-[22px] font-semibold text-neutral-900" }, "\u7AD9\u70B9\u521D\u59CB\u5316\u5B8C\u6210"), /* @__PURE__ */ h("p", { className: "mt-2 text-[13px] leading-relaxed text-neutral-500" }, "\u5DF2\u521B\u5EFA\u7AD9\u70B9\u300C", site.siteName || "\u9080\u8BF7\u7801\u5206\u4EAB\u7AD9", "\u300D\uFF0C\u5E76\u81EA\u52A8\u767B\u5F55\u7BA1\u7406\u5458\u8D26\u53F7\u3002"), /* @__PURE__ */ h("div", { className: "mt-8 w-full" }, /* @__PURE__ */ h(UI.Button, { full: true, onClick: () => onDone && onDone(true), testId: "wizard-enter" }, "\u8FDB\u5165\u7AD9\u70B9"))));
  }
  return /* @__PURE__ */ h("div", { className: "page-safe-top fixed inset-0 z-[90] overflow-y-auto bg-[#F7F5F1] px-5 pb-10" }, /* @__PURE__ */ h("div", { className: "mx-auto max-w-lg" }, /* @__PURE__ */ h("p", { className: "text-[13px] font-medium tracking-wide text-emerald-800" }, "SETUP"), /* @__PURE__ */ h("h1", { className: "mt-1 text-[22px] font-semibold text-neutral-900" }, mode === "rerun" ? "\u91CD\u65B0\u8FD0\u884C\u521D\u59CB\u5316\u5F15\u5BFC" : "\u6B22\u8FCE\uFF0C\u5F00\u59CB\u90E8\u7F72\u7AD9\u70B9"), /* @__PURE__ */ h("p", { className: "mt-2 text-[13px] leading-relaxed text-neutral-500" }, mode === "rerun" ? "\u91CD\u65B0\u8D70\u4E00\u904D\u914D\u7F6E\u6D41\u7A0B\uFF0C\u4E0D\u4F1A\u5F71\u54CD\u5DF2\u6709\u8D26\u53F7\u4E0E\u6570\u636E\u3002" : "\u4E09\u6B65\u5B8C\u6210\u7AD9\u70B9\u7684\u57FA\u7840\u914D\u7F6E\uFF1A\u7AD9\u70B9\u4FE1\u606F\u3001\u7BA1\u7406\u5458\u8D26\u53F7\u3001\u5F00\u59CB\u4F7F\u7528\u3002"), /* @__PURE__ */ h("div", { className: "mt-6 flex items-center gap-2", "data-testid": "wizard-steps" }, steps.map((label, index) => /* @__PURE__ */ h("div", { key: label, className: "flex flex-1 items-center gap-2" }, /* @__PURE__ */ h(
    "span",
    {
      className: `flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-medium ${index <= step ? "bg-emerald-800 text-white" : "bg-neutral-100 text-neutral-400"}`
    },
    index + 1
  ), /* @__PURE__ */ h(
    "span",
    {
      className: `text-[12px] ${index <= step ? "text-neutral-900" : "text-neutral-400"}`
    },
    label
  ), index < steps.length - 1 ? /* @__PURE__ */ h("span", { className: "h-px flex-1 bg-neutral-200" }) : null))), /* @__PURE__ */ h("div", { className: "mt-6 flex flex-col gap-4" }, step === 0 ? /* @__PURE__ */ h(Fragment, null, /* @__PURE__ */ h("div", { className: "rounded-2xl border border-neutral-100 bg-white p-4 shadow-sm" }, /* @__PURE__ */ h(
    UI.Input,
    {
      label: "\u7AD9\u70B9\u540D\u79F0",
      value: site.siteName,
      onChange: (v) => setSiteField({ siteName: v }),
      placeholder: "\u9080\u8BF7\u7801\u5206\u4EAB\u7AD9",
      testId: "wizard-site-name"
    }
  ), /* @__PURE__ */ h("div", { className: "mt-4" }, /* @__PURE__ */ h(
    UI.Textarea,
    {
      label: "\u7AD9\u70B9\u4ECB\u7ECD",
      value: site.siteIntro,
      onChange: (v) => setSiteField({ siteIntro: v }),
      placeholder: "\u4E00\u53E5\u8BDD\u4ECB\u7ECD\u4F60\u7684\u7AD9\u70B9",
      testId: "wizard-site-intro"
    }
  ))), /* @__PURE__ */ h("div", { className: "rounded-2xl border border-neutral-100 bg-white p-4 shadow-sm" }, /* @__PURE__ */ h(
    ImagePicker,
    {
      label: "\u7AD9\u70B9 Logo",
      value: site.siteLogo,
      onChange: (v) => setSiteField({ siteLogo: v }),
      testId: "wizard-logo"
    }
  ))) : null, step === 1 ? /* @__PURE__ */ h("div", { className: "rounded-2xl border border-neutral-100 bg-white p-4 shadow-sm" }, /* @__PURE__ */ h("div", { className: "flex flex-col gap-3" }, /* @__PURE__ */ h(
    UI.Input,
    {
      label: "\u7BA1\u7406\u5458\u7528\u6237\u540D",
      value: admin.username,
      onChange: (v) => setAdmin((p) => ({ ...p, username: v })),
      placeholder: "\u7528\u4E8E\u767B\u5F55\u7BA1\u7406\u53F0",
      testId: "wizard-username"
    }
  ), /* @__PURE__ */ h(
    UI.Input,
    {
      label: "\u6635\u79F0\uFF08\u9009\u586B\uFF09",
      value: admin.nickname,
      onChange: (v) => setAdmin((p) => ({ ...p, nickname: v })),
      placeholder: "\u600E\u4E48\u79F0\u547C\u4F60",
      testId: "wizard-nickname"
    }
  ), /* @__PURE__ */ h(
    UI.Input,
    {
      label: "\u5BC6\u7801",
      type: "password",
      value: admin.password,
      onChange: (v) => setAdmin((p) => ({ ...p, password: v })),
      placeholder: "\u81F3\u5C11 6 \u4F4D",
      testId: "wizard-password"
    }
  ), /* @__PURE__ */ h(
    UI.Input,
    {
      label: "\u786E\u8BA4\u5BC6\u7801",
      type: "password",
      value: admin.confirm,
      onChange: (v) => setAdmin((p) => ({ ...p, confirm: v })),
      placeholder: "\u518D\u8F93\u5165\u4E00\u6B21",
      testId: "wizard-password-confirm"
    }
  )), /* @__PURE__ */ h("p", { className: "mt-3 text-[12px] leading-relaxed text-neutral-400" }, "\u7BA1\u7406\u53F0\u5165\u53E3\u53D6\u51B3\u4E8E\u7075\u5149\u5E73\u53F0\u7684\u5E94\u7528\u521B\u5EFA\u8005\u8EAB\u4EFD\uFF1B\u82E5\u521B\u5EFA\u540E\u770B\u4E0D\u5230\u7BA1\u7406\u53F0\uFF0C\u8BF7\u5728\u5E73\u53F0\u540E\u53F0\u786E\u8BA4\u5F53\u524D\u8D26\u53F7\u5373\u5E94\u7528\u521B\u5EFA\u8005\u3002")) : null, step === 2 ? /* @__PURE__ */ h("div", { className: "rounded-2xl border border-neutral-100 bg-white p-4 shadow-sm" }, /* @__PURE__ */ h("p", { className: "text-[14px] font-medium text-neutral-900" }, "\u786E\u8BA4\u7AD9\u70B9\u914D\u7F6E"), /* @__PURE__ */ h("div", { className: "mt-3 flex flex-col gap-2 text-[13px] text-neutral-600" }, /* @__PURE__ */ h("p", null, "\u7AD9\u70B9\u540D\u79F0\uFF1A", site.siteName || "\uFF08\u672A\u586B\u5199\uFF09"), /* @__PURE__ */ h("p", null, "\u7AD9\u70B9 Logo\uFF1A", site.siteLogo ? "\u5DF2\u8BBE\u7F6E" : "\u672A\u8BBE\u7F6E"), /* @__PURE__ */ h("p", null, "\u7AD9\u70B9\u4ECB\u7ECD\uFF1A", site.siteIntro || "\uFF08\u672A\u586B\u5199\uFF09"), /* @__PURE__ */ h("p", null, "\u7BA1\u7406\u5458\u8D26\u53F7\uFF1A", admin.username || "\uFF08\u8DF3\u8FC7\uFF09"))) : null), /* @__PURE__ */ h("div", { className: "mt-8 flex gap-3" }, step > 0 ? /* @__PURE__ */ h(UI.Button, { variant: "secondary", onClick: () => setStep(step - 1), testId: "wizard-prev" }, "\u4E0A\u4E00\u6B65") : null, step < 2 ? /* @__PURE__ */ h(UI.Button, { full: true, onClick: () => setStep(step + 1), testId: "wizard-next" }, "\u4E0B\u4E00\u6B65") : /* @__PURE__ */ h(
    UI.Button,
    {
      full: true,
      onClick: () => finish(mode === "rerun"),
      disabled: busy,
      testId: "wizard-finish"
    },
    busy ? "\u6B63\u5728\u5B8C\u6210\u2026" : "\u5B8C\u6210\u521D\u59CB\u5316"
  )), mode === "rerun" ? /* @__PURE__ */ h("div", { className: "mt-3" }, /* @__PURE__ */ h(UI.Button, { full: true, variant: "ghost", onClick: () => finish(true), testId: "wizard-skip" }, "\u8DF3\u8FC7\u8D26\u53F7\u8BBE\u7F6E\uFF0C\u4EC5\u4FDD\u5B58\u7AD9\u70B9\u4FE1\u606F")) : null));
}
function PasswordInput({ label, value, onChange, placeholder, testId, hint, shown, onToggle }) {
  return /* @__PURE__ */ h("div", null, label ? /* @__PURE__ */ h("span", { className: "mb-1.5 block text-[13px] font-medium text-neutral-700" }, label) : null, /* @__PURE__ */ h("div", { className: "relative" }, /* @__PURE__ */ h(
    "input",
    {
      type: shown ? "text" : "password",
      value,
      onChange: (e) => onChange(e.target.value),
      placeholder,
      "data-testid": testId,
      className: "w-full rounded-xl border border-neutral-200 bg-white px-3.5 py-2.5 pr-8 text-[15px] text-neutral-900 placeholder:text-neutral-400 outline-none transition-colors focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/10"
    }
  ), /* @__PURE__ */ h(
    "button",
    {
      type: "button",
      onClick: onToggle,
      "data-testid": testId + "-eye",
      "aria-label": shown ? "\u9690\u85CF\u5BC6\u7801" : "\u663E\u793A\u5BC6\u7801",
      title: shown ? "\u9690\u85CF\u5BC6\u7801" : "\u663E\u793A\u5BC6\u7801",
      className: "absolute inset-y-0 right-0 flex w-8 items-center justify-center text-neutral-400"
    },
    shown ? /* @__PURE__ */ h("svg", { width: "18", height: "18", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "1.8", strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true" }, /* @__PURE__ */ h("path", { d: "M3 3l18 18" }), /* @__PURE__ */ h("path", { d: "M10.6 5.2A9.8 9.8 0 0 1 12 5c7 0 10 7 10 7a17 17 0 0 1-2.2 3.2M6.2 6.2C4 7.8 2 12 2 12s3 7 10 7a9.7 9.7 0 0 0 5.2-1.4" }), /* @__PURE__ */ h("path", { d: "M9.9 9.9a3 3 0 0 0 4.2 4.2" })) : /* @__PURE__ */ h("svg", { width: "18", height: "18", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "1.8", strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true" }, /* @__PURE__ */ h("path", { d: "M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z" }), /* @__PURE__ */ h("circle", { cx: "12", cy: "12", r: "3" }))
  )), hint ? /* @__PURE__ */ h("span", { className: "mt-1 block text-[12px] text-neutral-400" }, hint) : null);
}
function CodeInput({ label, email, purpose, value, onChange, testId }) {
  const toastCtx = useToast();
  const toast = toastCtx.show;
  const [sending, setSending] = React.useState(false);
  const [sent, setSent] = React.useState(false);
  const send = async () => {
    setSending(true);
    const res = await sendOtp(purpose, email);
    setSending(false);
    setSent(res.ok);
    if (toast) toast(res.message || (res.ok ? "\u9A8C\u8BC1\u7801\u5DF2\u53D1\u9001" : "\u53D1\u9001\u5931\u8D25"));
  };
  return /* @__PURE__ */ h("div", null, /* @__PURE__ */ h("span", { className: "mb-1.5 block text-[13px] font-medium text-neutral-700" }, label), /* @__PURE__ */ h("div", { className: "flex gap-2" }, /* @__PURE__ */ h(
    "input",
    {
      value,
      onChange: (e) => onChange(e.target.value),
      inputMode: "numeric",
      maxLength: 6,
      placeholder: "6 \u4F4D\u9A8C\u8BC1\u7801",
      "data-testid": testId,
      className: "w-full rounded-xl border border-neutral-200 bg-white px-3.5 py-2.5 text-[15px] tracking-widest text-neutral-900 placeholder:text-neutral-400 outline-none transition-colors focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/10"
    }
  ), /* @__PURE__ */ h(
    UI.Button,
    {
      variant: "secondary",
      onClick: send,
      disabled: sending || !email,
      testId: testId + "-send"
    },
    sending ? "\u53D1\u9001\u4E2D\u2026" : sent ? "\u91CD\u65B0\u53D1\u9001" : "\u83B7\u53D6\u9A8C\u8BC1\u7801"
  )));
}
function AuthScreen({ onAuthed }) {
  const toastCtx = useToast();
  const toast = toastCtx.show;
  const [initialized, setInitialized] = React.useState(null);
  const [mode, setMode] = React.useState("login");
  const [loginWay, setLoginWay] = React.useState("password");
  const [username, setUsername] = React.useState("");
  const [password, setPassword2] = React.useState("");
  const [nickname, setNickname] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [code, setCode] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [mailReady, setMailReady] = React.useState(false);
  const [otpEnabled, setOtpEnabled] = React.useState(true);
  const [showPassword, setShowPassword] = React.useState(false);
  const [forgot, setForgot] = React.useState(false);
  const [resetCode, setResetCode] = React.useState("");
  const [resetPassword, setResetPassword] = React.useState("");
  const [showResetPassword, setShowResetPassword] = React.useState(false);
  const [guest, setGuest] = React.useState(false);
  React.useEffect(() => {
    isSiteInitialized().then(setInitialized);
    isMailReady().then(setMailReady);
    getSiteSettings().then((s) => setOtpEnabled(s.otpLoginEnabled !== false));
  }, []);
  const otpReady = mailReady && otpEnabled;
  if (initialized === false) {
    return /* @__PURE__ */ h(OnboardingWizard, { onDone: () => {
      setInitialized(true);
      if (onAuthed) onAuthed();
    } });
  }
  const submit = async () => {
    setBusy(true);
    try {
      if (forgot) {
        const res = await completePasswordReset(email, resetCode, resetPassword);
        if (toast) toast(res.ok ? "\u5BC6\u7801\u5DF2\u91CD\u7F6E\uFF0C\u8BF7\u7528\u65B0\u5BC6\u7801\u767B\u5F55" : res.message);
        if (res.ok) {
          setForgot(false);
          setResetCode("");
          setResetPassword("");
          setLoginWay("password");
        }
        return;
      }
      if (mode === "login") {
        if (loginWay === "code") {
          const res2 = await loginByEmailCode(email, code);
          if (res2.ok) {
            if (toast) toast("\u6B22\u8FCE\u56DE\u6765");
            if (onAuthed) onAuthed();
          } else if (toast) {
            toast(res2.message || "\u767B\u5F55\u5931\u8D25");
          }
          return;
        }
        const res = await loginByIdentifier(username.trim(), password);
        if (res.ok) {
          if (toast) toast("\u6B22\u8FCE\u56DE\u6765");
          if (onAuthed) onAuthed();
        } else if (toast) {
          toast(res.message || "\u767B\u5F55\u5931\u8D25");
        }
        return;
      }
      if (mode === "register") {
        if (username.trim().length < 3) {
          if (toast) toast("\u7528\u6237\u540D\u81F3\u5C11 3 \u4F4D");
          return;
        }
        if (password.length < 6) {
          if (toast) toast("\u5BC6\u7801\u81F3\u5C11 6 \u4F4D");
          return;
        }
        if (otpReady) {
          if (!email.trim()) {
            if (toast) toast("\u8BF7\u5148\u586B\u5199\u90AE\u7BB1\u5E76\u83B7\u53D6\u9A8C\u8BC1\u7801");
            return;
          }
          const check = await verifyOtp("register", email, code, { consume: false });
          if (!check.ok) {
            if (toast) toast(check.message || "\u9A8C\u8BC1\u7801\u4E0D\u6B63\u786E");
            return;
          }
        }
        const res = await registerAccount({
          username: username.trim(),
          password,
          nickname: nickname.trim(),
          email: email.trim()
        });
        if (res.ok) {
          if (otpReady && email.trim()) await consumeOtp("register", email);
          if (toast) toast("\u6CE8\u518C\u6210\u529F");
          if (onAuthed) onAuthed();
        } else if (toast) {
          toast(res.message || "\u6CE8\u518C\u5931\u8D25");
        }
      }
    } finally {
      setBusy(false);
    }
  };
  const tabs = [
    { value: "login", label: "\u767B\u5F55" },
    { value: "register", label: "\u6CE8\u518C" }
  ];
  return /* @__PURE__ */ h("div", { className: "page-safe-top-lg flex min-h-screen flex-col px-6 pb-10" }, /* @__PURE__ */ h(SiteBrand, { variant: "hero" }), forgot ? /* @__PURE__ */ h(Fragment, null, /* @__PURE__ */ h("p", { className: "mb-5 text-[16px] font-semibold text-neutral-900" }, "\u627E\u56DE\u5BC6\u7801"), /* @__PURE__ */ h("div", { className: "flex flex-col gap-4" }, /* @__PURE__ */ h(
    UI.Input,
    {
      label: "\u6CE8\u518C\u90AE\u7BB1",
      type: "email",
      value: email,
      onChange: setEmail,
      placeholder: "\u7ED1\u5B9A\u8FC7\u7684\u90AE\u7BB1",
      testId: "forgot-email"
    }
  ), /* @__PURE__ */ h(
    CodeInput,
    {
      label: "\u91CD\u7F6E\u9A8C\u8BC1\u7801",
      email,
      purpose: "reset",
      value: resetCode,
      onChange: setResetCode,
      testId: "forgot-code"
    }
  ), /* @__PURE__ */ h(
    PasswordInput,
    {
      label: "\u65B0\u5BC6\u7801",
      value: resetPassword,
      onChange: setResetPassword,
      placeholder: "\u81F3\u5C11 6 \u4F4D",
      testId: "forgot-password",
      shown: showResetPassword,
      onToggle: () => setShowResetPassword((v) => !v)
    }
  )), /* @__PURE__ */ h("div", { className: "mt-8 flex gap-3" }, /* @__PURE__ */ h(
    UI.Button,
    {
      variant: "secondary",
      onClick: () => setForgot(false),
      testId: "forgot-cancel"
    },
    "\u8FD4\u56DE"
  ), /* @__PURE__ */ h(UI.Button, { full: true, onClick: submit, disabled: busy, testId: "forgot-submit" }, busy ? "\u8BF7\u7A0D\u5019\u2026" : "\u91CD\u7F6E\u5BC6\u7801"))) : /* @__PURE__ */ h(Fragment, null, /* @__PURE__ */ h(
    "div",
    {
      className: "inline-flex shrink-0 rounded-xl bg-neutral-100 p-1",
      "data-testid": "auth-mode-root"
    },
    tabs.map((t) => /* @__PURE__ */ h(
      "button",
      {
        key: t.value,
        type: "button",
        onClick: () => setMode(t.value),
        "data-testid": `auth-mode-${t.value}`,
        className: `rounded-lg px-5 py-1.5 text-[14px] font-medium transition-colors ${mode === t.value ? "bg-white text-neutral-900 shadow-sm" : "text-neutral-500 hover:text-neutral-700"}`
      },
      t.label
    ))
  ), /* @__PURE__ */ h("div", { className: "flex flex-col gap-4" }, mode === "login" && loginWay === "code" ? /* @__PURE__ */ h(Fragment, null, /* @__PURE__ */ h(
    UI.Input,
    {
      label: "\u90AE\u7BB1",
      type: "email",
      value: email,
      onChange: setEmail,
      placeholder: "\u5DF2\u7ED1\u5B9A\u7684\u90AE\u7BB1",
      testId: "auth-email"
    }
  ), /* @__PURE__ */ h(
    CodeInput,
    {
      label: "\u9A8C\u8BC1\u7801",
      email,
      purpose: "login",
      value: code,
      onChange: setCode,
      testId: "auth-code"
    }
  )) : mode === "login" ? /* @__PURE__ */ h(Fragment, null, /* @__PURE__ */ h(
    UI.Input,
    {
      label: "\u7528\u6237\u540D\u6216\u90AE\u7BB1",
      value: username,
      onChange: setUsername,
      placeholder: "\u7528\u6CE8\u518C\u65F6\u7684\u7528\u6237\u540D\u6216\u90AE\u7BB1\u90FD\u53EF\u4EE5",
      testId: "auth-username",
      hint: "\u7528\u6237\u540D\u548C\u90AE\u7BB1\u90FD\u80FD\u767B\u5F55"
    }
  ), /* @__PURE__ */ h(
    PasswordInput,
    {
      label: "\u5BC6\u7801",
      value: password,
      onChange: setPassword2,
      placeholder: "\u8F93\u5165\u5BC6\u7801",
      testId: "auth-password",
      shown: showPassword,
      onToggle: () => setShowPassword((v) => !v)
    }
  )) : /* @__PURE__ */ h(Fragment, null, /* @__PURE__ */ h(
    UI.Input,
    {
      label: "\u7528\u6237\u540D",
      value: username,
      onChange: setUsername,
      placeholder: "\u7528\u4E8E\u767B\u5F55\u7684\u7528\u6237\u540D",
      testId: "auth-username",
      hint: "3 \u4F4D\u4EE5\u4E0A\uFF0C\u6CE8\u518C\u540E\u4E0D\u53EF\u4FEE\u6539"
    }
  ), /* @__PURE__ */ h(
    UI.Input,
    {
      label: "\u90AE\u7BB1\uFF08\u9009\u586B\uFF09",
      type: "email",
      value: email,
      onChange: setEmail,
      placeholder: "\u7ED1\u5B9A\u540E\u53EF\u7528\u90AE\u7BB1\u767B\u5F55",
      testId: "auth-reg-email",
      hint: "\u7ED1\u5B9A\u90AE\u7BB1\u540E\u5373\u53EF\u7528\u90AE\u7BB1\u767B\u5F55\uFF0C\u4E5F\u80FD\u627E\u56DE\u5BC6\u7801"
    }
  ), /* @__PURE__ */ h(
    UI.Input,
    {
      label: "\u6635\u79F0\uFF08\u9009\u586B\uFF09",
      value: nickname,
      onChange: setNickname,
      placeholder: "\u600E\u4E48\u79F0\u547C\u4F60\uFF08\u9009\u586B\uFF09",
      testId: "auth-nickname"
    }
  ), /* @__PURE__ */ h(
    PasswordInput,
    {
      label: "\u5BC6\u7801",
      value: password,
      onChange: setPassword2,
      placeholder: "\u81F3\u5C11 6 \u4F4D",
      testId: "auth-password",
      shown: showPassword,
      onToggle: () => setShowPassword((v) => !v)
    }
  ), otpReady ? /* @__PURE__ */ h(Fragment, null, /* @__PURE__ */ h(
    UI.Input,
    {
      label: "\u90AE\u7BB1\uFF08\u7528\u4E8E\u627E\u56DE\u5BC6\u7801\uFF09",
      type: "email",
      value: email,
      onChange: setEmail,
      placeholder: "\u7ED1\u5B9A\u540E\u53EF\u63A5\u6536\u9A8C\u8BC1\u7801",
      testId: "auth-email"
    }
  ), /* @__PURE__ */ h(
    CodeInput,
    {
      label: "\u90AE\u7BB1\u9A8C\u8BC1\u7801",
      email,
      purpose: "register",
      value: code,
      onChange: setCode,
      testId: "auth-code"
    }
  )) : null)), /* @__PURE__ */ h("div", { className: "mt-4 flex items-center justify-between gap-3" }, mode === "login" && otpReady ? /* @__PURE__ */ h(
    "div",
    {
      className: "inline-flex w-fit rounded-xl bg-neutral-100 p-1",
      "data-testid": "auth-way-root"
    },
    [
      { value: "password", label: "\u5BC6\u7801\u767B\u5F55" },
      { value: "code", label: "\u9A8C\u8BC1\u7801\u767B\u5F55" }
    ].map((t) => /* @__PURE__ */ h(
      "button",
      {
        key: t.value,
        type: "button",
        onClick: () => setLoginWay(t.value),
        "data-testid": `auth-way-${t.value}`,
        className: `rounded-lg px-4 py-1.5 text-[13px] font-medium transition-colors ${loginWay === t.value ? "bg-white text-neutral-900 shadow-sm" : "text-neutral-500 hover:text-neutral-700"}`
      },
      t.label
    ))
  ) : null, mode === "login" && otpReady ? /* @__PURE__ */ h(
    "button",
    {
      type: "button",
      onClick: () => setForgot(true),
      "data-testid": "auth-forgot",
      className: "shrink-0 text-[13px] font-medium text-emerald-800"
    },
    "\u5FD8\u8BB0\u5BC6\u7801\uFF1F"
  ) : null), /* @__PURE__ */ h("div", { className: "mt-6" }, /* @__PURE__ */ h(UI.Button, { full: true, onClick: submit, disabled: busy, testId: "auth-submit" }, busy ? "\u8BF7\u7A0D\u5019\u2026" : mode === "login" ? "\u767B\u5F55" : "\u6CE8\u518C\u5E76\u767B\u5F55")), /* @__PURE__ */ h("div", { className: "mt-3" }, /* @__PURE__ */ h(
    UI.Button,
    {
      full: true,
      variant: "secondary",
      onClick: () => {
        enterGuest();
        if (onAuthed) onAuthed();
      },
      testId: "auth-guest"
    },
    "\u6E38\u5BA2\u8FDB\u5165"
  )), /* @__PURE__ */ h("p", { className: "mt-2 text-center text-[12px] leading-relaxed text-neutral-400" }, "\u6E38\u5BA2\u8FDB\u5165\uFF0C\u53EA\u80FD\u67E5\u770B\uFF0C\u65E0\u6CD5\u4F7F\u7528\u9700\u8981\u8D26\u53F7\u7684\u529F\u80FD\uFF08\u53D1\u5E03\u3001\u6211\u7684\u7B49\uFF09\u3002"), /* @__PURE__ */ h("p", { className: "mt-4 text-center text-[12px] leading-relaxed text-neutral-400" }, mode === "register" ? "\u5E94\u7528\u521B\u5EFA\u8005\u7684\u9996\u4E2A\u6CE8\u518C\u8D26\u53F7\u5C06\u81EA\u52A8\u6210\u4E3A\u7BA1\u7406\u5458\uFF0C\u53EF\u5728\u300C\u6211\u7684\u300D\u8FDB\u5165\u7BA1\u7406\u53F0\uFF1B\u4E4B\u540E\u6CE8\u518C\u7684\u8D26\u53F7\u5747\u4E3A\u666E\u901A\u7528\u6237\u3002" : "\u6CE8\u518C\u540E\u5373\u53EF\u53D1\u5E03\u9080\u8BF7\u7801\uFF1B\u7BA1\u7406\u5458\u8D26\u53F7\u53EF\u5728\u300C\u6211\u7684\u300D\u8FDB\u5165\u7BA1\u7406\u53F0\u3002")));
}
function AccountSecurityCard({ user }) {
  const toastCtx = useToast();
  const toast = toastCtx.show;
  const [oldPassword, setOldPassword] = React.useState("");
  const [newPassword, setNewPassword] = React.useState("");
  const [confirm, setConfirm] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [email, setEmail] = React.useState("");
  const [savingEmail, setSavingEmail] = React.useState(false);
  React.useEffect(() => {
    if (!user || !user.id) return;
    getUserPref(user.id).then((p) => setEmail(p.email || ""));
  }, [user && user.id]);
  const submit = async () => {
    if (newPassword !== confirm) {
      if (toast) toast("\u4E24\u6B21\u8F93\u5165\u7684\u65B0\u5BC6\u7801\u4E0D\u4E00\u81F4");
      return;
    }
    setBusy(true);
    const res = await changePassword(user.id, oldPassword, newPassword);
    setBusy(false);
    if (res.ok) {
      setOldPassword("");
      setNewPassword("");
      setConfirm("");
      if (toast) toast("\u5BC6\u7801\u5DF2\u4FEE\u6539");
    } else if (toast) {
      toast(res.message || "\u5BC6\u7801\u4FEE\u6539\u5931\u8D25");
    }
  };
  const saveEmail = async () => {
    setSavingEmail(true);
    await saveUserPref(user.id, { email: email.trim() });
    setSavingEmail(false);
    if (toast) toast("\u8D26\u53F7\u90AE\u7BB1\u5DF2\u4FDD\u5B58");
  };
  return /* @__PURE__ */ h("div", { className: "mt-6 flex flex-col gap-3", "data-testid": "account-security-card" }, /* @__PURE__ */ h("div", { className: "rounded-2xl border border-neutral-100 bg-white p-4 shadow-sm" }, /* @__PURE__ */ h("p", { className: "text-[15px] font-semibold text-neutral-900" }, "\u4FEE\u6539\u5BC6\u7801"), /* @__PURE__ */ h("p", { className: "mt-1 text-[12px] text-neutral-400" }, "\u7528\u4E8E\u4FDD\u62A4\u8D26\u53F7\uFF0C\u5EFA\u8BAE\u5B9A\u671F\u66F4\u6362"), /* @__PURE__ */ h("div", { className: "mt-3 flex flex-col gap-3" }, /* @__PURE__ */ h(
    UI.Input,
    {
      label: "\u539F\u5BC6\u7801",
      type: "password",
      value: oldPassword,
      onChange: setOldPassword,
      placeholder: "\u8F93\u5165\u5F53\u524D\u5BC6\u7801",
      testId: "account-old-password"
    }
  ), /* @__PURE__ */ h(
    UI.Input,
    {
      label: "\u65B0\u5BC6\u7801",
      type: "password",
      value: newPassword,
      onChange: setNewPassword,
      placeholder: "\u81F3\u5C11 6 \u4F4D",
      testId: "account-new-password"
    }
  ), /* @__PURE__ */ h(
    UI.Input,
    {
      label: "\u786E\u8BA4\u65B0\u5BC6\u7801",
      type: "password",
      value: confirm,
      onChange: setConfirm,
      placeholder: "\u518D\u8F93\u5165\u4E00\u6B21",
      testId: "account-confirm-password"
    }
  )), /* @__PURE__ */ h("div", { className: "mt-4" }, /* @__PURE__ */ h(
    UI.Button,
    {
      full: true,
      onClick: submit,
      disabled: busy || !oldPassword || !newPassword,
      testId: "account-password-submit"
    },
    busy ? "\u63D0\u4EA4\u4E2D\u2026" : "\u786E\u8BA4\u4FEE\u6539"
  ))), /* @__PURE__ */ h("div", { className: "rounded-2xl border border-neutral-100 bg-white p-4 shadow-sm" }, /* @__PURE__ */ h("p", { className: "text-[15px] font-semibold text-neutral-900" }, "\u8D26\u53F7\u90AE\u7BB1"), /* @__PURE__ */ h("p", { className: "mt-1 text-[12px] text-neutral-400" }, "\u7528\u4E8E\u63A5\u6536\u9A8C\u8BC1\u7801\u4E0E\u627E\u56DE\u5BC6\u7801\uFF08\u9700\u7BA1\u7406\u5458\u5DF2\u542F\u7528\u90AE\u4EF6\u901A\u9053\uFF09"), /* @__PURE__ */ h("div", { className: "mt-3" }, /* @__PURE__ */ h(
    UI.Input,
    {
      label: "\u90AE\u7BB1",
      type: "email",
      value: email,
      onChange: setEmail,
      placeholder: "your@example.com",
      testId: "account-email"
    }
  )), /* @__PURE__ */ h("div", { className: "mt-3" }, /* @__PURE__ */ h(
    UI.Button,
    {
      full: true,
      variant: "secondary",
      onClick: saveEmail,
      disabled: savingEmail,
      testId: "account-email-save"
    },
    savingEmail ? "\u4FDD\u5B58\u4E2D\u2026" : "\u4FDD\u5B58\u90AE\u7BB1"
  ))));
}
function AdminSitePanel() {
  const toastCtx = useToast();
  const toast = toastCtx.show;
  const [site, setSite] = React.useState(null);
  const [origin, setOrigin] = React.useState(null);
  const [saving, setSaving] = React.useState(false);
  const [wizard, setWizard] = React.useState(false);
  const [wlInput, setWlInput] = React.useState("");
  const [linkName, setLinkName] = React.useState("");
  const [linkUrl, setLinkUrl] = React.useState("");
  React.useEffect(() => {
    getSiteSettings().then((s) => {
      setSite(s);
      setOrigin(s);
    });
  }, []);
  if (!site) {
    return /* @__PURE__ */ h("div", { className: "mt-4 flex flex-col gap-3" }, /* @__PURE__ */ h("div", { className: "h-20 animate-pulse rounded-2xl bg-neutral-100" }));
  }
  const set = (patch) => setSite((prev) => ({ ...prev, ...patch }));
  const wlList = Array.isArray(site.emailWhitelist) ? site.emailWhitelist : [];
  const addWhitelist = () => {
    const item = wlInput.trim();
    if (!item) return;
    if (wlList.some((x) => String(x).toLowerCase() === item.toLowerCase())) {
      if (toast) toast("\u8BE5\u6761\u76EE\u5DF2\u5728\u767D\u540D\u5355\u4E2D");
      return;
    }
    set({ emailWhitelist: wlList.concat([item]) });
    setWlInput("");
  };
  const removeWhitelist = (item) => {
    set({ emailWhitelist: wlList.filter((x) => x !== item) });
  };
  const linkList = Array.isArray(site.aboutLinks) ? site.aboutLinks : [];
  const addLink = () => {
    const name = linkName.trim();
    const url = linkUrl.trim();
    if (!name) {
      if (toast) toast("\u8BF7\u586B\u5199\u53CB\u94FE\u540D\u79F0");
      return;
    }
    if (!url) {
      if (toast) toast("\u8BF7\u586B\u5199\u53CB\u94FE\u5730\u5740");
      return;
    }
    if (linkList.some((x) => String(x.url || "") === url)) {
      if (toast) toast("\u8BE5\u53CB\u94FE\u5730\u5740\u5DF2\u5B58\u5728");
      return;
    }
    set({ aboutLinks: linkList.concat([{ name, url }]) });
    setLinkName("");
    setLinkUrl("");
  };
  const removeLink = (item) => {
    set({ aboutLinks: linkList.filter((x) => x.url !== item.url) });
  };
  const save = async () => {
    setSaving(true);
    const next = withAgreementUpdates(site, origin);
    await saveSiteSettings(next);
    setSite(next);
    setOrigin(next);
    setSaving(false);
    if (toast) toast("\u7AD9\u70B9\u8BBE\u7F6E\u5DF2\u4FDD\u5B58");
  };
  return /* @__PURE__ */ h("div", { className: "mt-4 flex flex-col gap-3", "data-testid": "admin-site-panel" }, /* @__PURE__ */ h("div", { className: "rounded-2xl border border-neutral-100 bg-white p-4 shadow-sm" }, /* @__PURE__ */ h("p", { className: "text-[15px] font-semibold text-neutral-900" }, "\u57FA\u7840\u5C55\u793A"), /* @__PURE__ */ h("p", { className: "mt-1 text-[12px] text-neutral-400" }, "\u7AD9\u70B9\u540D\u79F0\u3001\u6807\u8BC6\u4E0E\u4ECB\u7ECD"), /* @__PURE__ */ h("div", { className: "mt-3 flex flex-col gap-3" }, /* @__PURE__ */ h(
    UI.Input,
    {
      label: "\u7AD9\u70B9\u540D\u79F0",
      value: site.siteName,
      onChange: (v) => set({ siteName: v }),
      placeholder: "\u9080\u8BF7\u7801\u5206\u4EAB\u7AD9",
      testId: "site-name"
    }
  ), /* @__PURE__ */ h(
    UI.Textarea,
    {
      label: "\u7AD9\u70B9\u4ECB\u7ECD",
      value: site.siteIntro,
      onChange: (v) => set({ siteIntro: v }),
      placeholder: "\u4E00\u53E5\u8BDD\u4ECB\u7ECD\u4F60\u7684\u7AD9\u70B9",
      testId: "site-intro"
    }
  )), /* @__PURE__ */ h("div", { className: "mt-4" }, /* @__PURE__ */ h(
    ImagePicker,
    {
      label: "\u7AD9\u70B9 Logo",
      value: site.siteLogo,
      onChange: (v) => set({ siteLogo: v }),
      testId: "site-logo"
    }
  ))), /* @__PURE__ */ h("div", { className: "rounded-2xl border border-neutral-100 bg-white p-4 shadow-sm" }, /* @__PURE__ */ h("p", { className: "text-[15px] font-semibold text-neutral-900" }, "\u663E\u793A\u5F00\u5173"), /* @__PURE__ */ h("div", { className: "mt-3 flex flex-col gap-3" }, /* @__PURE__ */ h(
    Switch,
    {
      label: "\u6F14\u793A\u6A21\u5F0F",
      hint: "\u5F00\u542F\u540E\u5C55\u793A\u5185\u7F6E\u7684\u793A\u4F8B\u6570\u636E\uFF08\u793A\u4F8B\u7528\u6237 / \u9080\u8BF7\u7801 / \u6D3B\u52A8 / \u901A\u77E5\uFF09\uFF1B\u5173\u95ED\u540E\u793A\u4F8B\u6570\u636E\u4E0D\u51FA\u73B0\u5728\u5404\u4E2A\u5217\u8868\u4E0E\u7EDF\u8BA1\u91CC",
      checked: site.demoMode === true,
      onChange: (v) => set({ demoMode: v }),
      testId: "site-demo-mode"
    }
  ), /* @__PURE__ */ h(
    Switch,
    {
      label: "\u7801\u5E93\u9875\u663E\u793A\u7AD9\u70B9\u4FE1\u606F\u6761",
      hint: "\u5728\u7801\u5E93\u9875\u9876\u90E8\u5C55\u793A logo \u4E0E\u7AD9\u70B9\u540D\u79F0",
      checked: site.showSiteBar !== false,
      onChange: (v) => set({ showSiteBar: v }),
      testId: "site-show-bar"
    }
  ), /* @__PURE__ */ h(
    Switch,
    {
      label: "\u767B\u5F55\u9875\u663E\u793A\u7AD9\u70B9\u4ECB\u7ECD",
      hint: "\u5173\u95ED\u540E\u767B\u5F55\u9875\u53EA\u663E\u793A\u7AD9\u70B9\u540D\u79F0",
      checked: site.showIntroOnLogin !== false,
      onChange: (v) => set({ showIntroOnLogin: v }),
      testId: "site-show-intro"
    }
  ), /* @__PURE__ */ h(
    Switch,
    {
      label: "\u542F\u7528\u9A8C\u8BC1\u7801\u767B\u5F55 / \u6CE8\u518C",
      hint: "\u5F00\u542F\u4E14\u90AE\u4EF6\u901A\u9053\u53EF\u7528\u65F6\uFF0C\u767B\u5F55\u9875\u663E\u793A\u300C\u9A8C\u8BC1\u7801\u767B\u5F55\u300D\u3001\u6CE8\u518C\u9875\u663E\u793A\u90AE\u7BB1\u9A8C\u8BC1\u7801\uFF1B\u5173\u95ED\u540E\u7EDF\u4E00\u9690\u85CF\u8FD9\u4E9B\u5165\u53E3",
      checked: site.otpLoginEnabled !== false,
      onChange: (v) => set({ otpLoginEnabled: v }),
      testId: "site-otp-login"
    }
  ))), /* @__PURE__ */ h("div", { className: "rounded-2xl border border-neutral-100 bg-white p-4 shadow-sm" }, /* @__PURE__ */ h("p", { className: "text-[15px] font-semibold text-neutral-900" }, "\u5173\u4E8E\u9875"), /* @__PURE__ */ h("p", { className: "mt-1 text-[12px] leading-relaxed text-neutral-400" }, "\u300C\u6211\u7684\u300D\u9875\u9762\u91CC\u7684\u300C\u5173\u4E8E\u672C\u7AD9\u300D\u5165\u53E3\u3002\u5173\u95ED\u540E\u8BE5\u5165\u53E3\u4E0D\u518D\u663E\u793A\uFF0C\u534F\u8BAE\u5165\u53E3\u7531\u5404\u81EA\u7684\u5F00\u5173\u63A7\u5236\u3002"), /* @__PURE__ */ h("div", { className: "mt-3 flex flex-col gap-3" }, /* @__PURE__ */ h(
    Switch,
    {
      label: "\u5728\u300C\u6211\u7684\u300D\u4E2D\u663E\u793A\u5173\u4E8E\u9875",
      hint: "\u5173\u95ED\u540E\u300C\u5173\u4E8E\u672C\u7AD9\u300D\u5165\u53E3\u4E0D\u518D\u663E\u793A\uFF1B\u4E09\u4E2A\u534F\u8BAE\u5404\u6709\u72EC\u7ACB\u5F00\u5173",
      checked: site.aboutEnabled !== false,
      onChange: (v) => set({ aboutEnabled: v }),
      testId: "site-about-enabled"
    }
  ), /* @__PURE__ */ h(
    UI.Textarea,
    {
      label: "\u5173\u4E8E\u9875\u8865\u5145\u8BF4\u660E",
      value: site.aboutContent,
      onChange: (v) => set({ aboutContent: v }),
      placeholder: "\u4F8B\u5982\uFF1A\u672C\u7AD9\u53EA\u505A\u9080\u8BF7\u7801\u7684\u53D1\u5E03\u4E0E\u5C55\u793A\uFF0C\u4E0D\u4EE3\u53D1\u4EFB\u4F55\u5956\u52B1\u3002",
      testId: "site-about-content"
    }
  ), /* @__PURE__ */ h(
    UI.Input,
    {
      label: "\u8054\u7CFB\u65B9\u5F0F",
      value: site.aboutContact,
      onChange: (v) => set({ aboutContact: v }),
      placeholder: "\u90AE\u7BB1\u6216\u5FAE\u4FE1\uFF0C\u9009\u586B",
      testId: "site-about-contact"
    }
  ), /* @__PURE__ */ h(
    UI.Input,
    {
      label: "\u9879\u76EE\u5730\u5740",
      value: site.aboutUrl || "",
      onChange: (v) => set({ aboutUrl: v }),
      placeholder: "https://example.com\uFF0C\u9009\u586B",
      testId: "site-about-url",
      hint: "\u672C\u7AD9\u7684\u8BBF\u95EE\u5730\u5740\uFF0C\u5C55\u793A\u5728\u300C\u5173\u4E8E\u672C\u7AD9\u300D\u9875\uFF0C\u65B9\u4FBF\u8BBF\u5BA2\u76F4\u63A5\u6253\u5F00"
    }
  )), /* @__PURE__ */ h("div", { className: "mt-4 border-t border-neutral-100 pt-4" }, /* @__PURE__ */ h("p", { className: "text-[13px] font-medium text-neutral-700" }, "\u53CB\u94FE\u5730\u5740"), /* @__PURE__ */ h("p", { className: "mt-1 text-[12px] leading-relaxed text-neutral-400" }, "\u5728\u300C\u5173\u4E8E\u672C\u7AD9\u300D\u9875\u5C55\u793A\u7684\u53CB\u60C5\u94FE\u63A5\uFF0C\u586B\u5199\u540D\u79F0\u4E0E\u5730\u5740\u5373\u53EF\u3002"), /* @__PURE__ */ h("div", { className: "mt-3 flex flex-col gap-2" }, /* @__PURE__ */ h(
    UI.Input,
    {
      label: "\u53CB\u94FE\u540D\u79F0",
      value: linkName,
      onChange: setLinkName,
      placeholder: "\u4F8B\u5982\uFF1A\u67D0\u67D0\u7684\u535A\u5BA2",
      testId: "site-link-name"
    }
  ), /* @__PURE__ */ h(
    UI.Input,
    {
      label: "\u53CB\u94FE\u5730\u5740",
      value: linkUrl,
      onChange: setLinkUrl,
      placeholder: "https://example.com",
      testId: "site-link-url"
    }
  ), /* @__PURE__ */ h(
    UI.Button,
    {
      full: true,
      variant: "secondary",
      onClick: addLink,
      disabled: !linkName.trim() || !linkUrl.trim(),
      testId: "site-link-add"
    },
    "\u6DFB\u52A0\u53CB\u94FE"
  )), linkList.length ? /* @__PURE__ */ h("div", { className: "mt-3 flex flex-wrap gap-2", "data-testid": "site-link-list" }, linkList.map((item) => /* @__PURE__ */ h("span", { key: item.url, className: "nf-chip" }, /* @__PURE__ */ h("span", { className: "truncate" }, item.name), /* @__PURE__ */ h(
    "button",
    {
      type: "button",
      onClick: () => removeLink(item),
      "data-testid": `site-link-remove-${item.url}`,
      "aria-label": `\u79FB\u9664 ${item.name}`,
      className: "nf-chip-remove"
    },
    "\xD7"
  )))) : /* @__PURE__ */ h("p", { className: "mt-3 text-[12px] text-neutral-400" }, "\u6682\u672A\u6DFB\u52A0\u53CB\u94FE"))), /* @__PURE__ */ h("div", { className: "rounded-2xl border border-neutral-100 bg-white p-4 shadow-sm" }, /* @__PURE__ */ h("p", { className: "text-[15px] font-semibold text-neutral-900" }, "\u534F\u8BAE\u4E0E\u987B\u77E5"), /* @__PURE__ */ h("p", { className: "mt-1 text-[12px] leading-relaxed text-neutral-400" }, "\u9690\u79C1\u534F\u8BAE\u3001\u4F7F\u7528\u987B\u77E5\u3001\u670D\u52A1\u6761\u6B3E\u7684\u6B63\u6587\u4E0E\u7248\u672C\u5728\u8FD9\u91CC\u7EF4\u62A4\u3002\u6B63\u6587\u6539\u52A8\u5E76\u4FDD\u5B58\u540E\uFF0C \u300C\u5173\u4E8E\u672C\u7AD9\u300D\u9875\u91CC\u7684\u5BF9\u5E94\u534F\u8BAE\u7ACB\u5373\u663E\u793A\u65B0\u5185\u5BB9\uFF0C\u5E76\u81EA\u52A8\u8BB0\u5F55\u65B0\u7684\u66F4\u65B0\u65F6\u95F4\u4E0E\u7248\u672C\u3002"), /* @__PURE__ */ h("div", { className: "mt-3 flex flex-col gap-3" }, AGREEMENT_KEYS.map((key) => {
    const item = site.agreements[key] || defaultAgreement(key);
    const patchAgreement = (patch) => set({
      agreements: {
        ...site.agreements,
        [key]: { ...item, ...patch }
      }
    });
    return /* @__PURE__ */ h(
      "div",
      {
        key,
        className: "rounded-xl border border-neutral-100 bg-neutral-50 p-3",
        "data-testid": `site-agreement-${key}`
      },
      /* @__PURE__ */ h(
        Switch,
        {
          label: AGREEMENT_META[key].label,
          hint: `\u5728\u300C\u5173\u4E8E\u672C\u7AD9\u300D\u9875\u4E2D\u53D1\u5E03\u300C${AGREEMENT_META[key].label}\u300D`,
          checked: item.enabled !== false,
          onChange: (v) => patchAgreement({ enabled: v }),
          testId: `site-agreement-${key}-enabled`
        }
      ),
      /* @__PURE__ */ h("div", { className: "mt-3" }, /* @__PURE__ */ h(
        UI.Input,
        {
          label: "\u7248\u672C\u53F7",
          value: item.version,
          onChange: (v) => patchAgreement({ version: v }),
          placeholder: "1.0",
          testId: `site-agreement-${key}-version`
        }
      )),
      /* @__PURE__ */ h("div", { className: "mt-3" }, /* @__PURE__ */ h(
        UI.Textarea,
        {
          label: "\u534F\u8BAE\u6B63\u6587",
          value: item.content,
          onChange: (v) => patchAgreement({ content: v }),
          placeholder: "\u652F\u6301\u6362\u884C\u5206\u6BB5",
          testId: `site-agreement-${key}-content`
        }
      )),
      /* @__PURE__ */ h("p", { className: "mt-2 text-[12px] text-neutral-400" }, item.updatedAt ? `\u6700\u8FD1\u66F4\u65B0\uFF1A${fmtDate(item.updatedAt)}` : "\u5C1A\u672A\u4FEE\u6539\u8FC7\u5185\u5BB9"),
      item.history && item.history.length ? /* @__PURE__ */ h("div", { className: "mt-1 flex flex-col gap-1" }, item.history.slice().reverse().map((entry, i) => /* @__PURE__ */ h("p", { key: `${entry.updatedAt}-${i}`, className: "text-[12px] text-neutral-400" }, "v", entry.version, " \xB7 ", fmtDate(entry.updatedAt), " \u66F4\u65B0"))) : null
    );
  }))), /* @__PURE__ */ h("div", { className: "rounded-2xl border border-neutral-100 bg-white p-4 shadow-sm" }, /* @__PURE__ */ h("p", { className: "text-[15px] font-semibold text-neutral-900" }, "\u90AE\u7BB1\u767D\u540D\u5355"), /* @__PURE__ */ h("p", { className: "mt-1 text-[12px] leading-relaxed text-neutral-400" }, "\u4EE5 @ \u5F00\u5934\u6309\u540E\u7F00\u5339\u914D\uFF08\u5982 @company.com\uFF09\uFF1B\u5426\u5219\u6309\u5B8C\u6574\u5730\u5740\u7CBE\u786E\u5339\u914D\uFF0C \u53EF\u5305\u542B + \u7B49\u7279\u6B8A\u7B26\u53F7\uFF08\u5982 user+tag@example.com\uFF09\u3002"), /* @__PURE__ */ h("div", { className: "mt-3 flex items-end gap-2" }, /* @__PURE__ */ h("div", { className: "min-w-0 flex-1" }, /* @__PURE__ */ h(
    UI.Input,
    {
      label: "\u65B0\u589E\u767D\u540D\u5355\u9879",
      value: wlInput,
      onChange: setWlInput,
      placeholder: "@company.com \u6216 user+tag@example.com",
      testId: "site-wl-input"
    }
  )), /* @__PURE__ */ h(
    UI.Button,
    {
      variant: "secondary",
      onClick: addWhitelist,
      disabled: !wlInput.trim(),
      testId: "site-wl-add"
    },
    "\u6DFB\u52A0"
  )), wlList.length ? /* @__PURE__ */ h("div", { className: "mt-3 flex flex-wrap gap-2", "data-testid": "site-wl-list" }, wlList.map((item) => /* @__PURE__ */ h("span", { key: item, className: "nf-chip" }, /* @__PURE__ */ h("span", { className: "truncate" }, item), /* @__PURE__ */ h(
    "button",
    {
      type: "button",
      onClick: () => removeWhitelist(item),
      "data-testid": `site-wl-remove-${item}`,
      "aria-label": `\u79FB\u9664 ${item}`,
      className: "nf-chip-remove"
    },
    "\xD7"
  )))) : /* @__PURE__ */ h("p", { className: "mt-3 text-[12px] text-neutral-400" }, "\u6682\u672A\u8BBE\u7F6E\u767D\u540D\u5355"), /* @__PURE__ */ h("div", { className: "mt-4" }, /* @__PURE__ */ h(
    Switch,
    {
      label: "\u4EC5\u5141\u8BB8\u767D\u540D\u5355\u90AE\u7BB1\u6CE8\u518C",
      hint: "\u5F00\u542F\u540E\uFF0C\u6CE8\u518C\u4E0E\u540E\u53F0\u521B\u5EFA\u8D26\u53F7\u90FD\u5FC5\u987B\u4F7F\u7528\u767D\u540D\u5355\u5185\u7684\u90AE\u7BB1",
      checked: site.emailWhitelistOnly !== false,
      onChange: (v) => set({ emailWhitelistOnly: v }),
      testId: "site-wl-only"
    }
  ))), /* @__PURE__ */ h("div", { className: "rounded-2xl border border-neutral-100 bg-white p-4 shadow-sm" }, /* @__PURE__ */ h(UI.Button, { full: true, onClick: save, disabled: saving, testId: "site-save" }, saving ? "\u4FDD\u5B58\u4E2D\u2026" : "\u4FDD\u5B58\u7AD9\u70B9\u8BBE\u7F6E"), /* @__PURE__ */ h("div", { className: "mt-3" }, /* @__PURE__ */ h(
    UI.Button,
    {
      full: true,
      variant: "secondary",
      onClick: () => setWizard(true),
      testId: "site-rerun-wizard"
    },
    "\u91CD\u65B0\u8FD0\u884C\u521D\u59CB\u5316\u5F15\u5BFC"
  ))), wizard ? /* @__PURE__ */ h(
    OnboardingWizard,
    {
      mode: "rerun",
      onDone: () => {
        setWizard(false);
        getSiteSettings().then(setSite);
      }
    }
  ) : null);
}
let legalPage = restoreLegalPage();
const legalListeners = [];
function setLegalPage(key) {
  legalPage = key || null;
  if (legalPage) persistOverlay("legal:" + legalPage);
  else clearOverlay();
  legalListeners.slice().forEach((fn) => fn(legalPage));
}
function openLegalPage(key) {
  setLegalPage(key);
}
function legalIcon(kind) {
  const d = {
    about: "M12 16v-4M12 8h.01M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z",
    privacy: "M12 3 4 6v6c0 4.4 3.1 8.2 8 9 4.9-.8 8-4.6 8-9V6l-8-3Z",
    usage: "M12 8v5M12 16h.01M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Z",
    terms: "M7 3h7l5 5v13H7V3ZM14 3v5h5M10 13h6M10 17h6"
  };
  return /* @__PURE__ */ h(
    "svg",
    {
      width: "20",
      height: "20",
      viewBox: "0 0 24 24",
      fill: "none",
      stroke: "currentColor",
      strokeWidth: "1.8",
      strokeLinecap: "round",
      strokeLinejoin: "round"
    },
    /* @__PURE__ */ h("path", { d: d[kind] || d.about })
  );
}
function EntryCard({ icon, iconBg, iconColor, title, desc, onClick, testId }) {
  return /* @__PURE__ */ h(
    "button",
    {
      type: "button",
      onClick,
      "data-testid": testId,
      className: "flex w-full items-center gap-3 rounded-2xl border border-neutral-100 bg-white p-4 text-left shadow-sm transition-colors hover:bg-neutral-50"
    },
    /* @__PURE__ */ h(
      "span",
      {
        className: `flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${iconBg} ${iconColor}`
      },
      icon
    ),
    /* @__PURE__ */ h("span", { className: "min-w-0 flex-1" }, /* @__PURE__ */ h("span", { className: "block text-[15px] font-semibold text-neutral-900" }, title), /* @__PURE__ */ h("span", { className: "block truncate text-[12px] text-neutral-500" }, desc)),
    /* @__PURE__ */ h(
      "svg",
      {
        width: "16",
        height: "16",
        viewBox: "0 0 24 24",
        fill: "none",
        stroke: "#A8A29E",
        strokeWidth: "2",
        strokeLinecap: "round",
        strokeLinejoin: "round"
      },
      /* @__PURE__ */ h("path", { d: "m9 18 6-6-6-6" })
    )
  );
}
function LegalOverlay({ page, onClose }) {
  const [site, setSite] = React.useState(siteCache);
  React.useEffect(() => {
    const fn = (value) => setSite(value);
    siteListeners.push(fn);
    loadSiteSettings().then(fn);
    return () => {
      const i = siteListeners.indexOf(fn);
      if (i >= 0) siteListeners.splice(i, 1);
    };
  }, []);
  const s = site || DEFAULT_SITE;
  const meta = AGREEMENT_META[page] || null;
  const item = page !== "about" ? s.agreements[page] : null;
  return /* @__PURE__ */ h(
    "div",
    {
      className: "page-safe-top fixed inset-0 z-[90] overflow-y-auto bg-[#F7F5F1] px-5 pb-16",
      "data-testid": `legal-page-${page}`
    },
    /* @__PURE__ */ h("div", { className: "mb-4 flex items-center gap-3" }, /* @__PURE__ */ h(
      "button",
      {
        type: "button",
        onClick: onClose,
        "data-testid": "legal-back",
        "aria-label": "\u8FD4\u56DE",
        className: "flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-neutral-200 bg-white text-neutral-600"
      },
      /* @__PURE__ */ h(
        "svg",
        {
          width: "16",
          height: "16",
          viewBox: "0 0 24 24",
          fill: "none",
          stroke: "currentColor",
          strokeWidth: "2",
          strokeLinecap: "round",
          strokeLinejoin: "round"
        },
        /* @__PURE__ */ h("path", { d: "M19 12H5M12 19l-7-7 7-7" })
      )
    ), /* @__PURE__ */ h("div", { className: "min-w-0 flex-1" }, /* @__PURE__ */ h("p", { className: "text-[13px] font-medium tracking-wide text-emerald-800" }, page === "about" ? "ABOUT" : "LEGAL"), /* @__PURE__ */ h("h1", { className: "mt-0.5 text-[22px] font-semibold text-neutral-900" }, page === "about" ? "\u5173\u4E8E\u672C\u7AD9" : meta ? meta.label : ""))),
    page === "about" ? /* @__PURE__ */ h("div", { className: "flex flex-col gap-3", "data-testid": "legal-about" }, /* @__PURE__ */ h("div", { className: "rounded-2xl border border-neutral-100 bg-white p-4 shadow-sm" }, /* @__PURE__ */ h("div", { className: "flex items-center gap-3" }, s.siteLogo ? /* @__PURE__ */ h("img", { src: s.siteLogo, alt: "", className: "h-11 w-11 shrink-0 rounded-xl object-cover" }) : /* @__PURE__ */ h("span", { className: "flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-800 text-[16px] font-semibold text-white" }, (s.siteName || "\u7AD9").slice(0, 1).toUpperCase()), /* @__PURE__ */ h("div", { className: "min-w-0 flex-1" }, /* @__PURE__ */ h("p", { className: "truncate text-[15px] font-semibold text-neutral-900" }, s.siteName || "\u9080\u8BF7\u7801\u5206\u4EAB\u7AD9"), /* @__PURE__ */ h("p", { className: "mt-0.5 text-[12px] text-neutral-400" }, "\u5E94\u7528\u7248\u672C v15"))), s.siteIntro ? /* @__PURE__ */ h("p", { className: "mt-3 text-[13px] leading-relaxed text-neutral-600", "data-testid": "legal-about-intro" }, s.siteIntro) : null, s.aboutContent ? /* @__PURE__ */ h("p", { className: "nf-doc mt-3 text-[13px] leading-relaxed text-neutral-600", "data-testid": "legal-about-content" }, s.aboutContent) : null, s.aboutContact ? /* @__PURE__ */ h("p", { className: "mt-3 text-[12px] text-neutral-400", "data-testid": "legal-about-contact" }, "\u8054\u7CFB\u65B9\u5F0F\uFF1A", s.aboutContact) : null, s.aboutUrl ? /* @__PURE__ */ h("div", { className: "mt-3", "data-testid": "legal-about-url" }, /* @__PURE__ */ h("p", { className: "text-[12px] text-neutral-400" }, "\u9879\u76EE\u5730\u5740"), /* @__PURE__ */ h(
      "a",
      {
        href: s.aboutUrl,
        target: "_blank",
        rel: "noreferrer noopener",
        className: "mt-1 block break-all text-[13px] font-medium text-emerald-800"
      },
      s.aboutUrl
    )) : null), Array.isArray(s.aboutLinks) && s.aboutLinks.length ? /* @__PURE__ */ h(
      "div",
      {
        className: "rounded-2xl border border-neutral-100 bg-white p-4 shadow-sm",
        "data-testid": "legal-about-links"
      },
      /* @__PURE__ */ h("p", { className: "text-[14px] font-medium text-neutral-900" }, "\u53CB\u94FE\u5730\u5740"),
      /* @__PURE__ */ h("div", { className: "mt-3 flex flex-col gap-2" }, s.aboutLinks.map((item2) => /* @__PURE__ */ h(
        "a",
        {
          key: item2.url,
          href: item2.url,
          target: "_blank",
          rel: "noreferrer noopener",
          "data-testid": `legal-about-link-${item2.url}`,
          className: "flex items-center justify-between gap-3 rounded-xl border border-neutral-100 bg-white px-3.5 py-3 text-left transition-colors hover:bg-neutral-50"
        },
        /* @__PURE__ */ h("span", { className: "min-w-0 flex-1" }, /* @__PURE__ */ h("span", { className: "block text-[14px] font-medium text-neutral-900" }, item2.name), /* @__PURE__ */ h("span", { className: "mt-0.5 block truncate text-[12px] text-neutral-400" }, item2.url)),
        /* @__PURE__ */ h(
          "svg",
          {
            width: "16",
            height: "16",
            viewBox: "0 0 24 24",
            fill: "none",
            stroke: "#A8A29E",
            strokeWidth: "2",
            strokeLinecap: "round",
            strokeLinejoin: "round"
          },
          /* @__PURE__ */ h("path", { d: "m9 18 6-6-6-6" })
        )
      )))
    ) : null, /* @__PURE__ */ h("div", { className: "rounded-2xl border border-neutral-100 bg-white p-4 shadow-sm" }, /* @__PURE__ */ h("p", { className: "text-[14px] font-medium text-neutral-900" }, "\u534F\u8BAE\u4E0E\u987B\u77E5"), /* @__PURE__ */ h("div", { className: "mt-3 flex flex-col gap-2" }, AGREEMENT_KEYS.map((key) => {
      const a = s.agreements[key];
      if (!a || a.enabled === false) return null;
      return /* @__PURE__ */ h(
        "button",
        {
          key,
          type: "button",
          onClick: () => setLegalPage(key),
          "data-testid": `legal-go-${key}`,
          className: "flex items-center justify-between gap-3 rounded-xl border border-neutral-100 bg-white px-3.5 py-3 text-left transition-colors hover:bg-neutral-50"
        },
        /* @__PURE__ */ h("span", { className: "min-w-0" }, /* @__PURE__ */ h("span", { className: "block text-[14px] font-medium text-neutral-900" }, AGREEMENT_META[key].label), /* @__PURE__ */ h("span", { className: "block text-[12px] text-neutral-400" }, a.updatedAt ? `v${a.version || "1.0"} \xB7 ${fmtDate(a.updatedAt)} \u66F4\u65B0` : `v${a.version || "1.0"} \xB7 \u5C1A\u672A\u66F4\u65B0`)),
        /* @__PURE__ */ h(
          "svg",
          {
            width: "16",
            height: "16",
            viewBox: "0 0 24 24",
            fill: "none",
            stroke: "#A8A29E",
            strokeWidth: "2",
            strokeLinecap: "round",
            strokeLinejoin: "round"
          },
          /* @__PURE__ */ h("path", { d: "m9 18 6-6-6-6" })
        )
      );
    }), !AGREEMENT_KEYS.some((key) => s.agreements[key] && s.agreements[key].enabled !== false) ? /* @__PURE__ */ h("p", { className: "text-[12px] text-neutral-400" }, "\u6682\u672A\u53D1\u5E03\u4EFB\u4F55\u534F\u8BAE") : null))) : /* @__PURE__ */ h("div", { className: "flex flex-col gap-3", "data-testid": `legal-doc-${page}` }, /* @__PURE__ */ h("div", { className: "rounded-2xl border border-neutral-100 bg-white p-4 shadow-sm" }, /* @__PURE__ */ h("div", { className: "flex items-center justify-between gap-3" }, /* @__PURE__ */ h("p", { className: "text-[14px] font-medium text-neutral-900" }, meta ? meta.label : ""), /* @__PURE__ */ h("span", { className: "nf-tag nf-tag-neutral" }, "v", item && item.version ? item.version : "1.0")), item && item.updatedAt ? /* @__PURE__ */ h("p", { className: "mt-1 text-[12px] text-neutral-400", "data-testid": `legal-updated-${page}` }, "\u6700\u8FD1\u66F4\u65B0\uFF1A", fmtDate(item.updatedAt)) : null, !item || item.enabled === false ? /* @__PURE__ */ h("p", { className: "mt-3 text-[13px] text-neutral-400" }, "\u8BE5\u534F\u8BAE\u5F53\u524D\u672A\u53D1\u5E03\u3002") : item.content ? /* @__PURE__ */ h(
      "p",
      {
        className: "nf-doc mt-3 text-[13px] leading-relaxed text-neutral-700",
        "data-testid": `legal-content-${page}`
      },
      item.content
    ) : /* @__PURE__ */ h("p", { className: "mt-3 text-[13px] text-neutral-400" }, "\u6682\u672A\u53D1\u5E03\u5185\u5BB9\u3002")), /* @__PURE__ */ h(
      "button",
      {
        type: "button",
        onClick: () => setLegalPage("about"),
        "data-testid": "legal-back-about",
        className: "rounded-xl border border-neutral-100 bg-white px-3.5 py-2.5 text-left text-[13px] text-neutral-600 transition-colors hover:bg-neutral-50"
      },
      "\u8FD4\u56DE\u5173\u4E8E\u9875"
    ))
  );
}
function LegalHost() {
  const [page, setPage] = React.useState(legalPage);
  React.useEffect(() => {
    const fn = (key) => setPage(key);
    legalListeners.push(fn);
    return () => {
      const i = legalListeners.indexOf(fn);
      if (i >= 0) legalListeners.splice(i, 1);
    };
  }, []);
  if (!page) return null;
  return /* @__PURE__ */ h(LegalOverlay, { page, onClose: () => setLegalPage(null) });
}
function ProfileLegalEntry({ kind }) {
  const [site, setSite] = React.useState(siteCache);
  React.useEffect(() => {
    const fn = (value) => setSite(value);
    siteListeners.push(fn);
    loadSiteSettings().then(fn);
    return () => {
      const i = siteListeners.indexOf(fn);
      if (i >= 0) siteListeners.splice(i, 1);
    };
  }, []);
  if (!site) return null;
  const s = site;
  if (kind === "about") {
    if (s.aboutEnabled === false) return null;
    return /* @__PURE__ */ h(
      EntryCard,
      {
        icon: legalIcon("about"),
        iconBg: "bg-emerald-50",
        iconColor: "text-emerald-700",
        title: "\u5173\u4E8E\u672C\u7AD9",
        desc: "\u7AD9\u70B9\u4FE1\u606F\u3001\u7248\u672C\u4E0E\u534F\u8BAE\u5165\u53E3",
        onClick: () => openLegalPage("about"),
        testId: "profile-about-entry"
      }
    );
  }
  const item = s.agreements[kind];
  if (!item || item.enabled === false) return null;
  const meta = AGREEMENT_META[kind];
  return /* @__PURE__ */ h(
    EntryCard,
    {
      icon: legalIcon(kind),
      iconBg: "bg-sky-50",
      iconColor: "text-sky-700",
      title: meta ? meta.label : kind,
      desc: meta ? meta.desc : "",
      onClick: () => openLegalPage(kind),
      testId: `profile-${kind}-entry`
    }
  );
}
let inviteForm = "invite";
function getInviteForm() {
  return inviteForm === "redeem" ? "redeem" : "invite";
}
const INVITE_FORM_OPTIONS = [
  {
    value: "invite",
    label: "\u9080\u8BF7\u7801",
    desc: "\u5206\u4EAB\u7ED9\u597D\u53CB\u4F7F\u7528\u7684\u9080\u8BF7\u7801"
  },
  {
    value: "redeem",
    label: "\u5151\u6362\u7801",
    desc: "\u6309\u5151\u6362\u6D41\u7A0B\u9886\u53D6\u7684\u5151\u6362\u7801"
  }
];
function InviteFormSelect({ label }) {
  const [value, setValue] = React.useState(inviteForm);
  const [open, setOpen] = React.useState(false);
  const boxRef = React.useRef(null);
  React.useEffect(() => {
    if (!open) return void 0;
    const onDoc = (event) => {
      const el = boxRef.current;
      if (el && !el.contains(event.target)) setOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("touchstart", onDoc);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("touchstart", onDoc);
    };
  }, [open]);
  const current = INVITE_FORM_OPTIONS.find((item) => item.value === value) || INVITE_FORM_OPTIONS[0];
  return /* @__PURE__ */ h("div", { className: "relative", ref: boxRef, "data-testid": "publish-form-select" }, /* @__PURE__ */ h(
    "button",
    {
      type: "button",
      onClick: () => setOpen(!open),
      "data-testid": "publish-form-trigger",
      "aria-expanded": open ? "true" : "false",
      className: "flex w-full items-center justify-between gap-3 rounded-xl border border-neutral-200 bg-white px-3.5 py-3 text-left transition-colors"
    },
    /* @__PURE__ */ h("span", { className: "min-w-0" }, /* @__PURE__ */ h("span", { className: "block text-[13px] font-medium text-neutral-700" }, label), /* @__PURE__ */ h(
      "span",
      {
        className: "mt-0.5 block text-[14px] text-neutral-900",
        "data-testid": "publish-form-value"
      },
      current.label
    )),
    /* @__PURE__ */ h(
      "svg",
      {
        width: "16",
        height: "16",
        viewBox: "0 0 24 24",
        fill: "none",
        stroke: "#A8A29E",
        strokeWidth: "2",
        strokeLinecap: "round",
        strokeLinejoin: "round",
        className: open ? "rotate-180" : ""
      },
      /* @__PURE__ */ h("path", { d: "m6 9 6 6 6-6" })
    )
  ), open ? /* @__PURE__ */ h(
    "div",
    {
      className: "absolute left-0 right-0 top-full z-30 mt-1 overflow-hidden rounded-xl border border-neutral-100 bg-white py-1 shadow-lg",
      "data-testid": "publish-form-menu"
    },
    INVITE_FORM_OPTIONS.map((item) => /* @__PURE__ */ h(
      "button",
      {
        key: item.value,
        type: "button",
        onClick: () => {
          inviteForm = item.value;
          setValue(item.value);
          setOpen(false);
        },
        "data-testid": `publish-form-option-${item.value}`,
        className: `flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left transition-colors hover:bg-neutral-50 ${item.value === value ? "text-emerald-700" : "text-neutral-700"}`
      },
      /* @__PURE__ */ h("span", { className: "min-w-0" }, /* @__PURE__ */ h("span", { className: "block text-[14px] font-medium" }, item.label), /* @__PURE__ */ h("span", { className: "block text-[11px] text-neutral-400" }, item.desc)),
      item.value === value ? /* @__PURE__ */ h(
        "svg",
        {
          width: "16",
          height: "16",
          viewBox: "0 0 24 24",
          fill: "none",
          stroke: "currentColor",
          strokeWidth: "2.5",
          strokeLinecap: "round",
          strokeLinejoin: "round"
        },
        /* @__PURE__ */ h("path", { d: "M20 6 9 17l-5-5" })
      ) : null
    ))
  ) : null);
}
function init(deps) {
  React = deps.React;
  rawJsx = deps.jsxRuntime.jsx;
  Fragment = deps.jsxRuntime.Fragment;
  UI = deps.UI;
  API = deps.API || null;
  FMT = deps.FMT || null;
  useToast = deps.useToast || (() => ({ show: () => {
  } }));
  return { ok: true };
}
function isReady() {
  return !!rawJsx && !!React;
}
export {
  AccountSecurityCard,
  AdminOverviewPanel,
  AdminSitePanel,
  AdminUsersPanel,
  AppBar,
  AuthScreen,
  InviteFormSelect,
  LegalHost,
  OnboardingWizard,
  ProfileLegalEntry,
  SiteBar,
  SiteBrand,
  UserIdBadge,
  changePassword,
  checkEmailWhitelist,
  clearOverlay,
  completePasswordReset,
  consumeOtp,
  createUserByAdmin,
  deleteUserByAdmin,
  emailAllowed,
  enterGuest,
  exitGuest,
  filterDemoRows,
  findPrefByEmail,
  findUserByEmail,
  getInviteForm,
  getSiteSettings,
  getUserRank,
  init,
  isDemoRecord,
  isGuestBlockedTab,
  isGuestSession,
  isMailReady,
  isReady,
  isSiteInitialized,
  listBans,
  loadOverview,
  loginByEmailCode,
  loginByIdentifier,
  openLegalPage,
  persistOverlay,
  persistTab,
  registerAccount,
  registerByEmailCode,
  requestPasswordReset,
  restoreOverlay,
  restoreTab,
  saveSiteSettings,
  sendOtp,
  setBanned,
  setPassword,
  updateUserByAdmin,
  verifyOtp,
  verifyPassword
};
