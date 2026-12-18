<p align="center">
  <sub><img src="docs/logo.svg" width="22" height="22" alt=""></sub>
  <strong>阿拉丁神灯</strong> · <a href="https://github.com/NII-AI-Labs">NII-AI-Labs</a> · <a href="README.en.md">English</a>
</p>

![阿拉丁神灯 · 在机顶盒上本地运行的 Personal Agent](docs/aladdin.webp)

<h2 align="center">机顶盒里，住着你的 Personal&nbsp;Agent</h2>

<p align="center">
  助理本地运行，个人数据本地保存。<br>
  <strong>¥230 自装硬件预算 ≈ Mac mini 的 <a href="#本地部署的硬件预算">1/30</a></strong>
</p>

<p align="center">
  <a href="https://github.com/NII-AI-Labs/personal-agent-live-in-TV/releases/tag/v0.3.0-rc.10"><img src="docs/download.svg" width="96" alt="下载社区版"></a>
  <a href="INSTALL.md"><img src="docs/guide.svg" width="84" alt="安装指南"></a>
  <a href="https://www.goofish.com/item?id=1106529715855&amp;categoryId=125952002" title="在闲鱼购买已安装阿拉丁神灯的整机"><img src="docs/xianyu.svg" width="98" alt="闲鱼购买成品"></a><br>
  <a href="https://huanneiquan-pub.oss-cn-shanghai.aliyuncs.com/releases/aladdin-community/v0.3.0-rc.10/aladdin-install.sh">国内下载安装器</a>
</p>

<p align="center">
  <strong>拿到预装盒子了？<a href="GUIDE.md">打开图文开箱手册</a></strong> · <a href="https://nii-ai-labs.com/aladdin/guide/">在 NII 官网阅读</a> · <a href="https://nii-ai-labs.com/aladdin/guide/aladdin.pdf">离线 PDF</a><br>
  <a href="GUIDE.md#wifi">连接 Wi-Fi</a> · <a href="GUIDE.md#model">配置模型</a> · <a href="GUIDE.md#wechat">微信使用助理</a> · <a href="GUIDE.md#remote">公网访问</a> · <a href="GUIDE.md#install">安装到桌面</a>
</p>

![桌面工作台展示洱海骑行任务、可交互的手记和可下载的行前清单](docs/assistant.png)

<p align="center"><sub>桌面工作台 · 在同一个任务里改路线、预览手记、下载清单。截图使用演示数据。</sub></p>

## 一个助理，随时交代，随时接着做

在手机上交代一件事，关掉网页，盒子会继续工作。回到电脑前，打开同一个工作台就能查看进度、补充要求或下载成果。无需注册平台账号或在线激活。

<p align="center">
  <img width="31%" alt="助理对话，按用途整理露营装备" src="docs/followup.png">
  <img width="31%" alt="任务列表，搜索历史任务或按状态筛选" src="docs/tasks.png">
  <img width="31%" alt="工具目录，打开知识库、资源管理或 AI 浏览器" src="docs/tools.png">
</p>

### 助理 · 持续跟进

> 帮我盯一下周末露营的装备。等大家定了日期，再提醒我买菜。

助理会记下要跟进的事，区分哪些在等你回复、哪些已定时。需要做一份分工表时，可以直接在对话里交代，再从「跟进事项」打开关联任务。你也可以指定要长期记住的偏好。

### 任务 · 直接开工

> 沿洱海西岸慢慢骑半天，挑三站，留点时间喝咖啡。再给我一份能离线看的清单。

目标明确时，打开「任务」，点「新任务」，填好目标就能开始执行。任务可以浏览网页、检索知识库、运行 Python 和 Bash，生成文档、表格和演示文稿。按名称搜索或按状态筛选，就能回到原任务继续修改。

### 工具 · 管理工作台

手机上的「工具」集中放置自动任务、知识库、频道管理、资源管理、AI 浏览器和设置。打开 AI 浏览器就能直接点击、滚动和输入，助理需要你登录时会在对话里提示。

对话、文件和长期记忆保存在盒子上。调用模型时，工作台会把完成任务所需的内容发送给你选择的模型服务。

## 本地部署的硬件预算

**有闲置的兼容电视盒子，就能省下整笔购机费。** 如果打算新买一台，我们以 ¥230 的预算为例。

![硬件预算示例。RK3528 电视盒子 230 元，约为 M6 Mac mini 起售价 6,999 元的三十分之一](docs/budget.svg)

