# 接入说明 · 通知与邮箱 + PC 端适配（v15）

基于你提供的 **v15 源码**（2026-12-20 导出）实现。

---

## 0. 这一版做了什么

v15 已经原生实现了「通知中心」和管理台「通知管理」（`notifications` 表广播 +
类型筛选 + 未读角标），还新增了夜间模式、批量码录入、链接型/纯码型邀请码。
**这一版没有替换它们**，只补齐缺失的能力，并加了 PC 端适配：

| | 内容 |
||---|
| 新增 · 管理台 | 「邮件与规则」标签：邮箱配置 / 通知规则 / 发信记录 三个子页 |
| 新增 · 通知中心 | 底部「邮件订阅」卡片：接收邮箱、订阅总开关、按类型订阅 |
| 新增 · 通知中心 | 邀请码到期提醒（自动并入 v15 的通知列表） |
| 增强 · 已读态 | 从 localStorage 升级到数据库，跨设备一致 |
| 增强 · 发布通知 | 管理员发布/启用通知时，按规则自动把邮件入队 |
| 新增 · PC 端 | 内容列居中限宽、底部导航变顶部导航、列表双列、弹窗加宽 |

---

## 1. 先说清一件关键事

原应用的数据全部存在**平台的 `lingguang.db`** 里，只有跑在灵光运行时内才能访问。

| | 数据库 | 发信 |
||---|---|
| 搬回灵光源码工程重新发布 | ✅ 平台数据库可用 | 需部署云函数后可真发 |
| 单独部署 `dist/` | ❌ 自动降级到浏览器本地存储 | ❌ |
| `preview/` 本地预览 | ✅ sql.js 模拟真实 SQLite | ❌ 模拟 503 |

**结论：要真正上线，走「搬回源码工程重新发布」。**

---

## 2. 交付物

```
src/notify.jsx        新增模块可读源码（JSX）：存储层 / 领域层 / 适配层 / 视图层
src/notify.css        新增模块增量样式（nf- 前缀，含深色模式适配）
src/pc.css            PC 端响应式适配层（纯 CSS 媒体查询，不依赖重编 Tailwind）
tools/build.mjs       构建脚本：编译 → 15 处补丁 → 语法校验 → 类名校验
tools/flow15.js       端到端验证脚本（Playwright，移动端）
tools/pc15.js         已读态入库 + PC 布局验证脚本
preview/              自包含本地预览（sql.js 真 SQLite 替身，含 v15 全部表）
dist/                 改好的完整应用（平台部署形态）
app-v15/              你提供的 v15 原始导出（未改动，补丁的输入）
app-v8/               上一版 v8 原始导出（保留对照）
docs/                 设计文档 + 截图
```

---

## 3. 方式 A：搬回灵光源码工程（推荐）

### 3.1 放入模块

把 `src/notify.jsx`、`src/notify.css`、`src/pc.css` 放进源码工程的 `src/`。

### 3.2 注入运行期依赖

`notify.jsx` 不依赖压缩产物里的任何内部变量，依赖全部通过 `init()` 注入：

```jsx
// src/App.jsx（或主入口组件）
import { init as initNotify } from './notify.jsx';
import './notify.css';
import './pc.css';

initNotify({
  React,
  jsxRuntime: { jsx: jsxRuntime.jsx, jsxs: jsxRuntime.jsxs, Fragment: jsxRuntime.Fragment },
  UI: {
    Tabs: Segmented,      // 现有分段控件
    Button: Button,      // 现有按钮
    Input: Input,        // 现有输入框
    Textarea: Textarea,  // 现有文本域
    Confirm: Confirm,    // 现有确认弹窗
    Stat: Stat,          // 现有统计卡片
    Avatar: Avatar,      // 现有头像
    Modal: Modal,        // 现有弹窗
  },
  API: {
    listInvites: () => listInvites('', '', 'all'),   // 邀请码列表函数
  },
  FMT: { time: formatRelativeTime },
  useToast: useToastHook,
});
```

> `initNotify` 必须**先于任何组件渲染**调用。

### 3.3 管理台接入「邮件与规则」

```jsx
import { AdminMailPanel } from './notify.jsx';

const [tab, setTab] = useState('users');

// 标签选项追加一项
const options = [
  { value: 'users', label: '用户管理' },
  { value: 'invites', label: '码库管理' },
  { value: 'categories', label: '分类管理' },
  { value: 'activities', label: '活动管理' },
  { value: 'notifications', label: '通知管理' },
  { value: 'mail', label: '邮件与规则' },
];

// 内容区
{tab === 'mail' && <AdminMailPanel />}
```

