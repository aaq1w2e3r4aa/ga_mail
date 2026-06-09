# 普通服务器版

这个版本可以在普通 Linux/Windows/macOS 服务器上用 Node.js 直接跑，不依赖 Cloudflare。

## 启动

```sh
cd normal
npm start
```

默认监听：

```text
http://0.0.0.0:8097/
```

可以通过环境变量修改：

```sh
HOST=127.0.0.1 PORT=8097 npm start
```

## 路由

- `/` 和静态文件：来自 `public/`
- `/api/*`：转发移动端接口
- `/portal/*`：转发 OA 门户页面
- `/__proxy/open-file`：附件下载代理
- `/__proxy/clear-session`：清理服务端 Cookie jar
