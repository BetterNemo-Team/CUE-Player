/**
 * 网页播放器入口页（K4 / K3）。
 *
 * 宿主资源沿用编程猫官方 player.codemao.cn 当前引用的 kn-cdn 构建，
 * 页面自己只补三件事：
 *   1. <meta name="env"> 显式声明 CUE Loader 环境（kitten4-p / kitten-p）；
 *   2. 先加载 /proxy-client.js，让宿主发往 *.codemao.cn 的接口走 /kn-proxy/*；
 *   3. 先加载 /cuel.min.js，扩展引擎在宿主启动阶段接管作品数据与扩展安装。
 *
 * 页面挂在 cue-p.pages.dev/player/new/<WORK_ID> 或 /player/old/<WORK_ID>，
 * 宿主播放器从 location.pathname 末段读取作品 ID，所以 Function 只返回 HTML，不改写地址栏。
 */

const SHARED_HEAD = `    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width,initial-scale=1,user-scalable=no">
    <meta name="apple-mobile-web-app-capable" content="yes">
    <meta name="full-screen" content="true">
    <meta name="screen-orientation" content="portrait">
    <meta name="x5-fullscreen" content="true">`;

const BOOT_SCRIPT = `    <script>
        window.player_is_wechat = true;
        if (self != top) {
            try { document.domain = "codemao.cn"; } catch (e) {}
        }
    </script>`;

const PROXY_AND_CUEL = `    <!-- 同源代理必须在宿主前加载：把 *.codemao.cn 的 XHR/fetch 改写到 /kn-proxy/* -->
    <script src="/proxy-client.js"></script>
    <!-- 扩展引擎：尽早加载，宿主播放器启动阶段完成扩展安装 -->
    <script src="/cuel.min.js"></script>`;

/** K4 播放器（player.codemao.cn/new/*） */
export const KITTEN4_PLAYER_HTML = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
${SHARED_HEAD}
    <!-- CUE Loader 环境：K4 网页播放器（kitten4-p） -->
    <meta name="env" content="kitten4-p">
    <title>编程猫</title>
${BOOT_SCRIPT}
    <link rel="shortcut icon" href="https://kn-cdn.codemao.cn/kn/build/favicon.png">
    <link href="https://kn-cdn.codemao.cn/kn/build/player_v2__3ffeebbd0c789e8d9422.css" rel="stylesheet">
${PROXY_AND_CUEL}
</head>
<body>
<div id="root" style="height: 100%"></div>
<script type="text/javascript" src="https://kn-cdn.codemao.cn/kn/build/player_v2.2d180c468559fbd29528.js"></script>
<script type="text/javascript" src="https://kn-cdn.codemao.cn/kn/build/runtime.f42f527f119e09010b85.js"></script>
<script type="text/javascript" src="https://kn-cdn.codemao.cn/kn/build/vendors.d00f4bd454a6352e9d71.js"></script>
</body>
</html>
`;

/** K3 播放器（player.codemao.cn/old/*） */
export const KITTEN3_PLAYER_HTML = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
${SHARED_HEAD}
    <!-- CUE Loader 环境：K3 网页播放器（kitten-p） -->
    <meta name="env" content="kitten-p">
    <title>编程猫</title>
${BOOT_SCRIPT}
    <link rel="shortcut icon" href="https://kn-cdn.codemao.cn/kn/build/favicon.png">
    <link href="https://kn-cdn.codemao.cn/kn/build/player_v2__bb78ee8e813bbf393e08.css" rel="stylesheet">
${PROXY_AND_CUEL}
</head>
<body>
<div id="root" style="height: 100%"></div>
<script type="text/javascript" src="https://kn-cdn.codemao.cn/kn/build/vendors.917da4480bc5388695d8.js"></script>
<script type="text/javascript" src="https://kn-cdn.codemao.cn/kn/build/runtime.90821b34566cec092efc.js"></script>
<script type="text/javascript" src="https://kn-cdn.codemao.cn/kn/build/player_v2.137de385dfdca9afbc8d.js"></script>
</body>
</html>
`;

/** 生成 HTML 响应（入口页不随作品 ID 变化，可短缓存） */
export function htmlResponse(html, method = "GET") {
    return new Response(method === "HEAD" ? null : html, {
        status: 200,
        headers: {
            "content-type": "text/html; charset=utf-8",
            "cache-control": "public, max-age=60",
        },
    });
}
