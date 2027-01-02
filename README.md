# CUE-Player

CUE 扩展引擎的网页分发点（Cloudflare Pages）。两个页面 + 一组 Pages Functions：

| 路径 | 内容 |
| --- | --- |
| `/` | CUE Player 主页（MDUI，输入作品 ID 自动识别类型并显示作品信息卡片，支持主题切换） |
| `/knpro/` | KN 编辑器（宿主 bundle 固定为 bcmcdn 的 `neko/web/release` 那一套） |
| `/kn/` | KN 播放器 |
| `/k4/<WORK_ID>` | K4 网页播放器（`kitten4-p`，宿主为 `player.codemao.cn/new` 对应的 `kn/build/player_v2` 构建） |
| `/k3/<WORK_ID>` | K3 网页播放器（`kitten-p`，宿主为 `player.codemao.cn/old` 对应的 `kn/build/player_v2` 构建） |
| `/nemo/<WORK_ID>` | Nemo 网页播放器（`bn-p`，静态目录 `nemo/index.html`，`_redirects` 200 重写，宿主为 `nemo.codemao.cn/w` 对应的 `kn-cdn.codemao.cn/no/build` 构建） |
| `/new/client_config.json`、`/old/client_config.json` | 两个播放器按官方路径 `/new|/old/client_config.json` 请求的客户端配置 |
| `/cuel.min.js` | BetterNemo 构建产物 `dist/CUELoader.user.min.js`，APK 以固定 URL 注入 |
| `/proxy-client.js` | 同源代理 + 登录 token 桥客户端（页面与登录弹窗共用） |
| `/kn-proxy/*` | `*.codemao.cn` 反向代理（`functions/kn-proxy/[[path]].js`） |
| `/codemao_login` | 社区登录页的同源映射（`functions/codemao_login.js`） |
| `/p/*`、`/gitee-proxy/*` | 其它通用代理，与本项目主链路无关 |

## 为什么要代理 + 同源登录页

`*.codemao.cn` 的接口按来源做 CORS 白名单，对 `pages.dev` 要么回
`Invalid CORS request`，要么（`api-creation`）带 `Origin` 直接 403；
而登录态本身是 `.codemao.cn` 的 Cookie，跨域 iframe 里永远拿不出来。所以：

1. 页面里所有 `*.codemao.cn` 的 XHR/fetch 由 `proxy-client.js` 改写成
   `/kn-proxy/<host>/<path>` 同源代发（Worker 侧剥 `Origin`/`Referer`，
   并把上游 `Set-Cookie` 改写到该上游的代理前缀下，见 `functions/_lib/proxy.js`）。
2. 登录弹窗的 iframe（`shequ.codemao.cn/codemao_login`）改写成同源
   `/codemao_login`。这条路由**必须保留原始 pathname** —— 社区登录页是 SPA，
   按 `location.pathname` 匹配路由，套上 `/kn-proxy/` 前缀会直接渲染 404。
3. 登录接口响应里的 `auth.token` 由注入到登录页的同一份 `proxy-client.js`
   抓出来，`postMessage` 给父页面并落到 `localStorage["cue-kn-editor-token"]`；
   之后所有 XHR/fetch 自动补 `Authorization`（已有则不覆盖）。
4. 被代理的请求把超时下限抬到 60s（代理比直连慢，宿主 axios 写死 20s 会误杀）。

调试：URL 加 `?proxy=0` 可整体关闭代理（登录态会一起失效）；
`window.__cueKnProxy` 暴露 `rewrite` / `getToken` 等排查入口。

## 宿主版本跟随（knpro）

`knpro/index.html` 不再写死宿主 bundle 的哈希：启动时先加载
`https://tykn.pages.dev/verdata.js`（tykn 那边由 `extract.js` 自动生成），
取版本表里**最高版本**的 `jsBase / jsCrcLibs / jsVendors / jsMain / cssBase / cssMain`，
再按 `creation.bcmcdn.com/neko/web/release/static/{js,css}/<name>.<hash>.*` 拼地址。

| 入口 | 行为 |
| --- | --- |
| `/knpro/` | 跟随 verdata 里的最新版 |
| `/knpro/?ver=1.8.56` | 固定到某个版本（`verdata` 里没有该键则回落兜底） |
| verdata 取不到 / 超时 3s | 用内置兜底 `1.8.44` 的六个哈希 |
| 最新版 `base.js` 加载失败 | 撤掉已注入的 CSS，整组换兜底版本重来一次 |

启动结果会写进 `window.__knproHost = { ver, source: "latest" | "pin" | "fallback" }`，
标题也变成 `KittenN <ver>`，方便在控制台/截图里确认当前跑的是哪一版。

> 注意：页面顶部还有一段宿主自带的「资源加载失败自动重试」脚本，它会把出错的
> `<script>` 节点换掉，本页拿不到该节点的 `onerror`，所以加载都带超时兜底。

## 主页（`/`）

`index.html` 用自托管的 MDUI 2（`vendor/mdui/mdui.css`、`vendor/mdui/mdui.global.js`）实现，
布局参考 tykn 启动器（品牌顶栏 + 双栏面板 + 渐变背景），彩色卡片参考 PUA「热门类别」的柔和纯色风格：

