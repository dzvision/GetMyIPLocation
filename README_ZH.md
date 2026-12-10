# GetMyIPLocation - 免 API Key 的自建 IP 工具箱

[English](README.md) | 简体中文

本仓库是基于 [MyIP](https://github.com/jason5ng32/MyIP) 早期版本的自建IP工具箱改造，界面设计参考了 [Sukka](https://ip.skk.moe)，围绕一个目标重构：**IP 检测与 IP 地理定位不需要任何 API Key。**

它保留了原有的一整套工具——IP 卡片、可用性检测、WebRTC 与 DNS 泄露检测、网速与延迟测试、DNS 与 Whois 工具、浏览器指纹等——同时把 IP 数据源换成免 Key 服务，把地理库精简为免 Key 来源，并增加了 Netlify 部署方式。

- 技术栈：Vue 3 + Vite、Node.js + Express、Netlify Functions
- 核心功能**无需环境变量、无需 API Key**
- 许可证：MIT

## 与上游的差异

- **免 Key IP 来源**：默认卡片使用 ip-api、ipwho.is、Cloudflare IPv4/IPv6、IPIP.net 和 Vore.top。当某个来源只能返回 IPv4 时，前端会先通过 HTTPS 回显接口取得访问者的 IPv4 地址。
- **只保留免 Key 地理库**：地理库选项精简为 IP-API.com（默认）和 IP.sb（兜底），旧偏好中指向需要 Key 的来源会自动迁移到 IP-API.com。
- **Netlify 部署**：`netlify.toml` 与 `netlify/functions/api.mjs` 把原有的 serverless 风格处理器适配到单个 Netlify Function，并提供旧接口名兼容、当前域名自动加入白名单、SPA 回退。
- **IP 卡片更健壮**：没有 ASN 时也会显示国家与地区，单个来源失败不会影响其他卡片。
- **品牌重塑为 GetMyIPLocation**：启用全新的地球+定位针图标与站点名称，所有品牌资源重新生成。
- **DNS 泄露检测升级为 8 个来源**：四张卡各自随机选择主源，失败时沿共享 fallback 链自动切换，卡片显示实际响应的来源；来源自带地区信息时直接使用，仅返回 IP 的走 ipwho.is 补查。
- **匿名网络与线路类型徽章**：IPv4 主卡读取 ip-api 的 proxy / hosting / mobile，显示「检测到 / 未检测到」以及「数据中心 / 无线网络」徽章。
- **ASN 档案工具**：基于 RIPEstat 与 RDAP 的免 Key ASN 查询，IP 卡片上另有 ASN 历史。
- **IP 洞察页面**：整页对比任意 IP 的 10 个免 Key 数据源，可从 IP 卡片旁的搜索图标或高级工具进入；后端接口为 `/api/ip-insight`。

## IP 来源

| 卡片 | 来源 | 工作方式 |
| --- | --- | --- |
| ip-api | ip-api.com | 免费版仅支持 HTTP，因此浏览器先用 HTTPS 回显取得 IPv4，再由后端通过 `/api/ipapicom` 查询 ip-api |
| ipwho.is | ipwho.is | 直接 HTTPS + CORS；访问者走 IPv6 时先通过回显取得 IPv4 再查询 |
| Cloudflare IPv4 | `1.0.0.1/cdn-cgi/trace` | 直接获取 |
| IPIP.net | `myip.ipip.net/json` | 国内出口；失败时回退到 Upai |
| Vore.top | `api.vore.top` | 免 Key 国内来源；先取得境内出口 IP 再查询 |
| Cloudflare IPv6 | `[2606:4700:4700::1111]/cdn-cgi/trace` | 直接获取 |

HTTPS IPv4 回显接口按以下顺序尝试：`ipv4.icanhazip.com`、`api.ip.sb/ip`、`ipinfo.io/ip`、`ifconfig.me/ip`。

## 地理库

第 0、1、4 张卡片（ip-api、ipwho.is、Vore.top）自带地理数据，其余卡片使用偏好设置中选择的地理库：

| 地理库 | 接口 | 默认 |
| --- | --- | --- |
| IP-API.com | `/api/ipapicom` | 是 |
| IP.sb | `/api/ipsb` | 兜底 |

## 功能

- 多张 IP 卡片，可单独刷新；IPv4 卡显示匿名网络与线路类型徽章
- 常用服务可用性检测
- WebRTC 泄露检测；DNS 泄露检测支持 8 个免 Key 来源（随机主源、自动 fallback、地区优先用来源自带数据，仅 IP 时走 ipwho.is）
- 广告与跟踪屏蔽检测，完全在浏览器内运行
- 网速测试、全球延迟测试、MTR 测试
- 代理规则测试、DNS 解析器、封锁测试
- ASN 档案查询（RIPEstat + RDAP）与 IP 卡片上的 ASN 历史
- Whois 查询、MAC 地址查询、浏览器指纹
- 网络安全检查清单、独立的 IP 查询小工具，以及整页的 IP 洞察对比
- 暗黑模式、简约模式、PWA、键盘快捷键
- 中英文界面

## 项目结构

```text
api/                          serverless 风格的 API 处理器 (req, res)
backend-server.js             Node.js 与 Docker 部署使用的 Express 服务
frontend/                     Vue 3 + Vite 应用
frontend/utils/getips/        免 Key 的 IP 检测来源
frontend/utils/dnsleaks/      8 个 DNS 泄露检测来源与 fallback 调度器
common/                       公共工具（仅 Node.js）
netlify/functions/api.mjs     Netlify Function 适配器
netlify.toml                  构建、重定向与 SPA 回退配置
```

## 部署

### Netlify（推荐）

1. 在 Netlify 中导入本仓库。
2. 保持自动识别的配置：`netlify.toml` 已定义构建命令（`npm run build`）、发布目录（`dist`）、函数目录（`netlify/functions`）和 Node.js 24。
3. 直接部署。免 Key 的 IP 功能不需要任何环境变量。

Function 会自动把当前域名加入 `ALLOWED_DOMAINS`，因此随机分配的 `*.netlify.app` 域名无需额外配置即可使用。`/api/*` 会重定向到 Function，其余路径回退到 `index.html`。

### Netlify 预览部署（CLI）

如果站点已连接 GitHub，每次 push 或 pull request 都会自动生成 deploy preview。你也可以在命令行把本地构建上传为一次性的**草稿部署**，不影响生产环境：

```bash
# 一次性设置：登录，然后查出要预览的项目的站点 ID
npx netlify-cli login
npx netlify-cli sites:list

# 本地构建，然后作为草稿上传（不加 --prod）
npm run build
npx netlify-cli deploy --site <SITE_ID> --no-build \
  --dir=dist --functions=netlify/functions \
  --message "draft preview from my branch"
```

CLI 会输出一个唯一的草稿地址，形如 `https://<deploy-id>--<site-name>.netlify.app`。打开它即可验证改动，正式线上站点不受影响。

说明：

- `--no-build` 表示直接上传本地 `dist`，不在 Netlify 上重新构建，可避免环境差异。若希望由 Netlify 执行 `netlify.toml` 里的构建命令，去掉该参数。
- `--dir=dist` 和 `--functions=netlify/functions` 对应 `netlify.toml` 中的 `publish` 与 `functions`，两者都必须带上，否则 `/api/*` 接口会返回 404。
- 只有确认要发布时才加 `--prod`：`npx netlify-cli deploy --site <SITE_ID> --no-build --dir=dist --functions=netlify/functions --prod`。对于已连接 GitHub 的站点，通常更推荐直接 push 到部署分支。
- 注意保管凭据：这是公共仓库，切勿把认证 token、账号邮箱或真实站点 ID 提交进去。用 `<SITE_ID>` 作占位符，部署时从 `sites:list` 读取。

更多参数见 `npx netlify-cli deploy --help`。

### Node.js

```bash
npm install
npm run build
npm start
```

前端监听 `18966` 端口，并把 `/api` 代理到 `11966` 端口的后端。需要修改端口或开启可选功能时，复制 `.env.example` 为 `.env`。

### Docker

```bash
docker build -t getmyiplocation .
docker run -d -p 18966:18966 --name getmyiplocation getmyiplocation
```

Dockerfile 会构建前端并在容器内同时启动前后端服务。仓库自带的 `docker-compose.yml` 会直接使用本地 Dockerfile 构建本 fork，无需再改镜像：

```bash
docker compose up -d --build
```

如果你把配置拆到别的 Compose 文件，可以用：

```bash
docker compose -f <file>.yml up -d --build
```

自带的 Compose 默认使用宿主 bridge 网络（`network_mode: bridge`），容器名为 `getmyiplocation`。如果通过 IP 或自定义域名访问，需要设置 `ALLOWED_DOMAINS`（例如 `ALLOWED_DOMAINS=192.168.1.10 docker compose up -d`）；`localhost` 默认放行，其他来源的 `/api/*` 请求会被 referer 检查拒绝。若需要带固定子网的 user-defined bridge 网络，按 `docker-compose.yml` 中注释的 OPTION B 操作：注释掉 `network_mode: bridge`，再取消两处 `networks:` 的注释。

### 各部署方式的接口可用性

| 功能 | Node.js / Docker | Netlify |
| --- | --- | --- |
| IP 卡片、配置、CF Radar | 支持 | 支持 |
| DNS 解析器、Whois、MAC 查询 | 支持 | 支持 |
| 地图图片 | 支持（需 `GOOGLE_MAP_API_KEY`） | 支持（需 `GOOGLE_MAP_API_KEY`） |
| 限流与延迟（`SECURITY_*`） | 支持 | 不支持 |

限流中间件属于 Node.js 服务端，Netlify Function 未包含。

## 环境变量

免 Key 模式下所有变量都是可选的。

| 变量 | 默认值 | 说明 |
| --- | --- | --- |
| `BACKEND_PORT` | `11966` | 后端端口（仅 Node.js/Docker） |
| `FRONTEND_PORT` | `18966` | 前端端口（仅 Node.js/Docker） |
| `ALLOWED_DOMAINS` | 空（Compose 示例为 `127.0.0.1`） | 额外允许访问 API 的域名，逗号分隔；Netlify 会自动加入当前域名。Node.js/Docker 下通过 IP 或自定义域名访问时必须设置 |
| `GOOGLE_MAP_API_KEY` | 空 | 开启位置地图 |
| `SECURITY_RATE_LIMIT` | `0` | 每个 IP 每 20 分钟的请求上限，`0` 表示关闭（仅 Node.js/Docker） |
| `SECURITY_DELAY_AFTER` | `0` | 开始延迟前的请求数，`0` 表示关闭（仅 Node.js/Docker） |
| `SECURITY_BLACKLIST_LOG_FILE_PATH` | `logs/blacklist-ip.log` | 被限流 IP 的日志路径（仅 Node.js/Docker） |
| `VITE_CURL_IPV4_DOMAIN` | 空 | CURL API 示例使用的 IPv4 域名 |
| `VITE_CURL_IPV6_DOMAIN` | 空 | CURL API 示例使用的 IPv6 域名 |
| `VITE_CURL_IPV64_DOMAIN` | 空 | CURL API 示例使用的双栈域名 |
| `VITE_GOOGLE_ANALYTICS_ID` | 空 | Google Analytics ID，构建时生效 |

## API

Node.js 后端与 Netlify Function 都会暴露前端使用的接口，例如 `/api/ipapicom`、`/api/ipsb`、`/api/configs`、`/api/cfradar`、`/api/dnsresolver`、`/api/ip-insight`、`/api/asn-profile`、`/api/asn-history`、`/api/whois`、`/api/macchecker` 和 `/api/map`。

## 已知限制

- 免 Key 公共接口有各自的频率限制与精度差异，某个来源失败只影响它自己的卡片。
- ip-api 免费版只支持 HTTP，请求由后端代理，因此 `/api/ipapicom` 必须可达。
- IPIP.net 与 Vore.top 是国内来源：使用分流代理时，它们反映的是境内出口地址，而不是代理出口。
- Netlify Function 在 8.5 秒后返回 504，冷启动时个别查询可能更慢。
- Netlify Function 没有实现限流。

## 致谢与许可

原始 MyIP 项目、代码与设计归 [jason5ng32](https://github.com/jason5ng32/MyIP) 所有，以 MIT 许可证发布，Copyright (c) 2024 Jason Ng。原始作品的全部 credit 属于上游作者。

界面设计也参考了 [Sukka](https://ip.skk.moe) 的 IP 查询页。

本仓库始于 2024-04-11，是上游 main 分支 `fc53b936` 的快照——这是当天的主干最新提交，约 5 天后上游才发布第一个 release tag `v3.6`（当时 `package.json` 版本仍为 `3.0.0`）。

本 fork 的改动——免 Key 数据源、地理库精简、Netlify Function 适配、8 源 DNS 泄露检测、匿名网络徽章、ASN 档案工具、IP 洞察页面、GetMyIPLocation 品牌重塑及后续重构——主要由 AI 辅助完成，可参见提交历史。

本 fork 以 MIT 许可证发布，详见 [LICENSE](LICENSE)。
