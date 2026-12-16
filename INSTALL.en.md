# Install Aladdin Community Edition on RK3528

[Home](README.en.md) · [中文](INSTALL.md) / **English**

## Prepare the box

Use ARM64 Linux with systemd, `DynamicUser`, `LoadCredential` and unprivileged user namespaces. Check that `uname -m` returns `aarch64`. The installer creates a separate service on the box. It does not flash firmware or replace Android.

For an upgrade, wait for active tasks to finish, stop the service and back up your data and configuration first. Store backups securely because they contain keys. Expect a short interruption while the service restarts.

On Debian or Armbian, these packages cover common system dependencies. The browser uses Chromium and presentation layout checks use LibreOffice Impress. Package names may vary by distribution.

```sh
sudo apt-get update
sudo apt-get install -y git openssl bubblewrap util-linux curl fonts-noto-cjk chromium libreoffice-impress
```

Use the full package for your first install. It includes ARM64 Node.js, Python and pinned Python dependencies. A slim package requires an existing compatible environment with Node.js 22.16 or later.

## Verify and install

Download these three matching files from the [community prerelease](https://github.com/NII-AI-Labs/personal-agent-live-in-TV/releases/tag/v0.3.0-rc.8). The automatic Source code archives only contain the public tools.

- `personal-agent-rk3528-full.tgz`
- `personal-agent-rk3528-full.tgz.sha256`
- `personal-agent-rk3528-full.tgz.sig`

To download and verify on the box, run the following commands in a new, empty directory. Verification requires OpenSSL 3. Obtain the tools and public key from a trusted source and confirm the release version. If you downloaded all three files manually, start at `git clone` in the download directory.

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

Continue only if verification succeeds and you accept the [personal use license](PERSONAL-LICENSE.txt) (Chinese). The app is free for personal, noncommercial use. Internal business use, paid deployment, commercial delivery and sales of preinstalled devices require separate permission.

Ensure there is enough space in `/var/tmp` and `/opt`. The installer verifies the signature again before extraction and stops if verification fails.

```sh
sudo bash verify-install.sh ../personal-agent-rk3528-full.tgz --install --accept-license
systemctl is-active rk-personal-agent
curl --noproxy '*' http://127.0.0.1:8787/health
```

The service should report `active` and the health endpoint should return `{"ok":true}`. The application lives in `/opt/rk-personal-agent/current`, alongside `VERSION`, `PERSONAL-LICENSE.txt` and `licenses/THIRD-PARTY.md`. Data lives in `/var/lib/rk-personal-agent`. Upgrades preserve data and configuration and reuse a compatible Python environment without automatically removing existing libraries.

## Open the workspace

On standard Linux, the service listens on loopback by default. On your computer, replace the username and LAN address in the following SSH command with your own.

```sh
ssh -L 18787:127.0.0.1:8787 username@box-lan-address
```

Keep the connection open and visit the [local workspace](http://127.0.0.1:18787/). Fresh installations use the initial access code `12345`. **Change it immediately** under Settings → Device (设置 → 设备) before allowing LAN access. This code is separate from the network setup code and the remote access password.

For phone access, check the box’s address with `ip -br -4 addr`. Set `HOST` in `/etc/rk-personal-agent/runtime.env` to the box’s LAN address, leave `PORT` at `8787` and run `sudo systemctl restart rk-personal-agent`. LAN access uses HTTP. Restrict it to trusted networks and keep the port off the public internet.

## Wi-Fi setup

The built-in setup page requires compatible firmware with a hotspot service, network control service and management certificate. The installer skips integration when the required services are absent. On standard Linux, use your system’s network tools.

On compatible devices, join the setup hotspot (default name `Personal-Agent`). Open [device setup](https://192.168.4.1/) and enter the device management code to configure home Wi-Fi. The page shows the workspace URL and QR code. Switch your phone back to the same home network before opening the workspace. Return to the setup page if your router assigns a different address. The setup hotspot serves device settings only.

## Connect your model

In Settings → Model services (设置 → 模型服务), enter the API base URL, model name and key. Choose Save and test (保存并测试模型). Image generation and speech recognition have separate settings. Text-to-speech uses edge-tts and sends the selected text to Microsoft when enabled.

Models, chat channels, external tools and remote access may transmit relevant data and incur fees. Review each service before enabling it. The workspace requires no platform account or online activation. Optional cpolar remote access is off by default. It requires your own account, token and a separate password. The app downloads the client on demand and routes remote traffic through the third-party service.

## Diagnostics and shutdown

```sh
systemctl status rk-personal-agent
sudo journalctl -u rk-personal-agent -n 60 --no-pager
sudo systemctl disable --now rk-personal-agent
```

The last command stops the service, interrupts current work and disables automatic startup. Remove keys, passwords, conversations and private network details before sharing logs.
