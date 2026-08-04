export async function onRequest(context) {
  const { request, params } = context;
  const url = new URL(request.url);
  const path = url.pathname;
  console.log('proxy', path);

  // Determine target based on path prefix
  let targetUrl;
  let targetPath;
if (path.startsWith("/gitee-proxy/")) {
    targetPath = path.slice(13); // Remove /proxy/
    // For /proxy/domain.com/path -> https://domain.com/path
    targetUrl = "https://" + targetPath + url.search;
  } else {
    return new Response(JSON.stringify({ error: "Invalid proxy path" }), {
      status: 404,
      headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" },
    });
  }

  const headers = new Headers(request.headers);
  headers.set("Origin", "https://gitee.com");
  headers.set("Referer", "https://gitee.com/");
  headers.delete("host");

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
