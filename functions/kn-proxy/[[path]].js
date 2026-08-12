export async function onRequest(context) {
  const { request, params } = context;
  const url = new URL(request.url);
  const path = url.pathname;
  console.log('proxy', path);

  // Determine target based on path prefix
  let targetUrl;
  let targetPath;

  // if (path === "/kn-proxy/api.codemao.cn/tiger/v3/web/accounts/profile") {
  //   console.log('处理为未登录');
  //   return new Response(JSON.stringify({
  //     "catastrophe": "Full authentication is required to access this resource",
  //     "error_category": "E",
  //     "error_code": "E_0",
  //     "error_message": "用户未登录",
  //     "error_number": 0,
  //     "log_uuid": "00000000-0000-0000-0000-000000000000"
  //   }), {
  //     status: 401,
  //     headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" },
  //   });
  // }
  // if (path === "/kn-proxy/api-creation.codemao.cn/common/users/detail") {
  //   console.log('处理为未登录');
  //   return new Response(JSON.stringify({
  //     "error_code": "40201001",
  //     "error_message": "请先登录账号",
  //     "log_uuid": "537cc8e6-9439-4679-8aa0-a315d5306100",
  //     "domain": []
  //   }), {
  //     status: 401,
  //     headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" },
  //   });
  // }
  if (path.startsWith("/kn-proxy/")) {
    targetPath = path.slice(10); // Remove /proxy/
    // For /kn-proxy/domain.com/path -> https://domain.com/path
    targetUrl = "https://" + targetPath + url.search;
  } else {
    return new Response(JSON.stringify({ error: "Invalid proxy path" }), {
      status: 404,
      headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" },
    });
  }

  const headers = new Headers(request.headers);
  headers.set("Origin", "https://kn.codemao.cn");
  headers.set("Referer", "https://kn.codemao.cn/");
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
