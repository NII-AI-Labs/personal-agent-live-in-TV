# Install Aladdin Community Edition on RK3528

[Home](README.en.md) · [中文](INSTALL.md) / **English**

> **Already installed?** Follow the [illustrated setup guide](GUIDE.en.md) to connect Wi-Fi, set up the model, chat in WeChat or install the web app on supported versions.

## Prepare the box

Use ARM64 Linux with systemd, `DynamicUser`, `LoadCredential` and unprivileged user namespaces. Check that `uname -m` returns `aarch64`. The installer creates a separate service on the box. It does not flash firmware or replace Android.

For an upgrade, wait for active tasks to finish, back up your data and configuration first. Store backups securely because they contain keys. Expect a short interruption while the service restarts.

On Debian or Armbian, these packages cover common system dependencies. The AI browser uses full Chromium. Boxes without a display start an Xvfb virtual display on demand, so no monitor is needed. Presentation layout checks use LibreOffice Impress. Package names may vary by distribution.

```sh
sudo apt-get update
sudo apt-get install -y ca-certificates openssl bubblewrap util-linux curl fonts-noto-cjk chromium xvfb xauth libreoffice-impress
```

Use the full package for your first install. It includes ARM64 Node.js, Python and pinned Python dependencies. A slim package requires an existing compatible environment with Node.js 22.16 or later.

## Verify and install

