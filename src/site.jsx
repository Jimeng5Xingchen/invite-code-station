/**
 * 邀请码分享站 · 站点设置 / 认证增强 / 初始化部署引导（v15）
 * ============================================================================
 * 与 notify.jsx 共用同一套存储层（app_documents 单表文档模型）。
 *
 * 本模块提供：
 *   · 站点设置：站点名称、logo、站点介绍、基础显示开关
 *   · 初始化部署引导：首次进入自动进入 3 步向导，管理台可重新运行
 *   · 认证增强：邮箱验证码登录 / 验证码注册 / 忘记密码（需邮件通道可用）
 *   · 用户设置：修改密码、账号邮箱
 *   · 关于页 / 隐私协议 / 使用须知 / 服务条款：内容在管理台维护，用户侧可读
 *
 * 重要约束：
 *   · 「邮箱验证码登录」「忘记密码」依赖邮件通道；未配置可用通道时**隐藏入口**。
 *   · users 表没有邮箱字段，邮箱统一存在 pref 文档里（不依赖 DDL）。
 * ============================================================================
 */

import {
  getStore,
  SCOPE,
  getEmailSettings,
  enqueueEmail,
  getUserPref,
  saveUserPref,
  listUserPrefs,
  sqlExec,
  sqlQuery,
} from './notify.jsx';

/* ---------------------------------------------------------------------------
 * 当前标签页持久化：刷新后回到刷新前的页面，而不是永远回到码库首页。
 * 主应用用 useState("library") 保存当前标签，这里提供读写 localStorage 的辅助函数，
 * 由 build.mjs 的补丁接到初始化与 onSelect 上。
 * ------------------------------------------------------------------------- */
const TAB_STORAGE_KEY = 'invite_station_tab';
const VALID_TABS = ['library', 'publish', 'activity', 'profile'];

/** 读取上次停留的标签页；非法或缺失时回退到码库首页（游客不允许落在需账号页） */
export function restoreTab() {
  try {
    const t = window.localStorage.getItem(TAB_STORAGE_KEY);
    if (isGuestSession() && GUEST_TABS.indexOf(t) >= 0) return 'library';
    return VALID_TABS.indexOf(t) >= 0 ? t : 'library';
  } catch (e) {
    return 'library';
  }
}

/** 记住当前标签页 */
export function persistTab(tab) {
  try {
    if (VALID_TABS.indexOf(tab) >= 0) {
      window.localStorage.setItem(TAB_STORAGE_KEY, tab);
    }
  } catch (e) {
    /* ignore */
  }
}

/* ---------------------------------------------------------------------------
 * 游客模式：免登录浏览码库/活动，发布/我的等需账号功能不可用。
 * 用一个特殊会话标识，主应用的引导逻辑会放行该会话（见 build.mjs 补丁）。
 * ------------------------------------------------------------------------- */
const SESSION_KEY = 'invite_station_session_v1';
const GUEST_TABS = ['publish', 'profile'];

/** 游客会话用户 */
const GUEST_USER = {
  id: 'guest',
  username: 'guest',
  nickname: '游客',
  avatar: '',
  gender: 'unset',
  bio: '',
  createdAt: 0,
};

/** 当前是否为游客会话 */
export function isGuestSession() {
  try {
    const s = JSON.parse(window.localStorage.getItem(SESSION_KEY) || 'null');
    return !!(s && s.id === 'guest');
  } catch (e) {
    return false;
  }
}

/** 进入游客模式：写入游客会话 */
export function enterGuest() {
  try {
    window.localStorage.setItem(SESSION_KEY, JSON.stringify(GUEST_USER));
  } catch (e) {
    /* ignore */
  }
}

/** 退出游客模式：清除游客会话，回到登录页 */
export function exitGuest() {
  try {
    window.localStorage.removeItem(SESSION_KEY);
  } catch (e) {
    /* ignore */
  }
}

/** 游客不可用的标签页 */
export function isGuestBlockedTab(key) {
  return GUEST_TABS.indexOf(key) >= 0;
}

/* ---------------------------------------------------------------------------
 * 「我的」页功能浮层的停留状态。
 * 管理台 / 通知中心 / 我的发布 / 用户设置都是浮层，刷新后浮层状态会丢，
 * 于是回到「我的」页。这里把当前打开的浮层记到 localStorage，刷新后恢复到同一页。
 * ------------------------------------------------------------------------- */
const OVERLAY_KEY = 'invite_station_overlay';

/** 刷新后是否应恢复打开某个浮层 */
export function restoreOverlay(key) {
  try {
    return window.localStorage.getItem(OVERLAY_KEY) === key;
  } catch (e) {
    return false;
  }
}

/** 记录当前打开的浮层 */
export function persistOverlay(key) {
  try {
    window.localStorage.setItem(OVERLAY_KEY, key);
  } catch (e) {
    /* ignore */
  }
}

/** 关闭浮层时清除记录 */
export function clearOverlay() {
  try {
    window.localStorage.removeItem(OVERLAY_KEY);
  } catch (e) {
    /* ignore */
  }
}

/** 恢复刷新前打开的协议页（about / privacy / usage / terms） */
function restoreLegalPage() {
  try {
    const v = window.localStorage.getItem(OVERLAY_KEY) || '';
    if (v.indexOf('legal:') === 0) return v.slice(6);
  } catch (e) {
    /* ignore */
  }
  return null;
}

/* ---------------------------------------------------------------------------
 * 0. 注入的运行期依赖
 * ------------------------------------------------------------------------- */
let rawJsx = null;
let Fragment = null;
let React = null;
let UI = null;
let API = null;
let FMT = null;
let useToast = null;

/** JSX 工厂（classic 风格 → 新版运行时适配），与 notify.jsx 同理 */
function h(type, props) {
  const children = Array.prototype.slice.call(arguments, 2);
  const next = props ? Object.assign({}, props) : {};
  if (children.length) {
    next.children = children.length === 1 ? children[0] : children;
  }
  return rawJsx(type, next);
}

/* ---------------------------------------------------------------------------
 * 1. 常量
 * ------------------------------------------------------------------------- */

/**
 * 三个协议：隐私协议 / 使用须知 / 服务条款。
 * 内容存在站点设置文档的 agreements 字段里（scope=settings, id=site）。
 */
const AGREEMENT_META = {
  privacy: {
    key: 'privacy',
    label: '隐私协议',
    desc: '我们如何收集与使用你的信息',
    template: [
      '一、我们收集的信息',
      '当你注册账号时，我们会保存你的用户名、邮箱与注册时间；你发布的邀请码会关联到该账号。',
      '',
      '二、信息的用途',
      '上述信息仅用于账号登录、邀请码归属判定与站内通知，不会出售，也不会分享给第三方。',
      '',
      '三、你的控制权',
      '你可以在「用户设置」中修改昵称与简介，也可以注销账号；邮件通知订阅可随时关闭。',
      '',
      '四、联系方式',
      '如对隐私处理有疑问，请通过站点联系方式与我们联系。',
    ].join('\n'),
  },
  usage: {
    key: 'usage',
    label: '使用须知',
    desc: '发布与使用邀请码的注意事项',
    template: [
      '一、发布须知',
      '请勿发布违法违规、欺诈、侵权或含有害信息的邀请码与链接。',
      '',
      '二、使用须知',
      '邀请码的有效期、限用次数以卡片上标注为准；过期或达到上限后不再展示与复制。',
      '',
      '三、账号安全',
      '请妥善保管账号与密码；不要在公共设备上登录后忘记退出。',
      '',
      '四、违规处理',
      '违反发布须知的发布内容会被移除，相关账号可能被封禁。',
    ].join('\n'),
  },
  terms: {
    key: 'terms',
    label: '服务条款',
    desc: '使用本站服务需遵守的条款',
    template: [
      '一、服务说明',
      '本站提供邀请码的发布、展示与复制功能，不代发任何奖励。',
      '',
      '二、用户责任',
      '用户对自身发布的内容负责，并同意本站依据隐私协议处理其账号信息。',
      '',
      '三、协议变更',
      '本条款可能随功能调整而更新，更新后的版本与生效时间会在本页标注。',
      '',
      '四、终止服务',
      '违反使用须知的账号将被限制使用或封禁。',
    ].join('\n'),
  },
};

const AGREEMENT_KEYS = ['privacy', 'usage', 'terms'];

const DEFAULT_SITE = {
  siteName: '邀请码分享站',
  siteLogo: '',
  siteIntro: '发布你手中的邀请码，也让别人分享给你。',
  showSiteBar: true,
  showIntroOnLogin: true,
  emailWhitelist: [],
  emailWhitelistOnly: false,
  aboutEnabled: true,
  aboutContent: '',
  aboutContact: '',
  // 关于本站：项目地址（站点访问地址）与友链地址列表
  aboutUrl: '',
  aboutLinks: [],
  // 演示模式：开启才展示内置的示例数据，默认关闭
  demoMode: false,
  // 验证码登录/注册：开启(且邮件通道可用)时在登录/注册页展示验证码入口
  otpLoginEnabled: true,
  agreements: {},
  initialized: false,
  updatedAt: 0,
};

/** 某一份协议的默认内容 */
function defaultAgreement(key) {
  const meta = AGREEMENT_META[key];
  return {
    enabled: true,
    content: meta ? meta.template : '',
    version: '1.0',
    updatedAt: 0,
    history: [],
  };
}

/**
 * 把站点设置文档补齐到当前结构。
 * 老文档里没有 about* / agreements 字段，这里逐项兜底，避免读到 undefined。
 */
function normalizeSite(doc) {
  const base = { ...DEFAULT_SITE, ...(doc || {}) };
  const saved = (doc && doc.agreements) || {};
  const agreements = {};
  for (const key of AGREEMENT_KEYS) {
    const item = saved[key] || {};
    agreements[key] = {
      ...defaultAgreement(key),
      ...item,
      history: Array.isArray(item.history) ? item.history.slice(-10) : [],
    };
  }
  base.agreements = agreements;
  return base;
}

/**
 * 演示（种子）数据的记录 id。
 * 这些是 mock-platform.js / 演示环境播种时写入的那一批：
 * 3 个示例用户、2 个示例分类、5 条示例邀请码、1 个活动项目源、2 条活动码、2 条通知。
 * 真实用户与真实邀请码用的是 uuid，不会命中。
 */
const DEMO_RECORD_IDS = [
  'u-admin', 'u-lin', 'u-qi',
  'c-1', 'c-2',
  'i-1', 'i-2', 'i-3', 'i-4', 'i-5',
  'a-1', 'ac-1', 'ac-2',
  'nt-1', 'nt-2',
];

const DEMO_ID_SET = new Set(DEMO_RECORD_IDS);

/** 演示用户 id（注册序号统计时，演示模式关闭需排除） */
const DEMO_USER_IDS = DEMO_RECORD_IDS.filter((id) => id.indexOf('u-') === 0);

/** 是否属于内置演示数据 */
export function isDemoRecord(id) {
  const key = String(id || '');
  if (DEMO_ID_SET.has(key)) return true;
  // 到期提醒由邀请码派生（ntf-expiry-<邀请码 id>），邀请码是演示数据就一起隐藏
  const prefix = 'ntf-expiry-';
  if (key.indexOf(prefix) === 0) return DEMO_ID_SET.has(key.slice(prefix.length));
  return false;
}

/**
 * 演示模式关闭时过滤掉演示数据。
 * 列表统一走这里，各处不用各自判断。
 */
export async function filterDemoRows(rows) {
  if (!Array.isArray(rows)) return rows;
  const s = await loadSiteSettings();
  if (s.demoMode) return rows;
  return rows.filter((row) => !isDemoRecord(row && row.id));
}

/** 统计口径用的 SQL 排除条件（演示模式关闭时排除种子 id） */
async function demoSqlFilter() {
  const s = await loadSiteSettings();
  const on = !!s.demoMode;
  return { on, binds: on ? [] : DEMO_RECORD_IDS.slice() };
}

/** 站点设置的进程内缓存：多个入口共用一份，避免每个组件都去查一次库 */
let siteCache = null;
let siteCacheStamp = 0;
const siteListeners = [];

function notifySite(value) {
  siteCache = value;
  siteCacheStamp = Date.now();
  siteListeners.slice().forEach((fn) => fn(value));
}

async function loadSiteSettings(force) {
  if (!force && siteCache && Date.now() - siteCacheStamp < 2000) return siteCache;
  const value = await getSiteSettings();
  notifySite(value);
  return value;
}

