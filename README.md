<h1 align="center">
  <img src="docs/lamp.svg" width="100%" alt="阿拉丁神灯 · 住在电视盒子里的个人 AI 助理">
</h1>

<p align="center"><img src="docs/logo.svg" width="38" height="38" alt="神灯图标" align="middle">　<strong>一台闲置电视盒子，就能让你的 AI 助理全天候待命。</strong></p>

<p align="center">阿拉丁神灯由 <a href="https://github.com/NII-AI-Labs"><strong>NII-AI-Labs</strong></a> 维护。</p>

<p align="center">
  <a href="https://github.com/NII-AI-Labs/personal-agent-live-in-TV/releases/tag/v0.3.0-rc.8">下载首个社区版</a> ·
  <a href="INSTALL.md">安装指南</a> ·
  <a href="#界面预览">界面预览</a> ·
  <a href="sdk/README.md">接入自己的工具</a> ·
  <a href="https://github.com/NII-AI-Labs/personal-agent-live-in-TV/issues">反馈问题</a>
</p>

## 小盒子能做什么

早晨在手机上说一句「帮我整理周末露营清单」，让助理把要准备的东西分好类。关掉浏览器，盒子继续处理。晚上回到电脑前，你还能在同一个工作台查看清单、补充要求、安排提醒。

**不用独立显卡，不用接显示器，也不用让电脑一直开着。** 盒子负责文件、知识库、浏览器和任务执行。模型推理由你配置的 API 提供，盒子无需加载大模型。

| 在一台普通电视盒子上实测 | 结果 |
| --- | --- |
| 设备 | R69MAX · RK3528 · 4 核 · 4 GB 内存 · 32 GB 存储 |
| 系统 | ARM64 Linux · systemd · 无需 Docker |
| 工作台服务内存 | 约 149 MiB，来自这台盒子常驻服务的一次采样，未计入整个系统 |
| 实际任务 | 检索本地知识库、生成和修改 PPT、检查排版、运行 Python 与 Bash |

这是已验证的配置。浏览器、文档转换和并发任务会增加资源占用，暂未验证最低内存。设备需要能运行兼容的 ARM64 Linux，原厂 Android 系统不能直接安装。

> **社区版适用范围**　工作台和助理引擎是闭源应用，个人非商业使用免费。设备工具、配网页适配、安装与验签脚本、MCP SDK 和示例采用 MIT 许可。首次安装请下载 [RK3528 完整包及签名](https://github.com/NII-AI-Labs/personal-agent-live-in-TV/releases/tag/v0.3.0-rc.8)，GitHub 自动生成的源码压缩包仅包含公开工具。

## 界面预览

全能助理将半日骑行路线整理成图文手记，并生成可下载的清单。截图来自本地工作台，使用模拟对话和演示数据。

![全能助理的对话、任务文件和图文成果](docs/assistant.png)

事项跟进助理把日常安排分成等待回复、定时跟进和等待条件等状态，可以从对话直接查看关联任务。

![事项跟进助理的状态列表和关联任务](docs/followup.png)

| 助理 | 可以交给它的事 |
| --- | --- |
| 事项跟进助理 | 记录待办、跟进进度、整理回复、确认下一步，结合用户允许保存的长期记忆持续跟进 |
| 全能助理 | 查阅知识库、浏览网页、运行隔离任务，制作演示文稿、文档和表格 |

同一个工作台还可以管理资源、定时任务、聊天频道和 AI 浏览器。设备无需外接屏幕，无需注册平台账号或在线激活。

## 从这里开始

- **想试试工具开发**　运行下面的示例，在本机启动一个只读的温度换算工具。无需下载模型或安装应用。[SDK 文档](sdk/README.md)包含工具接入、模型服务和参数示例。
- **想在盒子上安装**　先查看[系统要求和联网方式](INSTALL.md)。从[发布页](https://github.com/NII-AI-Labs/personal-agent-live-in-TV/releases/tag/v0.3.0-rc.8)下载带签名的安装包。
- **已有工作台**　使用 `bash agentctl status` 查看本机服务与工作台入口。管理员可以运行 `sudo bash agentctl restart` 重启工作台，请先等进行中的任务结束。

```sh
git clone https://github.com/NII-AI-Labs/personal-agent-live-in-TV.git
cd personal-agent-live-in-TV/sdk
node --test
node examples/server.mjs
```

SDK 示例要求 Node.js 22.16 或更高版本，默认只监听本机回环地址。温度换算示例传入 25°C 时应返回 77°F。

## 数据和服务

对话、文件和配置保存在设备上。你需要自行配置模型 API，模型会收到完成任务所需的请求内容。启用图片生成、语音识别、朗读、聊天频道、联网浏览或 cpolar 远程访问后，相关数据也会经过相应的外部服务。请按需配置并了解服务费用。切勿在 Issue 中提供密钥、设备访问码、私人文件或远程访问地址。

## 仓库内容

| 路径 | 用途 |
| --- | --- |
| [sdk/](sdk/) | 无第三方运行时依赖的只读 MCP 服务开发工具、示例和测试 |
| [device/rk3528/](device/rk3528/) | ARM64 Linux 安装、Python 环境准备、systemd 服务和兼容固件的热点与配网页适配 |
| [verify-install.sh](verify-install.sh) | 使用[发布公钥](release-ed25519.pub)在解压前验证签名和文件摘要 |
| [agentctl](agentctl) | 查看本机工作台地址，启动、停止或重启工作台 |

配网页依赖兼容固件提供的网络控制服务和热点。普通 Linux 设备可以自行配置系统网络。运行安装脚本需要完整的应用发行包。

### 本地开发与测试

```sh
npm ci
npm test
npm run portal:build
python3 -m unittest discover -s device/rk3528/hotspot
python3 -m unittest discover -s device/rk3528/portal/tests
```

验签测试使用 OpenSSL 3。设置 `TEST_BROWSER` 为本机 Chromium 或 Chrome 可执行文件的完整路径即可运行配网页浏览器测试。配网页 Python 测试需安装 aiohttp。

## 许可

- 本仓库的工具源代码、SDK、示例和开发文档按 [MIT](LICENSE) 许可提供，允许商业使用。第三方依赖遵循各自的许可证。
- 社区应用适用[个人使用许可](PERSONAL-LICENSE.txt)。本仓库不包含应用核心源码。界面截图仅供产品展示，产品名称、商标、图标、横幅和截图不在工具源码的 MIT 许可范围内。
- 商业合作可通过 [Issues](https://github.com/NII-AI-Labs/personal-agent-live-in-TV/issues) 提出联系请求。请勿公开个人联系方式或敏感商务信息。
