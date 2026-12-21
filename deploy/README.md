# 部署说明 · 邀请码分享站

本目录提供两种自建部署方式，托管的都是**仓库根目录那份演示版**（`preview/` 的构建产物）：

| 方式 | 目录 | 产物 | 适合 |
| --- | --- | --- | --- |
| Docker | `deploy/docker/` | nginx 镜像 | 内网 / 私有服务器 / 离线环境 |
| Cloudflare Workers | `deploy/workers/` | 静态资源 + Worker 入口 | 公网托管 / CDN / 免费额度 |

> **重要边界**：演示版没有真实后端。数据写在**浏览器本地**（sql.js WASM + localStorage），
> 因此「换一台设备打开就是另一份数据」。要真实多端共享数据，必须把 `mock-platform.js`
> 换成自建 API（见下文《接真实后端》）。
> 需要真实后端且开箱即用的场景，请用 `dist/`（灵光平台版）在灵光闪平台部署。

---

## 一、Docker

### 1.1 构建镜像

```bash
# 在仓库根目录执行
docker build -f deploy/docker/Dockerfile -t invite-code-station:latest .
```

镜像分两阶段：

1. **builder**（`node:20-alpine`）：`npm ci` → `node tools/build.mjs`
   → 编译新增模块 + 给压缩产物打补丁，产出 `preview/`（演示版）与 `dist/`（平台版）；
2. **runtime**（`nginx:1.27-alpine`）：只保留 `preview/` 与 nginx 配置。

构建阶段不联网访问任何外部服务，`npm ci` 只装 `esbuild`（编译）与 `sql.js`。

### 1.2 运行

```bash
docker run -d --name invite-code-station -p 8080:80 invite-code-station:latest
# 浏览器打开 http://localhost:8080
```

或用 compose：

```bash
docker compose -f deploy/docker/docker-compose.yml up -d --build
```

### 1.3 运维要点

| 项 | 说明 |
| --- | --- |
| 端口 | 容器内 80，默认映射到宿主机 8080，可改 `-p 80:80` |
| 健康检查 | `HEALTHCHECK` 每 30s 请求 `/`；也可手动 `curl http://localhost:8080/healthz` |
| SPA 回退 | `nginx.conf` 里 `try_files $uri $uri/ /index.html` |
| 缓存 | `index.html` 不缓存；静态资源 7 天（文件名带 hash，变更即失效） |
| gzip | 已开启（js / css / wasm / svg 等） |
| 升级 | 改代码后重新 `docker build` 并 `docker compose up -d --build` |
| 数据 | 演示版数据在浏览器本地，**容器不落库**；换浏览器即新数据 |

> `build.mjs` 里的仓库根路径是**按脚本自身位置推导**的（`path.resolve(HERE, '..')`），
> 所以在容器内的 `/app` 下同样能跑通，不依赖宿主机路径。

---

## 二、Cloudflare Workers

### 2.1 前置

```bash
npm i -g wrangler        # 或 npx wrangler@latest
wrangler login           # 浏览器授权
```

### 2.2 部署

```bash
# 1) 先构建演示版产物（生成 preview/，含 dark.css 与全部补丁）
node tools/build.mjs

# 2) 在 workers 目录里部署
cd deploy/workers
wrangler deploy
```

部署完成后会拿到 `https://invite-code-station.<子域>.workers.dev`。

### 2.3 配置说明（`wrangler.toml`）

```toml
[assets]
directory = "../../preview"      # 相对本文件，即仓库根的 preview/
binding = "ASSETS"
not_found_handling = "single-page-application"   # SPA 回退
```

* `not_found_handling = "single-page-application"`：任意未命中路径回落到 `index.html`，
  刷新子路由不会 404。
* `src/index.js` 只做三件事：`/healthz` 健康检查、统一安全响应头
  （`X-Content-Type-Options` / `Referrer-Policy` / `X-Frame-Options`）、
  静态资源 7 天缓存而 HTML 不缓存。
* sql.js 的 `vendor/sql-wasm.wasm` 由 Workers Static Assets 直接托管，
  Workers 会以 `application/wasm` 返回，浏览器端 `WebAssembly.instantiateStreaming` 可正常加载。

### 2.4 绑定自定义域（可选）

在 Cloudflare 控制台 → Workers → 你的 Worker → Settings → Domains & Routes，
或用 wrangler：

```bash
wrangler routes domain/example.com    # 需域名已托管在 Cloudflare
```

### 2.5 本地预览

```bash
cd deploy/workers
wrangler dev
```

---

## 三、接真实后端

演示版的运行时是 `preview/mock-platform.js`：它用 sql.js 在浏览器内建库，
并把 `window.lingguang` 模拟成灵光平台的 API。换成真实后端只需替换这一个文件。

### 3.1 需要实现的 API 契约

`mock-platform.js` 里所有方法都是 `async`，返回 `{ success: true, data }` 结构。
按灵光平台的语义，核心接口如下：

| 方法 | 入参 | 返回 |
| --- | --- | --- |
| `window.lingguang.sqlExecute` | `{ sql, binds, timeoutMs }` | `{ success, data, message? }` |
| `window.lingguang.getUserById` | `(id)` | 用户对象或 `null` |
| `window.lingguang.setSession` | `(session)` | `{ success }` |
| `window.lingguang.chooseImage / uploadImage` | — | 图片选择 / 上传 |
| `window.lingguang.login / register` | 表单字段 | 用户对象 |

数据库侧只需一张 `users` 表（主键 `id` 为 uuid），
其余数据（邮箱配置、通知规则、已读态、白名单、站点设置、验证码）都存在
`app_documents` 单表里（`scope` + `id` + JSON），
**不需要 DDL 变更**。字段与 scope 清单见 `INTEGRATION.md`。

### 3.2 替换步骤

1. 新建一个静态资源文件，例如 `preview/api.js`，实现上表的接口；
2. 在 `preview/index.html` 的 `<head>` 里，把
   `<script defer src="./mock-platform.js"></script>`
   换成 `<script defer src="./api.js"></script>`；
3. Docker 镜像与 Workers 都会自动带上这个文件（它们托管的就是 `preview/`）。

### 3.3 真实发信

邮件通道默认是「队列」（只入队不投递）。要真正发信，需要在服务端实现
`POST {to, subject, body, from}`，再在管理台「邮箱配置」里把通道切成「平台服务」。
注意灵光平台内网的 CSP `connect-src` 只放行 alipay / lingguang 域名，
外部邮件网关在平台内会被拦截，需要在平台侧配置白名单或改用平台邮件能力。

---

## 四、三份产物的关系

| 路径 | 内容 | 用途 |
| --- | --- | --- |
| 仓库根（`index.html` + `assets/`） | 演示版 | GitHub Pages / Docker / Workers |
| `preview/` | 演示版（构建产物） | Docker 与 Workers 的托管目录 |
| `dist/` | 灵光平台版 | 上传灵光闪平台 |
| `src/` | 新增模块源码 | 可读源码，修改后重跑 `node tools/build.mjs` |
| `app-v15/` | 原始导出产物 | 补丁的输入，不直接部署 |

> `dist/` 与 `preview/` 的差别只有两处：`preview/` 额外注入 `mock-platform.js`
> 与 `vendor/sql-wasm.js`（演示用），并且去掉了 CSP `meta`。
> 两者共用同一份 `app.js` / `app.css` / 四个自有样式文件，行为完全一致。
