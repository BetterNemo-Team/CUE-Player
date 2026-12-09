import fs from "node:fs";
import vm from "node:vm";

const code = fs.readFileSync(new URL("../proxy-client.js", import.meta.url), "utf8");

let pass = 0,
    fail = 0;
const check = (name, cond, extra) => {
    if (cond) {
        pass++;
        console.log("ok   " + name);
    } else {
        fail++;
        console.log("FAIL " + name + (extra !== undefined ? "  -> " + JSON.stringify(extra) : ""));
    }
};

/* ----------------------------- 假 DOM ----------------------------- */
function FakeXHR() {
    this.listeners = {};
    this.headers = {};
}
FakeXHR.prototype.open = function (m, u) {
    this.method = m;
    this.nativeUrl = u;
};
FakeXHR.prototype.send = function () {
    this.sent = true;
};
FakeXHR.prototype.setRequestHeader = function (k, v) {
    this.headers[k] = v;
};
FakeXHR.prototype.addEventListener = function (t, fn) {
    (this.listeners[t] = this.listeners[t] || []).push(fn);
};
Object.defineProperty(FakeXHR.prototype, "timeout", {
    configurable: true,
    get() {
        return this._t || 0;
    },
    set(v) {
        this._t = v;
    },
});

const setAttrCalls = [];
const posted = [];
const store = {};

const context = {
    console: { info() {}, warn() {}, log() {} },
    URL,
    URLSearchParams,
    Headers,
    Request,
    setTimeout,
    localStorage: {
        getItem: (k) => (k in store ? store[k] : null),
        setItem: (k, v) => {
            store[k] = v;
        },
    },
    document: { documentElement: {} },
};
context.window = context;
context.self = context;
context.parent = { postMessage: (msg) => posted.push(msg) };
context.location = {
    href: "https://cue-p.pages.dev/knpro/",
    origin: "https://cue-p.pages.dev",
    pathname: "/knpro/",
    search: "",
};
context.fetch = () => Promise.resolve({});
context.XMLHttpRequest = FakeXHR;
Function.prototype; // noop
context.Element = function () {};
context.Element.prototype.setAttribute = function (name, value) {
    setAttrCalls.push([name, value]);
};
context.HTMLIFrameElement = function () {};
context.MutationObserver = class {
    constructor() {}
    observe() {}
};
context.addEventListener = function () {};

vm.createContext(context);
vm.runInContext(code, context, { filename: "proxy-client.js" });

check("暴露调试对象", !!context.window.__cueKnProxy);
check("PREFIX 是 /kn-proxy/", context.window.__cueKnProxy.prefix === "/kn-proxy/");
check("tokenKey 已设置", typeof context.window.__cueKnProxy.tokenKey === "string");

const api = context.window.__cueKnProxy;

/* ----------------------------- 改写 ----------------------------- */
check(
    "改写 API 域名",
    api.rewrite("https://api.codemao.cn/tiger/v3/web/accounts/profile") ===
        "/kn-proxy/api.codemao.cn/tiger/v3/web/accounts/profile",
    api.rewrite("https://api.codemao.cn/tiger/v3/web/accounts/profile"),
);
check(
    "保留查询串",
    api.rewrite("https://api-creation.codemao.cn/a/b?x=1&y=2") === "/kn-proxy/api-creation.codemao.cn/a/b?x=1&y=2",
    api.rewrite("https://api-creation.codemao.cn/a/b?x=1&y=2"),
);
check("跳过 CDN", api.rewrite("https://creation.bcmcdn.com/neko/x.js") === null);
check("跳过 kn-cdn", api.rewrite("https://kn-cdn.codemao.cn/x.png") === null);
check("跳过同源", api.rewrite("https://cue-p.pages.dev/knpro/index.html") === null);
check("跳过已代理", api.rewrite("/kn-proxy/api.codemao.cn/x") === null);
check("跳过非 http(s)", api.rewrite("wss://socketcv.codemao.cn/x") === null);
check("协议相对地址", api.rewrite("//api.codemao.cn/x") === "/kn-proxy/api.codemao.cn/x");
check("非 codemao 域名不动", api.rewrite("https://example.com/x") === null);

/* ----------------------------- 登录 iframe ----------------------------- */
check(
    "登录 iframe 换成同源路由",
    api.rewriteIframeSrc("https://shequ.codemao.cn/codemao_login?env=production&disableThirdParty=false") ===
        "/codemao_login?env=production&disableThirdParty=false",
    api.rewriteIframeSrc("https://shequ.codemao.cn/codemao_login?env=production"),
);
check("非登录 iframe 不动", api.rewriteIframeSrc("https://shequ.codemao.cn/work/123") === null);