/** 日期格式化（协议版本 / 更新时间） */
function fmtDate(ts) {
  if (!ts) return '';
  const d = new Date(ts);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/**
 * 保存前比对协议正文：改了才更新 updatedAt 并追加一条变更记录。
 * 版本号留空时沿用旧版本号。
 */
function withAgreementUpdates(current, origin) {
  const next = { ...current, agreements: { ...(current.agreements || {}) } };
  for (const key of AGREEMENT_KEYS) {
    const item = current.agreements[key] || defaultAgreement(key);
    const old = (origin && origin.agreements && origin.agreements[key]) || {};
    const changed = String(item.content || '') !== String(old.content || '');
    const version = String(item.version || '').trim() || old.version || '1.0';
    const history = Array.isArray(old.history) ? old.history.slice() : [];
    if (changed) {
      history.push({ version, updatedAt: now() });
    }
    next.agreements[key] = {
      ...item,
      version,
      updatedAt: changed ? now() : old.updatedAt || 0,
      history: history.slice(-10),
    };
  }
  return next;
}

const OTP_TTL = 5 * 60 * 1000;
const OTP_MAX_ATTEMPTS = 5;

const OTP_PURPOSES = {
  login: '登录验证码',
  register: '注册验证码',
  reset: '密码重置验证码',
};

/* ---------------------------------------------------------------------------
 * 2. 工具
 * ------------------------------------------------------------------------- */

const now = () => Date.now();

function uid(prefix) {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix || 'sf'}-${rand}`;
}

function safeParse(text) {
  try {
    return typeof text === 'string' ? JSON.parse(text) : text;
  } catch (e) {
    return null;
  }
}

function randomCode() {
  const n = Math.floor(Math.random() * 1000000);
  return String(n).padStart(6, '0');
}

function isEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value || '').trim());
}

/* ---------------------------------------------------------------------------
 * 3. 站点设置
 * ------------------------------------------------------------------------- */

export async function getSiteSettings() {
  const store = await getStore();
  try {
    const doc = await store.get(SCOPE.SETTINGS, 'site');
    return normalizeSite(doc);
  } catch (e) {
    return normalizeSite(null);
  }
}

export async function saveSiteSettings(patch) {
  const store = await getStore();
  const current = await getSiteSettings();
  const next = { ...current, ...patch, updatedAt: now() };
  delete next.id;
  await store.put(SCOPE.SETTINGS, 'site', next);
  notifySite(normalizeSite(next));
  return next;
}

/** 是否已完成初始化（站点设置文档不存在即视为未初始化） */
export async function isSiteInitialized() {
  const store = await getStore();
  try {
    const doc = await store.get(SCOPE.SETTINGS, 'site');
    return !!(doc && doc.initialized);
  } catch (e) {
    return false;
  }
}

/**
 * 邮件通道是否可用。
 * queue 通道只入队不投递，验证码永远收不到，因此不算可用。
 */
export async function isMailReady() {
  const settings = await getEmailSettings();
  return !!(settings.enabled && settings.channel && settings.channel !== 'queue');
}

/* ---------------------------------------------------------------------------
 * 4. 验证码
 * ------------------------------------------------------------------------- */

function otpId(purpose, email) {
  return `${purpose}:${String(email || '').trim().toLowerCase()}`;
}

async function putOtp(purpose, email, code) {
  const store = await getStore();
  await store.put(SCOPE.SETTINGS, otpId(purpose, email), {
    purpose,
    email: String(email || '').trim().toLowerCase(),
    code,
    attempts: 0,
    expiresAt: now() + OTP_TTL,
    createdAt: now(),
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
    /* ignore */
  }
}

/** 发送验证码（需要邮件通道可用） */
export async function sendOtp(purpose, email) {
  const target = String(email || '').trim();
  if (!isEmail(target)) return { ok: false, message: '请输入正确的邮箱地址' };
  if (!(await isMailReady())) {
    return { ok: false, message: '邮件通道未启用，暂不支持验证码功能' };
  }
  const code = randomCode();
  await putOtp(purpose, target, code);
  const label = OTP_PURPOSES[purpose] || '验证码';
  const site = await getSiteSettings();
  await enqueueEmail({
    recipient: target,
    subject: `【${site.siteName || '邀请码分享站'}】${label}`,
    body: [
      `你的${label}是：${code}`,
      '',
      '验证码 5 分钟内有效，仅可使用一次。',
      '如果这不是你本人的操作，请忽略本邮件。',
    ].join('\n'),
    type: 'announcement',
  });
  return { ok: true, message: `验证码已发送至 ${target}` };
}

/** 校验验证码（options.consume === false 时校验后保留验证码） */
export async function verifyOtp(purpose, email, code, options) {
  const record = await readOtp(purpose, email);
  if (!record) return { ok: false, message: '请先获取验证码' };
  if (!record.expiresAt || record.expiresAt < now()) {
    await dropOtp(purpose, email);
    return { ok: false, message: '验证码已过期，请重新获取' };
  }
  if ((record.attempts || 0) >= OTP_MAX_ATTEMPTS) {
    await dropOtp(purpose, email);
    return { ok: false, message: '尝试次数过多，请重新获取验证码' };
  }
  if (String(record.code) !== String(code || '').trim()) {
    await putOtpWithAttempts(purpose, email, record);
    return { ok: false, message: '验证码不正确' };
  }
  if (!options || options.consume !== false) {
    await dropOtp(purpose, email);
  }
  return { ok: true };
}

/** 消费（销毁）验证码 */
export async function consumeOtp(purpose, email) {
  await dropOtp(purpose, email);
  return true;
}

async function putOtpWithAttempts(purpose, email, record) {
  const store = await getStore();
  await store.put(SCOPE.SETTINGS, otpId(purpose, email), {
    ...record,
    attempts: (record.attempts || 0) + 1,
  });
}

/* ---------------------------------------------------------------------------
 * 5. 账号相关操作
 * ------------------------------------------------------------------------- */

/** 按邮箱查找用户（邮箱存在 pref 文档里） */
export async function findPrefByEmail(email) {
  const target = String(email || '').trim().toLowerCase();
  if (!target) return null;
  const store = await getStore();
  let prefs = [];
  try {
    prefs = await store.list(SCOPE.PREF);
  } catch (e) {
    return null;
  }
  return (
    prefs.find(
      (p) => p && p.email && String(p.email).trim().toLowerCase() === target,
    ) || null
  );
}

export async function findUserByEmail(email) {
  const pref = await findPrefByEmail(email);
  if (!pref) return null;
  return API.getUserById ? await API.getUserById(pref.id) : null;
}

/**
 * 用户名 **或** 邮箱登录（两者可混用）。
 * 用户名优先；输入含 @ 时再按邮箱反查（邮箱存在 pref 文档里）。
 */
export async function loginByIdentifier(identifier, password) {
  const key = String(identifier || '').trim();
  if (!key) return { ok: false, message: '请输入用户名或邮箱' };
  if (!password) return { ok: false, message: '请输入密码' };

  const hashed = await API.hashPassword(password);
  const cols = 'id, username, nickname, avatar, gender, bio, created_at AS createdAt';
  let row = null;

  const byName = await sqlQuery(
    `SELECT ${cols} FROM users WHERE username = ? LIMIT 1`,
    [key],
  );
  if (byName && byName.data && byName.data.length) row = byName.data[0];

  if (!row && key.indexOf('@') >= 0) {
    const pref = await findPrefByEmail(key);
    if (pref) {
      const byId = await sqlQuery(
        `SELECT ${cols} FROM users WHERE id = ? LIMIT 1`,
        [pref.id],
      );
      if (byId && byId.data && byId.data.length) row = byId.data[0];
    }
  }

  if (!row) return { ok: false, message: '用户名或邮箱不正确' };

  const ban = await getUserPref(row.id);
  if (ban && ban.banned) {
    return {
      ok: false,
      message: ban.banReason ? `账号已被封禁：${ban.banReason}` : '账号已被封禁',
    };
  }

  const pwd = await sqlQuery(
    'SELECT password FROM users WHERE id = ? LIMIT 1',
    [row.id],
  );
  if (!pwd || !pwd.data || !pwd.data.length || pwd.data[0].password !== hashed) {
    return { ok: false, message: '用户名或密码不正确' };
  }

  const user = {
    id: String(row.id),
    username: String(row.username || ''),
    nickname: String(row.nickname || ''),
    avatar: String(row.avatar || ''),
    gender: String(row.gender || 'unset'),
    bio: String(row.bio || ''),
    createdAt: Number(row.createdAt) || 0,
  };
  API.setSession(user);
  return { ok: true, user };
}

/**
 * 注册账号（可选绑定邮箱）。
 * 绑定邮箱后即可用「用户名或邮箱」登录，也用于找回密码。
 */
export async function registerAccount(payload) {
  const username = String(payload.username || '').trim();
  const password = String(payload.password || '');
  const nickname = String(payload.nickname || '').trim();
  const email = String(payload.email || '').trim();

  if (username.length < 3) return { ok: false, message: '用户名至少 3 位' };
  if (password.length < 6) return { ok: false, message: '密码至少 6 位' };
  if (email && !isEmail(email)) return { ok: false, message: '请输入正确的邮箱地址' };
  if (email) {
    const used = await findPrefByEmail(email);
    if (used) return { ok: false, message: '该邮箱已被使用' };
  }
  const gate = await checkEmailWhitelist(email);
  if (!gate.ok) return gate;

  const res = await API.register(username, password, nickname);
  if (!res || !res.ok) return res || { ok: false, message: '注册失败' };
  if (email) {
    await saveUserPref(res.user.id, { email });
    res.user.email = email;
  }
  return res;
}

/** 邮箱验证码登录 */
export async function loginByEmailCode(email, code) {
  const check = await verifyOtp('login', email, code);
  if (!check.ok) return check;
  const user = await findUserByEmail(email);
  if (!user) return { ok: false, message: '该邮箱未绑定账号' };
  const ban = await getUserPref(user.id);
  if (ban && ban.banned) {
    return {
      ok: false,
      message: ban.banReason ? `账号已被封禁：${ban.banReason}` : '账号已被封禁',
    };
  }
  API.setSession(user);
  return { ok: true, user };
}

/** 邮箱验证码注册 */
export async function registerByEmailCode(payload) {
  const email = String(payload.email || '').trim();
  const check = await verifyOtp('register', email, payload.code);
  if (!check.ok) return check;
  const username = String(payload.username || '').trim();
  const password = String(payload.password || '');
  if (!username) return { ok: false, message: '请输入用户名' };
  if (!password || password.length < 6) return { ok: false, message: '密码至少 6 位' };
  const res = await API.register(username, password, String(payload.nickname || '').trim());
  if (!res.ok) return res;
  await saveUserPref(res.user.id, { email });
  API.setSession(res.user);
  return { ok: true, user: res.user };
}

/** 发起密码重置（发送验证码） */
export async function requestPasswordReset(email) {
  const target = String(email || '').trim();
  if (!isEmail(target)) return { ok: false, message: '请输入正确的邮箱地址' };
  if (!(await isMailReady())) {
    return { ok: false, message: '邮件通道未启用，暂不支持自助找回密码' };
  }
  const user = await findUserByEmail(target);
  if (!user) return { ok: false, message: '该邮箱未绑定账号' };
  return sendOtp('reset', target);
}

/** 完成密码重置 */
export async function completePasswordReset(email, code, newPassword) {
  const check = await verifyOtp('reset', email, code);
  if (!check.ok) return check;
  if (!newPassword || newPassword.length < 6) {
    return { ok: false, message: '新密码至少 6 位' };
  }
  const user = await findUserByEmail(email);
  if (!user) return { ok: false, message: '该邮箱未绑定账号' };
  const hashed = await API.hashPassword(newPassword);
  const res = await setPassword(user.id, hashed);
  return res && res.ok ? { ok: true } : { ok: false, message: '密码重置失败，请稍后重试' };
}

/** 写入新密码（users 表 password 字段） */
export async function setPassword(userId, hashed) {
  const res = await sqlExec(
    'UPDATE users SET password = ? WHERE id = ?',
    [hashed, userId],
    5000,
  );
  return res.ok ? { ok: true } : { ok: false, message: res.message || '密码更新失败' };
}

/** 校验原密码 */
export async function verifyPassword(userId, plain) {
  const res = await sqlQuery(
    'SELECT password FROM users WHERE id = ? LIMIT 1',
    [userId],
    5000,
  );
  if (!res.ok || !res.data || !res.data.length) {
    return { ok: false, message: '账号不存在' };
  }
  const stored = res.data[0].password;
  const hashed = await API.hashPassword(plain);
  return stored === hashed ? { ok: true } : { ok: false, message: '原密码不正确' };
}

/** 修改密码（需校验原密码） */
export async function changePassword(userId, oldPassword, newPassword) {
  if (!newPassword || newPassword.length < 6) {
    return { ok: false, message: '新密码至少 6 位' };
  }
  if (oldPassword === newPassword) {
    return { ok: false, message: '新密码不能与原密码相同' };
  }
  const res = await verifyPassword(userId, oldPassword);
  if (!res.ok) return res;
  const hashed = await API.hashPassword(newPassword);
  const upd = await setPassword(userId, hashed);
  return upd && upd.ok ? { ok: true } : { ok: false, message: '密码修改失败，请稍后重试' };
}

/* ---------------------------------------------------------------------------
 * 6. 视图层
 * ------------------------------------------------------------------------- */

function Switch({ label, hint, checked, onChange, testId }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-2xl border border-neutral-100 bg-white px-3.5 py-3">
      <div className="min-w-0 flex-1">
        <p className="text-[14px] font-medium text-neutral-900">{label}</p>
        {hint ? <p className="mt-1 text-[12px] text-neutral-400">{hint}</p> : null}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked ? 'true' : 'false'}
        data-testid={testId}
        onClick={() => onChange(!checked)}
        className={`nf-switch ${checked ? 'nf-switch-on' : ''}`}
      >
        <span className="nf-switch-knob" />
      </button>
    </div>
  );
}

function EmptyState({ text }) {
  return (
    <div className="rounded-2xl border border-dashed border-neutral-200 py-8 text-center text-[13px] text-neutral-400">
      {text}
    </div>
  );
}

/** 图片选择与上传（复用平台 chooseImage / uploadImage） */
function ImagePicker({ label, value, onChange, testId, ratio }) {
  const toastCtx = useToast();
  const toast = toastCtx.show;
  const [busy, setBusy] = React.useState(false);

  const pick = async () => {
    setBusy(true);
    try {
      const picked = await API.chooseImage({
        count: 1,
        sourceType: ['album', 'camera'],
        sizeType: ['original'],
      });
      // 平台选图返回结构存在差异：tempFiles[].path / tempFilePaths[] / files[].path / 直接 url
      const file =
        (picked && picked.tempFiles && picked.tempFiles[0]) ||
        (picked && picked.files && picked.files[0]) ||
        null;
      const filePath =
        (file && (file.path || file.filePath || file.url)) ||
        (picked && picked.tempFilePaths && picked.tempFilePaths[0]) ||
        (typeof picked === 'string' ? picked : '') ||
        '';
      if (!filePath) {
        setBusy(false);
        return;
      }
      const size = file && Number(file.size);
      if (size && size > 2 * 1024 * 1024) {
        setBusy(false);
        if (toast) toast('图片较大，请选择 2MB 以内的图片');
        return;
      }
      // 选图若直接给出可用 url（data: / http(s):），无需再上传
      if (/^(data:|https?:|blob:)/i.test(filePath)) {
        onChange(filePath);
        if (toast) toast('图片已选择，记得保存');
        setBusy(false);
        return;
      }
      const res = await API.uploadImage({ filePath, compress: 'auto' });
      // 上传返回结构：{url} / {data:{url}} / 直接 url 字符串
      const url =
        (res && typeof res === 'string' && res) ||
        (res && (res.url || res.link || res.path)) ||
        (res && res.data && (res.data.url || res.data.link || res.data.path)) ||
        '';
      if (!url) throw new Error('no url');
      onChange(url);
      if (toast) toast('图片已上传，记得保存');
    } catch (e) {
      if (toast) toast('图片上传失败，请重试或更换图片');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <span className="mb-1.5 block text-[13px] font-medium text-neutral-700">{label}</span>
      <div className="flex items-center gap-3">
        <div
          className={`flex shrink-0 items-center justify-center overflow-hidden rounded-xl bg-neutral-100 ${ratio || 'h-14 w-14'}`}
        >
          {value ? (
            <img src={value} alt={label} className="h-full w-full object-cover" />
          ) : (
            <span className="text-[11px] text-neutral-400">未设置</span>
          )}
        </div>
        <div className="flex flex-col gap-2">
          <UI.Button variant="secondary" onClick={pick} disabled={busy} testId={testId}>
            {busy ? '上传中…' : value ? '更换图片' : '选择图片'}
          </UI.Button>
          {value ? (
            <UI.Button variant="ghost" onClick={() => onChange('')} testId={testId + '-clear'}>
              移除
            </UI.Button>
          ) : null}
        </div>
      </div>
    </div>
  );
}

/** 站点品牌区（登录页 / 引导页） */
export function SiteBrand({ variant, site }) {
  const [settings, setSettings] = React.useState(site || null);
  React.useEffect(() => {
    if (site) return;
    getSiteSettings().then(setSettings);
  }, [site]);

  const s = settings || DEFAULT_SITE;
  const hero = variant === 'hero';

  return (
    <div className={hero ? 'mb-8' : 'mb-4'} data-testid="site-brand">
      {s.siteLogo ? (
        <img
          src={s.siteLogo}
          alt={s.siteName}
          className={`mb-4 object-cover ${hero ? 'h-16 w-16 rounded-2xl' : 'h-9 w-9 rounded-xl'}`}
        />
      ) : (
        <div
          className={`mb-4 flex items-center justify-center rounded-2xl bg-emerald-800 text-white ${hero ? 'h-16 w-16 text-[24px]' : 'h-9 w-9 text-[15px]'}`}
        >
          {(s.siteName || '站').slice(0, 1).toUpperCase()}
        </div>
      )}
      <h1
        className={`font-semibold leading-tight text-neutral-900 ${hero ? 'text-[26px]' : 'text-[18px]'}`}
        data-testid="site-name"
      >
        {s.siteName || '邀请码分享站'}
      </h1>
      {s.siteIntro && (hero ? s.showIntroOnLogin !== false : true) ? (
        <p className="mt-2 text-[14px] leading-relaxed text-neutral-500" data-testid="site-intro">
          {s.siteIntro}
        </p>
      ) : null}
    </div>
  );
}

/** 码库页顶部的站点信息条（PC 端已移入顶部应用栏，这里仅移动端显示） */
export function SiteBar() {
  const [settings, setSettings] = React.useState(null);
  React.useEffect(() => {
    getSiteSettings().then(setSettings);
  }, []);
  if (!settings) return null;
  if (settings.showSiteBar === false) return null;
  if (!settings.siteName && !settings.siteLogo) return null;
  return (
    <div className="nf-sitebar mb-4 flex items-center gap-2.5" data-testid="site-bar">
      {settings.siteLogo ? (
        <img src={settings.siteLogo} alt="" className="h-8 w-8 shrink-0 rounded-lg object-cover" />
      ) : (
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-800 text-[13px] font-medium text-white">
          {(settings.siteName || '站').slice(0, 1).toUpperCase()}
        </span>
      )}
      <p className="min-w-0 flex-1 truncate text-[15px] font-semibold text-neutral-900">
        {settings.siteName || '邀请码分享站'}
      </p>
      {settings.demoMode ? (
        <span className="nf-tag nf-tag-neutral shrink-0" data-testid="site-demo-badge">
          演示
        </span>
      ) : null}
    </div>
  );
}

/* ------------------------- 顶部应用栏（PC） ------------------------- */

/**
 * 全局导航栏。
 * 移动端：底部 tabbar（与原布局一致）。
 * PC 端：顶部应用栏 —— 左侧站点信息 + 搜索图标，右侧导航项。
 */
export function AppBar({ tabs, active, onSelect, icon, onSearch }) {
  const toastCtx = useToast();
  const toast = toastCtx.show;
  const [site, setSite] = React.useState(null);
  const [searchOpen, setSearchOpen] = React.useState(false);
  const [keyword, setKeyword] = React.useState('');
  React.useEffect(() => {
    getSiteSettings().then(setSite);
  }, []);

  const applyKeyword = (value) => {
    setKeyword(value);
    try {
      window.dispatchEvent(
        new CustomEvent('invite_station:search', { detail: value }),
      );
    } catch (e) {
      /* ignore */
    }
  };

  const list = tabs || [];
  const guest = isGuestSession();
  const goLogin = () => {
    exitGuest();
    try { window.location.reload(); } catch (e) { /* ignore */ }
  };
  return (
    <nav
      className="nf-appbar tabbar-safe-bottom fixed inset-x-0 bottom-0 z-50 border-t border-neutral-200/70 bg-white/95 backdrop-blur"
      data-testid="tabbar"
    >
      <div className="nf-appbar-inner mx-auto flex max-w-[420px] items-stretch justify-around px-2 pt-1.5">
        <div className="nf-appbar-left">
          {guest ? (
            <button
              type="button"
              onClick={goLogin}
              data-testid="appbar-login"
              className="nf-appbar-login shrink-0"
            >
              登录
            </button>
          ) : null}
          {site && (site.siteName || site.siteLogo) ? (
            <span className="nf-appbar-site flex min-w-0 items-center gap-2" data-testid="appbar-site">
              {site.siteLogo ? (
                <img src={site.siteLogo} alt="" className="h-8 w-8 shrink-0 rounded-lg object-cover" />
              ) : (
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-800 text-[12px] font-medium text-white">
                  {(site.siteName || '站').slice(0, 1).toUpperCase()}
                </span>
              )}
              <span className="truncate text-[14px] font-semibold text-neutral-900">
                {site.siteName || '邀请码分享站'}
              </span>
              {site.demoMode ? (
                <span className="nf-tag nf-tag-neutral shrink-0" data-testid="appbar-demo-badge">
                  演示
                </span>
              ) : null}
            </span>
          ) : null}
          {searchOpen ? (
            <span className="nf-appbar-searchbox">
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="shrink-0"
              >
                <circle cx="11" cy="11" r="7" />
                <path d="m21 21-4.3-4.3" />
              </svg>
              <input
                value={keyword}
                onChange={(e) => applyKeyword(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') e.currentTarget.blur();
                }}
                placeholder="搜索项目或邀请码"
                data-testid="appbar-search-input"
                autoFocus
                className="min-w-0 flex-1 bg-transparent text-[13px] text-neutral-900 outline-none placeholder:text-neutral-400"
              />
              <button
                type="button"
                onClick={() => {
                  setSearchOpen(false);
                  applyKeyword('');
                }}
                data-testid="appbar-search-close"
                aria-label="关闭搜索"
                className="shrink-0 text-neutral-400 transition-colors hover:text-neutral-700"
              >
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M18 6 6 18M6 6l12 12" />
                </svg>
              </button>
            </span>
          ) : (
            <button
              type="button"
              onClick={() => {
                setSearchOpen(true);
                if (onSearch) onSearch();
              }}
              data-testid="appbar-search"
              aria-label="搜索"
              title="搜索"
              className="nf-appbar-search"
            >
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <circle cx="11" cy="11" r="7" />
                <path d="m21 21-4.3-4.3" />
              </svg>
            </button>
          )}
        </div>
        <div className="nf-appbar-right">
          <div className="nf-appbar-nav">
            {list.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => {
                if (guest && isGuestBlockedTab(t.key)) {
                  if (toast) toast('请先登录后再使用该功能');
                  return;
                }
                onSelect(t.key);
              }}
              data-testid={`tab-${t.key}`}
              className={`nf-appbar-tab flex flex-1 flex-col items-center gap-0.5 rounded-lg py-1.5 transition-colors ${
                active === t.key ? 'text-emerald-800' : 'text-neutral-400'
              }`}
            >
              <span className="flex h-6 w-6 items-center justify-center">
                {icon ? icon({ name: t.icon, active: active === t.key }) : null}
              </span>
              <span className="text-[11px] font-medium">{t.label}</span>
            </button>
            ))}
          </div>
        </div>
      </div>
    </nav>
  );
}

/* ------------------------- 管理台 · 数据概括 ------------------------- */

function num(value) {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

/** 加载站点概览：各类计数 + 近 7 天趋势 */
export async function loadOverview() {
  const dayMs = 86400000;
  const bucket = (rows) => {
    const days = 7;
    const today = new Date();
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
    const p = (n) => `${n}`.padStart(2, '0');
    labels.push(`${p(d.getMonth() + 1)}-${p(d.getDate())}`);
  }
  const demo = await demoSqlFilter();
  const ex = demo.on ? '' : ` AND id NOT IN (${demo.binds.map(() => '?').join(',')})`;
  const binds = demo.on ? [] : demo.binds;
  const trend = (table) =>
    sqlQuery(
      `SELECT created_at FROM ${table} WHERE 1=1${ex} ORDER BY created_at DESC LIMIT 500`,
      binds,
    );
  return Promise.all([
    sqlQuery(`SELECT COUNT(*) AS total FROM users WHERE 1=1${ex}`, binds),
    sqlQuery(`SELECT COUNT(*) AS total, SUM(copy_count) AS copies FROM invites WHERE 1=1${ex}`, binds),
    sqlQuery(`SELECT COUNT(*) AS total FROM notifications WHERE 1=1${ex}`, binds),
    sqlQuery(`SELECT COUNT(*) AS total FROM categories WHERE 1=1${ex}`, binds),
    trend('invites'),
    trend('notifications'),
    trend('users'),
  ])
    .then(([users, invites, notices, cats, inviteRows, noticeRows, userRows]) => {
      const u = users && users.data && users.data[0];
      const i = invites && invites.data && invites.data[0];
      const n = notices && notices.data && notices.data[0];
      const c = cats && cats.data && cats.data[0];
      const inviteTrend = bucket(inviteRows && inviteRows.data);
      const noticeTrend = bucket(noticeRows && noticeRows.data);
      const userTrend = bucket(userRows && userRows.data);
      const todayStart = new Date();
      todayStart.setHours(0, 0, 0, 0);
      const todayTs = todayStart.getTime();
      const countToday = (rows) =>
        (rows || []).filter((r) => (Number(r.created_at) || 0) >= todayTs).length;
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
        labels,
      };
    })
    .catch(() => null);
}

/** 趋势折线图（多条序列用颜色区分） */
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
  const pointsOf = (values) =>
    (values || []).map((v, i) => [
      padL + i * step,
      padT + innerH - (v / max) * innerH,
    ]);
  const toPoints = (values) =>
    pointsOf(values)
      .map((p) => `${Math.round(p[0] * 10) / 10},${Math.round(p[1] * 10) / 10}`)
      .join(' ');
  return (
    <div className="nf-trend" data-testid="trend-chart">
      <div className="nf-trend-head">
        <p className="text-[14px] font-semibold text-neutral-900">近 7 天趋势</p>
        <div className="nf-trend-legend">
          {list.map((s) => (
            <span key={s.name} className="nf-trend-legend-item">
              <i className="nf-trend-dotmark" style={{ background: s.color }} />
              <span>{s.name}</span>
              <b>{s.total}</b>
            </span>
          ))}
        </div>
      </div>
      <svg viewBox={`0 0 ${boxW} ${boxH}`} className="nf-trend-svg" role="img">
        {ticks.map((y, i) => (
          <line
            key={i}
            x1={padL}
            x2={boxW - padR}
            y1={y}
            y2={y}
            className="nf-trend-grid"
          />
        ))}
        {list.map((s) => (
          <polyline
            key={`line-${s.name}`}
            points={toPoints(s.values)}
            fill="none"
            stroke={s.color}
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ))}
        {list.map((s) =>
          pointsOf(s.values).map((p, i) => (
            <circle key={`${s.name}-${i}`} cx={p[0]} cy={p[1]} r="3" fill={s.color} />
          )),
        )}
      </svg>
      <div className="nf-trend-labels">
        {(labels || []).map((l, i) => (
          <span key={i}>{l}</span>
        ))}
      </div>
    </div>
  );
}

function DataCard({ label, value, hint, testId }) {
  return (
    <div className="rounded-2xl border border-neutral-100 bg-white p-4 shadow-sm" data-testid={testId}>
      <p className="text-[12px] text-neutral-400">{label}</p>
      <p className="mt-1 text-[24px] font-semibold tabular-nums text-neutral-900">{value}</p>
      {hint ? <p className="mt-1 text-[11px] text-neutral-400">{hint}</p> : null}
    </div>
  );
}

/** 管理台 · 数据概括 */
export function AdminOverviewPanel() {
  const [data, setData] = React.useState(null);

  React.useEffect(() => {
    let on = true;
    const load = () => {
      loadOverview().then((d) => {
        if (on && d) setData(d);
      });
    };
    load();
    const timer = window.setInterval(load, 60000);
    return () => {
      on = false;
      window.clearInterval(timer);
    };
  }, []);

  if (!data) {
    return (
      <div className="mt-4 flex flex-col gap-3">
        <div className="h-20 animate-pulse rounded-2xl bg-neutral-100" />
        <div className="h-32 animate-pulse rounded-2xl bg-neutral-100" />
      </div>
    );
  }

  return (
    <div className="mt-4 flex flex-col gap-4" data-testid="admin-overview-panel">
      <div className="nf-ov-cards">
        <DataCard
          label="当日新增用户"
          value={data.userToday}
          hint={`近 7 天 ${data.userTotal}`}
          testId="ov-user-today"
        />
        <DataCard
          label="邀请码"
          value={data.invites}
          hint={`今日新增 ${data.inviteToday}`}
          testId="ov-invites"
        />
        <DataCard
          label="累计复制"
          value={data.copies}
          hint={`人均 ${data.users ? Math.round(data.copies / data.users) : 0} 次`}
          testId="ov-copies"
        />
        <DataCard
          label="总用户统计"
          value={data.users}
          hint={`今日 + ${data.userToday} · 近 7 天 + ${data.userTotal}`}
          testId="ov-users"
        />
        <DataCard label="分类" value={data.categories} testId="ov-categories" />
        <DataCard
          label="今日新增"
          value={data.inviteToday}
          hint={`通知 ${data.noticeToday}`}
          testId="ov-today"
        />
      </div>

      <div className="nf-ov-charts">
        <div className="rounded-2xl border border-neutral-100 bg-white p-4 shadow-sm">
          <TrendChart
            series={[
              {
                name: '邀请码新增',
                values: data.inviteTrend,
                color: '#065f46',
                total: data.inviteTotal,
              },
              {
                name: '通知发布',
                values: data.noticeTrend,
                color: '#1d4ed8',
                total: data.noticeTotal,
              },
              {
                name: '新增用户',
                values: data.userTrend,
                color: '#b45309',
                total: data.userTotal,
              },
            ]}
            labels={data.labels}
          />
        </div>
      </div>
    </div>
  );
}

/* ------------------------- 用户 ID 码（注册序号） ------------------------- */

/**
 * 计算用户的注册序号（第几位注册的用户）。
 * users.id 是 uuid，没有顺序信息，因此按 created_at 排序计数；
 * created_at 相同则用 id 兜底，保证结果稳定。
 *
 * 演示模式关闭时，内置演示用户（u-admin/u-lin/u-qi）不参与统计：
 * 真实用户从 UID 0001 开始，不会排在演示账号之后。
 */
export async function getUserRank(userId) {
  const me = await sqlQuery(
    'SELECT id, created_at FROM users WHERE id = ? LIMIT 1',
    [userId],
  );
  if (!me || !me.data || !me.data.length) return null;
  const row = me.data[0];
  const ts = Number(row.created_at) || 0;

  const s = await loadSiteSettings();
  const excludeDemo = !s.demoMode;
  const placeholders = DEMO_USER_IDS.map(() => '?').join(',');
  const notIn = excludeDemo && placeholders
    ? ' AND id NOT IN (' + placeholders + ')'
    : '';
  const demoBinds = excludeDemo ? DEMO_USER_IDS.slice() : [];

  const counted = await sqlQuery(
    'SELECT COUNT(*) AS total FROM users WHERE (created_at < ? OR (created_at = ? AND id <= ?))' + notIn,
    [ts, ts, String(row.id)].concat(demoBinds),
  );
  const total = await sqlQuery(
    'SELECT COUNT(*) AS total FROM users WHERE 1=1' + notIn,
    demoBinds,
  );
  return {
    rank: counted && counted.data && counted.data[0] ? Number(counted.data[0].total) || 0 : 0,
    total: total && total.data && total.data[0] ? Number(total.data[0].total) || 0 : 0,
  };
}

/** 「我的」页面展示的用户 ID 码 */
export function UserIdBadge({ user }) {
  const [info, setInfo] = React.useState(null);
  React.useEffect(() => {
    if (!user || !user.id) return;
    getUserRank(user.id).then(setInfo);
  }, [user && user.id]);
  if (!info || !info.rank) return null;
  const code = String(info.rank).padStart(4, '0');
  return (
    <span
      className="nf-user-badge"
      data-testid="profile-user-id"
      title={`第 ${info.rank} 位注册用户 · 全站共 ${info.total} 人`}
    >
      UID {code}
    </span>
  );
}

/* ------------------------- 管理台 · 用户管理 ------------------------- */

/** 读取所有封禁状态（存在 pref 文档里） */
export async function listBans() {
  const prefs = await listUserPrefs();
  const map = {};
  for (const p of prefs) {
    if (p && p.banned) {
      map[p.id] = { reason: p.banReason || '', at: p.bannedAt || 0 };
    }
  }
  return map;
}

/** 封禁 / 解封 */
export async function setBanned(userId, banned, reason) {
  const cur = await getUserPref(userId);
  const next = {
    ...cur,
    banned: !!banned,
    banReason: banned ? String(reason || '') : '',
    bannedAt: banned ? now() : 0,
  };
  await saveUserPref(userId, next);
  return { ok: true, banned: !!banned };
}

/** 管理员创建用户 */
export async function createUserByAdmin(payload) {
  const username = String(payload.username || '').trim();
  const password = String(payload.password || '');
  const nickname = String(payload.nickname || '').trim();
  const email = String(payload.email || '').trim();
  if (username.length < 3) return { ok: false, message: '用户名至少 3 位' };
  if (password.length < 6) return { ok: false, message: '密码至少 6 位' };
  if (email && !isEmail(email)) return { ok: false, message: '请输入正确的邮箱地址' };
  if (email) {
    const used = await findPrefByEmail(email);
    if (used) return { ok: false, message: '该邮箱已被使用' };
  }
  const gate = await checkEmailWhitelist(email);
  if (!gate.ok) return gate;
  const res = await API.register(username, password, nickname);
  if (!res || !res.ok) return res || { ok: false, message: '创建失败' };
  if (email) await saveUserPref(res.user.id, { email });
  return res;
}

/** 管理员修改用户（昵称 / 邮箱 / 重置密码） */
export async function updateUserByAdmin(userId, payload) {
  const hasNickname = payload.nickname !== undefined;
  const hasEmail = payload.email !== undefined;
  const nickname = hasNickname ? String(payload.nickname || '').trim() : '';
  const email = hasEmail ? String(payload.email || '').trim() : '';
  const password = payload.password ? String(payload.password) : '';

  if (hasEmail && email && !isEmail(email)) {
    return { ok: false, message: '请输入正确的邮箱地址' };
  }
  if (password && password.length < 6) {
    return { ok: false, message: '密码至少 6 位' };
  }
  if (hasEmail && email) {
    const used = await findPrefByEmail(email);
    if (used && used.id !== userId) return { ok: false, message: '该邮箱已被使用' };
    const gate = await checkEmailWhitelist(email);
    if (!gate.ok) return gate;
  }
  if (hasNickname) {
    const r = await sqlExec(
      'UPDATE users SET nickname = ? WHERE id = ?',
      [nickname, userId],
      5000,
    );
    if (!r.ok) return { ok: false, message: r.message || '修改失败' };
  }
  if (password) {
    const hashed = await API.hashPassword(password);
    const r = await sqlExec(
      'UPDATE users SET password = ? WHERE id = ?',
      [hashed, userId],
      5000,
    );
    if (!r.ok) return { ok: false, message: r.message || '修改失败' };
  }
  if (hasEmail) await saveUserPref(userId, { email });
  return { ok: true };
}

/** 管理员删除用户（连同其发布的邀请码） */
export async function deleteUserByAdmin(userId) {
  await sqlExec('DELETE FROM invites WHERE publisher_id = ?', [userId], 8000);
  const r = await sqlExec('DELETE FROM users WHERE id = ?', [userId], 8000);
  if (!r.ok) return { ok: false, message: r.message || '删除失败，请稍后重试' };
  const store = await getStore();
  try {
    await store.remove(SCOPE.PREF, userId);
  } catch (e) {
    /* ignore */
  }
  return { ok: true };
}

/** 邮箱白名单校验：以 @ 开头按后缀匹配，否则按精确地址匹配（支持 + 等特殊符号） */
export function emailAllowed(email, list) {
  const target = String(email || '').trim().toLowerCase();
  if (!target) return false;
  return (list || []).some((raw) => {
    const item = String(raw || '').trim().toLowerCase();
    if (!item) return false;
    if (item.charAt(0) === '@') return target.endsWith(item);
    return target === item;
  });
}

/** 注册 / 创建账号时的白名单闸门 */
export async function checkEmailWhitelist(email) {
  const site = await getSiteSettings();
  if (!site.emailWhitelistOnly) return { ok: true };
  const list = Array.isArray(site.emailWhitelist) ? site.emailWhitelist : [];
  if (!list.length) return { ok: true };
  const target = String(email || '').trim();
  if (!target) {
    return { ok: false, message: '该站点仅允许白名单邮箱注册，请填写邮箱' };
  }
  if (!emailAllowed(target, list)) {
    return { ok: false, message: '该邮箱不在允许注册的白名单内' };
  }
  return { ok: true };
}

/** 管理台 · 用户管理面板 */
export function AdminUsersPanel({ users, currentId, onChanged }) {
  const toastCtx = useToast();
  const toast = toastCtx.show;
  const list = users || [];
  const [bans, setBans] = React.useState({});
  const [creating, setCreating] = React.useState(false);
  const [form, setForm] = React.useState({
    username: '',
    password: '',
    nickname: '',
    email: '',
  });
  const [editing, setEditing] = React.useState(null);
  const [busy, setBusy] = React.useState(false);
  const [pendingDelete, setPendingDelete] = React.useState(null);
  const [banTarget, setBanTarget] = React.useState(null);
  const [banReason, setBanReason] = React.useState('');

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
      setForm({ username: '', password: '', nickname: '', email: '' });
      toast('用户已创建');
      refresh();
    } else if (toast) {
      toast(res.message || '创建失败');
    }
  };

  const saveEdit = async () => {
    setBusy(true);
    const res = await updateUserByAdmin(editing.id, editing);
    setBusy(false);
    if (res.ok) {
      setEditing(null);
      toast('用户信息已更新');
      refresh();
    } else if (toast) {
      toast(res.message || '修改失败');
    }
  };

  const applyBan = async () => {
    setBusy(true);
    const res = await setBanned(banTarget.id, true, banReason);
    setBusy(false);
    if (res.ok) {
      setBanTarget(null);
      setBanReason('');
      toast('账号已封禁');
      refresh();
    } else if (toast) {
      toast(res.message || '操作失败');
    }
  };

  const unban = async (u) => {
    await setBanned(u.id, false);
    toast('账号已解封');
    refresh();
  };

  const doDelete = async () => {
    if (!pendingDelete) return;
    setBusy(true);
    const res = await deleteUserByAdmin(pendingDelete.id);
    setBusy(false);
    setPendingDelete(null);
    if (res.ok) {
      toast('用户已删除');
      refresh();
    } else if (toast) {
      toast(res.message || '删除失败');
    }
  };

  return (
    <div className="mt-4 flex flex-col gap-3" data-testid="admin-users-panel">
      {creating ? (
        <div className="rounded-2xl border border-neutral-100 bg-white p-4 shadow-sm">
          <p className="text-[14px] font-semibold text-neutral-900">创建用户</p>
          <div className="mt-3 flex flex-col gap-3">
            <UI.Input
              label="用户名"
              value={form.username}
              onChange={(v) => setForm((p) => ({ ...p, username: v }))}
              placeholder="至少 3 位"
              testId="admin-user-new-username"
            />
            <UI.Input
              label="昵称（选填）"
              value={form.nickname}
              onChange={(v) => setForm((p) => ({ ...p, nickname: v }))}
              placeholder="怎么称呼 TA"
              testId="admin-user-new-nickname"
            />
            <UI.Input
              label="初始密码"
              type="password"
              value={form.password}
              onChange={(v) => setForm((p) => ({ ...p, password: v }))}
              placeholder="至少 6 位"
              testId="admin-user-new-password"
            />
            <UI.Input
              label="邮箱（选填）"
              type="email"
              value={form.email}
              onChange={(v) => setForm((p) => ({ ...p, email: v }))}
              placeholder="可用于邮箱登录"
              testId="admin-user-new-email"
            />
          </div>
          <div className="mt-4 flex gap-3">
            <UI.Button
              variant="secondary"
              onClick={() => setCreating(false)}
              testId="admin-user-new-cancel"
            >
              取消
            </UI.Button>
            <UI.Button
              full
              onClick={createUser}
              disabled={busy}
              testId="admin-user-new-submit"
            >
              {busy ? '创建中…' : '创建用户'}
            </UI.Button>
          </div>
        </div>
      ) : (
        <UI.Button full onClick={() => setCreating(true)} testId="admin-user-create">
          创建用户
        </UI.Button>
      )}

      {list.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-neutral-200 py-8 text-center text-[13px] text-neutral-400">
          还没有注册用户
        </div>
      ) : (
        list.map((u) => {
          const ban = bans[u.id];
          const isSelf = u.id === currentId;
          return (
            <div
              key={u.id}
              className="rounded-2xl border border-neutral-100 bg-white p-3.5 shadow-sm"
              data-testid={`admin-user-card-${u.id}`}
            >
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-neutral-100 text-[13px] font-medium text-neutral-500">
                  {(u.nickname || u.username || 'U').slice(0, 1).toUpperCase()}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2">
                    <span className="truncate text-[14px] font-semibold text-neutral-900">
                      {u.nickname || u.username}
                    </span>
                    {ban ? (
                      <span className="nf-tag nf-tag-danger">已封禁</span>
                    ) : null}
                    {isSelf ? (
                      <span className="shrink-0 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-medium text-emerald-800">
                        当前账号
                      </span>
                    ) : null}
                  </span>
                  <span className="mt-0.5 block truncate text-[12px] text-neutral-400">
                    {'@'}
                    {u.username} · 注册于 {FMT && FMT.time ? FMT.time(u.createdAt) : ''}
                  </span>
                </span>
              </div>

              {ban && ban.reason ? (
                <p className="mt-2 text-[12px] text-red-600">封禁原因：{ban.reason}</p>
              ) : null}

              {editing && editing.id === u.id ? (
                <div className="mt-3 flex flex-col gap-3">
                  <UI.Input
                    label="昵称"
                    value={editing.nickname}
                    onChange={(v) => setEditing((p) => ({ ...p, nickname: v }))}
                    testId="admin-user-edit-nickname"
                  />
                  <UI.Input
                    label="邮箱"
                    type="email"
                    value={editing.email}
                    onChange={(v) => setEditing((p) => ({ ...p, email: v }))}
                    placeholder="留空表示不变"
                    testId="admin-user-edit-email"
                  />
                  <UI.Input
                    label="重置密码（选填）"
                    type="password"
                    value={editing.password}
                    onChange={(v) => setEditing((p) => ({ ...p, password: v }))}
                    placeholder="至少 6 位"
                    testId="admin-user-edit-password"
                  />
                  <div className="flex gap-3">
                    <UI.Button
                      variant="secondary"
                      onClick={() => setEditing(null)}
                      testId="admin-user-edit-cancel"
                    >
                      取消
                    </UI.Button>
                    <UI.Button
                      full
                      onClick={saveEdit}
                      disabled={busy}
                      testId="admin-user-edit-save"
                    >
                      {busy ? '保存中…' : '保存修改'}
                    </UI.Button>
                  </div>
                </div>
              ) : (
                <div className="mt-3 flex flex-wrap items-center justify-end gap-2">
                  {isSelf ? null : ban ? (
                    <UI.Button
                      variant="secondary"
                      onClick={() => unban(u)}
                      testId={`admin-user-unban-${u.id}`}
                    >
                      解封
                    </UI.Button>
                  ) : (
                    <UI.Button
                      variant="secondary"
                      onClick={() => {
                        setBanTarget(u);
                        setBanReason('');
                      }}
                      testId={`admin-user-ban-${u.id}`}
                    >
                      封禁
                    </UI.Button>
                  )}
                  <UI.Button
                    variant="secondary"
                    onClick={() =>
                      setEditing({
                        id: u.id,
                        nickname: u.nickname || '',
                        email: '',
                        password: '',
                      })
                    }
                    testId={`admin-user-edit-${u.id}`}
                  >
                    修改
                  </UI.Button>
                  {isSelf ? null : (
                    <UI.Button
                      variant="danger"
                      onClick={() => setPendingDelete(u)}
                      testId={`admin-user-delete-${u.id}`}
                    >
                      删除
                    </UI.Button>
                  )}
                </div>
              )}
            </div>
          );
        })
      )}

      <UI.Confirm
        open={!!pendingDelete}
        title="删除用户"
        desc={`确定删除「${(pendingDelete && (pendingDelete.nickname || pendingDelete.username)) || ''}」吗？其发布的邀请码也会一并删除，且不可恢复。`}
        confirmText="删除"
        onConfirm={doDelete}
        onClose={() => setPendingDelete(null)}
        testIdPrefix="confirm-admin-user-delete"
      />

      <UI.Confirm
        open={!!banTarget}
        title="封禁用户"
        desc="封禁后该账号将无法登录。"
        confirmText="确认封禁"
        onConfirm={applyBan}
        onClose={() => setBanTarget(null)}
        testIdPrefix="confirm-admin-user-ban"
      />
    </div>
  );
}

/* ------------------------- 初始化部署引导 ------------------------- */

export function OnboardingWizard({ onDone, mode }) {
  const toastCtx = useToast();
  const toast = toastCtx.show;
  const [step, setStep] = React.useState(0);
  const [site, setSite] = React.useState({ ...DEFAULT_SITE });
  const [admin, setAdmin] = React.useState({
    username: '',
    password: '',
    confirm: '',
    nickname: '',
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
      // 校验与创建账号必须先完成，全部通过后再写 initialized=true，
      // 否则一旦中途失败，站点会被误标记为“已初始化”，重新打开就再也进不了引导页，卡在半途。
      let created = null;
      if (!skipAccount && admin.username && admin.password) {
        if (admin.password !== admin.confirm) {
          setBusy(false);
          if (toast) toast('两次输入的密码不一致');
          return;
        }
        if (admin.password.length < 6) {
          setBusy(false);
          if (toast) toast('密码至少 6 位');
          return;
        }
        const res = await API.register(admin.username, admin.password, admin.nickname);
        if (!res.ok) {
          setBusy(false);
          if (toast) toast(res.message || '创建账号失败');
          return;
        }
        created = res.user;
      }
      // 走到这里表示配置有效：先落库站点信息并标记初始化完成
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
      if (toast) toast('初始化失败，请稍后重试');
    }
  };

  const steps = ['站点信息', '管理员账号', '完成'];

  if (finished) {
    return (
      <div className="page-safe-top fixed inset-0 z-[90] overflow-y-auto bg-[#F7F5F1] px-5 py-10">
        <div className="mx-auto flex max-w-[420px] flex-col items-center pt-8 text-center">
          <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-emerald-50 text-emerald-700">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M20 6 9 17l-5-5" />
            </svg>
          </div>
          <h1 className="text-[22px] font-semibold text-neutral-900">站点初始化完成</h1>
          <p className="mt-2 text-[13px] leading-relaxed text-neutral-500">
            已创建站点「{site.siteName || '邀请码分享站'}」，并自动登录管理员账号。
          </p>
          <div className="mt-8 w-full">
            <UI.Button full onClick={() => onDone && onDone(true)} testId="wizard-enter">
              进入站点
            </UI.Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="page-safe-top fixed inset-0 z-[90] overflow-y-auto bg-[#F7F5F1] px-5 pb-10">
      <div className="mx-auto max-w-lg">
        <p className="text-[13px] font-medium tracking-wide text-emerald-800">SETUP</p>
        <h1 className="mt-1 text-[22px] font-semibold text-neutral-900">
          {mode === 'rerun' ? '重新运行初始化引导' : '欢迎，开始部署站点'}
        </h1>
        <p className="mt-2 text-[13px] leading-relaxed text-neutral-500">
          {mode === 'rerun'
            ? '重新走一遍配置流程，不会影响已有账号与数据。'
            : '三步完成站点的基础配置：站点信息、管理员账号、开始使用。'}
        </p>

        <div className="mt-6 flex items-center gap-2" data-testid="wizard-steps">
          {steps.map((label, index) => (
            <div key={label} className="flex flex-1 items-center gap-2">
              <span
                className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-medium ${
                  index <= step ? 'bg-emerald-800 text-white' : 'bg-neutral-100 text-neutral-400'
                }`}
              >
                {index + 1}
              </span>
              <span
                className={`text-[12px] ${
                  index <= step ? 'text-neutral-900' : 'text-neutral-400'
                }`}
              >
                {label}
              </span>
              {index < steps.length - 1 ? (
                <span className="h-px flex-1 bg-neutral-200" />
              ) : null}
            </div>
          ))}
        </div>

        <div className="mt-6 flex flex-col gap-4">
          {step === 0 ? (
            <>
              <div className="rounded-2xl border border-neutral-100 bg-white p-4 shadow-sm">
                <UI.Input
                  label="站点名称"
                  value={site.siteName}
                  onChange={(v) => setSiteField({ siteName: v })}
                  placeholder="邀请码分享站"
                  testId="wizard-site-name"
                />
                <div className="mt-4">
                  <UI.Textarea
                    label="站点介绍"
                    value={site.siteIntro}
                    onChange={(v) => setSiteField({ siteIntro: v })}
                    placeholder="一句话介绍你的站点"
                    testId="wizard-site-intro"
                  />
                </div>
              </div>
              <div className="rounded-2xl border border-neutral-100 bg-white p-4 shadow-sm">
                <ImagePicker
                  label="站点 Logo"
                  value={site.siteLogo}
                  onChange={(v) => setSiteField({ siteLogo: v })}
                  testId="wizard-logo"
                />
              </div>
            </>
          ) : null}

          {step === 1 ? (
            <div className="rounded-2xl border border-neutral-100 bg-white p-4 shadow-sm">
              <div className="flex flex-col gap-3">
                <UI.Input
                  label="管理员用户名"
                  value={admin.username}
                  onChange={(v) => setAdmin((p) => ({ ...p, username: v }))}
                  placeholder="用于登录管理台"
                  testId="wizard-username"
                />
                <UI.Input
                  label="昵称（选填）"
                  value={admin.nickname}
                  onChange={(v) => setAdmin((p) => ({ ...p, nickname: v }))}
                  placeholder="怎么称呼你"
                  testId="wizard-nickname"
                />
                <UI.Input
                  label="密码"
                  type="password"
                  value={admin.password}
                  onChange={(v) => setAdmin((p) => ({ ...p, password: v }))}
                  placeholder="至少 6 位"
                  testId="wizard-password"
                />
                <UI.Input
                  label="确认密码"
                  type="password"
                  value={admin.confirm}
                  onChange={(v) => setAdmin((p) => ({ ...p, confirm: v }))}
                  placeholder="再输入一次"
                  testId="wizard-password-confirm"
                />
              </div>
              <p className="mt-3 text-[12px] leading-relaxed text-neutral-400">
                管理台入口取决于灵光平台的应用创建者身份；若创建后看不到管理台，请在平台后台确认当前账号即应用创建者。
              </p>
            </div>
          ) : null}

          {step === 2 ? (
            <div className="rounded-2xl border border-neutral-100 bg-white p-4 shadow-sm">
              <p className="text-[14px] font-medium text-neutral-900">确认站点配置</p>
              <div className="mt-3 flex flex-col gap-2 text-[13px] text-neutral-600">
                <p>站点名称：{site.siteName || '（未填写）'}</p>
                <p>站点 Logo：{site.siteLogo ? '已设置' : '未设置'}</p>
                <p>站点介绍：{site.siteIntro || '（未填写）'}</p>
                <p>管理员账号：{admin.username || '（跳过）'}</p>
              </div>
            </div>
          ) : null}
        </div>

        <div className="mt-8 flex gap-3">
          {step > 0 ? (
            <UI.Button variant="secondary" onClick={() => setStep(step - 1)} testId="wizard-prev">
              上一步
            </UI.Button>
          ) : null}
          {step < 2 ? (
            <UI.Button full onClick={() => setStep(step + 1)} testId="wizard-next">
              下一步
            </UI.Button>
          ) : (
            <UI.Button
              full
              onClick={() => finish(mode === 'rerun')}
              disabled={busy}
              testId="wizard-finish"
            >
              {busy ? '正在完成…' : '完成初始化'}
            </UI.Button>
          )}
        </div>
        {mode === 'rerun' ? (
          <div className="mt-3">
            <UI.Button full variant="ghost" onClick={() => finish(true)} testId="wizard-skip">
              跳过账号设置，仅保存站点信息
            </UI.Button>
          </div>
        ) : null}
      </div>
    </div>
  );
}

