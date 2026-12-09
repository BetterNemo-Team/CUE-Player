/**
 * /kn-proxy/<上游主机名>/<原始路径>?<原始查询>  →  https://<上游主机名>/<原始路径>?<原始查询>
 *
 * 例：/kn-proxy/api.codemao.cn/tiger/v3/web/accounts/profile
 *     →  https://api.codemao.cn/tiger/v3/web/accounts/profile
 *
 * 客户端改写见根目录 proxy-client.js，内核与共同约定见 functions/_lib/proxy.js。
 */

import { PREFIX, isCodemaoHost, json, proxyTo } from "../_lib/proxy.js";

export async function onRequest(context) {
    const request = context.request;
    const url = new URL(request.url);

    if (url.pathname.slice(0, PREFIX.length) !== PREFIX) return json(404, { error: "not a proxy route" });

    const rest = url.pathname.slice(PREFIX.length);

    // 部署自检：GET /kn-proxy/__health
    if (rest === "__health") {
        return json(200, { ok: true, scope: "*.codemao.cn", prefix: PREFIX });
    }

    const slash = rest.indexOf("/");
    const host = (slash === -1 ? rest : rest.slice(0, slash)).toLowerCase();
    const path = slash === -1 ? "/" : rest.slice(slash);

    if (!isCodemaoHost(host)) return json(403, { error: "host not allowed", host: host });

    if (request.method === "OPTIONS") {
        return new Response(null, {
            status: 204,
            headers: {
                "access-control-allow-origin": "*",
                "access-control-allow-methods": "GET,POST,PUT,PATCH,DELETE,HEAD,OPTIONS",
                "access-control-allow-headers": "*",
                "access-control-max-age": "86400",
            },
        });
    }

    // 旧版 knpro 的改写会给 URL 追加 __proxy_url__=true 标记（上游不认），
    // 这里剥掉，避免同一个接口出现两份缓存键。
    const search = url.search.replace(/([?&])__proxy_url__=true(&|$)/, function (_m, lead, tail) {
        return tail ? lead : "";
    });

    return proxyTo(request, host, path, search);
}