### 3.4 通知中心接入邮件订阅卡片

在通知中心页面的列表之后插入：

```jsx
import { MailSubscriptionCard } from './notify.jsx';

// 通知中心页面根节点 children 数组末尾
<MailSubscriptionCard />
```

### 3.5 到期提醒并入通知列表

把通知列表的取数函数改成合并到期提醒：

```jsx
import { listExpiryNotices } from './notify.jsx';

async function listNotices(includeDisabled = false) {
  const base = /* 原有查询结果 */;
  return includeDisabled ? base : base.concat(await listExpiryNotices());
}
```

### 3.6 已读态升级到数据库

```jsx
import { hydrateReadState, markRead, readCacheIds } from './notify.jsx';

// 1) 拉取列表前先水合
await hydrateReadState();

// 2) 读取已读集合时合并数据库缓存
function getReadSet() {
  const set = new Set(JSON.parse(localStorage.getItem(READ_KEY) || '[]'));
  readCacheIds().forEach((id) => set.add(id));
  return set;
}

// 3) 标记已读时同时写库
async function markReadLocal(ids) {
  localStorage.setItem(READ_KEY, JSON.stringify([...new Set([...getReadSet(), ...ids])]));
  await markRead(ids);
}
```

### 3.7 发布通知时触发邮件入队

在通知的创建 / 更新成功后调用：

```jsx
import { onNotificationUpsert } from './notify.jsx';

const res = await createNotice(payload);
if (res.ok) {
  onNotificationUpsert({ id: res.id, title, content, type, enabled });
}
```

---

## 4. 方式 B：部署 `dist/`

`dist/` 是打完补丁的完整应用：

```bash
cd dist && python3 -m http.server 8080
```

注意：

- `dist/index.html` 已**去掉 `<base href>`**，否则 `notify.js` 的相对 import 会解析到
  平台 CDN 导致 404
- 脱离灵光运行时后，`lingguang.db` 不可用，模块自动降级到 `localStorage`
  （功能不缺失，数据不跨设备）
- 页面 CSP 的 `connect-src` 只放行 alipay / lingguang 域名，**HTTP 网关通道**
  在平台内会被 CSP 拦截；自建托管可自行放开

---

## 5. PC 端适配说明

`src/pc.css` 是一层独立的媒体查询覆盖层（`@media (min-width: 1024px)`），
**不需要重新编译 Tailwind**（预编译产物里没有任何 `md:` / `lg:` 断点类）。

| 区域 | 移动端 | PC 端 |
||---|---|---|
| 导航 | 底部 tabbar，图标在上 | **顶部应用栏**：左侧站点信息 + 搜索图标，右侧导航项 |
| 内容列 | 全宽 | **不再限宽**，左右按 2.5%~3vw 比例留白，内容铺满窗口 |
| 列表 | 单列 | **列数随宽度自适应**（auto-fill，最小列宽 320px） |
| 弹窗 | 底部抽屉 | 居中，加宽到 560px |
| 搜索 | 页面内搜索框 | **顶栏搜索图标**，点击就地展开输入框 |
| 站点信息 | 页面内信息条 | 移入顶栏左侧，页面内隐藏 |
| 邮件与规则面板 | 三个区块纵向平铺 | 三个区块**并排铺满**（auto-fit，最小 340px） |

列表多列用 CSS `:has()` 按容器特征类定位，不改动业务组件：

```css
div:has(> div[class~="rounded-2xl"][class~="shadow-sm"][class~="p-4"]) {
  grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
}
```

---

## 6. 接后端发信

通道默认 **队列**：邮件只写入 `email_log`（`status=queued`），不会真的发出去。

### 6.1 平台私有服务（推荐）

在灵光上为该应用部署云函数，实现 `POST` 接口，收到：

```json
{ "to": "a@b.com", "subject": "...", "body": "...", "from": "no-reply@example.com" }
```

然后在**管理台 → 邮件与规则 → 邮箱配置**里：

1. 打开「启用邮件通知」
2. 发送通道切到「平台服务」
3. 服务路径填你的接口路径（默认 `/api/mail/send`）
4. 保存

之后新产生的邮件会自动走 `lingguang.service.fetch(path, {method:'POST', ...})`，
成功记 `sent`，失败记 `failed` 并在发信记录里显示原因。

### 6.2 HTTP 邮件网关

发送通道切到「HTTP 网关」，填网关地址与 Bearer Token，
模块会以 `POST {to, subject, body, from}` 的 JSON 发送。
平台内受 CSP 限制，需要把网关域名加进 `connect-src`。

