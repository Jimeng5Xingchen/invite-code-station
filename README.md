# 邀请码分享站 v15 · 通知与邮箱 + PC 端适配 + 暗黑模式 + 自建部署

> **在线演示**：<https://jimeng5xingchen.github.io/invite-code-station/>
>
> 仓库根目录是**演示版**（自带 sql.js 本地数据库，浏览器直接打开即可完整使用）；
> `dist/` 是**灵光平台部署版**（依赖平台 `lingguang.db`，需在灵光内运行）。

基于 v15 源码（2026-12-20 导出）的增量实现。

- **管理台 → 邮件与规则**：邮箱配置 / 通知规则 / 发信记录
- **通知中心**：邮件订阅卡片 + 邀请码到期提醒（已读态升级到数据库）
- **PC 端**：底部导航变顶部导航、内容铺满窗口不限宽、列表列数随宽度自适应
- **站点设置**：站点名称 / logo / 介绍配图 / 显示开关（管理台新标签）
- **部署引导**：未初始化时首次进入自动进入 3 步向导
- **认证增强**：邮箱验证码登录/注册、忘记密码、修改密码
- **暗黑模式补全**：修掉上游两处暗色 CSS 缺陷，补齐 16 个未覆盖类（`src/dark.css`）
- **关于页与协议**：「我的」新增「关于本站」入口，隐私协议 / 使用须知 / 服务条款从关于页进入，内容在管理台维护
- **移除站点介绍配图**：管理台与引导向导里的图片选择器全部下线
- **发布页「邀请码形式」**：下拉选择邀请码 / 兑换码，形式存文档表，卡片上带徽章
- **管理台移除活动「码管理」**：活动卡片只剩编辑与删除
- **演示模式**：管理台站点设置里可开关，默认关闭时示例数据（示例用户/邀请码/活动/通知）全部隐藏
- **自建部署**：Docker（nginx 镜像）+ Cloudflare Workers（Static Assets）

v15 原生的「通知中心」「通知管理」**保持原样**，本实现只补齐缺失能力。

## 快速开始

```bash
npm install                       # esbuild + sql.js
node tools/build.mjs              # 构建（编译 + 25 处补丁 + 语法/类名校验）
python3 -m http.server 8080 &     # 起静态服务
node tools/flow15.js              # 端到端验证（移动端）
node tools/flow-site.js         # 部署引导 / 认证增强验证
node tools/flow-otp.js          # 验证码登录 / 找回密码验证
node tools/pc15.js                # 已读态入库 + PC 布局验证
node tools/capture-dark.js         # 深色模式全页面截图 + 断言
```

预览：<http://127.0.0.1:8080/preview/index.html>（自包含，需 HTTP 打开）

## 目录

```
src/notify.jsx      通知与邮箱模块可读源码（JSX）
src/site.jsx        站点设置 / 认证增强 / 部署引导模块可读源码（JSX）
src/notify.css      增量样式（nf- 前缀，含深色模式适配）
src/pc.css          PC 端响应式覆盖层（纯 CSS 媒体查询）
src/safearea.css    宿主安全区 / 顶部应用栏 / 管理台栅格
src/dark.css        暗黑模式补全（修上游 2 处缺陷 + 补 16 个未覆盖类）
tools/build.mjs     构建脚本（编译 → 补丁 → 语法校验 → 类名校验）
preview/            自包含本地预览（sql.js 真 SQLite 替身）
dist/               改好的完整应用（平台部署形态）
app-v15/            你提供的 v15 原始导出（补丁输入）
app-v8/             上一版 v8 原始导出（保留对照）
tools/v15-map.md    v15 符号与补丁锚点映射（升级新版时查这里）
deploy/             自建部署（docker/ + workers/ + 说明）
docs/               设计文档 + 截图
```

## 部署

**Docker**

```bash
docker build -f deploy/docker/Dockerfile -t invite-code-station:latest .
docker run -d -p 8080:80 invite-code-station:latest
# 或：docker compose -f deploy/docker/docker-compose.yml up -d --build
```

**Cloudflare Workers**

```bash
node tools/build.mjs          # 先产出 preview/
cd deploy/workers && wrangler deploy
```

两者托管的都是**演示版**（数据在浏览器 localStorage），没有服务端；
要真实多端共享数据需把 `preview/mock-platform.js` 换成自建 API，
接口契约与替换步骤见 [deploy/README.md](deploy/README.md)。

## 文档

- 接入说明：[INTEGRATION.md](INTEGRATION.md)
- 设计文档：[docs/superpowers/specs/2026-12-20-notification-email-config-design.md](docs/superpowers/specs/2026-12-20-notification-email-config-design.md)

## 重要前提

原应用的数据存在平台 `lingguang.db`，**只有跑在灵光运行时内才能访问**。
真正上线要走「搬回源码工程重新发布」。邮件当前走**队列模式**（只入队不投递），
接上后端云函数后在邮箱配置里把通道切成「平台服务」即可真发，代码无需改动。

---

## 在线演示与演示账号

线上演示：<https://jimeng5xingchen.github.io/invite-code-station/>

演示版自带 sql.js 本地数据库（数据存在浏览器 localStorage），首次打开会自动初始化并
以演示账号登录。常用演示账号：

| 账号 | 密码 | 说明 |
|---|---|---|
| `linlin` | `preview` | 普通用户（可发布邀请码） |
| `admin` | `preview` | 站点管理员（可进管理台） |
| `qiqi` | `preview` | 普通用户 |

演示数据在每个浏览器独立保存，清空站点数据即可重置。

## 仓库结构

```
index.html / base.js / assets/ / vendor/   演示版（GitHub Pages 根目录）
mock-platform.js                        演示用的平台替身（sql.js 真实 SQLite）
dist/                                   灵光平台部署版
src/                                    可读源码（notify.jsx / site.jsx / notify.css / pc.css / safearea.css / dark.css）
tools/                                  构建与验证脚本
preview/                                可独立部署的演示版副本
app-v15/                                你提供的 v15 原始导出（补丁输入）
deploy/                                 自建部署（Docker / Workers / 部署说明）
docs/                                   设计文档与截图
```

## 重新构建与再发布

```bash
npm install
node tools/build.mjs        # 重新生成 dist/ 与 preview/
```

> 沙箱内 `github.com` 不可达时，用 `tools/push-api.py` 走 GitHub REST API 推送
> （它会对比远端 tree，只上传差异文件）。
