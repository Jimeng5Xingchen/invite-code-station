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
const DOC_TABLE = "app_documents";
const SCOPE = {
  SETTINGS: "settings",
  EMAIL_LOG: "email_log",
  PREF: "pref",
  READ: "read_state",
  // 邀请码的「形式」（邀请码 / 兑换码）—— invites 表没有这一列，存文档
  INVITE_FORM: "invite_form"
};
const NOTICE_TYPES = [
  { value: "announcement", label: "\u7CFB\u7EDF\u516C\u544A" },
  { value: "status", label: "\u72B6\u6001" },
  { value: "reminder", label: "\u63D0\u9192" }
];
const MAIL_CHANNELS = [
  { value: "queue", label: "\u961F\u5217" },
  { value: "service", label: "\u5E73\u53F0\u670D\u52A1" },
  { value: "http", label: "HTTP \u7F51\u5173" }
];
const SERVICE_STATES = [
  { value: "normal", label: "\u6B63\u5E38" },
  { value: "maintenance", label: "\u7EF4\u62A4\u4E2D" },
  { value: "outage", label: "\u6545\u969C" }
];
const DEFAULT_EMAIL_SETTINGS = {
  enabled: false,
  channel: "queue",
  host: "",
  port: 465,
  secure: true,
  username: "",
  password: "",
  fromName: "",
  fromAddress: "",
  servicePath: "/api/mail/send",
  httpEndpoint: "",
  httpToken: "",
  updatedAt: 0
};
const DEFAULT_RULES = {
  globalEnabled: true,
  expiryEnabled: true,
  /** 哪些通知类型走邮件 */
  emailTypes: { announcement: true, status: true, reminder: false },
  serviceState: "normal",
  serviceMessage: "",
  updatedAt: 0
};
const DEFAULT_PREF = {
  email: "",
  emailEnabled: true,
  emailTypes: ["announcement", "status"],
  updatedAt: 0
};
const SESSION_KEY = "invite_station_session_v1";
const READ_KEY = "invite_station_read_notifications_v1";
const now = () => Date.now();
function uid(prefix) {
  const rand = typeof crypto !== "undefined" && typeof crypto.randomUUID === "function" ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix || "nf"}-${rand}`;
}
function safeParse(text) {
  try {
    return typeof text === "string" ? JSON.parse(text) : text;
  } catch (e) {
    return null;
  }
}
function normalizeDocs(value) {
  const parsed = safeParse(value);
  if (Array.isArray(parsed)) return parsed;
  if (parsed && typeof parsed === "object") return [parsed];
  return null;
}
function sessionUser() {
  try {
    return safeParse(window.localStorage.getItem(SESSION_KEY));
  } catch (e) {
    return null;
  }
}
let inviteFormMap = null;
async function loadInviteForms() {
  try {
    const r = await sqlQuery(
      "SELECT id, data FROM app_documents WHERE scope = ?",
      [SCOPE.INVITE_FORM]
    );
    const map = {};
    if (r && r.ok && Array.isArray(r.data)) {
      r.data.forEach((row) => {
        try {
          const d = JSON.parse(row.data);
          if (d && d.form) map[row.id] = d.form;
        } catch (e) {
        }
      });
    }
    inviteFormMap = map;
    return map;
  } catch (e) {
    return {};
  }
}
function applyInviteForms(rows) {
  if (!Array.isArray(rows) || !inviteFormMap) return rows;
  return rows.map(
    (row) => inviteFormMap[row.id] ? { ...row, form: inviteFormMap[row.id] } : row
  );
}
async function sqlExec(sql, binds, timeoutMs = 6e3) {
  const db = window.lingguang && window.lingguang.db;
  if (!db || typeof db.execute !== "function") {
    return { ok: false, message: "db unavailable" };
  }
  try {
    const r = await db.execute({ sql, binds: binds || [], timeoutMs });
    if (!r || !r.success) {
      return { ok: false, message: r && r.message || "execute failed", rows: 0 };
    }
    const rows = r.data && typeof r.data === "object" ? r.data.rowsAffected : 0;
    return { ok: true, message: "", rows: typeof rows === "number" ? rows : 0 };
  } catch (e) {
    return { ok: false, message: e && e.message || "execute error", rows: 0 };
  }
}
async function sqlQuery(sql, binds, timeoutMs = 6e3) {
  const db = window.lingguang && window.lingguang.db;
  if (!db || typeof db.query !== "function") {
    return { ok: false, message: "db unavailable", data: [] };
  }
  try {
    const r = await db.query({ sql, binds: binds || [], timeoutMs });
    if (!r || !r.success) {
      return { ok: false, message: r && r.message || "query failed", data: [] };
    }
    return { ok: true, message: "", data: Array.isArray(r.data) ? r.data : [] };
  } catch (e) {
    return { ok: false, message: e && e.message || "query error", data: [] };
  }
}
class SqlDocStore {
  constructor() {
    this.kind = "sql";
  }
  async list(scope) {
    const r = await sqlQuery(
      `SELECT id, data FROM ${DOC_TABLE} WHERE scope = ?`,
      [scope]
    );
    if (!r.ok) throw new Error(r.message || "query failed");
    return r.data.map((row) => ({
      ...safeParse(row.data) || {},
      id: String(row.id)
    }));
  }
  async get(scope, id) {
    const r = await sqlQuery(
      `SELECT id, data FROM ${DOC_TABLE} WHERE scope = ? AND id = ?`,
      [scope, String(id)]
    );
    if (!r.ok) throw new Error(r.message || "query failed");
    if (!r.data.length) return null;
    return { ...safeParse(r.data[0].data) || {}, id: String(r.data[0].id) };
  }
  async put(scope, id, data) {
    const payload = JSON.stringify(data);
    let r = await sqlExec(
      `INSERT OR REPLACE INTO ${DOC_TABLE} (scope, id, data, updated_at) VALUES (?, ?, ?, ?)`,
      [scope, String(id), payload, now()]
    );
    if (!r.ok) {
      r = await sqlExec(
        `UPDATE ${DOC_TABLE} SET data = ?, updated_at = ? WHERE scope = ? AND id = ?`,
        [payload, now(), scope, String(id)]
      );
      if (!r.ok || !r.rows) {
        r = await sqlExec(
          `INSERT INTO ${DOC_TABLE} (scope, id, data, updated_at) VALUES (?, ?, ?, ?)`,
          [scope, String(id), payload, now()]
        );
      }
    }
    if (!r.ok) throw new Error(r.message || "write failed");
    return true;
  }
  async remove(scope, id) {
    const r = await sqlExec(
      `DELETE FROM ${DOC_TABLE} WHERE scope = ? AND id = ?`,
      [scope, String(id)]
    );
    if (!r.ok) throw new Error(r.message || "delete failed");
    return true;
  }
}
class KvDocStore {
  constructor() {
    this.kind = "kv";
  }
  key(scope) {
    return `invite_station:notify:${scope}`;
  }
  async read(scope) {
    const k = this.key(scope);
    try {
      const st = window.lingguang && window.lingguang.storage;
      if (st && typeof st.getItem === "function") {
        const list = normalizeDocs(await st.getItem(k));
        if (list) return list;
      }
    } catch (e) {
    }
    try {
      const list = normalizeDocs(window.localStorage.getItem(k));
      if (list) return list;
    } catch (e) {
    }
    return [];
  }
  async write(scope, list) {
    const k = this.key(scope);
    const payload = JSON.stringify(list);
    try {
      const st = window.lingguang && window.lingguang.storage;
      if (st && typeof st.setItem === "function") {
        await st.setItem(k, payload);
        return true;
      }
    } catch (e) {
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
function getStore() {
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
    []
  );
  if (created.ok) {
    const store = new SqlDocStore();
    try {
      await store.list(SCOPE.SETTINGS);
      return store;
    } catch (e) {
    }
  }
  return new KvDocStore();
}
async function getStoreKind() {
  const store = await getStore();
  return store.kind;
}
async function getEmailSettings() {
  const store = await getStore();
  try {
    const doc = await store.get(SCOPE.SETTINGS, "email");
    return { ...DEFAULT_EMAIL_SETTINGS, ...doc || {} };
  } catch (e) {
    return { ...DEFAULT_EMAIL_SETTINGS };
  }
}
async function saveEmailSettings(patch) {
  const store = await getStore();
  const current = await getEmailSettings();
  const next = { ...current, ...patch, updatedAt: now() };
  delete next.id;
  await store.put(SCOPE.SETTINGS, "email", next);
  return next;
}
async function getRules() {
  const store = await getStore();
  try {
    const doc = await store.get(SCOPE.SETTINGS, "rules");
    return {
      ...DEFAULT_RULES,
      ...doc || {},
      emailTypes: { ...DEFAULT_RULES.emailTypes, ...(doc || {}).emailTypes || {} }
    };
  } catch (e) {
    return { ...DEFAULT_RULES };
  }
}
async function saveRules(patch) {
  const store = await getStore();
  const current = await getRules();
  const next = { ...current, ...patch, updatedAt: now() };
  delete next.id;
  await store.put(SCOPE.SETTINGS, "rules", next);
  return next;
}
async function getUserPref(userId) {
  const store = await getStore();
  try {
    const doc = await store.get(SCOPE.PREF, userId);
    return { ...DEFAULT_PREF, ...doc || {} };
  } catch (e) {
    return { ...DEFAULT_PREF };
  }
}
async function saveUserPref(userId, patch) {
  const store = await getStore();
  const current = await getUserPref(userId);
  const next = { ...current, ...patch, updatedAt: now() };
  delete next.id;
  await store.put(SCOPE.PREF, userId, next);
  return next;
}
async function listUserPrefs() {
  const store = await getStore();
  try {
    return await store.list(SCOPE.PREF);
  } catch (e) {
    return [];
  }
}
const readCache = /* @__PURE__ */ new Set();
function readCacheIds() {
  return readCache;
}
async function hydrateReadState() {
  const store = await getStore();
  try {
    const list = await store.list(SCOPE.READ);
    readCache.clear();
    for (const item of list) {
      if (item && typeof item.notificationId === "string") {
        readCache.add(item.notificationId);
      }
    }
    return readCache.size;
  } catch (e) {
    return readCache.size;
  }
}
async function markRead(ids) {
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
    }
  }
  return n;
}
async function listExpiryNotices() {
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
    if (soon && invite.expiresAt > now() + 24 * 3600 * 1e3) continue;
    const name = invite.projectName || "\u672A\u547D\u540D\u9879\u76EE";
    notices.push({
      id: `ntf-expiry-${invite.id}`,
      title: soon ? "\u9080\u8BF7\u7801\u5373\u5C06\u5230\u671F" : "\u9080\u8BF7\u7801\u5DF2\u8FC7\u671F",
      content: soon ? `\u300C${name}\u300D\u7684\u9080\u8BF7\u7801\u5373\u5C06\u8FC7\u671F\uFF0C\u8FC7\u671F\u540E\u4E0D\u518D\u5C55\u793A\u4E0E\u590D\u5236\u3002` : `\u300C${name}\u300D\u7684\u9080\u8BF7\u7801\u5DF2\u7ECF\u8FC7\u671F\uFF0C\u4E0D\u518D\u5C55\u793A\u4E0E\u590D\u5236\u3002`,
      type: "reminder",
      enabled: true,
      createdAt: invite.expiresAt
    });
  }
  return notices;
}
function renderMailBody(notice) {
  return [
    notice.title || "",
    "",
    notice.content || "",
    "",
    "\u2014\u2014 \u6765\u81EA\u9080\u8BF7\u7801\u5206\u4EAB\u7AD9"
  ].join("\n");
}
async function collectRecipients(type) {
  const prefs = await listUserPrefs();
  return prefs.filter((p) => p.email && p.emailEnabled !== false).filter((p) => {
    const list = Array.isArray(p.emailTypes) ? p.emailTypes : DEFAULT_PREF.emailTypes;
    return !list.length || list.indexOf(type) >= 0;
  }).slice(0, 500);
}
async function onNotificationUpsert(notice) {
  if (!notice || !notice.id) return { queued: 0 };
  if (notice.enabled === false || notice.enabled === 0) {
    return { queued: 0, skipped: "disabled" };
  }
  const rules = await getRules();
  if (!rules.globalEnabled) return { queued: 0, skipped: "rule-off" };
  const type = NOTICE_TYPES.some((t) => t.value === notice.type) ? notice.type : "announcement";
  if (!rules.emailTypes[type]) return { queued: 0, skipped: "type-off" };
  const email = await getEmailSettings();
  if (!email.enabled) return { queued: 0, skipped: "mail-off" };
  const recipients = await collectRecipients(type);
  let queued = 0;
  for (const pref of recipients) {
    const record = await enqueueEmail({
      notificationId: notice.id,
      recipient: pref.email,
      recipientName: pref.nickname || "",
      subject: `\u3010${typeLabel(type)}\u3011${notice.title || ""}`,
      body: notice.content || "",
      type
    });
    if (record && record.status !== "skipped") queued += 1;
  }
  return { queued };
}
function typeLabel(type) {
  const found = NOTICE_TYPES.find((t) => t.value === type);
  return found ? found.label : "\u901A\u77E5";
}
async function enqueueEmail(input) {
  const store = await getStore();
  const settings = await getEmailSettings();
  const id = uid("mail");
  const record = {
    id,
    notificationId: input.notificationId || "",
    recipient: input.recipient || "",
    recipientName: input.recipientName || "",
    subject: input.subject || "",
    body: input.body || "",
    type: input.type || "announcement",
    channel: settings.channel || "queue",
    status: "queued",
    error: "",
    createdAt: now()
  };
  await store.put(SCOPE.EMAIL_LOG, id, record);
  if (record.channel === "queue") return record;
  const sent = await dispatchEmail(record, settings);
  record.status = sent.ok ? "sent" : "failed";
  record.error = sent.ok ? "" : sent.error || "\u6295\u9012\u5931\u8D25";
  await store.put(SCOPE.EMAIL_LOG, id, record);
  return record;
}
async function dispatchEmail(record, settings) {
  const payload = {
    to: record.recipient,
    subject: record.subject,
    body: record.body,
    from: settings.fromAddress || settings.username
  };
  if (record.channel === "service") {
    try {
      const path = settings.servicePath || "/api/mail/send";
      const res = await window.lingguang.service.fetch(path, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload)
      });
      if (!res || res.status && res.status >= 400) {
        return { ok: false, error: `\u5E73\u53F0\u670D\u52A1\u8FD4\u56DE ${res && res.status || "\u672A\u77E5\u72B6\u6001"}` };
      }
      return { ok: true };
    } catch (e) {
      return { ok: false, error: e && e.message || "\u5E73\u53F0\u670D\u52A1\u8C03\u7528\u5931\u8D25" };
    }
  }
  if (record.channel === "http") {
    try {
      const res = await fetch(settings.httpEndpoint, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          ...settings.httpToken ? { authorization: `Bearer ${settings.httpToken}` } : {}
        },
        body: JSON.stringify(payload)
      });
      if (!res.ok) return { ok: false, error: `\u7F51\u5173\u8FD4\u56DE ${res.status}` };
      return { ok: true };
    } catch (e) {
      return { ok: false, error: e && e.message || "\u7F51\u5173\u8C03\u7528\u5931\u8D25\uFF08\u53EF\u80FD\u88AB CSP \u62E6\u622A\uFF09" };
    }
  }
  return { ok: false, error: "\u672A\u77E5\u53D1\u9001\u901A\u9053" };
}
async function listEmailLogs(limit = 100) {
  const store = await getStore();
  let list = [];
  try {
    list = await store.list(SCOPE.EMAIL_LOG);
  } catch (e) {
    list = [];
  }
  return list.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)).slice(0, limit);
}
async function clearEmailLogs() {
  const store = await getStore();
  const list = await listEmailLogs(1e5);
  for (const item of list) await store.remove(SCOPE.EMAIL_LOG, item.id);
  return list.length;
}
async function sendTestEmail(to) {
  const settings = await getEmailSettings();
  if (!to) return { ok: false, message: "\u8BF7\u586B\u5199\u6536\u4EF6\u90AE\u7BB1" };
  if (!settings.enabled) return { ok: false, message: "\u90AE\u7BB1\u914D\u7F6E\u5C1A\u672A\u542F\u7528" };
  const record = await enqueueEmail({
    recipient: to.trim(),
    subject: "\u3010\u9080\u8BF7\u7801\u5206\u4EAB\u7AD9\u3011\u90AE\u7BB1\u914D\u7F6E\u6D4B\u8BD5",
    body: [
      "\u8FD9\u662F\u4E00\u5C01\u6765\u81EA\u9080\u8BF7\u7801\u5206\u4EAB\u7AD9\u7684\u6D4B\u8BD5\u90AE\u4EF6\u3002",
      `\u53D1\u9001\u901A\u9053\uFF1A${settings.channel}`,
      `\u53D1\u9001\u65F6\u95F4\uFF1A${(/* @__PURE__ */ new Date()).toLocaleString()}`,
      "",
      "\u82E5\u4F60\u6536\u5230\u672C\u90AE\u4EF6\uFF0C\u8BF4\u660E\u90AE\u7BB1\u914D\u7F6E\u5DF2\u751F\u6548\u3002"
    ].join("\n"),
    type: "announcement"
  });
  if (record.status === "sent") return { ok: true, message: "\u6D4B\u8BD5\u90AE\u4EF6\u5DF2\u53D1\u9001" };
  if (record.status === "queued") {
    return { ok: true, message: "\u6D4B\u8BD5\u90AE\u4EF6\u5DF2\u5165\u961F\uFF08\u5F53\u524D\u4E3A\u961F\u5217\u6A21\u5F0F\uFF0C\u63A5\u5165\u540E\u7AEF\u670D\u52A1\u540E\u624D\u4F1A\u6295\u9012\uFF09" };
  }
  return { ok: false, message: record.error || "\u53D1\u9001\u5931\u8D25" };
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
function StatusTag({ status }) {
  const map = {
    queued: { label: "\u5F85\u53D1\u9001", cls: "nf-tag-neutral" },
    sent: { label: "\u5DF2\u53D1\u9001", cls: "nf-tag-ok" },
    failed: { label: "\u5931\u8D25", cls: "nf-tag-danger" }
  };
  const item = map[status] || map.queued;
  return /* @__PURE__ */ h("span", { className: `nf-tag ${item.cls}` }, item.label);
}
function EmptyState({ text }) {
  return /* @__PURE__ */ h("div", { className: "rounded-2xl border border-dashed border-neutral-200 py-8 text-center text-[13px] text-neutral-400" }, text);
}
function SectionTitle({ children, extra }) {
  return /* @__PURE__ */ h("div", { className: "mb-3 flex items-center justify-between gap-3" }, /* @__PURE__ */ h("h2", { className: "text-[15px] font-semibold text-neutral-900" }, children), extra);
}
function CollapseGroup({ title, summary, hint, defaultOpen, children, testId }) {
  const [open, setOpen] = React.useState(defaultOpen !== false);
  return /* @__PURE__ */ h("div", { className: "overflow-hidden rounded-xl border border-neutral-100", "data-testid": testId }, /* @__PURE__ */ h(
    "button",
    {
      type: "button",
      onClick: () => setOpen((v) => !v),
      "data-testid": testId + "-toggle",
      "aria-expanded": open ? "true" : "false",
      className: "flex w-full items-center justify-between gap-3 bg-neutral-50 px-3.5 py-3 text-left"
    },
    /* @__PURE__ */ h("span", { className: "min-w-0 flex-1" }, /* @__PURE__ */ h("span", { className: "block text-[13px] font-medium text-neutral-700" }, title), summary ? /* @__PURE__ */ h("span", { className: "mt-0.5 block truncate text-[11px] text-neutral-400" }, summary) : null),
    /* @__PURE__ */ h("span", { className: `nf-caret shrink-0 ${open ? "nf-caret-open" : ""}`, "aria-hidden": "true" })
  ), open ? /* @__PURE__ */ h("div", { className: "flex flex-col gap-3 p-3.5" }, hint ? /* @__PURE__ */ h("p", { className: "text-[12px] leading-relaxed text-neutral-400" }, hint) : null, children) : null);
}
function MailSubscriptionCard() {
  const toastCtx = useToast();
  const toast = toastCtx.show;
  const user = sessionUser();
  const [pref, setPref] = React.useState(null);
  const [emailAddr, setEmailAddr] = React.useState("");
  const [saving, setSaving] = React.useState(false);
  React.useEffect(() => {
    if (!user || !user.id) return;
    getUserPref(user.id).then((p) => {
      setPref(p);
      setEmailAddr(p.email || "");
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
  return /* @__PURE__ */ h("div", { className: "mt-8", "data-testid": "mail-subscription-card" }, /* @__PURE__ */ h(SectionTitle, null, "\u90AE\u4EF6\u8BA2\u9605"), /* @__PURE__ */ h("div", { className: "flex flex-col gap-3" }, /* @__PURE__ */ h("div", { className: "rounded-2xl border border-neutral-100 bg-white p-4 shadow-sm" }, /* @__PURE__ */ h(
    UI.Input,
    {
      label: "\u63A5\u6536\u90AE\u7BB1",
      type: "email",
      value: emailAddr,
      onChange: setEmailAddr,
      placeholder: "\u7528\u4E8E\u63A5\u6536\u516C\u544A\u4E0E\u72B6\u6001\u901A\u77E5",
      testId: "mail-sub-email",
      hint: "\u90AE\u7BB1\u4FDD\u5B58\u5728\u672C\u5E94\u7528\u7684\u6570\u636E\u5E93\u4E2D\uFF1BSMTP \u5BC6\u7801\u7B49\u654F\u611F\u4FE1\u606F\u4E0D\u4F1A\u56DE\u663E\u3002"
    }
  ), /* @__PURE__ */ h("div", { className: "mt-3" }, /* @__PURE__ */ h(
    UI.Button,
    {
      full: true,
      onClick: async () => {
        await persist({ email: emailAddr.trim() });
        if (toast) toast("\u63A5\u6536\u90AE\u7BB1\u5DF2\u4FDD\u5B58");
      },
      disabled: saving,
      testId: "mail-sub-email-save"
    },
    saving ? "\u4FDD\u5B58\u4E2D\u2026" : "\u4FDD\u5B58\u90AE\u7BB1"
  ))), pref ? /* @__PURE__ */ h(
    Switch,
    {
      label: "\u901A\u8FC7\u90AE\u4EF6\u63A5\u6536\u901A\u77E5",
      hint: "\u5173\u95ED\u540E\u4EC5\u5728\u7AD9\u5185\u63A5\u6536\u901A\u77E5",
      checked: pref.emailEnabled !== false,
      onChange: (v) => persist({ emailEnabled: v }),
      testId: "mail-sub-enabled"
    }
  ) : null, NOTICE_TYPES.map((t) => /* @__PURE__ */ h(
    Switch,
    {
      key: t.value,
      label: `\u63A5\u6536\u300C${t.label}\u300D\u90AE\u4EF6`,
      checked: list.indexOf(t.value) >= 0,
      onChange: (v) => persist({
        emailTypes: v ? list.concat([t.value]) : list.filter((x) => x !== t.value)
      }),
      testId: `mail-sub-type-${t.value}`
    }
  ))));
}
function AdminMailPanel() {
  const toastCtx = useToast();
  const toast = toastCtx.show;
  const [settings, setSettings] = React.useState(null);
  const [rules, setRules] = React.useState(null);
  const [logs, setLogs] = React.useState(null);
  const [saving, setSaving] = React.useState(false);
  const [testing, setTesting] = React.useState(false);
  const [testTo, setTestTo] = React.useState("");
  const [storeKind, setStoreKind] = React.useState("");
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
    return /* @__PURE__ */ h("div", { className: "mt-4 flex flex-col gap-3" }, /* @__PURE__ */ h("div", { className: "h-20 animate-pulse rounded-2xl bg-neutral-100" }));
  }
  const set = (patch) => setSettings((prev) => ({ ...prev, ...patch }));
  const setRule = (patch) => setRules((prev) => ({ ...prev, ...patch }));
  const save = async () => {
    setSaving(true);
    const next = await saveEmailSettings(settings);
    setSettings(next);
    setSaving(false);
    if (toast) toast("\u90AE\u7BB1\u914D\u7F6E\u5DF2\u4FDD\u5B58");
  };
  const saveRule = async (patch) => {
    const next = await saveRules(patch);
    setRules(next);
  };
  const test = async () => {
    setTesting(true);
    const res = await sendTestEmail(testTo);
    setTesting(false);
    if (toast) toast(res.message || (res.ok ? "\u5DF2\u53D1\u9001" : "\u53D1\u9001\u5931\u8D25"));
  };
  const logList = logs || [];
  const queuedCount = logList.filter((l) => l.status === "queued").length;
  const failedCount = logList.filter((l) => l.status === "failed").length;
  const sentCount = logList.filter((l) => l.status === "sent").length;
  return /* @__PURE__ */ h("div", { className: "nf-panels mt-4 flex flex-col gap-4", "data-testid": "admin-mail-panel" }, /* @__PURE__ */ h(
    "div",
    {
      className: "rounded-2xl border border-neutral-100 bg-white p-4 shadow-sm",
      "data-testid": "admin-mail-email"
    },
    /* @__PURE__ */ h(SectionTitle, null, "\u90AE\u7BB1\u914D\u7F6E"),
    /* @__PURE__ */ h("div", { className: "flex flex-col gap-3" }, /* @__PURE__ */ h(
      Switch,
      {
        label: "\u542F\u7528\u90AE\u4EF6\u901A\u77E5",
        hint: settings.enabled ? "\u5DF2\u542F\u7528\uFF0C\u516C\u544A\u4E0E\u72B6\u6001\u901A\u77E5\u53EF\u8FDB\u5165\u53D1\u4FE1\u6D41\u7A0B" : "\u5173\u95ED\u65F6\u6240\u6709\u90AE\u4EF6\u90FD\u4F1A\u8DF3\u8FC7\uFF0C\u4EC5\u4FDD\u7559\u7AD9\u5185\u901A\u77E5",
        checked: settings.enabled,
        onChange: (v) => set({ enabled: v }),
        testId: "mail-enabled"
      }
    ), /* @__PURE__ */ h(
      CollapseGroup,
      {
        title: "\u53D1\u9001\u901A\u9053",
        summary: MAIL_CHANNELS.find((c) => c.value === settings.channel) ? MAIL_CHANNELS.find((c) => c.value === settings.channel).label : settings.channel,
        testId: "mail-group-channel",
        defaultOpen: true
      },
      /* @__PURE__ */ h(
        UI.Tabs,
        {
          testIdPrefix: "mail-channel",
          value: settings.channel,
          onChange: (v) => set({ channel: v }),
          options: MAIL_CHANNELS
        }
      ),
      /* @__PURE__ */ h("p", { className: "text-[12px] leading-relaxed text-neutral-400" }, settings.channel === "queue" ? "\u961F\u5217\u6A21\u5F0F\uFF1A\u90AE\u4EF6\u53EA\u8FDB\u5165\u53D1\u4FE1\u961F\u5217\uFF0C\u4E0D\u4F1A\u771F\u6B63\u6295\u9012\u3002\u9002\u5408\u5148\u8DD1\u901A\u7AD9\u5185\u901A\u77E5\u95ED\u73AF\u3002" : settings.channel === "service" ? "\u5E73\u53F0\u670D\u52A1\uFF1A\u901A\u8FC7\u5E94\u7528\u7684\u79C1\u6709\u670D\u52A1\u8F6C\u53D1\uFF0C\u9700\u5148\u5728\u7075\u5149\u90E8\u7F72\u5BF9\u5E94\u4E91\u51FD\u6570\u3002" : "HTTP \u7F51\u5173\uFF1A\u76F4\u8FDE\u5916\u90E8\u90AE\u4EF6 API\uFF0C\u9700\u786E\u8BA4\u9875\u9762 CSP \u7684 connect-src \u5141\u8BB8\u8BE5\u57DF\u540D\u3002")
    ), /* @__PURE__ */ h(
      CollapseGroup,
      {
        title: "SMTP \u670D\u52A1\u5668",
        summary: settings.host ? settings.host + ":" + (settings.port || "") + (settings.username ? " \xB7 " + settings.username : "") : "\u672A\u914D\u7F6E",
        testId: "mail-group-smtp",
        defaultOpen: true
      },
      /* @__PURE__ */ h("div", { className: "flex items-end gap-3" }, /* @__PURE__ */ h("div", { className: "min-w-0 flex-1" }, /* @__PURE__ */ h(
        UI.Input,
        {
          label: "SMTP \u4E3B\u673A",
          value: settings.host,
          onChange: (v) => set({ host: v }),
          placeholder: "smtp.example.com",
          testId: "mail-host"
        }
      )), /* @__PURE__ */ h("div", { className: "w-16 shrink-0" }, /* @__PURE__ */ h(
        UI.Input,
        {
          label: "\u7AEF\u53E3",
          type: "number",
          value: String(settings.port || ""),
          onChange: (v) => set({ port: Number(v) || 0 }),
          placeholder: "465",
          testId: "mail-port"
        }
      ))),
      /* @__PURE__ */ h("div", null, /* @__PURE__ */ h("span", { className: "mb-1.5 block text-[13px] font-medium text-neutral-700" }, "\u52A0\u5BC6\u65B9\u5F0F"), /* @__PURE__ */ h(
        UI.Tabs,
        {
          testIdPrefix: "mail-secure",
          value: settings.secure ? "secure" : "plain",
          onChange: (v) => set({ secure: v === "secure" }),
          options: [
            { value: "secure", label: "SSL/TLS" },
            { value: "plain", label: "\u660E\u6587" }
          ]
        }
      )),
      /* @__PURE__ */ h(
        UI.Input,
        {
          label: "SMTP \u8D26\u53F7",
          value: settings.username,
          onChange: (v) => set({ username: v }),
          placeholder: "no-reply@example.com",
          testId: "mail-username"
        }
      ),
      /* @__PURE__ */ h(
        UI.Input,
        {
          label: "SMTP \u5BC6\u7801",
          type: "password",
          value: settings.password,
          onChange: (v) => set({ password: v }),
          placeholder: "\u90AE\u7BB1\u6388\u6743\u7801",
          testId: "mail-password",
          hint: "\u4FDD\u5B58\u540E\u4E0D\u518D\u56DE\u663E\u660E\u6587\uFF0C\u4EC5\u4FDD\u5B58\u5728\u6570\u636E\u5E93\u4E2D\u3002"
        }
      ),
      /* @__PURE__ */ h(
        UI.Input,
        {
          label: "\u53D1\u4EF6\u4EBA\u540D\u79F0",
          value: settings.fromName,
          onChange: (v) => set({ fromName: v }),
          placeholder: "\u9080\u8BF7\u7801\u5206\u4EAB\u7AD9",
          testId: "mail-from-name"
        }
      ),
      /* @__PURE__ */ h(
        UI.Input,
        {
          label: "\u53D1\u4EF6\u4EBA\u5730\u5740",
          value: settings.fromAddress,
          onChange: (v) => set({ fromAddress: v }),
          placeholder: "no-reply@example.com",
          testId: "mail-from-address"
        }
      )
    ), settings.channel === "service" ? /* @__PURE__ */ h(
      CollapseGroup,
      {
        title: "\u5E73\u53F0\u670D\u52A1",
        summary: settings.servicePath || "/api/mail/send",
        testId: "mail-group-service",
        defaultOpen: true
      },
      /* @__PURE__ */ h(
        UI.Input,
        {
          label: "\u670D\u52A1\u8DEF\u5F84",
          value: settings.servicePath,
          onChange: (v) => set({ servicePath: v }),
          placeholder: "/api/mail/send",
          testId: "mail-service-path"
        }
      )
    ) : null, settings.channel === "http" ? /* @__PURE__ */ h(
      CollapseGroup,
      {
        title: "HTTP \u7F51\u5173",
        summary: settings.httpEndpoint || "\u672A\u914D\u7F6E\u7F51\u5173\u5730\u5740",
        testId: "mail-group-http",
        defaultOpen: true
      },
      /* @__PURE__ */ h(
        UI.Input,
        {
          label: "\u7F51\u5173\u5730\u5740",
          value: settings.httpEndpoint,
          onChange: (v) => set({ httpEndpoint: v }),
          placeholder: "https://api.example.com/mail/send",
          testId: "mail-http-endpoint"
        }
      ),
      /* @__PURE__ */ h(
        UI.Input,
        {
          label: "\u8BBF\u95EE\u4EE4\u724C\uFF08\u9009\u586B\uFF09",
          type: "password",
          value: settings.httpToken,
          onChange: (v) => set({ httpToken: v }),
          placeholder: "Bearer token",
          testId: "mail-http-token"
        }
      )
    ) : null, /* @__PURE__ */ h(
      CollapseGroup,
      {
        title: "\u6D4B\u8BD5\u53D1\u9001",
        summary: testTo ? "\u6536\u4EF6\u4EBA\uFF1A" + testTo : "\u586B\u5199\u6536\u4EF6\u90AE\u7BB1\u540E\u53EF\u53D1\u9001\u6D4B\u8BD5",
        testId: "mail-group-test",
        defaultOpen: true
      },
      /* @__PURE__ */ h(
        UI.Input,
        {
          label: "\u6536\u4EF6\u90AE\u7BB1",
          type: "email",
          value: testTo,
          onChange: setTestTo,
          placeholder: "your@example.com",
          testId: "mail-test-to"
        }
      ),
      /* @__PURE__ */ h("div", { className: "flex flex-col gap-3" }, /* @__PURE__ */ h(
        UI.Button,
        {
          full: true,
          variant: "secondary",
          onClick: save,
          disabled: saving,
          testId: "mail-save"
        },
        saving ? "\u4FDD\u5B58\u4E2D\u2026" : "\u4FDD\u5B58\u914D\u7F6E"
      ), /* @__PURE__ */ h(UI.Button, { full: true, onClick: test, disabled: testing, testId: "mail-test" }, testing ? "\u53D1\u9001\u4E2D\u2026" : "\u53D1\u9001\u6D4B\u8BD5\u90AE\u4EF6"))
    ), /* @__PURE__ */ h("p", { className: "text-[11px] text-neutral-400" }, "\u5B58\u50A8\u540E\u7AEF\uFF1A", storeKind === "sql" ? "\u6570\u636E\u5E93\u8868 app_documents" : "\u5E73\u53F0 KV / \u672C\u5730\u5B58\u50A8"))
  ), /* @__PURE__ */ h(
    "div",
    {
      className: "rounded-2xl border border-neutral-100 bg-white p-4 shadow-sm",
      "data-testid": "admin-mail-rule"
    },
    /* @__PURE__ */ h(SectionTitle, null, "\u901A\u77E5\u89C4\u5219"),
    /* @__PURE__ */ h("div", { className: "flex flex-col gap-3" }, /* @__PURE__ */ h(
      Switch,
      {
        label: "\u7AD9\u5185\u901A\u77E5\u603B\u5F00\u5173",
        hint: "\u5173\u95ED\u540E\u4E0D\u518D\u751F\u6210\u4EFB\u4F55\u7AD9\u5185\u901A\u77E5",
        checked: rules.globalEnabled,
        onChange: (v) => saveRule({ globalEnabled: v }),
        testId: "rule-global"
      }
    ), /* @__PURE__ */ h(
      Switch,
      {
        label: "\u9080\u8BF7\u7801\u5230\u671F\u63D0\u9192",
        hint: "\u5F00\u542F\u540E\uFF0C24 \u5C0F\u65F6\u5185\u5230\u671F\u6216\u5DF2\u8FC7\u671F\u7684\u9080\u8BF7\u7801\u4F1A\u51FA\u73B0\u5728\u901A\u77E5\u4E2D\u5FC3",
        checked: rules.expiryEnabled,
        onChange: (v) => saveRule({ expiryEnabled: v }),
        testId: "rule-expiry"
      }
    ), /* @__PURE__ */ h("div", null, /* @__PURE__ */ h("span", { className: "mb-1.5 block text-[13px] font-medium text-neutral-700" }, "\u54EA\u4E9B\u901A\u77E5\u8D70\u90AE\u4EF6"), /* @__PURE__ */ h("div", { className: "flex flex-col gap-3" }, NOTICE_TYPES.map((t) => /* @__PURE__ */ h(
      Switch,
      {
        key: t.value,
        label: `${t.label}\u8D70\u90AE\u4EF6`,
        checked: !!rules.emailTypes[t.value],
        onChange: (v) => saveRule({
          emailTypes: { ...rules.emailTypes, [t.value]: v }
        }),
        testId: `rule-email-${t.value}`
      }
    )))), /* @__PURE__ */ h("div", null, /* @__PURE__ */ h("span", { className: "mb-1.5 block text-[13px] font-medium text-neutral-700" }, "\u670D\u52A1\u72B6\u6001"), /* @__PURE__ */ h("div", { className: "rounded-xl bg-neutral-50 p-3.5" }, /* @__PURE__ */ h(
      UI.Tabs,
      {
        testIdPrefix: "rule-state",
        value: rules.serviceState,
        onChange: (v) => saveRule({ serviceState: v }),
        options: SERVICE_STATES
      }
    ), /* @__PURE__ */ h("div", { className: "mt-3" }, /* @__PURE__ */ h(
      UI.Textarea,
      {
        label: "\u72B6\u6001\u8BF4\u660E\uFF08\u9009\u586B\uFF09",
        value: rules.serviceMessage,
        onChange: (v) => setRule({ serviceMessage: v }),
        placeholder: "\u4F8B\u5982\uFF1A\u4ECA\u665A 23:00-24:00 \u8FDB\u884C\u7CFB\u7EDF\u7EF4\u62A4",
        testId: "rule-state-message"
      }
    )))))
  ), /* @__PURE__ */ h(
    "div",
    {
      className: "rounded-2xl border border-neutral-100 bg-white shadow-sm",
      "data-testid": "admin-mail-log"
    },
    /* @__PURE__ */ h("div", { className: "flex items-center justify-between gap-3 p-4" }, /* @__PURE__ */ h("div", { className: "min-w-0" }, /* @__PURE__ */ h("p", { className: "text-[15px] font-semibold text-neutral-900" }, "\u53D1\u4FE1\u8BB0\u5F55"), /* @__PURE__ */ h("p", { className: "mt-1 text-[12px] text-neutral-400" }, logList.length ? `\u5171 ${logList.length} \u6761 \xB7 \u5F85\u53D1\u9001 ${queuedCount} \u6761 \xB7 \u5DF2\u53D1\u9001 ${sentCount} \u6761` + (failedCount ? ` \xB7 \u5931\u8D25 ${failedCount} \u6761` : "") : "\u8FD8\u6CA1\u6709\u53D1\u4FE1\u8BB0\u5F55")), logList.length ? /* @__PURE__ */ h(
      UI.Button,
      {
        variant: "secondary",
        onClick: async () => {
          await clearEmailLogs();
          await reload();
          if (toast) toast("\u8BB0\u5F55\u5DF2\u6E05\u7A7A");
        },
        testId: "log-clear"
      },
      "\u6E05\u7A7A"
    ) : null),
    /* @__PURE__ */ h("div", { className: "flex flex-col gap-2 px-4 pb-4" }, logs === null ? [0, 1].map((i) => /* @__PURE__ */ h("div", { key: i, className: "h-16 animate-pulse rounded-xl bg-neutral-100" })) : logList.length === 0 ? /* @__PURE__ */ h(EmptyState, { text: "\u8FD8\u6CA1\u6709\u53D1\u4FE1\u8BB0\u5F55" }) : logList.map((item) => {
      const open = !!openLogs[item.id];
      return /* @__PURE__ */ h(
        "div",
        {
          key: item.id,
          className: "overflow-hidden rounded-xl border border-neutral-100 bg-white",
          "data-testid": `log-row-${item.id}`
        },
        /* @__PURE__ */ h(
          "button",
          {
            type: "button",
            onClick: () => setOpenLogs((prev) => ({ ...prev, [item.id]: !prev[item.id] })),
            "data-testid": `log-toggle-${item.id}`,
            className: "flex w-full items-center gap-3 px-3.5 py-3 text-left transition-colors hover:bg-neutral-50"
          },
          /* @__PURE__ */ h("span", { className: "min-w-0 flex-1 truncate text-[14px] font-medium text-neutral-900" }, item.subject),
          /* @__PURE__ */ h(StatusTag, { status: item.status }),
          /* @__PURE__ */ h("span", { className: "shrink-0 text-[11px] text-neutral-400" }, FMT && FMT.time ? FMT.time(item.createdAt) : ""),
          /* @__PURE__ */ h(
            "span",
            {
              className: `nf-caret shrink-0 ${open ? "nf-caret-open" : ""}`,
              "aria-hidden": "true"
            }
          )
        ),
        open ? /* @__PURE__ */ h("div", { className: "border-t border-neutral-100 px-3.5 py-3" }, /* @__PURE__ */ h("p", { className: "text-[12px] text-neutral-500" }, "\u6536\u4EF6\u4EBA\uFF1A", item.recipient || "\u2014"), /* @__PURE__ */ h("p", { className: "mt-1 text-[11px] text-neutral-400" }, "\u901A\u9053\uFF1A", item.channel), item.error ? /* @__PURE__ */ h("p", { className: "mt-1 text-[11px] text-red-600" }, item.error) : null) : null
      );
    }))
  ));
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
  AdminMailPanel,
  MailSubscriptionCard,
  SCOPE,
  applyInviteForms,
  clearEmailLogs,
  enqueueEmail,
  getEmailSettings,
  getRules,
  getStore,
  getStoreKind,
  getUserPref,
  hydrateReadState,
  init,
  isReady,
  listEmailLogs,
  listExpiryNotices,
  listUserPrefs,
  loadInviteForms,
  markRead,
  onNotificationUpsert,
  readCacheIds,
  renderMailBody,
  saveEmailSettings,
  saveRules,
  saveUserPref,
  sendTestEmail,
  sqlExec,
  sqlQuery
};
