/**
 * 登录弹窗页的同源映射：/codemao_login?...  →  https://shequ.codemao.cn/codemao_login?...
 *
 * 为什么不复用 /kn-proxy/shequ.codemao.cn/codemao_login：
 *   登录页是社区 SPA，按 location.pathname 做路由匹配。挂在
 *   /kn-proxy/shequ.codemao.cn/codemao_login 下时 pathname 变成一长串前缀，
 *   SPA 直接渲染成「404 页面找不到」。所以这条路由必须**保留原始路径**，
 *   主机部分从地址里省掉，由本文件写死上游。
 *
 * 为什么只指生产 shequ：dev-shequ / test-shequ 从公网不可达，指过去只会 502。
 * 页面 URL 上的 env 参数原样透传。
 *
 * HTML 响应会被 functions/_lib/proxy.js 注入 /proxy-client.js：
 * 登录页是同源 iframe，父页面的补丁作用不到它，必须让它自己改写请求、
 * 并把登录响应里的 auth.token postMessage 给父页面。
 */

import { LOGIN_HOST, json, proxyTo } from "./_lib/proxy.js";

export async function onRequest(context) {
    const request = context.request;
    const url = new URL(request.url);

    if (request.method !== "GET" && request.method !== "HEAD") {
        return json(405, { error: "method not allowed", path: "/codemao_login" });
    }

    if (url.pathname !== "/codemao_login") {
        return json(404, { error: "not a login route", path: url.pathname });
    }

    return proxyTo(request, LOGIN_HOST, "/codemao_login", url.search);
}
