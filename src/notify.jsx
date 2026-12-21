/**
 * 邀请码分享站 · 通知与邮箱模块（v15 适配版）
 * ============================================================================
 * v15 已经原生实现了「通知中心」与管理台「通知管理」（notifications 表广播），
 * 本模块**不替换**它们，只补齐缺失的能力：
 *
 *   · 邮箱配置（SMTP、发送通道、测试发送）
 *   · 通知规则开关（哪些通知类型走邮件、是否发到期提醒、服务状态）
 *   · 发信记录（队列与投递结果）
 *   · 用户的接收邮箱与邮件订阅
 *   · 邀请码到期提醒（并入 v15 的通知中心列表）
 *   · 已读态从 localStorage 升级到数据库（跨设备一致）
 *
 * 运行期依赖通过 init() 注入，与具体构建产物解耦：
 *   React / jsxRuntime / UI 原语 / API 查询函数 / 时间格式化 / Toast hook
 * ============================================================================
 */

/* ---------------------------------------------------------------------------
 * 0. 注入的运行期依赖
 * ------------------------------------------------------------------------- */
let rawJsx = null;     // 平台注入的新版 jsx 运行时
let Fragment = null;
let React = null;
let UI = null;
let API = null;
let FMT = null;
let useToast = null;

/**
 * JSX 工厂（classic 风格 → 新版运行时适配）。
 *
 * esbuild 以 classic 形式编译 JSX：children 是第三及之后的参数，无属性时
 * props 为 null；而平台注入的是新版 jsx 运行时（jsx(type, props, key)），
 * 要求 props 非空。这里统一适配，避免 props.key 抛错导致整页白屏。
 */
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

const DOC_TABLE = 'app_documents';

/** 文档作用域：单表文档模型，避免依赖平台 DDL 权限 */
export const SCOPE = {
  SETTINGS: 'settings',
  EMAIL_LOG: 'email_log',
  PREF: 'pref',
  READ: 'read_state',
  // 邀请码的「形式」（邀请码 / 兑换码）—— invites 表没有这一列，存文档
  INVITE_FORM: 'invite_form',
};

/** v15 通知类型（与 notifications 表 type 字段一致） */
const NOTICE_TYPES = [
  { value: 'announcement', label: '系统公告' },
  { value: 'status', label: '状态' },
  { value: 'reminder', label: '提醒' },
];

const MAIL_CHANNELS = [
  { value: 'queue', label: '队列' },
  { value: 'service', label: '平台服务' },
  { value: 'http', label: 'HTTP 网关' },
];

const SERVICE_STATES = [
  { value: 'normal', label: '正常' },
  { value: 'maintenance', label: '维护中' },
  { value: 'outage', label: '故障' },
];

const DEFAULT_EMAIL_SETTINGS = {
  enabled: false,
  channel: 'queue',
  host: '',
  port: 465,
  secure: true,
  username: '',
  password: '',
  fromName: '',
  fromAddress: '',
  servicePath: '/api/mail/send',
  httpEndpoint: '',
  httpToken: '',
  updatedAt: 0,
};

const DEFAULT_RULES = {
  globalEnabled: true,
  expiryEnabled: true,
  /** 哪些通知类型走邮件 */
  emailTypes: { announcement: true, status: true, reminder: false },
  serviceState: 'normal',
  serviceMessage: '',
  updatedAt: 0,
};

const DEFAULT_PREF = {
  email: '',
  emailEnabled: true,
  emailTypes: ['announcement', 'status'],
  updatedAt: 0,
};

const SESSION_KEY = 'invite_station_session_v1';
const READ_KEY = 'invite_station_read_notifications_v1';

/* ---------------------------------------------------------------------------
 * 2. 工具函数
 * ------------------------------------------------------------------------- */

const now = () => Date.now();