### 6.3 队列转投（不改代码）

保持「队列」通道，由后端定时扫描 `email_log` 中 `status='queued'` 的记录自行投递。

---

## 7. 本地预览

```bash
cd /workspace
node tools/build.mjs                       # 构建
python3 -m http.server 8080 &              # 起服务
node tools/flow15.js                       # 端到端验证（移动端）
node tools/pc15.js                         # 已读态入库 + PC 布局验证
```

浏览器打开 <http://127.0.0.1:8080/preview/index.html>。

`preview/` 目录是**自包含**的（自带 `assets/`、`base.js`、`vendor/sql-wasm.*`），
可以整个拷走单独部署。

> 必须通过 HTTP 打开：ES module 与 wasm 在 `file://` 协议下会被浏览器拦截。

预览环境用 sql.js 提供**真实 SQLite**，含 v15 全部六张表
（users / invites / categories / activity_projects / activity_code_list / notifications）
与种子数据，角色设为 `MANAGER`，因此管理台可见、可完整操作。

---

## 8. 重新构建 / 升级应用版本

```bash
# 1. 用新版导出物替换 app-v15/ 下的文件
# 2. 重新打补丁（锚点不唯一会直接报错，不会产出坏包）
node tools/build.mjs
```

`tools/build.mjs` 的四重保护：

1. **锚点唯一性断言** —— 每条补丁必须只命中一次，否则构建失败
2. **语法校验** —— 打完补丁用 esbuild 解析一遍，语法错直接失败
3. **类名校验** —— 新模块用到的类名必须已存在于预编译 CSS 或 `notify.css`
4. **函数级替换** —— `Xr` / `dc` 这类小函数用花括号配对整体替换，避免手抄长函数体出错

---

## 9. 已知限制

- 真实发信需要后端，本次交付不含后端服务
- 广播邮件按用户填写的接收邮箱收集，上限 500 人
- 到期提醒只覆盖本人发布的邀请码，且只覆盖 24 小时内到期或已过期的
- 「服务状态」在通知规则里可配置状态与说明，但推送动作仍由管理员在发布通知时触发
- PC 端适配是覆盖层方案，活动页的卡片列表仍是单列（该页卡片是页面根节点的直接子元素，
  改成网格会破坏页头布局）

---

## 10. 追加功能（站点设置 / 认证增强 / 部署引导）

### 10.1 新增了什么

| 模块 | 内容 |
||---|
| 站点设置（管理台新标签） | 站点名称、logo 上传、站点介绍（文字 + 配图）、码库页站点信息条开关、登录页介绍开关、重新运行引导 |
| 部署引导 | 未初始化时首次进入自动进入 3 步向导（站点信息 → 管理员账号 → 完成），完成后写入配置并自动登录 |
| 认证增强 | 邮箱验证码登录、邮箱验证码注册、忘记密码 |
| 用户设置 | 修改密码（校验原密码）、账号邮箱 |
| 应用侧生效 | 登录页显示站点品牌（logo / 名称 / 介绍 / 配图）、码库页顶部显示站点信息条 |

### 10.2 关键约束

- **验证码类功能依赖邮件通道**：发送通道为「队列」时验证码永远收不到，因此
  `isMailReady()` 判定为不可用时，**登录页会隐藏「验证码登录」与「忘记密码」入口**，
  注册页也隐藏邮箱与验证码字段。管理员在「邮件与规则 → 邮箱配置」里启用
  平台服务或 HTTP 网关后，入口自动出现。
- **邮箱存在 `pref` 文档里**（`users` 表没有邮箱字段，不依赖 DDL）。
  用户在「用户设置 → 账号邮箱」或「通知中心 → 邮件订阅」填写后生效。
- **管理员身份仍由灵光平台决定**（应用创建者 = MANAGER）。引导向导创建的账号
  只是一条普通用户记录，是否能看到管理台取决于当前会话的平台角色。

### 10.3 新增文件

```
src/site.jsx       站点设置 / 认证 / 部署引导模块（与 notify.jsx 共用存储层）
```

### 10.4 接入步骤

**1) 注入模块依赖**（与 notify.jsx 一起）：

