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
  <a href="https://github.com/NII-AI-Labs/personal-agent-live-in-TV/releases/tag/v0.3.0-rc.58"><img src="docs/download.svg" width="96" alt="下载社区版"></a>
  <a href="INSTALL.md"><img src="docs/guide.svg" width="84" alt="安装指南"></a>
  <a href="https://www.goofish.com/item?id=1106529715855&amp;categoryId=125952002" title="在闲鱼购买已安装阿拉丁神灯的整机"><img src="docs/xianyu.svg" width="98" alt="闲鱼购买成品"></a><br>
  <a href="https://huanneiquan-pub.oss-cn-shanghai.aliyuncs.com/releases/aladdin-community/v0.3.0-rc.58/aladdin-install.sh">国内下载安装器</a>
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
  <img width="31%" alt="任务对话中的成果悬浮卡和可下载的行前清单" src="docs/tools.png">
</p>

### 助理 · 持续跟进

> 帮我盯一下周末露营的装备。等大家定了日期，再提醒我买菜。

助理会记下要跟进的事，区分哪些在等你回复、哪些已定时。需要做一份分工表时，可以直接在对话里交代，再从「跟进事项」打开关联任务。你也可以指定要长期记住的偏好。想换个称呼，直接说「以后你就叫小溪」，或在「助理设置」里改名。

试试说「每天早上 8 点给我一份美股复盘」，或「帮我盯一下下周五上海到海口的机票，降价告诉我」。助理会把检查时间和汇报方式告诉你。到「更多 → 自动任务」可以核对下次运行、调整频率或暂停。时间以盒子时区为准，关闭网页后盒子会继续工作。每次检查都可能产生模型调用费用。

### 任务 · 直接开工

> 沿洱海西岸慢慢骑半天，挑三站，留点时间喝咖啡。再给我一份能离线看的清单。

手机打开「任务」就能输入需求。点神灯换一组示例，点示例填入草稿，改好后再发送。电脑上也可以填写新任务表单。任务可以浏览网页、检索知识库、运行 Python 和 Bash，生成文档、表格和演示文稿。按名称搜索或按状态筛选，就能回到原任务继续修改。

### 管理工作台

助理和任务对话先显示最近 30 条消息，向上滑动就能查看更早的内容。任务列表向下滚动时继续加载，搜索会查找全部任务和成果标题。要释放盒子空间，可以在任务列表点「管理」，勾选要删除的任务，确认后一起删除。请先保存需要的文件。

在手机上点左上角的菜单查看历史任务。底栏可切换「任务」「助理」和「更多」。从「更多」打开自动任务、知识库、频道管理、资源管理、AI 浏览器或设置，点右上角的关闭按钮就能回到原对话。

不想开公网访问，也可以在「频道管理」里选择微信、企业微信、飞书或钉钉，验证本人身份后直接私聊助理。每台盒子限一个频道。启用后，助理在工作台的回复、定时提醒和任务复核结果也会同步到这条私聊。助理交付成果页时会附上 HTML 文件，其他文件只发送回复里明确链接的成品。任务缺少信息时，按提示回复文字或选项即可继续，登录和审批仍需本人在工作台完成。

在资源管理里可以导入技能、编辑和测试连接，选用资源供下一条消息使用。任务生成成果后，点对话上方的预览卡查看，输入时卡片会自动收起。打开 AI 浏览器就能直接点击、滚动和输入，助理需要你登录时会在对话里提示。

对话、文件和长期记忆保存在盒子上。任务沿用你配置的对话模型来查看图片。核对项目图片、图表或网页时，工作台会按需把相关图片或截图发给该模型服务。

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
2. **下载并验签**　按[安装指南](INSTALL.md#验证和安装)安装 v0.3.0-rc.58。安装器优先从上海 OSS 下载，失败后自动尝试 GitHub。后续可在工作台[在线更新或上传离线包](INSTALL.md#更新应用)。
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

AI 浏览器通过盒子直接联网。助理和任务会在各自的浏览器中搜索、翻页和查看原文。点击对话里的浏览器悬浮卡，就能查看和操作当前页面。拥有工作台访问权限的用户和运行中的任务也能打开盒子所在局域网的网页。本地和远程使用同一个设备访问码。请先在「设置 → 设备」修改初始访问码，再开启远程访问。只与可信用户共享访问码。

对话、文件和配置保存在盒子上。模型服务会收到执行任务所需的请求内容。图片生成、语音识别与朗读、聊天频道、联网浏览和 cpolar 远程访问会按启用情况把相关数据传给对应服务，可能产生费用。

首次在本地「设置 → 远程访问」开启 cpolar 时，默认同时提供 [NII 固定入口](entry/README.md)，无需 NII 账号。可在提交前取消勾选。已有配置不会自动登记，可手动开启。开启后盒子向入口服务登记设备公钥和当前 cpolar 网址，不上传设备访问码或隧道令牌。请收藏「复制固定入口」获得的完整链接。cpolar 换址后重新打开收藏，再输入设备访问码。重置入口后请更新收藏。

本仓库的工具源码、SDK、示例和开发文档采用 [MIT 许可](LICENSE)，可商用。第三方依赖遵循各自许可。仓库不含[社区应用](PERSONAL-LICENSE.txt)核心源码。产品名称、商标、图标、横幅和截图不在工具源码的 MIT 许可范围内。

阿拉丁神灯由 [NII-AI-Labs](https://github.com/NII-AI-Labs) 维护。欢迎通过 [Issues](https://github.com/NII-AI-Labs/personal-agent-live-in-TV/issues) 反馈问题或提出商业合作联系请求。请勿公开密钥、设备访问码、私人文件、远程地址、个人联系方式或敏感商务信息。
