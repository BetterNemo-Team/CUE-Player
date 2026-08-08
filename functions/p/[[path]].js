export async function onRequest(context) {
  const { request, params } = context;
  const url = new URL(request.url);
  const path = url.pathname;
  console.log('proxy', path);

  // Determine target based on path prefix
  let targetUrl;
  let targetPath;
  if (path.startsWith("/p/")) {
    targetPath = path.slice(3);
    targetUrl = "https://" + targetPath + url.search;
  } else {
    return new Response(JSON.stringify({ error: "Invalid proxy path" }), {
      status: 404,
      headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" },
    });
  }

  // 复制原始请求头
  const headers = new Headers(request.headers);

  // ---- 新增：处理 X-Modified- 前缀的头部 ----
  const modifiedHeaders = [];
  for (const [key, value] of headers.entries()) {
    if (key.toLowerCase().startsWith('x-modified-')) {
      modifiedHeaders.push({ key, value });
    }
  }

  for (const { key, value } of modifiedHeaders) {
    // 去除 "X-Modified-" 前缀，得到目标头名
    // 注意：key 可能是 "X-Modified-Authorization" 或 "x-modified-cookie"，直接截取即可
    const targetHeader = key.substring('X-Modified-'.length);
    // 设置到 headers 中（会覆盖已有的同名头）
    headers.set(targetHeader, value);
    // 删除原始的 X-Modified- 头，不发送给目标服务器
    headers.delete(key);
  }
  // ----------------------------------------

  const newRequest = new Request(targetUrl, {
    method: request.method,
    headers: headers,
    body: request.method !== "GET" && request.method !== "HEAD" ? request.body : undefined,
    redirect: "follow",
  });

  try {
    const response = await fetch(newRequest);
    const newResponse = new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers: response.headers,
    });
    newResponse.headers.set("Access-Control-Allow-Origin", "*");
    newResponse.headers.set("Access-Control-Allow-Methods", "GET,POST,PUT,DELETE,OPTIONS,PATCH");
    newResponse.headers.set("Access-Control-Allow-Headers", "*");
    newResponse.headers.set("Access-Control-Max-Age", "86400");
    return newResponse;
  } catch (error) {
    console.error("Proxy error:", error);
    return new Response(JSON.stringify({ error: "Proxy error", message: String(error) }), {
      status: 502,
      headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" },
    });
  }
}