/* --------------------------- 认证页 --------------------------- */

/** 密码输入框：右侧小眼睛切换明文/密文 */
function PasswordInput({ label, value, onChange, placeholder, testId, hint, shown, onToggle }) {
  return (
    <div>
      {label ? <span className="mb-1.5 block text-[13px] font-medium text-neutral-700">{label}</span> : null}
      <div className="relative">
        <input
          type={shown ? 'text' : 'password'}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          data-testid={testId}
          className="w-full rounded-xl border border-neutral-200 bg-white px-3.5 py-2.5 pr-8 text-[15px] text-neutral-900 placeholder:text-neutral-400 outline-none transition-colors focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/10"
        />
        <button
          type="button"
          onClick={onToggle}
          data-testid={testId + '-eye'}
          aria-label={shown ? '隐藏密码' : '显示密码'}
          title={shown ? '隐藏密码' : '显示密码'}
          className="absolute inset-y-0 right-0 flex w-8 items-center justify-center text-neutral-400"
        >
          {shown ? (
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M3 3l18 18" />
              <path d="M10.6 5.2A9.8 9.8 0 0 1 12 5c7 0 10 7 10 7a17 17 0 0 1-2.2 3.2M6.2 6.2C4 7.8 2 12 2 12s3 7 10 7a9.7 9.7 0 0 0 5.2-1.4" />
              <path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" />
            </svg>
          ) : (
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z" />
              <circle cx="12" cy="12" r="3" />
            </svg>
          )}
        </button>
      </div>
      {hint ? <span className="mt-1 block text-[12px] text-neutral-400">{hint}</span> : null}
    </div>
  );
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
    if (toast) toast(res.message || (res.ok ? '验证码已发送' : '发送失败'));
  };

  return (
    <div>
      <span className="mb-1.5 block text-[13px] font-medium text-neutral-700">{label}</span>
      <div className="flex gap-2">
        <input
          value={value}
          onChange={(e) => onChange(e.target.value)}
          inputMode="numeric"
          maxLength={6}
          placeholder="6 位验证码"
          data-testid={testId}
          className="w-full rounded-xl border border-neutral-200 bg-white px-3.5 py-2.5 text-[15px] tracking-widest text-neutral-900 placeholder:text-neutral-400 outline-none transition-colors focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/10"
        />
        <UI.Button
          variant="secondary"
          onClick={send}
          disabled={sending || !email}
          testId={testId + '-send'}
        >
          {sending ? '发送中…' : sent ? '重新发送' : '获取验证码'}
        </UI.Button>
      </div>
    </div>
  );
}

