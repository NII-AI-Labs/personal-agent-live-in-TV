# Aladdin · Set up your TV box

[Back to the project](README.en.md) · [Read online](https://nii-ai-labs.com/en/aladdin/guide/) · [简体中文](GUIDE.md)

Have your phone, the setup card, your home Wi-Fi password and a model API key ready. Plug in the box. You can leave the TV and Ethernet cable disconnected.

[Download the offline PDF](https://nii-ai-labs.com/en/aladdin/guide/aladdin.pdf) · Save it before switching to the box’s hotspot.

<a id="wifi"></a>

## 01 Connect your phone to the hotspot

Join **Personal-Agent**. If your phone reports no internet, choose **Stay connected**. Open `https://192.168.4.1/` in your browser. Enter the **management code** (设备管理码) from the card and tap 进入设置.

<a id="network"></a>

## 02 Connect the box to home Wi-Fi

Under 设置 Wi-Fi, select your network, enter its password and tap 连接并保存. Once connected, tap **Copy address** (复制地址) in the Wi-Fi row.

<details>
<summary>Where do I copy the workspace address?</summary>

<p align="center"><a href="docs/guide/address.png"><img src="docs/guide/address.png" width="288" alt="Copy the Wi-Fi address shown on your own box. The address and QR code here are examples."></a></p>
</details>

<a id="unlock"></a>

## 03 Switch your phone back to home Wi-Fi

Open the address you copied. Unlock the workspace with the **device access code** (设备访问码), usually `12345` on a new box. Set your own code under More → Settings → Device (更多 → 设置 → 设备).

<a id="model"></a>

## 04 Connect a model and say hello

In More → Settings → Model service (更多 → 设置 → 模型服务), enter the API base URL, model ID and API key. Tap 保存并测试模型 to save and test. Once the test passes, open Assistant (助理) and send “Hello”.

<details>
<summary>What goes in the three model fields?</summary>

For DeepSeek, create a key in the [console](https://platform.deepseek.com/api_keys). Enter `https://api.deepseek.com` as the base URL and use a model ID from the [API guide](https://api-docs.deepseek.com/). For another provider, use its values for all three fields.

<p align="center"><a href="docs/guide/model.png"><img src="docs/guide/model.png" width="288" alt="Example model settings. Check your provider’s current model IDs."></a></p>
</details>

> **Your first reply means setup is complete.** Bookmark the workspace address to open it again on your home Wi-Fi.

<a id="internet"></a>

## Use your Aladdin box over the internet

Keep the box powered on and online at home. Choose either of these options or use both.

<a id="channels"></a>
<a id="wechat"></a>

### Connect through a messaging channel

Chat with your assistant and receive reminders and results in WeChat, Feishu or DingTalk. No public URL is needed.

**For WeChat**, open the workspace on a computer so you can scan the code with your phone.

1. Open Channels → Connect a channel → WeChat (频道管理 → 连接频道 → 微信).
2. Scan with your own WeChat account, confirm your identity and tap 保存连接设置 to save.
3. Once you see 监听中, send your assistant a private message in WeChat.

Each box connects to one channel. Assistant replies in the workspace also appear in that private chat.

<a id="remote"></a>

### Open the full workspace remotely

View tasks, open reports and download files from anywhere. You can also add Aladdin to your home screen.

Start on your home network. Make sure you’ve changed the initial device access code.

1. Sign in to [cpolar](https://www.cpolar.com/), complete identity verification and copy the token from the [dashboard](https://dashboard.cpolar.com/auth).
2. In More → Settings → Remote access (更多 → 设置 → 远程访问), paste the token. Leave 使用 NII 固定入口 checked and tap 开启远程访问.
3. When you see 固定入口已同步, tap **Copy permanent link** (复制固定入口). Open the full link in your phone’s browser and unlock with the same device access code.

Save the complete **NII link**, including everything after `#`. The temporary cpolar URL below it can change.

<details>
<summary>Which link should I copy?</summary>

<p align="center"><a href="docs/guide/remote.png"><img src="docs/guide/remote.png" width="288" alt="Use 复制固定入口 under the first URL on your own box."></a></p>
</details>

<a id="install"></a>

#### Add Aladdin to your home screen (optional)

Open the NII link in your regular browser. Tap 安装到桌面 on the lamp page and follow the prompts. If the app asks you to connect your box on first launch, paste the same full link.

<a id="help"></a>

## Troubleshooting

**Setup page won’t open?** Check your phone is still on the box’s hotspot. If there’s a certificate warning, check the instructions supplied with the box before entering any credentials.

**Can’t join home Wi-Fi?** Check your password. Rescan or enter the network name manually. Try compatibility mode (兼容模式) if available.

**Lost the workspace address?** Rejoin the hotspot, copy the Wi-Fi address from the setup page, then switch back to the same home network as the box. If you changed routers, set up Wi-Fi again first.

**No reply in WeChat?** Try the same message in the workspace, then check the channel shows 监听中.

**Can’t connect from outside?** At home, open Settings → Remote access and check the connection and NII link sync status. If you reset the link, update your bookmark.

**Can’t find the install button?** Open the full NII link in your browser. If the workspace opens automatically, tap 安装到桌面 under Settings → Remote access.

---

Keep codes, keys and private links safe. External model providers receive relevant content and may charge for API use. cpolar relays remote traffic. Enabling the permanent link registers the box’s public key and public URL with NII.

[Install it yourself](INSTALL.en.md) · [Report a problem](https://github.com/NII-AI-Labs/personal-agent-live-in-TV/issues)
