# 免费 AI 分析后端

这个 Worker 为熄炎提供 `POST /analyze`。默认使用 Cloudflare Workers AI 的 `@cf/google/gemma-4-26b-a4b-it`，支持文字和照片。手机直接请求 Worker 并接收结果，不需要电脑开机或等待 GitHub 队列。

这是个人使用版本：前端保存你自己设置的访问密钥。不要把 Cloudflare 管理 API token 放进 App、GitHub、截图或聊天。多人公开使用前，应增加独立用户认证和用户配额。

## 费用和数据

- 在 Cloudflare **Workers Free** 计划部署。当前 Workers AI 每天有 10,000 neurons 免费额度，00:00 UTC 重置；免费计划用完返回错误，不会由这段代码自动升级付费。
- 本项目不调用升级、充值、付费模型选择或自动重试接口。不要为了接入而升级 Workers Paid。日常使用、连接测试及本地开发中的真实 AI 请求都会消耗免费额度。
- 标准无状态推理按 Cloudflare 数据政策处理，不用输入输出训练模型。本后端不存储日志内容、照片、答案或密钥，关闭 Worker observability，也不启用 AI Gateway、批处理或内容缓存。服务仍可能处理运营元数据及法律、安全例外。
- 适用于个人生活方式记录和观察；不用于诊断、处方或医疗机构病历处理。模型对照片的判断需要实际验证，不能当成临床测量。