function uid(prefix) {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix || 'nf'}-${rand}`;
}

function safeParse(text) {
  try {
    return typeof text === 'string' ? JSON.parse(text) : text;
  } catch (e) {
    return null;
  }
}

function normalizeDocs(value) {
  const parsed = safeParse(value);
  if (Array.isArray(parsed)) return parsed;
  if (parsed && typeof parsed === 'object') return [parsed];
  return null;
}

/** 读取当前登录用户（localStorage 会话），与宿主应用保持一致 */
function sessionUser() {
  try {
    return safeParse(window.localStorage.getItem(SESSION_KEY));
  } catch (e) {
    return null;
  }
}

/* ---------------------------------------------------------------------------
 * 2.5 邀请码「形式」：invite_form 文档
 * -------------------------------------------------------------------------
 * invites 表没有「邀请码 / 兑换码」这一列（也不做 DDL），
 * 每个邀请码的形式存在 app_documents 的 scope='invite_form' 文档里：
 *   { scope: 'invite_form', id: <邀请码 id>, data: { form: 'invite' | 'redeem' } }
 *
 * 列表渲染时把形式合并到行对象上（row.form），拿不到就不加徽章，
 * 避免显示成错的默认值。
 * ------------------------------------------------------------------------- */

let inviteFormMap = null;

/** 一次性拉全量邀请码形式（一条查询，列表共用） */
export async function loadInviteForms() {
  try {
    const r = await sqlQuery(
      'SELECT id, data FROM app_documents WHERE scope = ?',
      [SCOPE.INVITE_FORM],
    );
    const map = {};
    if (r && r.ok && Array.isArray(r.data)) {
      r.data.forEach((row) => {
        try {
          const d = JSON.parse(row.data);
          if (d && d.form) map[row.id] = d.form;
        } catch (e) {
          /* 坏数据直接跳过 */
        }
      });
    }
    inviteFormMap = map;
    return map;
  } catch (e) {
    return {};
  }
}

/** 把形式合并到列表行；没取到就不加字段（渲染时按「未知」处理） */
export function applyInviteForms(rows) {
  if (!Array.isArray(rows) || !inviteFormMap) return rows;
  return rows.map((row) =>
    inviteFormMap[row.id] ? { ...row, form: inviteFormMap[row.id] } : row,
  );
}

/* ---------------------------------------------------------------------------
 * 3. 存储层 —— SQL 文档表 → 平台 KV → localStorage
 * ------------------------------------------------------------------------- */

export async function sqlExec(sql, binds, timeoutMs = 6000) {
  const db = window.lingguang && window.lingguang.db;
  if (!db || typeof db.execute !== 'function') {
    return { ok: false, message: 'db unavailable' };
  }
  try {
    const r = await db.execute({ sql, binds: binds || [], timeoutMs });
    if (!r || !r.success) {
      return { ok: false, message: (r && r.message) || 'execute failed', rows: 0 };
    }
    const rows = r.data && typeof r.data === 'object' ? r.data.rowsAffected : 0;
    return { ok: true, message: '', rows: typeof rows === 'number' ? rows : 0 };
  } catch (e) {
    return { ok: false, message: (e && e.message) || 'execute error', rows: 0 };
  }
}

export async function sqlQuery(sql, binds, timeoutMs = 6000) {
  const db = window.lingguang && window.lingguang.db;
  if (!db || typeof db.query !== 'function') {
    return { ok: false, message: 'db unavailable', data: [] };
  }
  try {
    const r = await db.query({ sql, binds: binds || [], timeoutMs });
    if (!r || !r.success) {
      return { ok: false, message: (r && r.message) || 'query failed', data: [] };
    }
    return { ok: true, message: '', data: Array.isArray(r.data) ? r.data : [] };
  } catch (e) {
    return { ok: false, message: (e && e.message) || 'query error', data: [] };
  }
}

/** 基于单表文档模型的 SQL 存储 */
class SqlDocStore {
  constructor() {
    this.kind = 'sql';
  }

  async list(scope) {
    const r = await sqlQuery(
      `SELECT id, data FROM ${DOC_TABLE} WHERE scope = ?`,
      [scope],
    );
    if (!r.ok) throw new Error(r.message || 'query failed');
    return r.data.map((row) => ({
      ...(safeParse(row.data) || {}),
      id: String(row.id),
    }));
  }

  async get(scope, id) {
    const r = await sqlQuery(
      `SELECT id, data FROM ${DOC_TABLE} WHERE scope = ? AND id = ?`,
      [scope, String(id)],
    );
    if (!r.ok) throw new Error(r.message || 'query failed');
    if (!r.data.length) return null;
    return { ...(safeParse(r.data[0].data) || {}), id: String(r.data[0].id) };
  }

  async put(scope, id, data) {
    const payload = JSON.stringify(data);
    let r = await sqlExec(
      `INSERT OR REPLACE INTO ${DOC_TABLE} (scope, id, data, updated_at) VALUES (?, ?, ?, ?)`,
      [scope, String(id), payload, now()],
    );
    if (!r.ok) {
      r = await sqlExec(
        `UPDATE ${DOC_TABLE} SET data = ?, updated_at = ? WHERE scope = ? AND id = ?`,
        [payload, now(), scope, String(id)],
      );
      if (!r.ok || !r.rows) {
        r = await sqlExec(
          `INSERT INTO ${DOC_TABLE} (scope, id, data, updated_at) VALUES (?, ?, ?, ?)`,
          [scope, String(id), payload, now()],
        );
      }
    }
    if (!r.ok) throw new Error(r.message || 'write failed');
    return true;
  }

  async remove(scope, id) {
    const r = await sqlExec(
      `DELETE FROM ${DOC_TABLE} WHERE scope = ? AND id = ?`,
      [scope, String(id)],
    );
    if (!r.ok) throw new Error(r.message || 'delete failed');
    return true;
  }
}

/** 平台 KV 存储（lingguang.storage），失败则回落 localStorage */
class KvDocStore {
  constructor() {
    this.kind = 'kv';
  }

  key(scope) {
    return `invite_station:notify:${scope}`;
  }

  async read(scope) {
    const k = this.key(scope);
    try {
      const st = window.lingguang && window.lingguang.storage;
      if (st && typeof st.getItem === 'function') {
        const list = normalizeDocs(await st.getItem(k));
        if (list) return list;
      }
    } catch (e) {
      /* 继续下一层 */
    }
    try {
      const list = normalizeDocs(window.localStorage.getItem(k));
      if (list) return list;
    } catch (e) {
      /* ignore */
    }
    return [];
  }

  async write(scope, list) {
    const k = this.key(scope);
    const payload = JSON.stringify(list);
    try {
      const st = window.lingguang && window.lingguang.storage;
      if (st && typeof st.setItem === 'function') {
        await st.setItem(k, payload);
        return true;
      }
    } catch (e) {
      /* 继续下一层 */
    }
    try {
      window.localStorage.setItem(k, payload);
      return true;
    } catch (e) {
      return false;
    }
  }

  async list(scope) {
    return this.read(scope);
  }

  async get(scope, id) {
    const list = await this.read(scope);
    return list.find((x) => x.id === String(id)) || null;
  }

  async put(scope, id, data) {
    const list = await this.read(scope);
    const idx = list.findIndex((x) => x.id === String(id));
    const record = { ...data, id: String(id) };
    if (idx >= 0) list[idx] = record;
    else list.push(record);
    await this.write(scope, list);
    return true;
  }

  async remove(scope, id) {
    const list = await this.read(scope);
    await this.write(scope, list.filter((x) => x.id !== String(id)));
    return true;
  }
}

let storePromise = null;

export function getStore() {
  if (!storePromise) storePromise = createStore();
  return storePromise;
}

async function createStore() {
  const created = await sqlExec(
    `CREATE TABLE IF NOT EXISTS ${DOC_TABLE} (
      scope TEXT NOT NULL,
      id TEXT NOT NULL,
      data TEXT NOT NULL,
      updated_at INTEGER NOT NULL,
      PRIMARY KEY (scope, id)
    )`,
    [],
  );
  if (created.ok) {
    const store = new SqlDocStore();
    try {
      await store.list(SCOPE.SETTINGS);
      return store;
    } catch (e) {
      /* 读不通则降级 */
    }
  }
  return new KvDocStore();
}

export async function getStoreKind() {
  const store = await getStore();
  return store.kind;
}

/* ---------------------------------------------------------------------------
 * 4. 设置与规则
 * ------------------------------------------------------------------------- */

export async function getEmailSettings() {
  const store = await getStore();
  try {
    const doc = await store.get(SCOPE.SETTINGS, 'email');
    return { ...DEFAULT_EMAIL_SETTINGS, ...(doc || {}) };
  } catch (e) {
    return { ...DEFAULT_EMAIL_SETTINGS };
  }
}

export async function saveEmailSettings(patch) {
  const store = await getStore();
  const current = await getEmailSettings();
  const next = { ...current, ...patch, updatedAt: now() };
  delete next.id;
  await store.put(SCOPE.SETTINGS, 'email', next);
  return next;
}

export async function getRules() {
  const store = await getStore();
  try {
    const doc = await store.get(SCOPE.SETTINGS, 'rules');
    return {
      ...DEFAULT_RULES,
      ...(doc || {}),
      emailTypes: { ...DEFAULT_RULES.emailTypes, ...((doc || {}).emailTypes || {}) },
    };
  } catch (e) {
    return { ...DEFAULT_RULES };
  }
}

export async function saveRules(patch) {
  const store = await getStore();
  const current = await getRules();
  const next = { ...current, ...patch, updatedAt: now() };
  delete next.id;
  await store.put(SCOPE.SETTINGS, 'rules', next);
  return next;
}

/* ---------------------------------------------------------------------------
 * 5. 用户偏好（接收邮箱与订阅）
 * ------------------------------------------------------------------------- */

export async function getUserPref(userId) {
  const store = await getStore();
  try {
    const doc = await store.get(SCOPE.PREF, userId);
    return { ...DEFAULT_PREF, ...(doc || {}) };
  } catch (e) {
    return { ...DEFAULT_PREF };
  }
}

export async function saveUserPref(userId, patch) {
  const store = await getStore();
  const current = await getUserPref(userId);
  const next = { ...current, ...patch, updatedAt: now() };
  delete next.id;
  await store.put(SCOPE.PREF, userId, next);
  return next;
}

export async function listUserPrefs() {
  const store = await getStore();
  try {
    return await store.list(SCOPE.PREF);
  } catch (e) {
    return [];
  }
}

/* ---------------------------------------------------------------------------
 * 6. 已读态 —— localStorage 缓存 + 数据库为准
 * ------------------------------------------------------------------------- */

const readCache = new Set();

/** 供宿主应用读取已读集合（与 localStorage 合并） */
export function readCacheIds() {
  return readCache;
}

/** 从数据库加载已读 id 到内存缓存（宿主在拉取列表前调用） */
export async function hydrateReadState() {
  const store = await getStore();
  try {
    const list = await store.list(SCOPE.READ);
    readCache.clear();
    for (const item of list) {
      if (item && typeof item.notificationId === 'string') {
        readCache.add(item.notificationId);
      }
    }
    return readCache.size;
  } catch (e) {
    return readCache.size;
  }
}

/** 写入已读态（数据库为准，localStorage 仍作为缓存由宿主维护） */
export async function markRead(ids) {
  const list = (ids || []).filter(Boolean);
  if (!list.length) return 0;
  const store = await getStore();
  let n = 0;
  for (const id of list) {
    try {
      await store.put(SCOPE.READ, id, { notificationId: String(id), readAt: now() });
      readCache.add(String(id));
      n += 1;
    } catch (e) {
      /* 单条失败不阻断 */
    }
  }
  return n;
}

/* ---------------------------------------------------------------------------
 * 7. 邀请码到期提醒（并入宿主的通知中心列表）
 * ------------------------------------------------------------------------- */

/**
 * 生成「即将到期 / 已过期」提醒。
 * 通知 id 固定为 ntf-expiry-<inviteId>，天然幂等。
 */
export async function listExpiryNotices() {
  const rules = await getRules();
  if (!rules.globalEnabled || !rules.expiryEnabled) return [];
  const user = sessionUser();
  if (!user || !user.id) return [];
  if (!API || !API.listInvites) return [];
  let invites = [];
  try {
    const all = await API.listInvites();
    invites = (all || []).filter((x) => x && x.publisherId === user.id);
  } catch (e) {
    return [];
  }
  const notices = [];
  for (const invite of invites) {
    if (!invite || !invite.expiresAt || invite.expiresAt <= 0) continue;
    const soon = invite.expiresAt > now();
    if (soon && invite.expiresAt > now() + 24 * 3600 * 1000) continue;
    const name = invite.projectName || '未命名项目';
    notices.push({
      id: `ntf-expiry-${invite.id}`,
      title: soon ? '邀请码即将到期' : '邀请码已过期',
      content: soon
        ? `「${name}」的邀请码即将过期，过期后不再展示与复制。`
        : `「${name}」的邀请码已经过期，不再展示与复制。`,
      type: 'reminder',
      enabled: true,
      createdAt: invite.expiresAt,
    });
  }
  return notices;
}

/* ---------------------------------------------------------------------------
 * 8. 邮件适配层
 * ------------------------------------------------------------------------- */

export function renderMailBody(notice) {
  return [
    notice.title || '',
    '',
    notice.content || '',
    '',
    '—— 来自邀请码分享站',
  ].join('\n');
}

/** 收集收件人：有邮箱、订阅开启、且订阅了该类型 */
async function collectRecipients(type) {
  const prefs = await listUserPrefs();
  return prefs
    .filter((p) => p.email && p.emailEnabled !== false)
    .filter((p) => {
      const list = Array.isArray(p.emailTypes) ? p.emailTypes : DEFAULT_PREF.emailTypes;
      return !list.length || list.indexOf(type) >= 0;
    })
    .slice(0, 500);
}

/**
 * 宿主在「发布 / 启用通知」后调用：按规则决定是否入队邮件。
 * 队列模式下只入队；service / http 通道会尝试即时投递。
 */
export async function onNotificationUpsert(notice) {
  if (!notice || !notice.id) return { queued: 0 };
  if (notice.enabled === false || notice.enabled === 0) {
    return { queued: 0, skipped: 'disabled' };
  }
  const rules = await getRules();
  if (!rules.globalEnabled) return { queued: 0, skipped: 'rule-off' };
  const type = NOTICE_TYPES.some((t) => t.value === notice.type) ? notice.type : 'announcement';
  if (!rules.emailTypes[type]) return { queued: 0, skipped: 'type-off' };
  const email = await getEmailSettings();
  if (!email.enabled) return { queued: 0, skipped: 'mail-off' };
  const recipients = await collectRecipients(type);
  let queued = 0;
  for (const pref of recipients) {
    const record = await enqueueEmail({
      notificationId: notice.id,
      recipient: pref.email,
      recipientName: pref.nickname || '',
      subject: `【${typeLabel(type)}】${notice.title || ''}`,
      body: notice.content || '',
      type,
    });
    if (record && record.status !== 'skipped') queued += 1;
  }
  return { queued };
}

function typeLabel(type) {
  const found = NOTICE_TYPES.find((t) => t.value === type);
  return found ? found.label : '通知';
}

/** 入队 + 按通道尝试投递 */
export async function enqueueEmail(input) {
  const store = await getStore();
  const settings = await getEmailSettings();
  const id = uid('mail');
  const record = {
    id,
    notificationId: input.notificationId || '',
    recipient: input.recipient || '',
    recipientName: input.recipientName || '',
    subject: input.subject || '',
    body: input.body || '',
    type: input.type || 'announcement',
    channel: settings.channel || 'queue',
    status: 'queued',
    error: '',
    createdAt: now(),
  };
  await store.put(SCOPE.EMAIL_LOG, id, record);
  if (record.channel === 'queue') return record;

  const sent = await dispatchEmail(record, settings);
  record.status = sent.ok ? 'sent' : 'failed';
  record.error = sent.ok ? '' : sent.error || '投递失败';
  await store.put(SCOPE.EMAIL_LOG, id, record);
  return record;
}

async function dispatchEmail(record, settings) {
  const payload = {
    to: record.recipient,
    subject: record.subject,
    body: record.body,
    from: settings.fromAddress || settings.username,
  };

  if (record.channel === 'service') {
    try {
      const path = settings.servicePath || '/api/mail/send';
      const res = await window.lingguang.service.fetch(path, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res || (res.status && res.status >= 400)) {
        return { ok: false, error: `平台服务返回 ${(res && res.status) || '未知状态'}` };
      }
      return { ok: true };
    } catch (e) {
      return { ok: false, error: (e && e.message) || '平台服务调用失败' };
    }
  }

  if (record.channel === 'http') {
    try {
      const res = await fetch(settings.httpEndpoint, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          ...(settings.httpToken ? { authorization: `Bearer ${settings.httpToken}` } : {}),
        },
        body: JSON.stringify(payload),
      });
      if (!res.ok) return { ok: false, error: `网关返回 ${res.status}` };
      return { ok: true };
    } catch (e) {
      return { ok: false, error: (e && e.message) || '网关调用失败（可能被 CSP 拦截）' };
    }
  }

  return { ok: false, error: '未知发送通道' };
}

export async function listEmailLogs(limit = 100) {
  const store = await getStore();
  let list = [];
  try {
    list = await store.list(SCOPE.EMAIL_LOG);
  } catch (e) {
    list = [];
  }
  return list.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)).slice(0, limit);
}

export async function clearEmailLogs() {
  const store = await getStore();
  const list = await listEmailLogs(100000);
  for (const item of list) await store.remove(SCOPE.EMAIL_LOG, item.id);
  return list.length;
}

/** 发送测试邮件 */
export async function sendTestEmail(to) {
  const settings = await getEmailSettings();
  if (!to) return { ok: false, message: '请填写收件邮箱' };
  if (!settings.enabled) return { ok: false, message: '邮箱配置尚未启用' };
  const record = await enqueueEmail({
    recipient: to.trim(),
    subject: '【邀请码分享站】邮箱配置测试',
    body: [
      '这是一封来自邀请码分享站的测试邮件。',
      `发送通道：${settings.channel}`,
      `发送时间：${new Date().toLocaleString()}`,
      '',
      '若你收到本邮件，说明邮箱配置已生效。',
    ].join('\n'),
    type: 'announcement',
  });
  if (record.status === 'sent') return { ok: true, message: '测试邮件已发送' };
  if (record.status === 'queued') {
    return { ok: true, message: '测试邮件已入队（当前为队列模式，接入后端服务后才会投递）' };
  }
  return { ok: false, message: record.error || '发送失败' };
}

/* ---------------------------------------------------------------------------
 * 9. 视图层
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

function StatusTag({ status }) {
  const map = {
    queued: { label: '待发送', cls: 'nf-tag-neutral' },
    sent: { label: '已发送', cls: 'nf-tag-ok' },
    failed: { label: '失败', cls: 'nf-tag-danger' },
  };
  const item = map[status] || map.queued;
  return <span className={`nf-tag ${item.cls}`}>{item.label}</span>;
}

function EmptyState({ text }) {
  return (
    <div className="rounded-2xl border border-dashed border-neutral-200 py-8 text-center text-[13px] text-neutral-400">
      {text}
    </div>
  );
}

function SectionTitle({ children, extra }) {
  return (
    <div className="mb-3 flex items-center justify-between gap-3">
      <h2 className="text-[15px] font-semibold text-neutral-900">{children}</h2>
      {extra}
    </div>
  );
}

/** 可折叠分组：标题点击展开/收起，默认展开状态由 defaultOpen 决定 */
function CollapseGroup({ title, summary, hint, defaultOpen, children, testId }) {
  const [open, setOpen] = React.useState(defaultOpen !== false);
  return (
    <div className="overflow-hidden rounded-xl border border-neutral-100" data-testid={testId}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        data-testid={testId + '-toggle'}
        aria-expanded={open ? 'true' : 'false'}
        className="flex w-full items-center justify-between gap-3 bg-neutral-50 px-3.5 py-3 text-left"
      >
        <span className="min-w-0 flex-1">
          <span className="block text-[13px] font-medium text-neutral-700">{title}</span>
          {summary ? (
            <span className="mt-0.5 block truncate text-[11px] text-neutral-400">{summary}</span>
          ) : null}
        </span>
        <span className={`nf-caret shrink-0 ${open ? 'nf-caret-open' : ''}`} aria-hidden="true" />
      </button>
      {open ? (
        <div className="flex flex-col gap-3 p-3.5">
          {hint ? <p className="text-[12px] leading-relaxed text-neutral-400">{hint}</p> : null}
          {children}
        </div>
      ) : null}
    </div>
  );
}

/* ---------------- 通知中心底部的邮件订阅卡片 ---------------- */

export function MailSubscriptionCard() {
  const toastCtx = useToast();
  const toast = toastCtx.show;
  const user = sessionUser();
  const [pref, setPref] = React.useState(null);
  const [emailAddr, setEmailAddr] = React.useState('');
  const [saving, setSaving] = React.useState(false);

  React.useEffect(() => {
    if (!user || !user.id) return;
    getUserPref(user.id).then((p) => {
      setPref(p);
      setEmailAddr(p.email || '');
    });
  }, [user && user.id]);

  if (!user || !user.id) return null;

  const persist = async (patch) => {
    setSaving(true);
    await saveUserPref(user.id, { ...pref, ...patch });
    const p = await getUserPref(user.id);
    setPref(p);
    setSaving(false);
  };

  const list = pref && Array.isArray(pref.emailTypes) ? pref.emailTypes : DEFAULT_PREF.emailTypes;

  return (
    <div className="mt-8" data-testid="mail-subscription-card">
      <SectionTitle>邮件订阅</SectionTitle>
      <div className="flex flex-col gap-3">
        <div className="rounded-2xl border border-neutral-100 bg-white p-4 shadow-sm">
          <UI.Input
            label="接收邮箱"
            type="email"
            value={emailAddr}
            onChange={setEmailAddr}
            placeholder="用于接收公告与状态通知"
            testId="mail-sub-email"
            hint="邮箱保存在本应用的数据库中；SMTP 密码等敏感信息不会回显。"
          />
          <div className="mt-3">
            <UI.Button
              full
              onClick={async () => {
                await persist({ email: emailAddr.trim() });
                if (toast) toast('接收邮箱已保存');
              }}
              disabled={saving}
              testId="mail-sub-email-save"
            >
              {saving ? '保存中…' : '保存邮箱'}
            </UI.Button>
          </div>
        </div>
        {pref ? (
          <Switch
            label="通过邮件接收通知"
            hint="关闭后仅在站内接收通知"
            checked={pref.emailEnabled !== false}
            onChange={(v) => persist({ emailEnabled: v })}
            testId="mail-sub-enabled"
          />
        ) : null}
        {NOTICE_TYPES.map((t) => (
          <Switch
            key={t.value}
            label={`接收「${t.label}」邮件`}
            checked={list.indexOf(t.value) >= 0}
            onChange={(v) =>
              persist({
                emailTypes: v ? list.concat([t.value]) : list.filter((x) => x !== t.value),
              })
            }
            testId={`mail-sub-type-${t.value}`}
          />
        ))}
      </div>
    </div>
  );
}

/* ---------------- 管理台 · 邮件与规则 ---------------- */

export function AdminMailPanel() {
  const toastCtx = useToast();
  const toast = toastCtx.show;
  const [settings, setSettings] = React.useState(null);
  const [rules, setRules] = React.useState(null);
  const [logs, setLogs] = React.useState(null);
  const [saving, setSaving] = React.useState(false);
  const [testing, setTesting] = React.useState(false);
  const [testTo, setTestTo] = React.useState('');
  const [storeKind, setStoreKind] = React.useState('');
  const [openLogs, setOpenLogs] = React.useState({});

  const reload = React.useCallback(async () => {
    setSettings(await getEmailSettings());
    setRules(await getRules());
    setLogs(await listEmailLogs(60));
  }, []);

  React.useEffect(() => {
    reload();
    getStoreKind().then(setStoreKind);
  }, [reload]);

  if (!settings || !rules) {
    return (
      <div className="mt-4 flex flex-col gap-3">
        <div className="h-20 animate-pulse rounded-2xl bg-neutral-100" />
      </div>
    );
  }

  const set = (patch) => setSettings((prev) => ({ ...prev, ...patch }));
  const setRule = (patch) => setRules((prev) => ({ ...prev, ...patch }));

  const save = async () => {
    setSaving(true);
    const next = await saveEmailSettings(settings);
    setSettings(next);
    setSaving(false);
    if (toast) toast('邮箱配置已保存');
  };

  const saveRule = async (patch) => {
    const next = await saveRules(patch);
    setRules(next);
  };

  const test = async () => {
    setTesting(true);
    const res = await sendTestEmail(testTo);
    setTesting(false);
    if (toast) toast(res.message || (res.ok ? '已发送' : '发送失败'));
  };

  const logList = logs || [];
  const queuedCount = logList.filter((l) => l.status === 'queued').length;
  const failedCount = logList.filter((l) => l.status === 'failed').length;
  const sentCount = logList.filter((l) => l.status === 'sent').length;

  return (
    <div className="nf-panels mt-4 flex flex-col gap-4" data-testid="admin-mail-panel">
      {/* ---------------- 邮箱配置 ---------------- */}
      <div
        className="rounded-2xl border border-neutral-100 bg-white p-4 shadow-sm"
        data-testid="admin-mail-email"
      >
        <SectionTitle>邮箱配置</SectionTitle>
        <div className="flex flex-col gap-3">
          <Switch
            label="启用邮件通知"
            hint={
              settings.enabled
                ? '已启用，公告与状态通知可进入发信流程'
                : '关闭时所有邮件都会跳过，仅保留站内通知'
            }
            checked={settings.enabled}
            onChange={(v) => set({ enabled: v })}
            testId="mail-enabled"
          />

          {/* 折叠组一：发送通道 */}
          <CollapseGroup
            title="发送通道"
            summary={
              MAIL_CHANNELS.find((c) => c.value === settings.channel)
                ? MAIL_CHANNELS.find((c) => c.value === settings.channel).label
                : settings.channel
            }
            testId="mail-group-channel"
            defaultOpen
          >
            <UI.Tabs
              testIdPrefix="mail-channel"
              value={settings.channel}
              onChange={(v) => set({ channel: v })}
              options={MAIL_CHANNELS}
            />
            <p className="text-[12px] leading-relaxed text-neutral-400">
              {settings.channel === 'queue'
                ? '队列模式：邮件只进入发信队列，不会真正投递。适合先跑通站内通知闭环。'
                : settings.channel === 'service'
                  ? '平台服务：通过应用的私有服务转发，需先在灵光部署对应云函数。'
                  : 'HTTP 网关：直连外部邮件 API，需确认页面 CSP 的 connect-src 允许该域名。'}
            </p>
          </CollapseGroup>

          {/* 折叠组二：SMTP 服务器（账号与发件人合并，主机/端口两列紧凑排布） */}
          <CollapseGroup
            title="SMTP 服务器"
            summary={
              settings.host
                ? settings.host + ':' + (settings.port || '') + (settings.username ? ' · ' + settings.username : '')
                : '未配置'
            }
            testId="mail-group-smtp"
            defaultOpen
          >
            <div className="flex items-end gap-3">
              <div className="min-w-0 flex-1">
                <UI.Input
                  label="SMTP 主机"
                  value={settings.host}
                  onChange={(v) => set({ host: v })}
                  placeholder="smtp.example.com"
                  testId="mail-host"
                />
              </div>
              <div className="w-16 shrink-0">
                <UI.Input
                  label="端口"
                  type="number"
                  value={String(settings.port || '')}
                  onChange={(v) => set({ port: Number(v) || 0 })}
                  placeholder="465"
                  testId="mail-port"
                />
              </div>
            </div>
            <div>
              <span className="mb-1.5 block text-[13px] font-medium text-neutral-700">
                加密方式
              </span>
              <UI.Tabs
                testIdPrefix="mail-secure"
                value={settings.secure ? 'secure' : 'plain'}
                onChange={(v) => set({ secure: v === 'secure' })}
                options={[
                  { value: 'secure', label: 'SSL/TLS' },
                  { value: 'plain', label: '明文' },
                ]}
              />
            </div>
            <UI.Input
              label="SMTP 账号"
              value={settings.username}
              onChange={(v) => set({ username: v })}
              placeholder="no-reply@example.com"
              testId="mail-username"
            />
            <UI.Input
              label="SMTP 密码"
              type="password"
              value={settings.password}
              onChange={(v) => set({ password: v })}
              placeholder="邮箱授权码"
              testId="mail-password"
              hint="保存后不再回显明文，仅保存在数据库中。"
            />
            <UI.Input
              label="发件人名称"
              value={settings.fromName}
              onChange={(v) => set({ fromName: v })}
              placeholder="邀请码分享站"
              testId="mail-from-name"
            />
            <UI.Input
              label="发件人地址"
              value={settings.fromAddress}
              onChange={(v) => set({ fromAddress: v })}
              placeholder="no-reply@example.com"
              testId="mail-from-address"
            />
          </CollapseGroup>

          {/* 折叠组三：通道专属参数（按所选通道显示） */}
          {settings.channel === 'service' ? (
            <CollapseGroup
              title="平台服务"
              summary={settings.servicePath || '/api/mail/send'}
              testId="mail-group-service"
              defaultOpen
            >
              <UI.Input
                label="服务路径"
                value={settings.servicePath}
                onChange={(v) => set({ servicePath: v })}
                placeholder="/api/mail/send"
                testId="mail-service-path"
              />
            </CollapseGroup>
          ) : null}

          {settings.channel === 'http' ? (
            <CollapseGroup
              title="HTTP 网关"
              summary={settings.httpEndpoint || '未配置网关地址'}
              testId="mail-group-http"
              defaultOpen
            >
              <UI.Input
                label="网关地址"
                value={settings.httpEndpoint}
                onChange={(v) => set({ httpEndpoint: v })}
                placeholder="https://api.example.com/mail/send"
                testId="mail-http-endpoint"
              />
              <UI.Input
                label="访问令牌（选填）"
                type="password"
                value={settings.httpToken}
                onChange={(v) => set({ httpToken: v })}
                placeholder="Bearer token"
                testId="mail-http-token"
              />
            </CollapseGroup>
          ) : null}

          {/* 折叠组四：测试发送与保存 */}
          <CollapseGroup
            title="测试发送"
            summary={testTo ? '收件人：' + testTo : '填写收件邮箱后可发送测试'}
            testId="mail-group-test"
            defaultOpen
          >
            <UI.Input
              label="收件邮箱"
              type="email"
              value={testTo}
              onChange={setTestTo}
              placeholder="your@example.com"
              testId="mail-test-to"
            />
            <div className="flex flex-col gap-3">
              <UI.Button
                full
                variant="secondary"
                onClick={save}
                disabled={saving}
                testId="mail-save"
              >
                {saving ? '保存中…' : '保存配置'}
              </UI.Button>
              <UI.Button full onClick={test} disabled={testing} testId="mail-test">
                {testing ? '发送中…' : '发送测试邮件'}
              </UI.Button>
            </div>
          </CollapseGroup>

          <p className="text-[11px] text-neutral-400">
            存储后端：{storeKind === 'sql' ? '数据库表 app_documents' : '平台 KV / 本地存储'}
          </p>
        </div>
      </div>

      {/* ---------------- 通知规则 ---------------- */}
      <div
        className="rounded-2xl border border-neutral-100 bg-white p-4 shadow-sm"
        data-testid="admin-mail-rule"
      >
        <SectionTitle>通知规则</SectionTitle>
        <div className="flex flex-col gap-3">
          <Switch
            label="站内通知总开关"
            hint="关闭后不再生成任何站内通知"
            checked={rules.globalEnabled}
            onChange={(v) => saveRule({ globalEnabled: v })}
            testId="rule-global"
          />
          <Switch
            label="邀请码到期提醒"
            hint="开启后，24 小时内到期或已过期的邀请码会出现在通知中心"
            checked={rules.expiryEnabled}
            onChange={(v) => saveRule({ expiryEnabled: v })}
            testId="rule-expiry"
          />

          <div>
            <span className="mb-1.5 block text-[13px] font-medium text-neutral-700">
              哪些通知走邮件
            </span>
            <div className="flex flex-col gap-3">
              {NOTICE_TYPES.map((t) => (
                <Switch
                  key={t.value}
                  label={`${t.label}走邮件`}
                  checked={!!rules.emailTypes[t.value]}
                  onChange={(v) =>
                    saveRule({
                      emailTypes: { ...rules.emailTypes, [t.value]: v },
                    })
                  }
                  testId={`rule-email-${t.value}`}
                />
              ))}
            </div>
          </div>

          <div>
            <span className="mb-1.5 block text-[13px] font-medium text-neutral-700">
              服务状态
            </span>
            <div className="rounded-xl bg-neutral-50 p-3.5">
              <UI.Tabs
                testIdPrefix="rule-state"
                value={rules.serviceState}
                onChange={(v) => saveRule({ serviceState: v })}
                options={SERVICE_STATES}
              />
              <div className="mt-3">
                <UI.Textarea
                  label="状态说明（选填）"
                  value={rules.serviceMessage}
                  onChange={(v) => setRule({ serviceMessage: v })}
                  placeholder="例如：今晚 23:00-24:00 进行系统维护"
                  testId="rule-state-message"
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ---------------- 发信记录 ---------------- */}
      <div
        className="rounded-2xl border border-neutral-100 bg-white shadow-sm"
        data-testid="admin-mail-log"
      >
        <div className="flex items-center justify-between gap-3 p-4">
          <div className="min-w-0">
            <p className="text-[15px] font-semibold text-neutral-900">发信记录</p>
            <p className="mt-1 text-[12px] text-neutral-400">
              {logList.length
                ? `共 ${logList.length} 条 · 待发送 ${queuedCount} 条 · 已发送 ${sentCount} 条` +
                  (failedCount ? ` · 失败 ${failedCount} 条` : '')
                : '还没有发信记录'}
            </p>
          </div>
          {logList.length ? (
            <UI.Button
              variant="secondary"
              onClick={async () => {
                await clearEmailLogs();
                await reload();
                if (toast) toast('记录已清空');
              }}
              testId="log-clear"
            >
              清空
            </UI.Button>
          ) : null}
        </div>

        <div className="flex flex-col gap-2 px-4 pb-4">
          {logs === null ? (
            [0, 1].map((i) => (
              <div key={i} className="h-16 animate-pulse rounded-xl bg-neutral-100" />
            ))
          ) : logList.length === 0 ? (
            <EmptyState text="还没有发信记录" />
          ) : (
            logList.map((item) => {
              const open = !!openLogs[item.id];
              return (
                <div
                  key={item.id}
                  className="overflow-hidden rounded-xl border border-neutral-100 bg-white"
                  data-testid={`log-row-${item.id}`}
                >
                  <button
                    type="button"
                    onClick={() =>
                      setOpenLogs((prev) => ({ ...prev, [item.id]: !prev[item.id] }))
                    }
                    data-testid={`log-toggle-${item.id}`}
                    className="flex w-full items-center gap-3 px-3.5 py-3 text-left transition-colors hover:bg-neutral-50"
                  >
                    <span className="min-w-0 flex-1 truncate text-[14px] font-medium text-neutral-900">
                      {item.subject}
                    </span>
                    <StatusTag status={item.status} />
                    <span className="shrink-0 text-[11px] text-neutral-400">
                      {FMT && FMT.time ? FMT.time(item.createdAt) : ''}
                    </span>
                    <span
                      className={`nf-caret shrink-0 ${open ? 'nf-caret-open' : ''}`}
                      aria-hidden="true"
                    />
                  </button>
                  {open ? (
                    <div className="border-t border-neutral-100 px-3.5 py-3">
                      <p className="text-[12px] text-neutral-500">
                        收件人：{item.recipient || '—'}
                      </p>
                      <p className="mt-1 text-[11px] text-neutral-400">
                        通道：{item.channel}
                      </p>
                      {item.error ? (
                        <p className="mt-1 text-[11px] text-red-600">{item.error}</p>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}


/* ---------------------------------------------------------------------------
 * 10. 装配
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
