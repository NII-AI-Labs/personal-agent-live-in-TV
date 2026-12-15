# Personal Agent 只读工具 SDK

这个目录可以单独复制和运行。示例把温度换算工具接入「资源管理 → MCP」，只需 Node.js 22.16 或更高版本。SDK 与示例不需要下载 npm 依赖、登录账号或配置模型。

## 用 25°C 测试接入

在**运行工作台的设备上**打开本目录，使用普通用户执行以下命令。

```sh
node --test
node examples/server.mjs
```

如果盒子安装了工作台且没有全局 Node.js，可以将命令中的 `node` 换成 `/opt/rk-personal-agent/current/node`。示例进程需要保持运行，可按 Ctrl+C 停止。

1. 在「资源管理 → MCP → 添加资源」填写名称「温度换算」，地址填 `http://127.0.0.1:8791/mcp`。这里的地址指向工作台所在设备，即使用户用手机访问工作台也一样。
2. 点击「添加并启用」和「测试调用」。工具列表应包含 `convert_temperature`。此步骤只检查工具发现。
3. 若已接入支持工具调用的模型，点击「选用」，在全能助理的新任务中发送「请用温度换算工具把 25 摄氏度换算成华氏度」。预期为 77°F。工具输入示例如下。

```json
{"name":"convert_temperature","arguments":{"value":25,"from":"C"}}
```

没有模型时可用 `node --test` 离线验证发现、调用、错误处理和输入校验。

## 编写工具

参考 [温度换算](examples/temperature.mjs) 和 [启动脚本](examples/server.mjs)。在本目录下创建一个 `.mjs` 文件即可注册自己的工具。

```js
import { startReadOnlyMcp } from './index.mjs'

const server = await startReadOnlyMcp([{
  name: 'count_code_points',
  description: '按 Unicode 码点统计文本长度，包括空格。',
  input: { text: { type: 'string' } },
  run({ text }) {
    return { count: [...text].length }
  },
}], { port: 8792 })

console.log(server.url)
```

- `name` 和参数名以英文字母开头，可含字母、数字、下划线和短横线，最长 64 个字符。每个工具的名称必须唯一。
- `input` 中所有参数均为必填项，支持 `string`、`boolean`、`number`、`integer`，可加 `description` 和 `enum`。无参数工具可省略 `input`。
- `run(args, signal)` 可同步返回文本或 JSON 可序列化的值，也可返回 Promise。异步操作应响应取消信号。客户端断开或调用超过 20 秒会触发取消，无法强制中断同步计算。
- `await server.close()` 关闭服务。自动化测试可传 `{ port: 0 }` 分配临时端口。

### 运行边界

SDK 实现工作台所需的 MCP 2025-03-26 无状态 Streamable HTTP 子集，使用 `POST /mcp` 和 JSON 响应，支持初始化、通知确认、ping、工具发现和调用。请求体最多 65,536 字节，响应体最多 480,000 字节。无需 SSE 或会话存储。

服务只监听 `127.0.0.1`，校验 Host，拒绝带 Origin 的浏览器请求。设备本地的其他进程仍能访问此服务，请勿对外转发端口。工具使用进程本身的权限运行，SDK 将全部已注册工具声明为只读，不会自动隔离文件或网络访问。仅注册经过检查、没有写入副作用的函数。工具参数来自模型，应当按不可信输入处理。工具结果可能发往用户配置的模型，请避免返回密钥或私人资料。

## 模型 API 接入

工作台直接调用用户选择的服务。接入已有模型服务无需启动 SDK。打开「设置 → 模型服务」，填写接口根地址、模型名称和服务要求的密钥，再点击「保存并测试模型」。例如服务的完整路径为 `http://127.0.0.1:8000/v1/chat/completions` 时，根地址填 `http://127.0.0.1:8000/v1`。更换根地址后请重新填写所需密钥。跨设备传输建议使用 HTTPS，服务应直接响应请求，避免重定向。

| 功能 | 根地址后追加的 POST 路径 | 服务应支持的格式 |
| --- | --- | --- |
| 对话 | `chat/completions` | JSON 请求含 `model`、`messages`、`stream` 和 `max_tokens`。普通回复在 `choices[0].message.content` 返回文本 |
| 任务工具 | `chat/completions` | 接收 `tools` 和后续工具结果消息。返回 `message.tool_calls`，每项包含 `id`、`type: "function"`、`function.name` 和 JSON 字符串形式的 `function.arguments` |
| 图片生成 | `images/generations` | JSON 请求含 `model`、`prompt` 和 `n`。在 `data[0].b64_json` 或同源的 `data[0].url` 返回 PNG 或 JPEG |
| 语音识别 | `audio/transcriptions` | multipart 表单包含 `model` 和 `file`，JSON 回复在 `text` 返回转写文本 |

填写密钥后，工作台会在请求中携带 Bearer 凭据。基础模型测试只检查普通文本对话，工具调用可通过上面的换算任务验证。流式回复使用 `text/event-stream`，每个 `data:` 行提供 `choices[0].delta`，工具调用按 `index` 合并，结束时给出 `finish_reason` 或 `data: [DONE]`。图片与语音服务在「设置 → 图片与语音」单独配置，启用在线朗读会把所选文本发送至微软服务。

## 许可范围

SDK、示例及本目录文档按 MIT 许可提供。工作台应用另行授权。
