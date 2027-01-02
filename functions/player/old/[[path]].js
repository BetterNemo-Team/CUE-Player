/**
 * /player/old/<WORK_ID> → K3 网页播放器入口页。
 *
 * 地址栏保持 /player/old/<WORK_ID>，宿主播放器从 pathname 末段读取作品 ID。
 */

import { KITTEN3_PLAYER_HTML, htmlResponse } from "../../_lib/player-pages.js";

export async function onRequest(context) {
    const method = context.request.method;
    if (method !== "GET" && method !== "HEAD") {
        return new Response("Method Not Allowed", { status: 405, headers: { allow: "GET, HEAD" } });
    }
    return htmlResponse(KITTEN3_PLAYER_HTML, method);
}
