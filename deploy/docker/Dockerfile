# 邀请码分享站 · 静态站点镜像
# ---------------------------------------------------------------------------
# 构建阶段：编译新增模块 + 给压缩产物打补丁（产出 preview/ 与 dist/）
# 运行阶段：nginx 托管静态资源，单页应用回退到 index.html
# ---------------------------------------------------------------------------

FROM node:20-alpine AS builder
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

COPY . .
RUN node tools/build.mjs

FROM nginx:1.27-alpine

COPY --from=builder /app/preview/ /usr/share/nginx/html/
COPY deploy/docker/nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s \
  CMD wget -qO- http://127.0.0.1/ >/dev/null || exit 1

CMD ["nginx", "-g", "daemon off;"]

