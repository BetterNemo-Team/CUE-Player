# Cloudflare Pages Functions - CORS 代理

本项目使用 Cloudflare Pages Functions 作为 CORS 代理，解决复刻版本在本地开发时的跨域问题。

## 代理端点

### 1. Codemao API 代理
- **路径**: `/api/codemao/*`
- **目标**: `https://api.codemao.cn/*`
- **用途**: 代理所有 api.codemao.cn 的请求

### 2. Creation API 代理
- **路径**: `/api/creation/*`
- **目标**: `https://api-creation.codemao.cn/*`
- **用途**: 代理所有 api-creation.codemao.cn 的请求

### 3. 通用代理
- **路径**: `/api/proxy/*`
- **目标**: `https://*` (完整域名在路径中)
- **用途**: 代理任意域名的请求

## 使用方式

### 部署到 Cloudflare Pages

1. 将本项目推送到 GitHub
2. 在 Cloudflare Pages 中创建新项目，连接到该仓库
3. 配置构建设置：
   - 构建命令: （留空，因为这是纯静态文件）
   - 输出目录: `kn`

### 本地开发测试

使用 Wrangler CLI 进行本地开发：

```bash
# 安装 wrangler
npm install -g wrangler

# 登录 Cloudflare 账号
wrangler login

# 启动本地开发服务器
wrangler pages dev kn --port 8788
```

## 注意事项

- 代理会自动添加 `Access-Control-Allow-Origin: *` 响应头
- 预检请求 (OPTIONS) 会返回 204 状态码
- 请求头中的 Origin 会被修改为 `https://kn.codemao.cn` 以避免被 API 拒绝