export function AuthScreen({ onAuthed }) {
  const toastCtx = useToast();
  const toast = toastCtx.show;
  const [initialized, setInitialized] = React.useState(null);
  const [mode, setMode] = React.useState('login');
  const [loginWay, setLoginWay] = React.useState('password');
  const [username, setUsername] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [nickname, setNickname] = React.useState('');
  const [email, setEmail] = React.useState('');
  const [code, setCode] = React.useState('');
  const [busy, setBusy] = React.useState(false);
  const [mailReady, setMailReady] = React.useState(false);
  const [otpEnabled, setOtpEnabled] = React.useState(true);
  const [showPassword, setShowPassword] = React.useState(false);
  const [forgot, setForgot] = React.useState(false);
  const [resetCode, setResetCode] = React.useState('');
  const [resetPassword, setResetPassword] = React.useState('');
  const [showResetPassword, setShowResetPassword] = React.useState(false);
  const [guest, setGuest] = React.useState(false);

  React.useEffect(() => {
    isSiteInitialized().then(setInitialized);
    isMailReady().then(setMailReady);
    getSiteSettings().then((s) => setOtpEnabled(s.otpLoginEnabled !== false));
  }, []);

  // 验证码入口：既需要邮件通道可用，也需要管理台开关打开
  const otpReady = mailReady && otpEnabled;

  if (initialized === false) {
    return <OnboardingWizard onDone={() => { setInitialized(true); if (onAuthed) onAuthed(); }} />;
  }

  const submit = async () => {
    setBusy(true);
    try {
      if (forgot) {
        const res = await completePasswordReset(email, resetCode, resetPassword);
        if (toast) toast(res.ok ? '密码已重置，请用新密码登录' : res.message);
        if (res.ok) {
          setForgot(false);
          setResetCode('');
          setResetPassword('');
          setLoginWay('password');
        }
        return;
      }
      if (mode === 'login') {
        if (loginWay === 'code') {
          const res = await loginByEmailCode(email, code);
          if (res.ok) {
            if (toast) toast('欢迎回来');
            if (onAuthed) onAuthed();
          } else if (toast) {
            toast(res.message || '登录失败');
          }
          return;
        }
        const res = await loginByIdentifier(username.trim(), password);
        if (res.ok) {
          if (toast) toast('欢迎回来');
          if (onAuthed) onAuthed();
        } else if (toast) {
          toast(res.message || '登录失败');
        }
        return;
      }
      if (mode === 'register') {
        if (username.trim().length < 3) {
          if (toast) toast('用户名至少 3 位');
          return;
        }
        if (password.length < 6) {
          if (toast) toast('密码至少 6 位');
          return;
        }
        if (otpReady) {
          if (!email.trim()) {
            if (toast) toast('请先填写邮箱并获取验证码');
            return;
          }
          const check = await verifyOtp('register', email, code, { consume: false });
          if (!check.ok) {
            if (toast) toast(check.message || '验证码不正确');
            return;
          }
        }
        const res = await registerAccount({
          username: username.trim(),
          password,
          nickname: nickname.trim(),
          email: email.trim(),
        });
        if (res.ok) {
          if (otpReady && email.trim()) await consumeOtp('register', email);
          if (toast) toast('注册成功');
          if (onAuthed) onAuthed();
        } else if (toast) {
          toast(res.message || '注册失败');
        }
      }
    } finally {
      setBusy(false);
    }
  };

  const tabs = [
    { value: 'login', label: '登录' },
    { value: 'register', label: '注册' },
  ];

  return (
    <div className="page-safe-top-lg flex min-h-screen flex-col px-6 pb-10">
      <SiteBrand variant="hero" />

      {forgot ? (
        <>
          <p className="mb-5 text-[16px] font-semibold text-neutral-900">找回密码</p>


          <div className="flex flex-col gap-4">
            <UI.Input
              label="注册邮箱"
              type="email"
              value={email}
              onChange={setEmail}
              placeholder="绑定过的邮箱"
              testId="forgot-email"
            />
            <CodeInput
              label="重置验证码"
              email={email}
              purpose="reset"
              value={resetCode}
              onChange={setResetCode}
              testId="forgot-code"
            />
            <PasswordInput
              label="新密码"
              value={resetPassword}
              onChange={setResetPassword}
              placeholder="至少 6 位"
              testId="forgot-password"
              shown={showResetPassword}
              onToggle={() => setShowResetPassword((v) => !v)}
            />
          </div>
          <div className="mt-8 flex gap-3">
            <UI.Button
              variant="secondary"
              onClick={() => setForgot(false)}
              testId="forgot-cancel"
            >
              返回
            </UI.Button>
            <UI.Button full onClick={submit} disabled={busy} testId="forgot-submit">
              {busy ? '请稍候…' : '重置密码'}
            </UI.Button>
          </div>
        </>
      ) : (
        <>
        <div
          className="inline-flex shrink-0 rounded-xl bg-neutral-100 p-1"
          data-testid="auth-mode-root"
        >
          {tabs.map((t) => (
            <button
              key={t.value}
              type="button"
              onClick={() => setMode(t.value)}
              data-testid={`auth-mode-${t.value}`}
              className={`rounded-lg px-5 py-1.5 text-[14px] font-medium transition-colors ${
                mode === t.value
                  ? 'bg-white text-neutral-900 shadow-sm'
                  : 'text-neutral-500 hover:text-neutral-700'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

          <div className="flex flex-col gap-4">
            {mode === 'login' && loginWay === 'code' ? (
              <>
                <UI.Input
                  label="邮箱"
                  type="email"
                  value={email}
                  onChange={setEmail}
                  placeholder="已绑定的邮箱"
                  testId="auth-email"
                />
                <CodeInput
                  label="验证码"
                  email={email}
                  purpose="login"
                  value={code}
                  onChange={setCode}
                  testId="auth-code"
                />
              </>
            ) : mode === 'login' ? (
              <>
                <UI.Input
                  label="用户名或邮箱"
                  value={username}
                  onChange={setUsername}
                  placeholder="用注册时的用户名或邮箱都可以"
                  testId="auth-username"
                  hint="用户名和邮箱都能登录"
                />
                <PasswordInput
                  label="密码"
                  value={password}
                  onChange={setPassword}
                  placeholder="输入密码"
                  testId="auth-password"
                  shown={showPassword}
                  onToggle={() => setShowPassword((v) => !v)}
                />
              </>
            ) : (
              <>
                <UI.Input
                  label="用户名"
                  value={username}
                  onChange={setUsername}
                  placeholder="用于登录的用户名"
                  testId="auth-username"
                  hint="3 位以上，注册后不可修改"
                />
                <UI.Input
                  label="邮箱（选填）"
                  type="email"
                  value={email}
                  onChange={setEmail}
                  placeholder="绑定后可用邮箱登录"
                  testId="auth-reg-email"
                  hint="绑定邮箱后即可用邮箱登录，也能找回密码"
                />
                <UI.Input
                  label="昵称（选填）"
                  value={nickname}
                  onChange={setNickname}
                  placeholder="怎么称呼你（选填）"
                  testId="auth-nickname"
                />
                <PasswordInput
                  label="密码"
                  value={password}
                  onChange={setPassword}
                  placeholder="至少 6 位"
                  testId="auth-password"
                  shown={showPassword}
                  onToggle={() => setShowPassword((v) => !v)}
                />
                {otpReady ? (
                  <>
                    <UI.Input
                      label="邮箱（用于找回密码）"
                      type="email"
                      value={email}
                      onChange={setEmail}
                      placeholder="绑定后可接收验证码"
                      testId="auth-email"
                    />
                    <CodeInput
                      label="邮箱验证码"
                      email={email}
                      purpose="register"
                      value={code}
                      onChange={setCode}
                      testId="auth-code"
                    />
                  </>
                ) : null}
              </>
            )}
          </div>

          <div className="mt-4 flex items-center justify-between gap-3">
            {mode === 'login' && otpReady ? (
              <div
                className="inline-flex w-fit rounded-xl bg-neutral-100 p-1"
                data-testid="auth-way-root"
              >
                {[
                  { value: 'password', label: '密码登录' },
                  { value: 'code', label: '验证码登录' },
                ].map((t) => (
                  <button
                    key={t.value}
                    type="button"
                    onClick={() => setLoginWay(t.value)}
                    data-testid={`auth-way-${t.value}`}
                    className={`rounded-lg px-4 py-1.5 text-[13px] font-medium transition-colors ${
                      loginWay === t.value
                        ? 'bg-white text-neutral-900 shadow-sm'
                        : 'text-neutral-500 hover:text-neutral-700'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            ) : null}

            {mode === 'login' && otpReady ? (
              <button
                type="button"
                onClick={() => setForgot(true)}
                data-testid="auth-forgot"
                className="shrink-0 text-[13px] font-medium text-emerald-800"
              >
                忘记密码？
              </button>
            ) : null}
          </div>

          <div className="mt-6">
            <UI.Button full onClick={submit} disabled={busy} testId="auth-submit">
              {busy ? '请稍候…' : mode === 'login' ? '登录' : '注册并登录'}
            </UI.Button>
          </div>

          <div className="mt-3">
            <UI.Button
              full
              variant="secondary"
              onClick={() => {
                enterGuest();
                if (onAuthed) onAuthed();
              }}
              testId="auth-guest"
            >
              游客进入
            </UI.Button>
          </div>
          <p className="mt-2 text-center text-[12px] leading-relaxed text-neutral-400">
            游客进入，只能查看，无法使用需要账号的功能（发布、我的等）。
          </p>

          <p className="mt-4 text-center text-[12px] leading-relaxed text-neutral-400">
            {mode === 'register'
              ? '应用创建者的首个注册账号将自动成为管理员，可在「我的」进入管理台；之后注册的账号均为普通用户。'
              : '注册后即可发布邀请码；管理员账号可在「我的」进入管理台。'}
          </p>
        </>
      )}
    </div>
  );
}

/* ---------------------- 用户设置：改密码 + 账号邮箱 ---------------------- */

export function AccountSecurityCard({ user }) {
  const toastCtx = useToast();
  const toast = toastCtx.show;
  const [oldPassword, setOldPassword] = React.useState('');
  const [newPassword, setNewPassword] = React.useState('');
  const [confirm, setConfirm] = React.useState('');
  const [busy, setBusy] = React.useState(false);
  const [email, setEmail] = React.useState('');
  const [savingEmail, setSavingEmail] = React.useState(false);

  React.useEffect(() => {
    if (!user || !user.id) return;
    getUserPref(user.id).then((p) => setEmail(p.email || ''));
  }, [user && user.id]);

  const submit = async () => {
    if (newPassword !== confirm) {
      if (toast) toast('两次输入的新密码不一致');
      return;
    }
    setBusy(true);
    const res = await changePassword(user.id, oldPassword, newPassword);
    setBusy(false);
    if (res.ok) {
      setOldPassword('');
      setNewPassword('');
      setConfirm('');
      if (toast) toast('密码已修改');
    } else if (toast) {
      toast(res.message || '密码修改失败');
    }
  };

  const saveEmail = async () => {
    setSavingEmail(true);
    await saveUserPref(user.id, { email: email.trim() });
    setSavingEmail(false);
    if (toast) toast('账号邮箱已保存');
  };

  return (
    <div className="mt-6 flex flex-col gap-3" data-testid="account-security-card">
      <div className="rounded-2xl border border-neutral-100 bg-white p-4 shadow-sm">
        <p className="text-[15px] font-semibold text-neutral-900">修改密码</p>
        <p className="mt-1 text-[12px] text-neutral-400">用于保护账号，建议定期更换</p>
        <div className="mt-3 flex flex-col gap-3">
          <UI.Input
            label="原密码"
            type="password"
            value={oldPassword}
            onChange={setOldPassword}
            placeholder="输入当前密码"
            testId="account-old-password"
          />
          <UI.Input
            label="新密码"
            type="password"
            value={newPassword}
            onChange={setNewPassword}
            placeholder="至少 6 位"
            testId="account-new-password"
          />
          <UI.Input
            label="确认新密码"
            type="password"
            value={confirm}
            onChange={setConfirm}
            placeholder="再输入一次"
            testId="account-confirm-password"
          />
        </div>
        <div className="mt-4">
          <UI.Button
            full
            onClick={submit}
            disabled={busy || !oldPassword || !newPassword}
            testId="account-password-submit"
          >
            {busy ? '提交中…' : '确认修改'}
          </UI.Button>
        </div>
      </div>

      <div className="rounded-2xl border border-neutral-100 bg-white p-4 shadow-sm">
        <p className="text-[15px] font-semibold text-neutral-900">账号邮箱</p>
        <p className="mt-1 text-[12px] text-neutral-400">
          用于接收验证码与找回密码（需管理员已启用邮件通道）
        </p>
        <div className="mt-3">
          <UI.Input
            label="邮箱"
            type="email"
            value={email}
            onChange={setEmail}
            placeholder="your@example.com"
            testId="account-email"
          />
        </div>
        <div className="mt-3">
          <UI.Button
            full
            variant="secondary"
            onClick={saveEmail}
            disabled={savingEmail}
            testId="account-email-save"
          >
            {savingEmail ? '保存中…' : '保存邮箱'}
          </UI.Button>
        </div>
      </div>
    </div>
  );
}

/* ------------------------- 管理台 · 站点设置 ------------------------- */

export function AdminSitePanel() {
  const toastCtx = useToast();
  const toast = toastCtx.show;
  const [site, setSite] = React.useState(null);
  const [origin, setOrigin] = React.useState(null);
  const [saving, setSaving] = React.useState(false);
  const [wizard, setWizard] = React.useState(false);
  const [wlInput, setWlInput] = React.useState('');
  const [linkName, setLinkName] = React.useState('');
  const [linkUrl, setLinkUrl] = React.useState('');

  React.useEffect(() => {
    getSiteSettings().then((s) => {
      setSite(s);
      setOrigin(s);
    });
  }, []);

  if (!site) {
    return (
      <div className="mt-4 flex flex-col gap-3">
        <div className="h-20 animate-pulse rounded-2xl bg-neutral-100" />
      </div>
    );
  }

  const set = (patch) => setSite((prev) => ({ ...prev, ...patch }));
  const wlList = Array.isArray(site.emailWhitelist) ? site.emailWhitelist : [];

  const addWhitelist = () => {
    const item = wlInput.trim();
    if (!item) return;
    if (wlList.some((x) => String(x).toLowerCase() === item.toLowerCase())) {
      if (toast) toast('该条目已在白名单中');
      return;
    }
    set({ emailWhitelist: wlList.concat([item]) });
    setWlInput('');
  };

  const removeWhitelist = (item) => {
    set({ emailWhitelist: wlList.filter((x) => x !== item) });
  };

  // 友链地址：名称 + 链接
  const linkList = Array.isArray(site.aboutLinks) ? site.aboutLinks : [];

  const addLink = () => {
    const name = linkName.trim();
    const url = linkUrl.trim();
    if (!name) {
      if (toast) toast('请填写友链名称');
      return;
    }
    if (!url) {
      if (toast) toast('请填写友链地址');
      return;
    }
    if (linkList.some((x) => String(x.url || '') === url)) {
      if (toast) toast('该友链地址已存在');
      return;
    }
    set({ aboutLinks: linkList.concat([{ name, url }]) });
    setLinkName('');
    setLinkUrl('');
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
    if (toast) toast('站点设置已保存');
  };

  return (
    <div className="mt-4 flex flex-col gap-3" data-testid="admin-site-panel">
      <div className="rounded-2xl border border-neutral-100 bg-white p-4 shadow-sm">
        <p className="text-[15px] font-semibold text-neutral-900">基础展示</p>
        <p className="mt-1 text-[12px] text-neutral-400">站点名称、标识与介绍</p>
        <div className="mt-3 flex flex-col gap-3">
          <UI.Input
            label="站点名称"
            value={site.siteName}
            onChange={(v) => set({ siteName: v })}
            placeholder="邀请码分享站"
            testId="site-name"
          />
          <UI.Textarea
            label="站点介绍"
            value={site.siteIntro}
            onChange={(v) => set({ siteIntro: v })}
            placeholder="一句话介绍你的站点"
            testId="site-intro"
          />
        </div>
        <div className="mt-4">
          <ImagePicker
            label="站点 Logo"
            value={site.siteLogo}
            onChange={(v) => set({ siteLogo: v })}
            testId="site-logo"
          />
        </div>
      </div>

      <div className="rounded-2xl border border-neutral-100 bg-white p-4 shadow-sm">
        <p className="text-[15px] font-semibold text-neutral-900">显示开关</p>
        <div className="mt-3 flex flex-col gap-3">
          <Switch
            label="演示模式"
            hint="开启后展示内置的示例数据（示例用户 / 邀请码 / 活动 / 通知）；关闭后示例数据不出现在各个列表与统计里"
            checked={site.demoMode === true}
            onChange={(v) => set({ demoMode: v })}
            testId="site-demo-mode"
          />
          <Switch
            label="码库页显示站点信息条"
            hint="在码库页顶部展示 logo 与站点名称"
            checked={site.showSiteBar !== false}
            onChange={(v) => set({ showSiteBar: v })}
            testId="site-show-bar"
          />
          <Switch
            label="登录页显示站点介绍"
            hint="关闭后登录页只显示站点名称"
            checked={site.showIntroOnLogin !== false}
            onChange={(v) => set({ showIntroOnLogin: v })}
            testId="site-show-intro"
          />
          <Switch
            label="启用验证码登录 / 注册"
            hint="开启且邮件通道可用时，登录页显示「验证码登录」、注册页显示邮箱验证码；关闭后统一隐藏这些入口"
            checked={site.otpLoginEnabled !== false}
            onChange={(v) => set({ otpLoginEnabled: v })}
            testId="site-otp-login"
          />
        </div>
      </div>

      <div className="rounded-2xl border border-neutral-100 bg-white p-4 shadow-sm">
        <p className="text-[15px] font-semibold text-neutral-900">关于页</p>
        <p className="mt-1 text-[12px] leading-relaxed text-neutral-400">
          「我的」页面里的「关于本站」入口。关闭后该入口不再显示，协议入口由各自的开关控制。
        </p>
        <div className="mt-3 flex flex-col gap-3">
          <Switch
            label="在「我的」中显示关于页"
            hint="关闭后「关于本站」入口不再显示；三个协议各有独立开关"
            checked={site.aboutEnabled !== false}
            onChange={(v) => set({ aboutEnabled: v })}
            testId="site-about-enabled"
          />
          <UI.Textarea
            label="关于页补充说明"
            value={site.aboutContent}
            onChange={(v) => set({ aboutContent: v })}
            placeholder="例如：本站只做邀请码的发布与展示，不代发任何奖励。"
            testId="site-about-content"
          />
          <UI.Input
            label="联系方式"
            value={site.aboutContact}
            onChange={(v) => set({ aboutContact: v })}
            placeholder="邮箱或微信，选填"
            testId="site-about-contact"
          />
          <UI.Input
            label="项目地址"
            value={site.aboutUrl || ''}
            onChange={(v) => set({ aboutUrl: v })}
            placeholder="https://example.com，选填"
            testId="site-about-url"
            hint="本站的访问地址，展示在「关于本站」页，方便访客直接打开"
          />
        </div>

        <div className="mt-4 border-t border-neutral-100 pt-4">
          <p className="text-[13px] font-medium text-neutral-700">友链地址</p>
          <p className="mt-1 text-[12px] leading-relaxed text-neutral-400">
            在「关于本站」页展示的友情链接，填写名称与地址即可。
          </p>
          <div className="mt-3 flex flex-col gap-2">
            <UI.Input
              label="友链名称"
              value={linkName}
              onChange={setLinkName}
              placeholder="例如：某某的博客"
              testId="site-link-name"
            />
            <UI.Input
              label="友链地址"
              value={linkUrl}
              onChange={setLinkUrl}
              placeholder="https://example.com"
              testId="site-link-url"
            />
            <UI.Button
              full
              variant="secondary"
              onClick={addLink}
              disabled={!linkName.trim() || !linkUrl.trim()}
              testId="site-link-add"
            >
              添加友链
            </UI.Button>
          </div>
          {linkList.length ? (
            <div className="mt-3 flex flex-wrap gap-2" data-testid="site-link-list">
              {linkList.map((item) => (
                <span key={item.url} className="nf-chip">
                  <span className="truncate">{item.name}</span>
                  <button
                    type="button"
                    onClick={() => removeLink(item)}
                    data-testid={`site-link-remove-${item.url}`}
                    aria-label={`移除 ${item.name}`}
                    className="nf-chip-remove"
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
          ) : (
            <p className="mt-3 text-[12px] text-neutral-400">暂未添加友链</p>
          )}
        </div>
      </div>

      <div className="rounded-2xl border border-neutral-100 bg-white p-4 shadow-sm">
        <p className="text-[15px] font-semibold text-neutral-900">协议与须知</p>
        <p className="mt-1 text-[12px] leading-relaxed text-neutral-400">
          隐私协议、使用须知、服务条款的正文与版本在这里维护。正文改动并保存后，
          「关于本站」页里的对应协议立即显示新内容，并自动记录新的更新时间与版本。
        </p>
        <div className="mt-3 flex flex-col gap-3">
          {AGREEMENT_KEYS.map((key) => {
            const item = site.agreements[key] || defaultAgreement(key);
            const patchAgreement = (patch) =>
              set({
                agreements: {
                  ...site.agreements,
                  [key]: { ...item, ...patch },
                },
              });
            return (
              <div
                key={key}
                className="rounded-xl border border-neutral-100 bg-neutral-50 p-3"
                data-testid={`site-agreement-${key}`}
              >
                <Switch
                  label={AGREEMENT_META[key].label}
                  hint={`在「关于本站」页中发布「${AGREEMENT_META[key].label}」`}
                  checked={item.enabled !== false}
                  onChange={(v) => patchAgreement({ enabled: v })}
                  testId={`site-agreement-${key}-enabled`}
                />
                <div className="mt-3">
                  <UI.Input
                    label="版本号"
                    value={item.version}
                    onChange={(v) => patchAgreement({ version: v })}
                    placeholder="1.0"
                    testId={`site-agreement-${key}-version`}
                  />
                </div>
                <div className="mt-3">
                  <UI.Textarea
                    label="协议正文"
                    value={item.content}
                    onChange={(v) => patchAgreement({ content: v })}
                    placeholder="支持换行分段"
                    testId={`site-agreement-${key}-content`}
                  />
                </div>
                <p className="mt-2 text-[12px] text-neutral-400">
                  {item.updatedAt
                    ? `最近更新：${fmtDate(item.updatedAt)}`
                    : '尚未修改过内容'}
                </p>
                {item.history && item.history.length ? (
                  <div className="mt-1 flex flex-col gap-1">
                    {item.history
                      .slice()
                      .reverse()
                      .map((entry, i) => (
                        <p key={`${entry.updatedAt}-${i}`} className="text-[12px] text-neutral-400">
                          v{entry.version} · {fmtDate(entry.updatedAt)} 更新
                        </p>
                      ))}
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      </div>

      <div className="rounded-2xl border border-neutral-100 bg-white p-4 shadow-sm">
        <p className="text-[15px] font-semibold text-neutral-900">邮箱白名单</p>
        <p className="mt-1 text-[12px] leading-relaxed text-neutral-400">
          以 @ 开头按后缀匹配（如 @company.com）；否则按完整地址精确匹配，
          可包含 + 等特殊符号（如 user+tag@example.com）。
        </p>
        <div className="mt-3 flex items-end gap-2">
          <div className="min-w-0 flex-1">
            <UI.Input
              label="新增白名单项"
              value={wlInput}
              onChange={setWlInput}
              placeholder="@company.com 或 user+tag@example.com"
              testId="site-wl-input"
            />
          </div>
          <UI.Button
            variant="secondary"
            onClick={addWhitelist}
            disabled={!wlInput.trim()}
            testId="site-wl-add"
          >
            添加
          </UI.Button>
        </div>
        {wlList.length ? (
          <div className="mt-3 flex flex-wrap gap-2" data-testid="site-wl-list">
            {wlList.map((item) => (
              <span key={item} className="nf-chip">
                <span className="truncate">{item}</span>
                <button
                  type="button"
                  onClick={() => removeWhitelist(item)}
                  data-testid={`site-wl-remove-${item}`}
                  aria-label={`移除 ${item}`}
                  className="nf-chip-remove"
                >
                  ×
                </button>
              </span>
            ))}
          </div>
        ) : (
          <p className="mt-3 text-[12px] text-neutral-400">暂未设置白名单</p>
        )}
        <div className="mt-4">
          <Switch
            label="仅允许白名单邮箱注册"
            hint="开启后，注册与后台创建账号都必须使用白名单内的邮箱"
            checked={site.emailWhitelistOnly !== false}
            onChange={(v) => set({ emailWhitelistOnly: v })}
            testId="site-wl-only"
          />
        </div>
      </div>

      <div className="rounded-2xl border border-neutral-100 bg-white p-4 shadow-sm">
        <UI.Button full onClick={save} disabled={saving} testId="site-save">
          {saving ? '保存中…' : '保存站点设置'}
        </UI.Button>
        <div className="mt-3">
          <UI.Button
            full
            variant="secondary"
            onClick={() => setWizard(true)}
            testId="site-rerun-wizard"
          >
            重新运行初始化引导
          </UI.Button>
        </div>
      </div>

      {wizard ? (
        <OnboardingWizard
          mode="rerun"
          onDone={() => {
            setWizard(false);
            getSiteSettings().then(setSite);
          }}
        />
      ) : null}
    </div>
  );
}

/* ---------------------------------------------------------------------------
 * 7. 关于页 / 隐私协议 / 使用须知 / 服务条款
 * ------------------------------------------------------------------------- */

/** 当前打开的协议页（模块级状态，页面组件订阅） */
let legalPage = restoreLegalPage();
const legalListeners = [];

function setLegalPage(key) {
  legalPage = key || null;
  if (legalPage) persistOverlay('legal:' + legalPage);
  else clearOverlay();
  legalListeners.slice().forEach((fn) => fn(legalPage));
}

/** 打开某一页：about / privacy / usage / terms */
export function openLegalPage(key) {
  setLegalPage(key);
}

/** 入口图标（描边风格与应用内入口一致） */
function legalIcon(kind) {
  const d = {
    about: 'M12 16v-4M12 8h.01M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z',
    privacy: 'M12 3 4 6v6c0 4.4 3.1 8.2 8 9 4.9-.8 8-4.6 8-9V6l-8-3Z',
    usage: 'M12 8v5M12 16h.01M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Z',
    terms: 'M7 3h7l5 5v13H7V3ZM14 3v5h5M10 13h6M10 17h6',
  };
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={d[kind] || d.about} />
    </svg>
  );
}

/** 入口卡片，样式与应用内「我的」页面的入口卡片保持一致 */
function EntryCard({ icon, iconBg, iconColor, title, desc, onClick, testId }) {
  return (
    <button
      type="button"
      onClick={onClick}
      data-testid={testId}
      className="flex w-full items-center gap-3 rounded-2xl border border-neutral-100 bg-white p-4 text-left shadow-sm transition-colors hover:bg-neutral-50"
    >
      <span
        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${iconBg} ${iconColor}`}
      >
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-semibold text-neutral-900">{title}</span>
        <span className="block truncate text-[12px] text-neutral-500">{desc}</span>
      </span>
      <svg
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        stroke="#A8A29E"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="m9 18 6-6-6-6" />
      </svg>
    </button>
  );
}

/** 关于页 / 协议页正文 */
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
  const item = page !== 'about' ? s.agreements[page] : null;

  return (
    <div
      className="page-safe-top fixed inset-0 z-[90] overflow-y-auto bg-[#F7F5F1] px-5 pb-16"
      data-testid={`legal-page-${page}`}
    >
      <div className="mb-4 flex items-center gap-3">
        <button
          type="button"
          onClick={onClose}
          data-testid="legal-back"
          aria-label="返回"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-neutral-200 bg-white text-neutral-600"
        >
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M19 12H5M12 19l-7-7 7-7" />
          </svg>
        </button>
        <div className="min-w-0 flex-1">
          <p className="text-[13px] font-medium tracking-wide text-emerald-800">
            {page === 'about' ? 'ABOUT' : 'LEGAL'}
          </p>
          <h1 className="mt-0.5 text-[22px] font-semibold text-neutral-900">
            {page === 'about' ? '关于本站' : meta ? meta.label : ''}
          </h1>
        </div>
      </div>

      {page === 'about' ? (
        <div className="flex flex-col gap-3" data-testid="legal-about">
          <div className="rounded-2xl border border-neutral-100 bg-white p-4 shadow-sm">
            <div className="flex items-center gap-3">
              {s.siteLogo ? (
                <img src={s.siteLogo} alt="" className="h-11 w-11 shrink-0 rounded-xl object-cover" />
              ) : (
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-800 text-[16px] font-semibold text-white">
                  {(s.siteName || '站').slice(0, 1).toUpperCase()}
                </span>
              )}
              <div className="min-w-0 flex-1">
                <p className="truncate text-[15px] font-semibold text-neutral-900">
                  {s.siteName || '邀请码分享站'}
                </p>
                <p className="mt-0.5 text-[12px] text-neutral-400">应用版本 v15</p>
              </div>
            </div>
            {s.siteIntro ? (
              <p className="mt-3 text-[13px] leading-relaxed text-neutral-600" data-testid="legal-about-intro">
                {s.siteIntro}
              </p>
            ) : null}
            {s.aboutContent ? (
              <p className="nf-doc mt-3 text-[13px] leading-relaxed text-neutral-600" data-testid="legal-about-content">
                {s.aboutContent}
              </p>
            ) : null}
            {s.aboutContact ? (
              <p className="mt-3 text-[12px] text-neutral-400" data-testid="legal-about-contact">
                联系方式：{s.aboutContact}
              </p>
            ) : null}
            {s.aboutUrl ? (
              <div className="mt-3" data-testid="legal-about-url">
                <p className="text-[12px] text-neutral-400">项目地址</p>
                <a
                  href={s.aboutUrl}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="mt-1 block break-all text-[13px] font-medium text-emerald-800"
                >
                  {s.aboutUrl}
                </a>
              </div>
            ) : null}
          </div>

          {Array.isArray(s.aboutLinks) && s.aboutLinks.length ? (
            <div
              className="rounded-2xl border border-neutral-100 bg-white p-4 shadow-sm"
              data-testid="legal-about-links"
            >
              <p className="text-[14px] font-medium text-neutral-900">友链地址</p>
              <div className="mt-3 flex flex-col gap-2">
                {s.aboutLinks.map((item) => (
                  <a
                    key={item.url}
                    href={item.url}
                    target="_blank"
                    rel="noreferrer noopener"
                    data-testid={`legal-about-link-${item.url}`}
                    className="flex items-center justify-between gap-3 rounded-xl border border-neutral-100 bg-white px-3.5 py-3 text-left transition-colors hover:bg-neutral-50"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block text-[14px] font-medium text-neutral-900">
                        {item.name}
                      </span>
                      <span className="mt-0.5 block truncate text-[12px] text-neutral-400">
                        {item.url}
                      </span>
                    </span>
                    <svg
                      width="16"
                      height="16"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="#A8A29E"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="m9 18 6-6-6-6" />
                    </svg>
                  </a>
                ))}
              </div>
            </div>
          ) : null}

          <div className="rounded-2xl border border-neutral-100 bg-white p-4 shadow-sm">
            <p className="text-[14px] font-medium text-neutral-900">协议与须知</p>
            <div className="mt-3 flex flex-col gap-2">
              {AGREEMENT_KEYS.map((key) => {
                const a = s.agreements[key];
                if (!a || a.enabled === false) return null;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setLegalPage(key)}
                    data-testid={`legal-go-${key}`}
                    className="flex items-center justify-between gap-3 rounded-xl border border-neutral-100 bg-white px-3.5 py-3 text-left transition-colors hover:bg-neutral-50"
                  >
                    <span className="min-w-0">
                      <span className="block text-[14px] font-medium text-neutral-900">
                        {AGREEMENT_META[key].label}
                      </span>
                      <span className="block text-[12px] text-neutral-400">
                        {a.updatedAt
                          ? `v${a.version || '1.0'} · ${fmtDate(a.updatedAt)} 更新`
                          : `v${a.version || '1.0'} · 尚未更新`}
                      </span>
                    </span>
                    <svg
                      width="16"
                      height="16"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="#A8A29E"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="m9 18 6-6-6-6" />
                    </svg>
                  </button>
                );
              })}
              {!AGREEMENT_KEYS.some((key) => s.agreements[key] && s.agreements[key].enabled !== false) ? (
                <p className="text-[12px] text-neutral-400">暂未发布任何协议</p>
              ) : null}
            </div>
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-3" data-testid={`legal-doc-${page}`}>
          <div className="rounded-2xl border border-neutral-100 bg-white p-4 shadow-sm">
            <div className="flex items-center justify-between gap-3">
              <p className="text-[14px] font-medium text-neutral-900">{meta ? meta.label : ''}</p>
              <span className="nf-tag nf-tag-neutral">v{item && item.version ? item.version : '1.0'}</span>
            </div>
            {item && item.updatedAt ? (
              <p className="mt-1 text-[12px] text-neutral-400" data-testid={`legal-updated-${page}`}>
                最近更新：{fmtDate(item.updatedAt)}
              </p>
            ) : null}
            {!item || item.enabled === false ? (
              <p className="mt-3 text-[13px] text-neutral-400">该协议当前未发布。</p>
            ) : item.content ? (
              <p
                className="nf-doc mt-3 text-[13px] leading-relaxed text-neutral-700"
                data-testid={`legal-content-${page}`}
              >
                {item.content}
              </p>
            ) : (
              <p className="mt-3 text-[13px] text-neutral-400">暂未发布内容。</p>
            )}
          </div>
          <button
            type="button"
            onClick={() => setLegalPage('about')}
            data-testid="legal-back-about"
            className="rounded-xl border border-neutral-100 bg-white px-3.5 py-2.5 text-left text-[13px] text-neutral-600 transition-colors hover:bg-neutral-50"
          >
            返回关于页
          </button>
        </div>
      )}
    </div>
  );
}

/** 协议页宿主：挂在应用容器里，页面状态变化时渲染浮层 */
export function LegalHost() {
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
  return <LegalOverlay page={page} onClose={() => setLegalPage(null)} />;
}

/**
 * 「我的」页面里的入口（关于 / 隐私协议 / 使用须知 / 服务条款）。
 * 每个入口独立成一项，PC 端的多列栅格才会把它们平铺开。
 */
export function ProfileLegalEntry({ kind }) {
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

  if (kind === 'about') {
    if (s.aboutEnabled === false) return null;
    return (
      <EntryCard
        icon={legalIcon('about')}
        iconBg="bg-emerald-50"
        iconColor="text-emerald-700"
        title="关于本站"
        desc="站点信息、版本与协议入口"
        onClick={() => openLegalPage('about')}
        testId="profile-about-entry"
      />
    );
  }

  const item = s.agreements[kind];
  if (!item || item.enabled === false) return null;
  const meta = AGREEMENT_META[kind];
  return (
    <EntryCard
      icon={legalIcon(kind)}
      iconBg="bg-sky-50"
      iconColor="text-sky-700"
      title={meta ? meta.label : kind}
      desc={meta ? meta.desc : ''}
      onClick={() => openLegalPage(kind)}
      testId={`profile-${kind}-entry`}
    />
  );
}

/* ---------------------------------------------------------------------------
 * 8. 发布页 · 邀请码形式（邀请码 / 兑换码）
 * -------------------------------------------------------------------------
 * 交互参考 iOS 设置里的下拉选择：
 *   折叠态 = 一行，左边标题、右边当前值 + 箭头
 *   展开态 = 浮层面板，选项竖排，当前选中项高亮并带对勾，点选后自动收起
 *
 * 选中值放在模块级变量里（inviteForm），发布时由补丁读取后写进数据库，
 * 因此不需要改应用原本的组件 state 结构。
 * ------------------------------------------------------------------------- */

let inviteForm = 'invite';

/** 当前选择的邀请码形式 */
export function getInviteForm() {
  return inviteForm === 'redeem' ? 'redeem' : 'invite';
}

const INVITE_FORM_OPTIONS = [
  {
    value: 'invite',
    label: '邀请码',
    desc: '分享给好友使用的邀请码',
  },
  {
    value: 'redeem',
    label: '兑换码',
    desc: '按兑换流程领取的兑换码',
  },
];

/** 发布页的「邀请码形式」下拉选择 */
export function InviteFormSelect({ label }) {
  const [value, setValue] = React.useState(inviteForm);
  const [open, setOpen] = React.useState(false);
  const boxRef = React.useRef(null);

  // 点浮层外面收起
  React.useEffect(() => {
    if (!open) return undefined;
    const onDoc = (event) => {
      const el = boxRef.current;
      if (el && !el.contains(event.target)) setOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('touchstart', onDoc);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      document.removeEventListener('touchstart', onDoc);
    };
  }, [open]);

  const current =
    INVITE_FORM_OPTIONS.find((item) => item.value === value) ||
    INVITE_FORM_OPTIONS[0];

  return (
    <div className="relative" ref={boxRef} data-testid="publish-form-select">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        data-testid="publish-form-trigger"
        aria-expanded={open ? 'true' : 'false'}
        className="flex w-full items-center justify-between gap-3 rounded-xl border border-neutral-200 bg-white px-3.5 py-3 text-left transition-colors"
      >
        <span className="min-w-0">
          <span className="block text-[13px] font-medium text-neutral-700">{label}</span>
          <span
            className="mt-0.5 block text-[14px] text-neutral-900"
            data-testid="publish-form-value"
          >
            {current.label}
          </span>
        </span>
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="#A8A29E"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={open ? 'rotate-180' : ''}
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>

      {open ? (
        <div
          className="absolute left-0 right-0 top-full z-30 mt-1 overflow-hidden rounded-xl border border-neutral-100 bg-white py-1 shadow-lg"
          data-testid="publish-form-menu"
        >
          {INVITE_FORM_OPTIONS.map((item) => (
            <button
              key={item.value}
              type="button"
              onClick={() => {
                inviteForm = item.value;
                setValue(item.value);
                setOpen(false);
              }}
              data-testid={`publish-form-option-${item.value}`}
              className={`flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left transition-colors hover:bg-neutral-50 ${
                item.value === value ? 'text-emerald-700' : 'text-neutral-700'
              }`}
            >
              <span className="min-w-0">
                <span className="block text-[14px] font-medium">{item.label}</span>
                <span className="block text-[11px] text-neutral-400">{item.desc}</span>
              </span>
              {item.value === value ? (
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M20 6 9 17l-5-5" />
                </svg>
              ) : null}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

/* ---------------------------------------------------------------------------
 * 9. 装配
 * ------------------------------------------------------------------------- */

export function init(deps) {
  React = deps.React;
  rawJsx = deps.jsxRuntime.jsx;
  Fragment = deps.jsxRuntime.Fragment;
  UI = deps.UI;
  API = deps.API || null;
  FMT = deps.FMT || null;
  useToast = deps.useToast || (() => ({ show: () => {} }));
  return { ok: true };
}

export function isReady() {
  return !!rawJsx && !!React;
}