```jsx
import { init as initSite } from './site.jsx';

initSite({
  React,
  jsxRuntime: { jsx: jsxRuntime.jsx, jsxs: jsxRuntime.jsxs, Fragment: jsxRuntime.Fragment },
  UI: { Tabs: Segmented, Button: Button, Input: Input, Textarea: Textarea,
         Confirm: Confirm, Stat: Stat, Avatar: Avatar, Modal: Modal },
  API: {
    login: login,              // 宿主登录函数 (username, password) => {ok, user}
    register: register,        // 宿主注册函数 (username, password, nickname) => {ok, user}
    hashPassword: hashPassword,// 宿主的密码哈希函数（注意是 async，需 await）
    setSession: setSession,    // 宿主写会话的函数 (user)
    getUserById: getUserById,  // 宿主按 id 取用户的函数
    chooseImage: chooseImage,  // 平台选图
    uploadImage: uploadImage,  // 平台上传
  },
  FMT: { time: formatRelativeTime },
  useToast: useToastHook,
});
```

**2) 登录注册页换成增强版**：

```jsx
import { AuthScreen } from './site.jsx';

function LoginPage({ onAuthed }) {
  return <AuthScreen onAuthed={onAuthed} />;
}
```

增强版会自动判断是否需要显示部署引导，无需额外接线。

**3) 用户设置插入账号安全卡片**：

```jsx
import { AccountSecurityCard } from './site.jsx';

<AccountSecurityCard user={user} />
```

**4) 管理台加「站点设置」标签**：

```jsx
import { AdminSitePanel } from './site.jsx';

// 标签选项追加
{ value: 'site', label: '站点设置' }

// 内容区
{tab === 'site' && <AdminSitePanel />}
```

**5) 码库页顶部站点信息条**：

```jsx
import { SiteBar } from './site.jsx';

// 页面根节点 children 数组首位
<SiteBar />
```

**6) 登录页品牌区**（可选，AuthScreen 已内置）：

```jsx
import { SiteBrand } from './site.jsx';

<SiteBrand variant="hero" />
```

### 10.5 部署引导的触发条件

`isSiteInitialized()` 读取 `app_documents` 里 `scope='settings' id='site'` 的
`initialized` 字段：

- 字段不存在或为 false → 未初始化 → 登录页自动进入部署引导
- 为 true → 正常进入登录页

管理台「站点设置 → 重新运行初始化引导」会以 `rerun` 模式再次打开向导，
该模式下管理员账号那一步可以跳过（已有账号）。

### 10.6 验证码规则

| 项 | 值 |
||---|
| 长度 | 6 位数字 |
| 有效期 | 5 分钟 |
| 最大尝试次数 | 5 次（超限作废，需重新获取） |
| 使用次数 | 一次性（校验通过即销毁） |
| 存储 | `app_documents` 中 `scope='settings' id='<用途>:<邮箱小写>'` |

用途：`login` / `register` / `reset`。

### 10.7 密码修改

```
输入原密码 → 用宿主哈希函数算哈希 → 与 users.password 比对
          → 通过 → 算新密码哈希 → UPDATE users SET password = ? WHERE id = ?
```

注意宿主的哈希函数是 **async**（crypto.subtle），必须 await，否则会写入
`[object Promise]` 导致密码永远校验不通过。



「邮件与规则」面板另用独立类 `.nf-panels` 显式控制并排布局：

```css
.nf-panels {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(340px, 1fr));
}
```

---

## 11. 管理台「邮件与规则」版面调整

### 11.1 去掉二级菜单

原先「邮件与规则」下还有一层「邮箱配置 / 通知规则 / 发信记录」的二级分段控件，
现在**三个区块直接纵向平铺**，不再需要二次点击。PC 端（>=1024px）三个区块
**并排铺满**整行，移动端纵向堆叠。

### 11.2 发信记录可折叠

每条发信记录是一行紧凑行：**主题 + 状态 + 时间 + 箭头**，点击箭头展开看
收件人、通道与失败原因。区块头部常驻统计与「清空」操作，不需要展开就能操作。

```jsx
<button onClick={toggle} data-testid={\`log-toggle-\${item.id}\`}>
  <span>{item.subject}</span>
  <StatusTag status={item.status} />
  <span>{time}</span>
  <span className={\`nf-caret \${open ? 'nf-caret-open' : ''}\`} />
</button>
{open ? <div>收件人 / 通道 / 失败原因</div> : null}
```

`nf-caret` 是 `notify.css` 里的三角箭头，`.nf-caret-open` 旋转 180 度。


---

## 12. PC 端顶部应用栏

PC 端不再是「底部 tabbar 上移居中」，而是标准的应用头部栏：

```
+---------------------------------------------------------------+
| [LOGO] 码上分享  [搜索图标]                码库 发布 活动 我的 |
+---------------------------------------------------------------+
|  页面内容（铺满窗口）                                          |
+---------------------------------------------------------------+
```