¥230 ÷ [¥6,999](https://www.apple.com.cn/newsroom/2026/08/apple-unveils-powerful-mac-mini-with-m6-and-m5-pro/) ≈ **3.3%**。对比基准是 M6 Mac mini 在中国大陆的首发起售价。这里只算主机购置费，盒子的价格随配置和渠道变化。两者算力不同，电费和模型 API 费用另计。

| 项目 | R69MAX 电视盒子实测 |
| --- | --- |
| 硬件 | RK3528 四核，4 GB 内存，32 GB 存储 |
| 系统 | ARM64 Linux + systemd，无需 Docker、显示器或独立显卡 |
| 内存 | 工作台常驻服务约 149 MiB，来自一次采样 |
| 任务 | 检索本地知识库、生成和修改 PPT、检查排版、运行 Python 和 Bash |

盒子负责执行任务、管理文件和运行浏览器，**模型推理由你配置的 API 提供**。浏览器、文档转换和并发任务会增加内存占用。尚未验证最低内存要求。

## 开始使用

**预装整机**　跟着[开箱使用手册](GUIDE.md)完成前四步即可在家使用。用微信和助理对话也无需开启公网。

**自行安装**

1. **检查系统**　盒子需要运行兼容的 ARM64 Linux。原厂 Android 不能直接安装。先看[设备要求和联网方式](INSTALL.md)。
2. **下载并验签**　按[安装指南](INSTALL.md#验证和安装)安装 v0.3.0-rc.10。安装器优先从上海 OSS 下载，失败后自动尝试 GitHub。后续可在工作台[在线更新或上传离线包](INSTALL.md#更新应用)。
3. **接入模型**　[首次打开工作台](INSTALL.md#第一次进入工作台)后先更换访问码，再到「设置 → 模型服务」填写 API 地址、模型名和密钥，点击「保存并测试模型」。

社区版工作台和助理引擎是**闭源应用**，[个人非商业使用](PERSONAL-LICENSE.txt)免费。设备工具、安装脚本和 SDK 按 [MIT](LICENSE) 开源。

## 工具与开发

| 入口 | 用途 |
| --- | --- |
| [SDK](sdk/README.md) | 用 Node.js 接入自己的只读 MCP 工具，无第三方运行时依赖 |
| [设备](device/rk3528/) | 安装 Python 环境、systemd 服务，以及适用于兼容固件的热点和配网页 |
| [验签](verify-install.sh) | 解压前使用[发布公钥](release-ed25519.pub)核验签名和文件摘要 |
| [管理](agentctl) | 用 `bash agentctl status` 查看工作台地址和服务状态 |

<details>
<summary><strong>运行第一个 MCP 工具</strong> · 无需配置模型</summary>

使用 Node.js 22.16 或更高版本，在电脑上运行温度换算示例。

```sh
git clone https://github.com/NII-AI-Labs/personal-agent-live-in-TV.git
cd personal-agent-live-in-TV/sdk
node --test
node examples/server.mjs
```

示例仅监听本机回环地址，输入 25°C 应返回 77°F。在工作台所在设备上运行时，可按 [SDK 指南](sdk/README.md)将它接入「资源管理 → MCP」。

</details>

<details>
<summary><strong>开发、测试和设备维护</strong></summary>

在仓库根目录运行以下命令。验签测试需要 OpenSSL 3，配网页 Python 测试需要 aiohttp。将 `TEST_BROWSER` 设为本机 Chromium 或 Chrome 可执行文件的完整路径即可运行浏览器测试。

```sh
npm ci
npm test
npm run portal:build
python3 -m unittest discover -s device/rk3528/hotspot
python3 -m unittest discover -s device/rk3528/portal/tests
```

配网页依赖兼容固件的网络控制服务和热点。普通 Linux 设备请使用系统网络工具。安装工作台需要完整发行包。等任务结束后，管理员可用 `sudo bash agentctl restart` 重启工作台。

</details>

## 数据与许可

对话、文件和配置保存在盒子上。模型服务会收到执行任务所需的请求内容。图片生成、语音识别与朗读、聊天频道、联网浏览和 cpolar 远程访问会按启用情况把相关数据传给对应服务，可能产生费用。

本仓库的工具源码、SDK、示例和开发文档采用 [MIT 许可](LICENSE)，可商用。第三方依赖遵循各自许可。仓库不含[社区应用](PERSONAL-LICENSE.txt)核心源码。产品名称、商标、图标、横幅和截图不在工具源码的 MIT 许可范围内。

阿拉丁神灯由 [NII-AI-Labs](https://github.com/NII-AI-Labs) 维护。欢迎通过 [Issues](https://github.com/NII-AI-Labs/personal-agent-live-in-TV/issues) 反馈问题或提出商业合作联系请求。请勿公开密钥、设备访问码、私人文件、远程地址、个人联系方式或敏感商务信息。
