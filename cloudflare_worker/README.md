# 政邮助手 Cloudflare Worker 版

这个版本使用 Cloudflare Worker 承担动态代理能力，并用 Worker Static Assets 托管 `public/` 里的 Material 风格前端。

## 本地预览

Wrangler 4 需要 Node.js 22 或更高版本。

```sh
cd cloudflare_worker
npm install
npx wrangler dev
```

## 部署

```sh
cd cloudflare_worker
npx wrangler deploy
```

## 路由

- `/` 和静态文件：来自 `public/`
- `/api/*`：转发移动端接口
- `/portal/*`：转发 OA 门户页面
- `/__proxy/open-file`：附件下载代理
- `/__proxy/clear-session`：清理本地代理会话