The [official GitHub prerelease](https://github.com/NII-AI-Labs/personal-agent-live-in-TV/releases/tag/v0.3.0-rc.58) and [Shanghai mirror](https://huanneiquan-pub.oss-cn-shanghai.aliyuncs.com/releases/aladdin-community/v0.3.0-rc.58/aladdin-install.sh) provide identical files. You can install without Git or a GitHub account. Run these commands in a new folder. Check the installer hash against this trusted guide before running it. OpenSSL 3 is required.

```sh
pkg=aladdin-install.sh
curl -fL --connect-timeout 10 --max-time 40 -o "$pkg" https://huanneiquan-pub.oss-cn-shanghai.aliyuncs.com/releases/aladdin-community/v0.3.0-rc.58/$pkg ||
  curl -fL --connect-timeout 10 --max-time 40 -o "$pkg" https://github.com/NII-AI-Labs/personal-agent-live-in-TV/releases/download/v0.3.0-rc.58/$pkg
echo 'f450deaf1ee498c03e4679cfd728c4ca154614a1650fbf69163ad36f2b8af4e1  aladdin-install.sh' | sha256sum -c - &&
  bash aladdin-install.sh
```

The script tries OSS, then GitHub on a failed download or verification. Use `bash aladdin-install.sh github` to force GitHub. For an offline install with system dependencies already installed, copy all four files below into one folder. Verify the script hash above, then run `bash aladdin-install.sh --offline`. Stop on any error. Read the license with `bash aladdin-install.sh --license`.

[`aladdin-install.sh`](https://huanneiquan-pub.oss-cn-shanghai.aliyuncs.com/releases/aladdin-community/v0.3.0-rc.58/aladdin-install.sh) · [`personal-agent-rk3528-full.tgz`](https://huanneiquan-pub.oss-cn-shanghai.aliyuncs.com/releases/aladdin-community/v0.3.0-rc.58/personal-agent-rk3528-full.tgz) · [`personal-agent-rk3528-full.tgz.sha256`](https://huanneiquan-pub.oss-cn-shanghai.aliyuncs.com/releases/aladdin-community/v0.3.0-rc.58/personal-agent-rk3528-full.tgz.sha256) · [`personal-agent-rk3528-full.tgz.sig`](https://huanneiquan-pub.oss-cn-shanghai.aliyuncs.com/releases/aladdin-community/v0.3.0-rc.58/personal-agent-rk3528-full.tgz.sig)

Continue only if verification succeeds and you accept the [personal use license](PERSONAL-LICENSE.txt) (Chinese). The app is free for personal, noncommercial use. Internal business use, paid deployment, commercial delivery and sales of preinstalled devices require separate permission.

Ensure there is enough space in `/var/tmp` and `/opt`. The installer verifies the signature again before extraction and stops if verification fails.

```sh
sudo bash aladdin-install.sh --install --accept-license
systemctl is-active rk-personal-agent
curl --noproxy '*' http://127.0.0.1:8787/health
```

The service should report `active` and the health endpoint should return `{"ok":true}`. The application lives in `/opt/rk-personal-agent/current`, alongside `VERSION`, `PERSONAL-LICENSE.txt` and `licenses/THIRD-PARTY.md`. Data lives in `/var/lib/rk-personal-agent`. Upgrades preserve data and configuration and reuse a compatible Python environment without automatically removing existing libraries.

## Application updates

**Before the first upgrade to rc.36 or later on a box without a display**, install the AI browser dependencies. Both online and offline application updates leave system packages unchanged.

```sh
sudo apt-get update
sudo apt-get install -y chromium xvfb xauth
```

If `BROWSER_PATH` points to `headless_shell` or `chrome-headless-shell`, you can keep that setting for exports. The AI browser skips these binaries and looks for a full system installation of Chromium. For a custom installation, set `BROWSER_PATH` in `/etc/rk-personal-agent/runtime.env` to the absolute path of the full browser. The service reads this setting when it restarts during the update.

From rc.9, go to **Settings → Device → Application updates** on the local network. Check for updates to query the signed preview feed, download the package, then confirm the restart. No periodic checks or forced installs. To update offline, download [the application package](https://huanneiquan-pub.oss-cn-shanghai.aliyuncs.com/releases/aladdin-community/v0.3.0-rc.58/aladdin-rk3528.pa-update) for a **newer** version from its release, then choose **Upload offline package**. This package upgrades rc.9 through rc.57 to rc.58.

Both paths verify the signature and SHA-256. Installation waits for you to retry if a task is pending. Keep the device powered. The service restores the previous application if the new one fails its startup check. This does not restore database changes. Updates leave firmware, network settings, Node and Python alone. Remote sessions cannot install updates.

## Open the workspace

On standard Linux, the service listens on loopback by default. On your computer, replace the username and LAN address in the following SSH command with your own.

```sh
ssh -L 18787:127.0.0.1:8787 username@box-lan-address
```

Keep the connection open and visit the [local workspace](http://127.0.0.1:18787/). Fresh installations use the initial access code `12345`. **Change it immediately** under Settings → Device (设置 → 设备) before allowing LAN access. The local and remote workspaces use the same device access code. The network setup code stays separate. New codes accept 5 to 64 characters, including letters, numbers, Chinese characters and symbols. They are case-sensitive and cannot start or end with whitespace.

For phone access, check the box’s address with `ip -br -4 addr`. Set `HOST` in `/etc/rk-personal-agent/runtime.env` to the box’s LAN address, leave `PORT` at `8787` and run `sudo systemctl restart rk-personal-agent`. LAN access uses HTTP. Restrict it to trusted networks and keep the port off the public internet.

## Wi-Fi setup

The built-in setup page requires compatible firmware with a hotspot service, network control service and management certificate. The installer skips integration when the required services are absent. On standard Linux, use your system’s network tools.

On compatible devices, join the setup hotspot (default name `Personal-Agent`). Open [device setup](https://192.168.4.1/) and enter the device management code to configure home Wi-Fi. The page shows the workspace URL and QR code. Switch your phone back to the same home network before opening the workspace. Return to the setup page if your router assigns a different address. The setup hotspot serves device settings only.

If you have configured a tunnel, unlock the setup page to find your NII bookmark and the current cpolar URL under **公网访问**. You can save the lamp page to your home screen. Copy the link before leaving the management hotspot, then open it on mobile data. The temporary address disappears when the tunnel disconnects.

Older provisioning services need a one-time upgrade with the full installer for rc.25 or later. Subsequent signed application packages include the setup page assets.

## Connect your model

In Settings → Model services (设置 → 模型服务), enter the API base URL, model name and key. Choose Save and test (保存并测试模型). Image generation and speech recognition have separate settings. Text-to-speech uses edge-tts and sends the selected text to Microsoft when enabled.

Models, chat channels, external tools and remote access may transmit relevant data and incur fees. Review each service before enabling it. The workspace requires no platform account or online activation. Optional cpolar remote access is off by default. Change the initial device access code locally before configuring your cpolar token. The old remote password no longer works after this update. Devices still using the initial code retain their tunnel settings with remote access off. Change the code, then re-enable remote access. The app downloads the client on demand and routes remote traffic through the third-party service.

The first time you set up cpolar under **Settings → Remote access**, the optional [NII entry](entry/README.md) is selected so you get both a stable bookmark and the current tunnel URL. Uncheck it before connecting to use cpolar alone. Existing installations can enable it manually. No NII account is required. The box registers its public key and current cpolar URL with the directory. Your access code and tunnel token stay off the directory. Bookmark the full link copied from Settings. After cpolar rotates the address, reopen the bookmark and unlock the box. Replace the bookmark if you reset the entry.

## Diagnostics and shutdown

```sh
systemctl status rk-personal-agent
sudo journalctl -u rk-personal-agent -n 60 --no-pager
sudo systemctl disable --now rk-personal-agent
```

The last command stops the service, interrupts current work and disables automatic startup. Remove keys, passwords, conversations and private network details before sharing logs.
