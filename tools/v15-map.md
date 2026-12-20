# v15 符号与补丁锚点映射

压缩产物的 minified 名在版本间会整体重命名。升级到新版本时，先用下面的特征
字符串反查符号名，再据此更新 tools/build.mjs 的补丁表。

## 一、UI 原语与数据函数（v15）

| 用途 | v15 符号 | 反查特征串 |
|---|---|---|
| 分段控件 Tabs | or | inline-flex rounded-xl bg-neutral-100 p-1 |
| 按钮 Button | ee | inline-flex items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 |
| 输入框 Input | ct | w-full rounded-xl border border-neutral-200 bg-white px-3.5 py-2.5 text-[15px] |
| 文本域 Textarea | ar | w-full resize-none rounded-xl border border-neutral-200 |
| 确认框 Confirm | Pt | confirmText |
| 统计卡 Stat | sa | tabular-nums text-neutral-900 |
| 头像 Avatar | dp | h-10 w-10 shrink-0 rounded-full |
| 弹窗 Modal | bn | modal-mask |
| Toast hook | Et | useContext(Sc) |
| 时间格式化 | Lt | 分钟前 |
| 邀请码列表 | yc | code_type AS codeType |
| 用户列表 | Hf | FROM users ORDER BY created_at DESC LIMIT 500 |
| 活动项目源 | wc | FROM activity_projects ORDER BY created_at ASC LIMIT 100 |
| 活动码列表 | Zf | FROM activity_code_list WHERE activity_id |
| 角色判定 | Bf | currentRoleReady |
| 通知列表 | ma | FROM notifications |
| 发布通知 | rp | INSERT INTO notifications |
| 更新通知 | cc | UPDATE notifications SET |
| 通知中心页 | gp | function gp({onBack |
| 我的页 | vp | function vp({user: |
| 管理台 | fp | ADMIN CONSOLE |
| App 外壳 | _p | function _p(){ |
| React / JSX 运行时 | j / i | — |

## 二、补丁锚点（v15，15 处）

| # | 锚点 | 说明 |
|---|---|---|
| 01 | inline-flex rounded-xl bg-neutral-100 p-1 | 仅 admin-tab 时加滚动类 |
| 02 | rounded-lg px-4 py-1.5 text-[13px] font-medium transition-colors | 按钮不压缩 |
| 03 | {value:"notifications",label:"通知管理"} | 追加「邮件与规则」 |
| 04 | !O&&x==="users"? | 插入 AdminMailPanel 分支 |
| 05 | return!x.success||!x.data?null:x.data.map(y=>np(y)) | 合并到期提醒 |
| 06 | function Xr(){...} | 函数级替换：合并数据库已读缓存 |
| 07 | ge=async z=>{z?M(!0):O(!0);const fe=await ma(!1); | 加载前水合已读态 |
| 08 | ma(!1).then(M=>{if(!b||!M)return;const Y=Xr();...}) | 我的页未读数走数据库 |
| 09 | return x.success?{ok:!0}:{ok:!1,message:...创建通知失败...} | 发布触发邮件入队 |
| 10 | binds:[u,c.content.trim(),...],timeoutMs:6e3});return x.success?... | 更新触发邮件入队 |
| 11 | function dc(a){...} | 函数级替换：同时写库 |
| 12 | ,z.id)})})]})} | 插入邮件订阅卡片（注意中括号位置） |
| 13 | const _c=document.getElementById("root") | 注入模块依赖 |

## 三、补丁 12 的位置陷阱

gp 的根节点是 i.jsxs(div, { ... children:[ ... ] })，最后一个子元素是通知列表容器：

    ... Z.map(z=>{...}, z.id) })})   ← 列表容器闭合
    ]})}                            ← 根 children 数组 + props + call + 函数体

插入元素必须落在根 children 数组的右中括号之前：

    find   : ,z.id)})})]})}
    replace: ,z.id)})})  +  ,i.jsx(NF.MailSubscriptionCard,{})  +  ]})}

括号配对的核对方法：先定位根 children:[ 的左中括号，跳过字符串做括号配平，
找到与之匹配的右中括号，插入点就在它之前。

## 四、构建期四重保护

1. 锚点唯一性断言（必须只命中一次）
2. esbuild 语法校验（补丁后整体解析）
3. 类名校验（必须存在于预编译 CSS 或自有 notify.css）
4. 函数级替换（花括号配对整体替换 Xr / dc，避免手抄长函数体）


## 五、追加补丁（v15 站点设置 / 认证 / 引导，共 20 处）

| # | 锚点 | 说明 |
|---|---|---|
| 03 | {value:"notifications",label:"通知管理"} | 追加「邮件与规则」与「站点设置」 |
| 04 | !O&&x==="users"? | 插入 AdminMailPanel 与 AdminSitePanel 分支 |
| 13 | const _c=document.getElementById("root") | 注入 NF.init 与 SF.init |
| 14 | 夜间模式卡片的 div（bg-indigo-50 text-indigo-700） | 插入账号安全卡片 |
| 15 | 码库页根 children 首元素（mb-4 flex gap-2） | 插入 SiteBar |
| 16 | function pp({onAuthed:a}) | 函数级替换为 AuthScreen |

## 六、宿主符号（认证相关）

| 用途 | v15 符号 |
|---|---|
| 密码哈希（async，需 await） | gc |
| 登录 | Mf |
| 注册 | Of |
| 写会话 | hs |
| 按 id 取用户 | vc |

## 七、坑位记录

1. **哈希函数是 async**：宿主 gc() 用 crypto.subtle，返回 Promise。
   当成同步字符串用会把 [object Promise] 写进 users.password，
   表现为提示「密码已修改」但新密码校验失败。
2. **函数级替换的参数解构**：定位函数体左花括号前必须先跳过参数列表，
   否则 ({onAuthed:a}) 的解构括号会被误当成函数体，替换范围错位。
3. **插入点必须在 children 数组的右中括号之前**：
   通知中心列表容器闭合后紧跟根 children 数组的 ]，元素插错位置会语法报错。
4. **模块间 import 路径**：源码里是 .jsx，产物里是 .js，构建时统一重写。