官方资料：[模型](https://developers.cloudflare.com/workers-ai/models/gemma-4-26b-a4b-it/)、[免费额度](https://developers.cloudflare.com/workers-ai/platform/pricing/)、[数据政策](https://developers.cloudflare.com/workers-ai/platform/data-usage/)、[使用条款](https://www.cloudflare.com/terms/)。额度及模型可用性可能调整，部署时核对控制台。

## 用 Cloudflare 控制台部署

1. 登录 [Cloudflare Dashboard](https://dash.cloudflare.com/)，进入 Workers & Pages，使用现有的 `xiyan` Worker，保持 Workers Free。新账号也可创建同名 Worker。
2. 打开 Worker 代码编辑器，将本目录的 **worker.mjs 全部内容**粘贴为入口模块，保存并部署。初次部署尚未配置密钥，会拒绝分析请求。
3. 在 Worker 的 Bindings 中添加 **Workers AI** binding，变量名必须为 `AI`。这里用账户内绑定，不需要创建或粘贴 Cloudflare 管理 token。
4. 在 Settings → Variables and Secrets 中添加 **Secret**：名称为 `XIYAN_ACCESS_KEY`，值是你自己生成的至少 32 位随机密钥。不要把值发给助手或写入仓库。下方命令会将 32 字节随机密钥复制到剪贴板，不打印到终端：

   ```powershell
   node -e "process.stdout.write(require('node:crypto').randomBytes(32).toString('base64url'))" | Set-Clipboard
   ```

5. 可选添加普通变量 `AI_MODEL`，值为 `@cf/google/gemma-4-26b-a4b-it`。不填也使用同一默认模型。
6. 在 Worker 日志／Observability 设置中关闭日志和 tracing。确认没有添加 AI Gateway 内容日志或缓存，重新部署使设置生效。
7. 复制 Worker 地址，例如 `https://xiyan.your-subdomain.workers.dev`。在 App 的 Cloudflare AI 设置填入这个地址和步骤 4 的访问密钥，再用无个人信息的连接测试验证。

如果通过 GitHub 构建部署，生产分支选 `main`，根目录保持 `/`，部署命令用 `npx wrangler deploy`。根目录的 `wrangler.jsonc` 会部署这里的 `worker.mjs`。已设置 `--config tools/ai-api/wrangler.jsonc --name xiyan` 的构建命令也可使用。

默认允许 App 所在的 `https://shixuanzhang01.github.io`，不包含路径 `/xiyan/`。如需本地预览，额外添加普通变量 `ALLOWED_ORIGINS`，例如 `http://localhost:8080`；多个来源以逗号分隔。必须包含准确协议、域名和端口，不能填写 `*`。默认不允许 localhost。

## 用 CLI 部署

安装 Node.js 后，在仓库根目录执行。Wrangler 登录会打开 Cloudflare 授权页面，不需要把管理 token 发到聊天。

```powershell
Set-Location tools/ai-api
npx wrangler@4 login
npx wrangler@4 deploy
npx wrangler@4 secret put XIYAN_ACCESS_KEY
```

最后一条命令会交互式要求输入 Secret。使用上方随机密钥生成方法，然后粘贴；不要把 Secret 写进命令参数、`wrangler.jsonc` 或 `.env` 并提交。确认所选账户使用 Workers Free。首次部署到设置 Secret 之间，端点只会返回未配置错误，不接受未授权分析。

`wrangler.jsonc` 已设置 `AI` binding、默认模型和 `observability.enabled: false`。以后重新部署不会把 Secret 写进源码。更换服务商需修改模型调用适配器；同一 Workers AI 内更换模型只修改管理员的 `AI_MODEL`。先核实新模型是否适用 Free，代码不会根据客户端参数切换模型。

## 请求和返回

请求地址为 Worker 地址加 `/analyze`。访问密钥是你自己设置的 `XIYAN_ACCESS_KEY`，**不是** Cloudflare API token。

```http
POST /analyze
Authorization: Bearer <你的个人访问密钥>
Content-Type: application/json
```

```json
{
  "prompt": "Use the supplied evidence only. Return JSON: {\"ok\":true}",
  "images": []
}
```

成功返回：

```json
{"answer":{"ok":true},"model":"@cf/google/gemma-4-26b-a4b-it"}
```

失败返回安全错误，不回显请求、照片、密钥或上游原文：

```json
{"error":{"code":"ai_busy","message":"The AI is busy. Wait a little and try again.","retry_after":30}}
```

限制：JSON 请求最多 12 MiB；prompt 最多 48,000 字符；最多三张 JPEG、PNG 或 WebP base64 data URL，图片解码后合计最多 8 MiB。公网图片地址、其他文件类型和客户端 `model` 参数会被拒绝。

这些是输入拒绝上限，不代表已验证大图在免费环境中能稳定处理。Workers Free 的单次 CPU 预算只有 10 ms，大量 JSON 和图片字符串可能触发平台资源限制；App 应先压缩用于分析的副本，原照片仍保留在本机。部署后用实际压缩照片检查 CPU 和失败情况，不要靠提高付费计划掩盖问题。[平台限制](https://developers.cloudflare.com/workers/platform/limits/)

后端 52 秒返回超时；不自动重试超时、配额或容量错误。绑定不保证取消已经在执行的推理，超时后服务端可能短暂继续完成原请求，所以不要连续点击重试。仅当模型明确表示不支持 JSON 格式参数时，在同一时限内去掉格式参数再尝试一次；答案仍须是合法 JSON 对象。

常见错误：

| code | 处理方式 |
| --- | --- |
| `unauthorized` | 检查 App 中的个人访问密钥，必要时在 Worker 中轮换 Secret。 |
| `origin_not_allowed` | 检查实际网页来源；只添加自己控制的准确来源。 |
| `quota_exhausted` | 免费日额度用完，等 00:00 UTC 重置；保持 Free，不会自动付费。 |
| `rate_limited` / `ai_busy` | 等待 `retry_after` 指定的秒数，再手动重试。 |
| `timeout` | 本次等待已结束，稍后重试；不是成功分析。 |
| `model_unavailable` / `not_configured` | 检查 AI binding、Secret、AI_MODEL 与免费模型可用性。 |
| `invalid_answer` | 模型没有返回可用 JSON；检查提示词或稍后重试。 |

## 本地验证

在仓库根目录运行：

```powershell
node --test tools/ai-api/worker.test.mjs
```

这些测试使用假 AI binding，不连接 Cloudflare、不消耗额度、不发送健康记录。它们覆盖认证、CORS、请求和照片限制、模型调用、JSON 回退、失败信息脱敏与超时。真实模型效果和照片支持还需要部署后用无个人信息样例验证；没有真实请求的验证结果不能当作模型质量评测。
