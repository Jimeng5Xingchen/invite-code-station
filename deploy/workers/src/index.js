/**
 * 邀请码分享站 · Cloudflare Workers 入口
 * ---------------------------------------------------------------------------
 * 站点本体是纯静态单页应用（HTML + CSS + ESM + sql.js wasm），
 * 由 Workers Static Assets 托管；这里只做三件事：
 *   1. 健康检查 /healthz
 *   2. 统一安全响应头
 *   3. 静态资源长缓存、HTML 不缓存
 *
 * SPA 回退不在这里实现，而是由 wrangler.toml 里的
 *   not_found_handling = "single-page-application"
 * 统一处理，避免每个路由都要自己判断。
 */

/** 统一附加的安全响应头 */
const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'X-Frame-Options': 'SAMEORIGIN',
};

/** 可长缓存的静态资源（文件名带 hash，变更即失效） */
const ASSET_RE = /\.(?:js|mjs|css|wasm|woff2?|ttf|png|jpe?g|gif|svg|ico|webp)$/i;

export default {
  /**
   * @param {Request} request
   * @param {{ ASSETS: { fetch: (req: Request) => Promise<Response> } }} env
   * @param {ExecutionContext} ctx
   */
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    // 健康检查
    if (url.pathname === '/healthz') {
      return new Response('ok', {
        status: 200,
        headers: {
          'content-type': 'text/plain; charset=utf-8',
          'cache-control': 'no-store',
          ...SECURITY_HEADERS,
        },
      });
    }

    // 其余请求全部交给静态资源绑定
    const upstream = await env.ASSETS.fetch(request);
    const headers = new Headers(upstream.headers);
    for (const [k, v] of Object.entries(SECURITY_HEADERS)) headers.set(k, v);

    if (ASSET_RE.test(url.pathname)) {
      headers.set('cache-control', 'public, max-age=604800');
    } else if (upstream.status === 200) {
      headers.set('cache-control', 'no-cache');
    }

    return new Response(upstream.body, {
      status: upstream.status,
      statusText: upstream.statusText,
      headers,
    });
  },
};