const iframe = Object.create(context.Element.prototype);
iframe.tagName = "IFRAME";
iframe.setAttribute("src", "https://shequ.codemao.cn/codemao_login?env=production");
check(
    "setAttribute 路径改写",
    setAttrCalls.length > 0 && setAttrCalls[setAttrCalls.length - 1][1] === "/codemao_login?env=production",
    setAttrCalls,
);

/* ----------------------------- XHR 代理 + token ----------------------------- */
const xhr = new FakeXHR();
xhr.open("GET", "https://api.codemao.cn/tiger/v3/web/accounts/profile");
check("XHR 已被改写", xhr.nativeUrl === "/kn-proxy/api.codemao.cn/tiger/v3/web/accounts/profile", xhr.nativeUrl);
xhr.timeout = 20000;
check("被代理请求超时抬到 60s", xhr.timeout === 60000, xhr.timeout);

const plain = new FakeXHR();
plain.open("GET", "https://example.com/x");
plain.timeout = 20000;
check("未代理请求超时不动", plain.timeout === 20000, plain.timeout);

// 登录响应 → 抓 token → 广播给父页
const login = new FakeXHR();
login.open("POST", "https://api.codemao.cn/tiger/v3/web/accounts/login");
login.send("{}");
login.responseText = JSON.stringify({ data: { auth: { token: "tok-abc-123" } } });
login.listeners.load.forEach((fn) => fn.call(login));
check("token 已落 localStorage", store["cue-kn-editor-token"] === "tok-abc-123", store);
check(
    "token 已广播给父页",
    posted.length === 1 && posted[0].token === "tok-abc-123" && posted[0].type === "token",
    posted,
);

// 后续请求自动补 Authorization
const next = new FakeXHR();
next.open("GET", "https://api.codemao.cn/tiger/v3/web/accounts/profile");
next.send();
check("后续 XHR 自动带 Authorization", next.headers.Authorization === "tok-abc-123", next.headers);

// 自己带了就不覆盖
const explicit = new FakeXHR();
explicit.open("GET", "https://api.codemao.cn/x");
explicit.setRequestHeader("Authorization", "other");
explicit.send();
check("已有 Authorization 不覆盖", explicit.headers.Authorization === "other", explicit.headers);

/* ----------------------------- fetch ----------------------------- */
let fetched = null;
context.fetch = function (target, init) {
    fetched = { target, init };
    return Promise.resolve({ ok: true });
};
// 重新加载一份，让 fetch 补丁落在新的实现上
vm.runInContext(code.replace("if (window.__cueProxyLoaded) return;", ""), context, { filename: "proxy-client(fetch).js" });

await context.window.fetch("https://api.codemao.cn/tiger/v3/web/accounts/profile");
check(
    "fetch 被改写",
    fetched && (fetched.target === "/kn-proxy/api.codemao.cn/tiger/v3/web/accounts/profile" || (fetched.target instanceof Request)),
    fetched && String(fetched.target),
);
check(
    "fetch 自动带 Authorization",
    fetched && new Headers(fetched.init && fetched.init.headers).get("authorization") === "tok-abc-123",
    fetched && fetched.init && String(fetched.init.headers),
);

/* ----------------------------- 关闭开关 ----------------------------- */
const offCtx = {
    console: { info() {}, warn() {} },
    URL,
    URLSearchParams,
    Headers,
    Request,
    document: { documentElement: {} },
    localStorage: { getItem: () => null, setItem() {} },
};
offCtx.window = offCtx;
offCtx.self = offCtx;
offCtx.parent = offCtx;
offCtx.location = { href: "https://cue-p.pages.dev/knpro/?proxy=0", origin: "https://cue-p.pages.dev", pathname: "/knpro/", search: "?proxy=0" };
offCtx.fetch = () => Promise.resolve({});
offCtx.XMLHttpRequest = FakeXHR;
offCtx.Element = function () {};
offCtx.Element.prototype.setAttribute = function () {};
offCtx.HTMLIFrameElement = function () {};
offCtx.MutationObserver = class { observe() {} };
offCtx.addEventListener = function () {};
vm.createContext(offCtx);
vm.runInContext(code, offCtx, { filename: "proxy-client(off).js" });
check("?proxy=0 时不启用", offCtx.window.__cueKnProxy === undefined, offCtx.window.__cueKnProxy && "enabled");

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