### 12.1 站点信息上移

站点 logo 与名称从码库页内容区移到顶栏左侧；PC 端页面内的信息条隐藏
（`.nf-sitebar { display: none }`），移动端保持页面内显示。

### 12.2 搜索改为图标

- PC 端页面内的搜索行隐藏（`.nf-library-search { display: none }`）。
- 顶栏左侧放一个搜索图标按钮，点击后**就地展开**搜索输入框（放大镜 + 输入 + × 关闭）。
- 输入时通过自定义事件 `invite_station:search` 把关键词广播出去，码库页监听后按关键词重新查询。

```jsx
// 顶栏（site.jsx）
window.dispatchEvent(new CustomEvent('invite_station:search', { detail: value }));

// 码库页（补丁注入）
j.useEffect(() => {
  const h = async (e) => {
    const kw = e && e.detail ? e.detail : '';
    k(kw);
    const list = await yc(kw, R, L, b);
    c(list);
  };
  window.addEventListener('invite_station:search', h);
  return () => window.removeEventListener('invite_station:search', h);
}, []);
```

> 注意：宿主码库页的关键词是组件内部 state，直接 `setState` 后立刻调用其刷新函数
> 会读到旧值（React 批处理），所以监听器里直接用新的关键词重新查询。

### 12.3 移动端不受影响

顶栏左侧整块在移动端 `display: none`，底部 tabbar 布局与原来完全一致。



---

## 13. 安全区（safe area）修正

### 13.1 问题现象

- 手机端：顶部约 196px 的空白（站点信息条被压到很下面）
- PC 端：应用栏与内容之间多出一条空带

### 13.2 根因：安全区被加了两遍

灵光宿主（`base.js`）按容器高度设置安全区变量：

```js
const getSafeAreaTopInset = (containerHeight) => {
  if (containerHeight > 0 && containerHeight < 667) return 0;  // 矮屏不预留
  return 88;                                                   // 高屏预留 88px
};
document.documentElement.style.setProperty('--flash-app-safe-area-inset-top', top + 'px');
```

而**原应用自己的 CSS** 里，安全区被加了两遍：

```css
/* 应用原有 CSS */
#container     { padding-top: var(--flash-app-safe-area-inset-top, 0px); }            /* 第一次 */
.page-safe-top { padding-top: calc(var(--flash-app-safe-area-inset-top, 0px) + 20px); }  /* 第二次 */
```

宿主自己的胶囊区（× / ···，由宿主注入的 `#safe-area` 元素承载）已经占位，
应用再加一次就是 88 + 108 = **196px**。

### 13.3 处理方式

新增 `src/safearea.css` 统一接管（加载顺序在应用 CSS 之后）：

```css
/* 容器不再叠加安全区 */
#container { padding-top: 0 !important; }

/* 页面只保留自己的间距 */
.page-safe-top    { padding-top: 20px !important; }
.page-safe-top-lg { padding-top: 48px !important; }

@media (min-width: 1024px) {
  /* 宿主胶囊区脱离文档流，由顶部应用栏覆盖，顶部不再多出空带 */
  #safe-area { position: fixed !important; top: 0 !important; left: 0 !important; right: 0 !important; }

  /* 应用栏贴顶，左右各留 72px 给宿主 × / ··· */
  .nf-appbar { top: 0 !important; }
  .nf-appbar-inner { height: 64px; padding: 0 72px !important; }

  /* 普通页面内容紧跟应用栏 */
  .page-safe-top:not(.fixed) { padding-top: 80px !important; }   /* 64 + 16 */

  /* 浮层页（管理台 / 通知中心）留出胶囊区高度，避免返回按钮压到 × */
  .page-safe-top.fixed { padding-top: 56px !important; }
}
```

### 13.4 结果

| 端 | 改前 | 改后 |
|---|---|---|
| 手机端 顶部 | 196px | **20px**（站点信息条紧贴顶部） |
| PC 端 应用栏 | 88px 处，与宿主胶囊区之间有空带 | **0px**，应用栏贴顶，宿主 × / ··· 浮在栏两端 |
| PC 端 内容起点 | 180px | **80px**（紧跟应用栏） |
| PC 端 浮层页 | — | 56px（避开宿主胶囊区） |

移动端底部 tabbar 完全不变。

> `#safe-area` 元素由灵光宿主注入；若某些部署环境没有该元素，规则自然不生效，
> 布局依然正确（应用栏贴顶、内容紧跟）。

---

## 14. 上线部署检查清单

### 14.1 部署方式

