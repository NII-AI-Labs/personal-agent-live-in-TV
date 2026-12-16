# 在 RK3528 上安装阿拉丁神灯社区版

[返回首页](README.md) · **中文** / [English](INSTALL.en.md)

## 准备设备

需要使用 systemd 的 ARM64 Linux，支持 DynamicUser、LoadCredential 和非特权用户命名空间。请确认系统架构是 `aarch64`。安装会创建独立的本机服务。升级会短暂重启工作台，正在运行任务时请先等待任务完成。升级前停止工作台并备份数据和配置，备份含密钥，请妥善保管。

Debian / Armbian 的常用系统依赖可按下列方式安装。浏览器使用 Chromium，演示文稿排版检查使用 LibreOffice Impress，其他发行版的包名可能不同。

```sh
sudo apt-get update
sudo apt-get install -y git openssl bubblewrap util-linux curl fonts-noto-cjk chromium libreoffice-impress
```

首次安装选完整包，包含 ARM64 Node.js、Python 及锁定的 Python 依赖。精简包适用于已有执行环境的设备，需要另外提供兼容的 Node.js 22.16 或更高版本。安装器不更新系统固件。

## 验证和安装

请从[首个社区预发布版](https://github.com/NII-AI-Labs/personal-agent-live-in-TV/releases/tag/v0.3.0-rc.8)获取同一版本的三个文件。页面底部的 Source code 只有公开工具，无法单独启动工作台。

- `personal-agent-rk3528-full.tgz`
- `personal-agent-rk3528-full.tgz.sha256`
- `personal-agent-rk3528-full.tgz.sig`

也可以在盒子上新建一个空目录，进入该目录后按下面的命令下载并验证。需要 OpenSSL 3。请从可信渠道获取工具和公钥，并确认版本符合预期。若已手动下载三个文件，在下载目录中从 git clone 一行开始执行。

```sh
base=https://github.com/NII-AI-Labs/personal-agent-live-in-TV/releases/download/v0.3.0-rc.8
for suffix in '' .sha256 .sig; do
  file="personal-agent-rk3528-full.tgz${suffix}"
  curl --fail --location --retry 3 --output "$file" "$base/$file" || break
done
git clone --depth 1 --branch v0.3.0-rc.8 https://github.com/NII-AI-Labs/personal-agent-live-in-TV.git
cd personal-agent-live-in-TV
bash verify-install.sh ../personal-agent-rk3528-full.tgz
```

请先阅读 [社区应用个人使用许可](PERSONAL-LICENSE.txt)。应用仅供个人非商业使用。企业内部使用、收费代装、商业交付和预装销售需要另行授权。确认接受后再执行安装。安装命令会在解压之前重新核验签名，校验失败会停止。请确保 /var/tmp 和 /opt 有足够空间。

```sh
sudo bash verify-install.sh ../personal-agent-rk3528-full.tgz --install --accept-license
systemctl is-active rk-personal-agent
curl --noproxy '*' http://127.0.0.1:8787/health
```

应用位置为 `/opt/rk-personal-agent/current`。随包可查 `VERSION`、`PERSONAL-LICENSE.txt` 和 `licenses/THIRD-PARTY.md`。数据目录为 `/var/lib/rk-personal-agent`。升级保留配置与数据，复用兼容的旧 Python 环境，不会自动卸载其中既有的库。

## 第一次进入工作台

普通 Linux 默认监听本机回环地址。如需从另一台电脑打开，可在电脑上执行下列命令，将用户名和局域网地址换成实际值。

```sh
ssh -L 18787:127.0.0.1:8787 用户名@盒子的局域网地址
```

保持连接，打开 [本机工作台](http://127.0.0.1:18787/)。全新安装的初始工作台访问码为 `12345`。请立即在「设置 → 设备」更换，再向局域网开放。初始访问码与设备配网管理码、远程访问密码相互独立。

如需从手机访问，编辑 `/etc/rk-personal-agent/runtime.env`，将 HOST 设为设备的局域网地址，PORT 保留 8787，然后执行 `sudo systemctl restart rk-personal-agent`。使用 `ip -br -4 addr` 核对地址。局域网使用 HTTP，只向受信任的网络开放。避免端口映射到公网。

## Wi-Fi 和配网

配网页集成适用于已安装兼容热点服务、网络控制服务和管理证书的固件。安装器检测不到所需服务时会跳过，不接管系统网络。通用 Linux 请先使用系统自带的网络管理工具联网。

在兼容设备上连接管理热点（默认名 Personal-Agent），打开 [设备配置页](https://192.168.4.1/)，使用设备管理码配置家庭网络。页面会显示当前工作台地址及二维码。手机再切换到同一个家庭网络，打开该地址。路由器重新分配 IP 后，可返回配网页查询。管理热点只提供设备设置。

## 配置服务

在「设置 → 模型服务」填写兼容的 API 地址、模型名及密钥，点击「保存并测试模型」。图像生成和语音识别可单独配置。语音合成使用 edge-tts，启用后会把待朗读文本发送给微软服务。

模型、频道、外部工具及远程访问可能向你选择的服务传输相应内容并产生费用。请先检查数据范围。工作台无需平台账号或在线激活。可选的 cpolar 远程访问默认关闭，开启时需自备账号、令牌和独立密码，客户端按需下载，远程流量经过第三方服务。

## 诊断和停用

```sh
systemctl status rk-personal-agent
sudo journalctl -u rk-personal-agent -n 60 --no-pager
sudo systemctl disable --now rk-personal-agent
```

最后一行用于停用服务，会中断当前工作。分享问题时请去掉密钥、密码、聊天内容和个人网络地址。
