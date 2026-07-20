import { onRequest as __proxy___path___js_onRequest } from "D:\\Projects\\CUE-Player\\functions\\proxy\\[[path]].js"

export const routes = [
    {
      routePath: "/proxy/:path*",
      mountPath: "/proxy",
      method: "",
      middlewares: [],
      modules: [__proxy___path___js_onRequest],
    },
  ]