| 方式 | 数据库 | 发信 | 适用 |
||---|---|---|---|
| **搬回灵光源码工程重新发布**（推荐） | ✅ 平台 `lingguang.db` | 需部署云函数后可真发 | 正式上线 |
| 静态部署 `dist/` | ❌ 降级到 localStorage | ❌ | 内网演示 / 纯 UI 验收 |

### 14.2 文件清单

源码工程里需要新增 4 个文件，缺一不可：

```
src/notify.jsx      通知与邮箱模块
src/site.jsx        站点设置 / 认证 / 部署引导 / 顶部应用栏
src/notify.css     模块增量样式（nf- 前缀 + 深色模式）
src/safearea.css    安全区修正 + PC 端响应式
```

构建产物里对应 `assets/notify.js`、`assets/site.js`、`assets/notify.css`、
`assets/safearea.css`，且 `index.html` 里要引入这三个 css。

### 14.3 首次上线流程

1. 发布后首次打开 → 自动进入**部署引导**（3 步）
2. 填站点名称 / logo / 介绍 → 创建管理员账号 → 完成
3. 用**灵光应用创建者**的账号登录才能看到管理台入口
4. 管理台 → **站点设置**：调整名称 / logo / 介绍 / 显示开关
5. 管理台 → **邮件与规则 → 邮箱配置**：填 SMTP，选择通道

### 14.4 发信上线（可选）

不部署后端也能上线，邮件走**队列模式**（只记录不投递），站内通知完全正常。
要真发邮件：

1. 在灵光为该应用部署云函数，实现 `POST` 接口，收到
   `{ to, subject, body, from }`，返回 2xx
2. 管理台 → 邮箱配置 → 发送通道切「平台服务」→ 填服务路径 → 保存
3. 管理台 → 邮件与规则 → 通知规则：按类型打开「走邮件」
4. 用户在「我的 → 用户设置 → 账号邮箱」或「通知中心 → 邮件订阅」填邮箱
5. 管理台 → 邮件与规则 → 发信记录 查看投递结果

> 通道为「队列」时，登录页会**隐藏**「验证码登录 / 忘记密码」入口，
> 因为验证码永远收不到。这是有意为之，不是 bug。

### 14.5 上线前自测

- [ ] 手机端：顶部无空白、底部 tabbar 正常、通知中心 / 验证码登录按配置显隐
- [ ] PC 端：顶部应用栏贴顶、无空带、列表多列、管理台三区块并排
- [ ] 深色模式：PC 应用栏与模块内自定义样式（开关 / 标签 / 箭头）颜色正常
- [ ] 首次访问进入部署引导；完成后可正常登录
- [ ] 通知中心：公告可见、未读数正确、标记已读后跨设备一致
- [ ] 邮箱配置保存后刷新仍生效；发信记录能看到队列
- [ ] 「忘记密码」「验证码登录」仅在通道可用时出现



---

## 15. 管理台 · 数据概括

### 15.1 位置

数据概括是**管理台里的一个导航标签**，PC 与手机端一致：

```
用户管理 | 码库管理 | 分类管理 | 活动管理 | 数据概括 | 通知管理 | 邮件与规则 | 站点设置
```

管理台原先挂在顶部的三张统计卡（注册用户 / 邀请码 / 累计复制）**已移入该标签**，
不再在管理台头部重复展示；顶部导航栏保持「站点信息 + 搜索图标 + 导航项」，不放数据。

### 15.2 内容

**指标卡（6 个）**

| 指标 | 值 | 副信息 |
|---|---|---|
| **当日新增用户** | 今日 0 点后注册的用户数 | 近 7 天新增 |
| 邀请码 | `COUNT(*) FROM invites` | 今日新增 |
| 累计复制 | `SUM(copy_count) FROM invites` | 人均次数 |
| **总用户统计** | 全站用户总数 `COUNT(*) FROM users` | 今日 + X · 近 7 天 + Y |
| 分类 | `COUNT(*) FROM categories` | — |
| 今日新增 | 今日新增邀请码数 | 今日通知数 |

**趋势折线图（1 张，两条序列用颜色区分）**

- 邀请码新增：近 7 天每天新增邀请码数量 —— 绿色 `#065f46`
- 通知发布：近 7 天每天发布的通知数量 —— 蓝色 `#1d4ed8`
- 新增用户：近 7 天每天注册的用户数 —— 琥珀色 `#b45309`

两条线共用同一 Y 轴（同量纲才可比），右上角图例带颜色圆点、名称与区间合计。
折线图为 SVG（折线 + 数据点 + 网格线 + 日期刻度），带深色模式适配。
数据每 60 秒刷新一次。