- 输入作品 ID 后自动请求 `api.codemao.cn/creation-tools/v1/works/<id>`（经 `/kn-proxy/*` 同源代理），
  按 `type` / `player_url` 识别平台：`KITTEN3` → `/k3/<ID>`、`KITTEN4` → `/k4/<ID>`、`NEKO`（KittenN）→ `/kn/?type=2&workId=<ID>`、`NEMO`（Nemo）→ `/nemo/<ID>`。
- 识别成功后显示同色调的作品信息卡片（封面、标题、作者、简介、浏览/点赞/收藏），底部为播放按钮；
  未输入、清空或识别失败时不显示卡片，仅在输入框下方提示错误。
- 编辑器图标：Kitten3 / Kitten4 / Nemo 取自社区雪碧图 `cdn-community.codemao.cn/community_frontend/asset/icon_4dba3.svg`
  （Kitten3 位于 `0 0`，Nemo 位于 `-160px 0`，Kitten4 位于 `-200px 0`）；KittenN 使用官方图标
  `creation.codemao.cn/neko/assets/image/icn_logo_KittenN.png`。
- 右上角按钮可切换浅色 / 深色 / 跟随系统（默认跟随系统，存 `localStorage["cue-player-theme"]`）。布局已做移动端适配。

## 两个网页播放器（`/k4/` 与 `/k3/`）

`functions/k4/[[path]].js`、`functions/k3/[[path]].js` 返回对应播放器入口页（模板在
`functions/_lib/player-pages.js`），地址栏保持 `/k4/<WORK_ID>` /
`/k3/<WORK_ID>`，宿主播放器会从 `location.pathname` 末段读出作品 ID。
旧的 `/player/new/*`、`/player/old/*` 通过 `_redirects` 301 兼容到新路径。

- 入口页只做三件事：用 `<meta name="env">` 声明 `kitten4-p` / `kitten-p`；
  先加载 `/proxy-client.js`（宿主接口走 `/kn-proxy/*`）；先加载 `/cuel.min.js`。
- 宿主 CSS / JS 直接引用 `kn-cdn.codemao.cn/kn/build/` 的官方固定构建
  （与 `player.codemao.cn` 页面当前引用一致）；官方换版时更新
  `functions/_lib/player-pages.js` 里的哈希即可。
- 两个播放器的客户端配置分别放在仓库根目录 `new/client_config.json`、
  `old/client_config.json`（宿主按绝对路径 `/new|/old/client_config.json` 请求）。
- `_routes.json` 的 `include` 已包含 `/k3/*`、`/k4/*`，交由 Functions 处理。

## Nemo 播放器（`/nemo/`）

Nemo 播放器是静态入口页 `nemo/index.html`（不占 Pages Functions）：

- `/nemo/<WORK_ID>` 通过 `_redirects` 的 200 重写落到 `/nemo/`（`nemo/index.html`），地址栏 pathname 末段保持作品 ID，
  宿主 `player.bundle` 从 pathname 末段读取作品 ID；因此 `/nemo/*` 不需要进 `_routes.json`。
- 入口页 `<meta name="env" content="bn-p">` 声明 CUE Loader 环境；先同步加载 `/proxy-client.js` 与 `/cuel.min.js`，
  再以 `defer` 引入官方 `kn-cdn.codemao.cn/no/build/` 的 runtime / vendor / player bundle。
  宿主启动时请求的 `/config` 在同源下会 404，播放器按自身逻辑回落到生产配置；接口请求仍由 `/proxy-client.js` 代理。
- 官方 Nemo 换版时更新 `nemo/index.html` 里三个 `.js` 哈希即可（对应 `nemo.codemao.cn/w/<ID>` 页面当前引用）。

## cuel.min.js 的同步（重要）

`cuel.min.js` 不在这里编辑，它是 BetterNemo 的构建产物，必须由源仓库推送：

```bash
# 在 BetterNemo 仓库
npm run sync:player          # 构建 + 拷贝产物 + 写 cuel.version.json 指纹
npm run sync:player:commit   # 同上，并在本仓库自动 git commit（不 push）
npm run check:player         # 只比对，落后则退出码 1
```

本仓库负责守住「来源可验证」：

- `cuel.version.json` 记录 `sha256` / `bytes` / `syncedAt` / `sourceCommit`；
- `node scripts/check-cuel.mjs` 比对文件与清单，不一致即失败
  （CI: `.github/workflows/check-cuel.yml`；也可以设成 Pages 的 build command）；
- `_headers` 把 `/cuel.min.js` 与 `/proxy-client.js` 设为
  `max-age=0, must-revalidate`，避免 APK 用固定 URL 注入时长期吃旧缓存。

## 本地开发

```bash
npx wrangler pages dev . --port 8799 --compatibility-date 2026-08-01
node scripts/test-proxy.mjs     # mock DOM 下的代理 / 登录断言（25 条，离线）
node scripts/check-cuel.mjs     # 产物指纹校验
```

`_routes.json` 只让 Functions 处理 `/kn-proxy/*`、`/codemao_login`、`/p/*`、
`/gitee-proxy/*`、`/k3/*`、`/k4/*`，其余静态资源（含 `/nemo/*`）不走 Functions。它必须放在仓库根目录
（= Pages 的 build 输出目录）；原来放在 `functions/` 下的那份是无效位置，已移除。
