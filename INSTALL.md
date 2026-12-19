# 在 RK3528 上安装阿拉丁神灯社区版

[返回首页](README.md) · **中文** / [English](INSTALL.en.md)

> **拿到的是预装整机？** 直接从[图文开箱手册](GUIDE.md)开始，按步骤连接 Wi-Fi、接入模型，再按需选择微信私聊或公网访问。支持 NII 固定入口的版本还可以安装到桌面。

## 准备设备

需要使用 systemd 的 ARM64 Linux，支持 DynamicUser、LoadCredential 和非特权用户命名空间。请确认系统架构是 `aarch64`。安装会创建独立的本机服务。升级会短暂重启工作台，正在运行任务时请先等待任务完成。升级前备份数据和配置，备份含密钥，请妥善保管。

Debian / Armbian 的常用系统依赖可按下列方式安装。AI 浏览器使用完整版 Chromium，无屏盒子按需启动 Xvfb 虚拟显示器，无需外接屏幕。演示文稿排版检查使用 LibreOffice Impress，其他发行版的包名可能不同。

```sh
sudo apt-get update
sudo apt-get install -y ca-certificates openssl bubblewrap util-linux curl fonts-noto-cjk chromium xvfb xauth libreoffice-impress
```

首次安装选完整包，包含 ARM64 Node.js、Python 及锁定的 Python 依赖。精简包适用于已有执行环境的设备，需要另外提供兼容的 Node.js 22.16 或更高版本。安装器不更新系统固件。

## 验证和安装