### 15.3 栅格

Tailwind 是预编译产物、没有响应式栅格类，列数用自有 CSS 实现：

```css
.nf-ov-cards  { grid-template-columns: repeat(2, minmax(0,1fr)); }  /* 移动端 2 列 */
@media (min-width: 640px)  { .nf-ov-cards { grid-template-columns: repeat(3, minmax(0,1fr)); } }
@media (min-width: 1024px) { .nf-ov-cards { grid-template-columns: repeat(6, minmax(0,1fr)); } }

.nf-ov-charts { grid-template-columns: minmax(0,1fr); }                 /* 移动端 1 列 */
@media (min-width: 1024px) { .nf-ov-charts { grid-template-columns: repeat(2, minmax(0,1fr)); } }
```

### 15.4 管理台的刷新按钮已移除

原管理台右上角的「刷新」按钮已删除——它本来就是冗余的，管理台本身已有
120 秒自动刷新（页面可见时）。头部只保留「更新于 X」的时效提示。

### 15.5 接入步骤（源码工程）

```jsx
import { AdminOverviewPanel } from './site.jsx';

// 1) 标签选项追加（放在第一个，作为概览入口）
const options = [
  { value: 'overview', label: '数据概括' },
  { value: 'users', label: '用户管理' },
  ...
];

// 2) 内容区渲染
{tab === 'overview' && <AdminOverviewPanel />}
```

### 15.6 踩坑

1. `TrendChart` 里写过 `const h = 170`（SVG 高度），把模块级 JSX 工厂 `h` 遮蔽了，
   esbuild 重命名后运行时白屏（`h2 is not a function`）。局部变量改名 `boxH` 解决。
2. 通用卡片网格规则用 `:has()`，特异性 (0,3,1) 高于单类选择器，
   会把 `.nf-ov-cards` 的列数覆盖掉 → 用 `:not(.nf-ov-cards):not(.nf-ov-charts)` 排除。

---

## 16. 关于宿主胶囊区（× / ···）

PC 端顶部左右两角的 **×** 和 **···** 不是应用代码画的，而是**灵光宿主注入的**
`#safe-area` 元素，用来承载平台自己的「关闭 / 更多」按钮：

- 它由平台渲染，应用代码不产生它
- 它属于运行时外壳，**不应也不需要**由应用去隐藏或绘制
- 应用只需要保证**内容不被它遮挡**：PC 端应用栏左右各留 72px、
  浮层页顶部留 56px，即为此

> 本地预览里曾经 mock 过一个胶囊条用于还原真机观感，现已移除——
> 预览只呈现应用本身，真实部署时由平台提供。


---

## 17. 用户名 / 邮箱 混用登录注册

### 17.1 行为

| 场景 | 说明 |
|---|---|
| 登录 | **一个输入框「用户名或邮箱」**，用户名和邮箱都能进 |
| 注册 | 用户名必填 + **邮箱（选填）**；填了就绑上 |
| 绑定邮箱后 | 可用邮箱登录、可找回密码、可收邮件 |
| 邮箱唯一 | 同一个邮箱不能绑到多个账号（注册时拦截） |
| 补绑邮箱 | 「我的 → 用户设置 → 账号邮箱」随时可补绑，之后同样能用邮箱登录 |

判定顺序：**先按用户名查，查不到且输入含 `@` 再按邮箱反查**。

### 17.2 邮箱存在哪

`users` 表没有邮箱列（平台 DDL 权限未知，不做 `ALTER TABLE`），
邮箱统一存在 `app_documents` 的 `pref` 文档里（`scope='pref'`, `id=<userId>`, `data.email`）。

### 17.3 关键实现

```js
// site.jsx
export async function loginByIdentifier(identifier, password) {
  const key = String(identifier || '').trim();
  const hashed = await API.hashPassword(password);
  // 1) 先按用户名
  let row = (await sqlQuery('SELECT ... FROM users WHERE username = ? LIMIT 1', [key])).data[0];
  // 2) 查不到且含 @ → 按邮箱反查 pref → 再取用户
  if (!row && key.indexOf('@') >= 0) {
    const pref = await findPrefByEmail(key);
    if (pref) row = (await sqlQuery('SELECT ... FROM users WHERE id = ? LIMIT 1', [pref.id])).data[0];
  }
  // 3) 比对密码哈希
  ...
  API.setSession(user);
  return { ok: true, user };
}

export async function registerAccount({ username, password, nickname, email }) {
  if (email) {
    const used = await findPrefByEmail(email);
    if (used) return { ok: false, message: '该邮箱已被使用' };
  }
  const res = await API.register(username, password, nickname);
  if (res.ok && email) await saveUserPref(res.user.id, { email });
  return res;
}
```