[GitHub 官方发布页](https://github.com/NII-AI-Labs/personal-agent-live-in-TV/releases/tag/v0.3.0-rc.58)和[上海 OSS 镜像](https://huanneiquan-pub.oss-cn-shanghai.aliyuncs.com/releases/aladdin-community/v0.3.0-rc.58/aladdin-install.sh)提供同一套文件。无需 Git 或 GitHub 账号。请在空目录中操作，先从可信的安装指南核对脚本 SHA-256，再运行。验签需要 OpenSSL 3。

```sh
pkg=aladdin-install.sh
curl -fL --connect-timeout 10 --max-time 40 -o "$pkg" https://huanneiquan-pub.oss-cn-shanghai.aliyuncs.com/releases/aladdin-community/v0.3.0-rc.58/$pkg ||
  curl -fL --connect-timeout 10 --max-time 40 -o "$pkg" https://github.com/NII-AI-Labs/personal-agent-live-in-TV/releases/download/v0.3.0-rc.58/$pkg
echo 'f450deaf1ee498c03e4679cfd728c4ca154614a1650fbf69163ad36f2b8af4e1  aladdin-install.sh' | sha256sum -c - &&
  bash aladdin-install.sh
```

脚本优先从国内下载，下载或校验失败会自动尝试 GitHub。可用 `bash aladdin-install.sh github` 指定 GitHub。若盒子已装好系统依赖，也可从其他设备下载下列四个文件，放到盒子同一目录。按上面的方法核对脚本哈希，再运行 `bash aladdin-install.sh --offline` 离线验签。任何一步失败都请停止。运行 `bash aladdin-install.sh --license` 可离线阅读许可。

[`aladdin-install.sh`](https://huanneiquan-pub.oss-cn-shanghai.aliyuncs.com/releases/aladdin-community/v0.3.0-rc.58/aladdin-install.sh) · [`personal-agent-rk3528-full.tgz`](https://huanneiquan-pub.oss-cn-shanghai.aliyuncs.com/releases/aladdin-community/v0.3.0-rc.58/personal-agent-rk3528-full.tgz) · [`personal-agent-rk3528-full.tgz.sha256`](https://huanneiquan-pub.oss-cn-shanghai.aliyuncs.com/releases/aladdin-community/v0.3.0-rc.58/personal-agent-rk3528-full.tgz.sha256) · [`personal-agent-rk3528-full.tgz.sig`](https://huanneiquan-pub.oss-cn-shanghai.aliyuncs.com/releases/aladdin-community/v0.3.0-rc.58/personal-agent-rk3528-full.tgz.sig)

请先阅读 [社区应用个人使用许可](PERSONAL-LICENSE.txt)。应用仅供个人非商业使用。企业内部使用、收费代装、商业交付和预装销售需要另行授权。确认接受后再执行安装。安装命令会在解压之前重新核验签名，校验失败会停止。请确保 /var/tmp 和 /opt 有足够空间。

```sh
sudo bash aladdin-install.sh --install --accept-license
systemctl is-active rk-personal-agent
curl --noproxy '*' http://127.0.0.1:8787/health
```

应用位置为 `/opt/rk-personal-agent/current`。随包可查 `VERSION`、`PERSONAL-LICENSE.txt` 和 `licenses/THIRD-PARTY.md`。数据目录为 `/var/lib/rk-personal-agent`。升级保留配置与数据，复用兼容的旧 Python 环境，不会自动卸载其中既有的库。

## 更新应用

**无屏盒子首次升级至 rc.36 或更高版本前**，请先安装 AI 浏览器依赖。在线和离线应用更新都不会安装系统软件。

```sh
sudo apt-get update
sudo apt-get install -y chromium xvfb xauth
```

已有的 `BROWSER_PATH` 如果指向 `headless_shell` 或 `chrome-headless-shell`，可保留给成果导出使用。AI 浏览器会跳过它，自动查找系统安装的完整版 Chromium。若安装在自定义位置，请在 `/etc/rk-personal-agent/runtime.env` 中将 `BROWSER_PATH` 设为完整浏览器的绝对路径。更新后工作台重启时配置生效。

从 rc.9 起，在局域网工作台打开**设置 → 设备 → 应用更新**。

- **在线更新**　点击「检查更新」读取预发布渠道，优先使用国内镜像，失败后尝试 GitHub。下载完成后，再点击「安装并重启工作台」。默认不定时联网，不自动安装。
- **离线更新**　用电脑或手机下载目标版本的 `.pa-update` 文件，再点「上传离线包」。只需要这一个文件。[本版离线包](https://huanneiquan-pub.oss-cn-shanghai.aliyuncs.com/releases/aladdin-community/v0.3.0-rc.58/aladdin-rk3528.pa-update)适用于已安装 rc.9 至 rc.57 的盒子。首次安装请使用上面的完整包。

两种方式均校验签名、SHA-256、设备和版本。存在排队或运行中的任务时，请结束后再确认安装。保持供电。新版本启动检查失败会恢复旧程序，数据库变更需用备份恢复。更新保留配置、网络、Node 和 Python 环境，不刷固件。通过 cpolar 访问时没有更新入口。

首次在本地「设置 → 远程访问」开启 cpolar 时，默认同时提供 [NII 固定入口](entry/README.md)，无需 NII 账号。可在提交前取消勾选。已有配置不会自动登记，可手动开启。开启后盒子向入口服务登记设备公钥和当前 cpolar 网址，不上传设备访问码或隧道令牌。请收藏「复制固定入口」获得的完整链接。cpolar 换址后重新打开收藏，再输入设备访问码。重置入口后请更新收藏。

## 第一次进入工作台

普通 Linux 默认监听本机回环地址。如需从另一台电脑打开，可在电脑上执行下列命令，将用户名和局域网地址换成实际值。

```sh
ssh -L 18787:127.0.0.1:8787 用户名@盒子的局域网地址
```

保持连接，打开 [本机工作台](http://127.0.0.1:18787/)。全新安装的初始工作台访问码为 `12345`。请立即在「设置 → 设备」更换，再向局域网开放。本地和远程工作台共用设备访问码，配网管理码保持独立。新访问码支持 5 至 64 个字符，可用中文、字母、数字和符号。访问码区分大小写，开头和结尾不能有空格。

如需从手机访问，编辑 `/etc/rk-personal-agent/runtime.env`，将 HOST 设为设备的局域网地址，PORT 保留 8787，然后执行 `sudo systemctl restart rk-personal-agent`。使用 `ip -br -4 addr` 核对地址。局域网使用 HTTP，只向受信任的网络开放。避免端口映射到公网。

## Wi-Fi 和配网

配网页集成适用于已安装兼容热点服务、网络控制服务和管理证书的固件。安装器检测不到所需服务时会跳过，不接管系统网络。通用 Linux 请先使用系统自带的网络管理工具联网。

在兼容设备上连接管理热点（默认名 Personal-Agent），打开 [设备配置页](https://192.168.4.1/)，使用设备管理码配置家庭网络。页面会显示当前工作台地址及二维码。手机再切换到同一个家庭网络，打开该地址。路由器重新分配 IP 后，可返回配网页查询。管理热点只提供设备设置。

已配置远程访问时，解锁后在「公网访问」查看 NII 固定入口和当前 cpolar 地址。启用固定入口后，建议把神灯页添加到桌面。连接管理热点时可先复制链接，再切换到移动网络打开。隧道断开时不显示旧的 cpolar 地址。

旧的配网服务需先使用 rc.25 或更新的完整安装包更新一次，之后配网页前端随签名应用包升级。

## 配置服务

在「设置 → 模型服务」填写兼容的 API 地址、模型名及密钥，点击「保存并测试模型」。图像生成和语音识别可单独配置。语音合成使用 edge-tts，启用后会把待朗读文本发送给微软服务。

模型、频道、外部工具及远程访问可能向你选择的服务传输相应内容并产生费用。请先检查数据范围。工作台无需平台账号或在线激活。可选的 cpolar 远程访问默认关闭，使用前请先在本地修改初始设备访问码，再配置 cpolar 账号的令牌。客户端按需下载，远程流量经过第三方服务。升级后旧的远程密码失效。仍在使用初始码的设备会停用远程访问并保留配置，改码后可重新开启。

## 诊断和停用

```sh
systemctl status rk-personal-agent
sudo journalctl -u rk-personal-agent -n 60 --no-pager
sudo systemctl disable --now rk-personal-agent
```

最后一行用于停用服务，会中断当前工作。分享问题时请去掉密钥、密码、聊天内容和个人网络地址。