### 17.4 与验证码注册的关系

- 邮件通道**未启用**时：邮箱只是「另一个登录标识」，不需要验证码
- 邮件通道**已启用**时：注册表单会多出邮箱验证码，且**必须验证通过**才能注册
  （`verifyOtp('register', ...)` 用 `consume: false` 校验，注册成功后再 `consumeOtp` 销毁，
  避免注册失败时验证码被提前吃掉）
- 「验证码登录」与「邮箱密码登录」互不影响，可自由切换


---

## 18. 登录页布局 + 用户 ID 码

### 18.1 登录页布局

```
站点 Logo / 名称 / 介绍
[登录 | 注册]              ← 账号类型切换，放品牌区下方
用户名或邮箱
密码
[密码登录 | 验证码登录]  忘记密码？   ← 登录方式切换，放表单下方
[登录]
提示
```

- 「登录 / 注册」在**上面**（品牌区下方、表单上方）
- 「密码登录 / 验证码登录」在**下面**（表单下方，与「忘记密码」同一行）
- 邮件通道未启用时，下方那行整体不显示（没有验证码登录，也没有找回密码）

### 18.2 用户 ID 码（注册序号）

「我的」页面在昵称旁展示一个 ID 码徽章：

```
林林  [UID 0002]  [管理员]
@linlin
```

- 徽章文案 `UID 0002`，鼠标悬停提示「第 2 位注册用户 · 全站共 3 人」
- **含义**：这个用户是全站第几位注册的

`users.id` 是 uuid，本身没有顺序信息，所以按注册时间排序计数：

```sql
SELECT COUNT(*) AS total FROM users
WHERE created_at < :me
   OR (created_at = :me AND id <= :meId)
```

注册时间完全相同时用 id 兜底，保证同一时刻注册的用户序号也是稳定的。

接入方式（源码工程）：

```jsx
import { UserIdBadge } from './site.jsx';

// 用户资料卡片里，昵称后面
<UserIdBadge user={user} />
```


---

## 19. 用户管理增强 + 邮箱白名单

### 19.1 管理台 → 用户管理

原来只能删除，现在支持四项操作：

| 操作 | 说明 | 位置 |
|---|---|---|
| **创建用户** | 用户名 / 昵称 / 初始密码 / 邮箱（选填），创建后即可用用户名或邮箱登录 | 面板顶部「创建用户」 |
| **封禁 / 解封** | 封禁后该账号无法登录（密码登录、邮箱登录、验证码登录都会被拦），可填封禁原因 | 每个用户卡 |
| **修改** | 改昵称 / 改邮箱 / 重置密码 | 每个用户卡 |
| **删除** | 连同其发布的邀请码一并删除 | 每个用户卡 |

- **当前账号**（管理员自己）只有「修改」，没有封禁/删除，避免把自己锁死
- 封禁状态存在 `pref` 文档里（`banned` / `banReason` / `bannedAt`），不改 `users` 表

### 19.2 站点设置 · 邮箱白名单

新增「邮箱白名单」区块：

```
邮箱白名单
[新增白名单项________________] [添加]
@company.com ×      user+tag@other.com ×
[开关] 仅允许白名单邮箱注册
```

**匹配规则**

| 白名单项 | 匹配方式 | 例子 |
|---|---|---|
| 以 `@` 开头 | 按**后缀**匹配 | `@company.com` → `anyone@company.com` ✅ |
| 其他 | 按**完整地址**精确匹配（大小写不敏感） | `user+tag@other.com` ✅ |

特殊符号（如 `+`）原样保留，不做清洗。

**开关打开后**

- 用户自助注册：邮箱必填，且必须命中白名单，否则提示「该邮箱不在允许注册的白名单内」
- 管理员后台创建用户：同样受白名单约束
- 开关关闭：不影响注册

白名单存在站点设置文档里（`scope='settings' id='site'` → `emailWhitelist` / `emailWhitelistOnly`）。

### 19.3 接入方式

源码工程里：

```jsx
import { AdminUsersPanel, AdminSitePanel } from './site.jsx';

// 管理台用户管理分支替换为
<AdminUsersPanel users={users} currentId={user.id} onChanged={reload} />

// 站点设置面板里加白名单区块（参考 site.jsx 的 AdminSitePanel）
```
