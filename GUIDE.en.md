# Aladdin · Set up your TV box

[Back to the project](README.en.md) · [Read this guide on the web](https://nii-ai-labs.com/en/aladdin/guide/) · [简体中文](GUIDE.md)

**[Save the offline PDF](https://nii-ai-labs.com/en/aladdin/guide/aladdin.pdf) before you switch networks.** Your phone may lose internet access while connected to the box.

If Aladdin came preinstalled, have your phone, the setup card that came with the box, your home Wi-Fi password and a model API key ready. Plug the box into power. You can leave the TV, keyboard and Ethernet cable disconnected. If you’re installing the software yourself, start with the [installation guide](INSTALL.en.md).

**Complete steps 1–4 to get your first reply and start using Aladdin at home.** For messages on the go, set up WeChat. For the full workspace away from home, set up remote access and install the web app. You can use both.

[1 Hotspot](#wifi) · [2 Home Wi-Fi](#network) · [3 Unlock](#unlock) · [4 Model](#model) · [5 WeChat](#wechat) · [6 Remote access](#remote) · [7 Install the app](#install) · [Troubleshooting](#help)

> **Check your version.** The screenshots show preinstalled version `rc.44`. The addresses and QR codes are examples. Use the ones on your own screen. If your phone’s bottom bar says Tools (工具), tap it wherever this guide says More (更多). The older `rc.10` uses a separate remote password. Upgrade to `rc.58` to use the permanent NII link and install the Aladdin web app. To check your version, open Settings → Device (设置 → 设备) on your home network.

<a id="wifi"></a>

## 1. Connect your phone to the box’s hotspot

1. Power on the box and wait for **Personal-Agent** to appear in your phone’s Wi-Fi list. If someone renamed the hotspot, look for the name on the setup card or the name you chose.
2. Tap the hotspot. If prompted, enter the hotspot password supplied with your box. If your phone says there’s no internet, choose Stay connected or Use this network anyway.
3. Open your phone’s browser and type `https://192.168.4.1/` in the **address bar**. If a small sign-in window opens and closes by itself, stay on the hotspot and open the address in your regular browser.
4. Enter the code from your setup card in Device management code (设备管理码) and tap Open settings (进入设置). If you don’t have the code, ask the person who supplied the box.

**Continue when you see Network connections (网络连接).** Use this page to configure the box or look up your workspace address. If you see a certificate warning, verify the hotspot name, address and certificate instructions supplied with the box. Don’t enter any passwords if you’re unsure.

<a id="network"></a>

## 2. Connect the box to your home Wi-Fi

1. On the setup page, expand Set up Wi-Fi (设置 Wi-Fi). Choose your home network under Nearby networks (附近的网络). If it’s missing, tap Scan again (重新扫描). For a hidden network, select Enter network name manually (手动输入网络名称).
2. Enter **your home Wi-Fi password** and tap Connect and save (连接并保存). If the connection fails, check the password. You can also select Compatibility mode, 2.4 GHz only (兼容模式（仅连接 2.4 GHz）) and try again.
3. Wait for Wi-Fi setup complete (Wi-Fi 配网成功). If the page disconnects briefly, reconnect your phone to the box’s hotspot and reopen `https://192.168.4.1/` to check the status.

<p align="center"><a href="docs/guide/wifi.png"><img src="docs/guide/wifi.png" width="288" alt="Select your home Wi-Fi network, enter the router password and connect"></a></p>

4. Under Setup complete · Open the workspace (配网成功 · 打开助理工作台) or Local network access (局域网访问), find the **Wi-Fi row** and tap Copy address (复制地址). Keep the initial `http://` and the port at the end, usually `:8787/`.
5. **Switch your phone back to the home Wi-Fi network you just selected.** Paste the full address into your browser’s address bar. You can also scan the QR code on your setup page with another device already on the same home network.

<p align="center"><a href="docs/guide/address.png"><img src="docs/guide/address.png" width="288" alt="Copy your box’s Wi-Fi workspace address before switching networks on your phone. The QR code shown is an example"></a></p>

**When you see Device access code (设备访问码), you’ve reached the workspace.** The box remembers your home network. Bookmark the local address. If your router assigns a new address, copy it from the setup page again.

<a id="unlock"></a>

## 3. Unlock the workspace and change your access code

1. Enter the device access code and tap Unlock (解锁). A fresh installation usually starts with `12345`. If the box came with a different code or you’ve changed it, use the current code.
2. On a phone, tap More → Settings → Device (更多 → 设置 → 设备) in the bottom bar. On a computer, open Settings → Device (设置 → 设备) from the workspace navigation.
3. Under Device access code (设备访问码), enter your current code, enter the new code twice and tap Change access code (修改访问码). Save it in your password manager. Newer versions accept 5–64 characters. Codes are case-sensitive and cannot start or end with spaces. If your version requires 5–12 digits, follow the instructions on the screen.
4. Open your local workspace address in another browser and check that the new code works. On newer versions, other devices will need to unlock the workspace again.

| When you see this prompt | What to enter |
| --- | --- |
| Password to join the box’s hotspot | The hotspot password supplied with the box |
| Device management code on the setup page | The code on your setup card |
| Password under Set up Wi-Fi (设置 Wi-Fi) | Your home Wi-Fi password |
| Device access code in the workspace | The new code you set in this step |

<a id="model"></a>

## 4. Connect a model and send your first message

1. Enable API access in your model provider’s dashboard, check that you have enough credit, then create and copy your API key. Choose an OpenAI-compatible model that supports tool calls and image input. For example, open the [DeepSeek platform](https://platform.deepseek.com/api_keys) and follow its [official guide](https://api-docs.deepseek.com/) to get your key and model name.
2. In the workspace, open More → Settings → Model services (更多 → 设置 → 模型服务). Find Chat and tool calls (对话与工具调用). If you use a different provider, use its values for all three fields.

| Field | DeepSeek example |
| --- | --- |
| API base URL (接口根地址) | `https://api.deepseek.com` without `/chat/completions` |
| Model name (模型名称) | `deepseek-flash`. Use the model ID currently listed by your provider. |
| API Key | Paste your own API key. Enter it again if you change the base URL. |

<p align="center"><a href="docs/guide/model.png"><img src="docs/guide/model.png" width="288" alt="The three model settings and the Save and test model button"></a></p>

3. Tap Save and test model (保存并测试模型). Wait for Model connected (模型连接正常). If the test fails, check the base URL, model ID, API key and account balance. You can set up image generation and voice services later.
4. Close Settings, tap Assistant (助理) and send **What can you help me with? Tell me in one sentence.** After the reply, try **Make a packing list for a weekend camping trip and group it into three categories.**

**You can now use Aladdin at home.** Next time, connect to your home Wi-Fi and open your bookmark. Keep the box powered on and online. External model providers receive the content needed for your requests and may charge for API use.

- To give the assistant tasks in WeChat, continue to [step 5](#wechat). You can leave remote access off.
- To view tasks, files and the full workspace away from home, skip to [step 6](#remote).

<a id="wechat"></a>

## 5. Chat with your assistant in WeChat

**You can use WeChat without cpolar.** Open the local workspace on a computer or tablet so you can scan the QR code with your phone.

1. Open Channel management (频道管理) in the workspace. On a phone, go through More (更多). Tap Connect a channel (连接频道) and select WeChat (微信).
2. Open **your own WeChat account** and scan the workspace QR code with WeChat’s Scan (扫一扫) feature. Confirm on your phone. If the code expires, follow the prompts to generate a new one.
3. Wait for the workspace to verify your identity. Leave the connection enabled and tap Save connection settings (保存连接设置). When you see Listening (监听中), open the newly linked chat in WeChat.
4. Send **Hello, please reply “Connected.”** in that private chat. Once you get a reply, switch your phone from Wi-Fi to mobile data and send another message. Leave the box connected to the internet at home.

<p align="center"><a href="docs/guide/wechat.png"><img src="docs/guide/wechat.png" width="288" alt="Select WeChat in the Add channel dialog in Channel management"></a></p>

Newer versions support one channel per box. The assistant also sends workspace replies, reminders and task review results to this private chat. If the assistant needs more information, reply with text or an option number to continue the same task. Sign-ins, QR scans and approvals still require your attention in the workspace. When a report page is available, you receive a short summary followed by an HTML file. Save the file and open it in a browser. Other attachments are limited to files explicitly linked in the assistant’s reply.

> **If you see Add your first channel (添加第一个频道) or Bind to (绑定执行体)**, select WeChat (微信), set Bind to (绑定执行体) to Assistant (助理) and check Automatically reply with task results (自动回复任务结果). Scan the code, confirm and save. Version `rc.10` primarily replies to the current private message. It may not forward workspace messages or later task reviews. If you have multiple connections after an upgrade, remove the extras and enable the one you want to keep.

**If WeChat is all you need, you’re done.** For the full workspace away from home, continue to the next step.

<a id="remote"></a>

## 6. Open the full workspace away from home

Reconnect your phone or computer to your home Wi-Fi and open the local workspace. Make sure you’ve [changed your device access code](#unlock). Once enabled, remote traffic passes through cpolar. Keep your access code, token, links and QR codes private.

1. Register and sign in at [cpolar](https://www.cpolar.com/). Follow the prompts to verify your identity. Open the dashboard’s [authentication page](https://dashboard.cpolar.com/auth) and copy the full authentication token.
2. In the local workspace, open More → Settings → Remote access (更多 → 设置 → 远程访问). Paste the token into **cpolar Token**. Leave your cpolar account password out of this field.
3. Unless you’ve reserved a subdomain, leave Fixed subdomain (固定子域名) blank and keep Region (地区) set to `cn_top`. Select Use a permanent NII link (使用 NII 固定入口). The box registers its public key and current public address with NII. You don’t need an NII account.
4. Tap Enable remote access (开启远程访问). On first use, wait for the box to install the client automatically. To update an existing setup, tap Edit settings → Save and connect (修改配置 → 保存并连接). Wait for Connected (已连接) and Permanent link synced (固定入口已同步).
5. Under **Permanent NII link (NII 固定入口)**, tap Copy permanent link (复制固定入口). Save the complete link privately, including the `#` and the device ID after it. The Current cpolar address (当前 cpolar 地址) below it can change. Use it for temporary direct access.

<p align="center"><a href="docs/guide/remote.png"><img src="docs/guide/remote.png" width="288" alt="Copy your own permanent NII link at the top of Remote access. The cpolar address below can change"></a></p>

6. Turn off Wi-Fi on your phone and use mobile data to open the full link in your regular browser. Aladdin will look for your box automatically. If the lamp stays on the screen, rub it from side to side or tap Rub to open Aladdin (擦一擦，打开阿拉丁神灯). When prompted, enter the new access code from step 3 and check that your workspace opens.

> **If you only see Remote password (远程访问密码) and Remote login address (远程登录地址)**, version `rc.10` requires a separate remote password of 12–128 characters. It cannot consist entirely of digits or a single repeated character. Once connected, open the remote login address and enter that password. This version has no permanent NII link, so use the browser directly and skip step 7. On a newer version, if only the permanent link is missing, check that it’s enabled and synced.

<a id="install"></a>

## 7. Install Aladdin on your home screen or desktop

To install the web app (PWA), open **your permanent NII link** from step 6. Its address starts with `https://nii-ai-labs.com/go/#` followed by your device ID. The project website, this guide, the local workspace address and the temporary cpolar address won’t install the app for your box. If you opened the link in WeChat, copy it into your regular browser.

1. On the lamp or unlock screen, tap Install on device (安装到桌面). If you’re already in the workspace, open Settings → Remote access (设置 → 远程访问) and tap Install on device (安装到桌面). You can also tap Cancel connection (取消连接) while connecting or Back to the lamp (返回神灯) in the embedded workspace.
2. If you see Install Aladdin (安装阿拉丁神灯), tap it and confirm. You can also follow the instructions for your device below.

<p align="center"><a href="docs/guide/lamp.png"><img src="docs/guide/lamp.png" width="288" alt="Install Aladdin from the bottom of the lamp screen or rub the lamp to reconnect"></a></p>

<p align="center"><a href="docs/guide/install.png"><img src="docs/guide/install.png" width="288" alt="Choose the installation instructions for your phone or computer"></a></p>

### Android · Chrome

Open the **⋮** menu at the top right. Choose Add to Home screen or Install app. If you see Install and create shortcut, open it, choose Install and confirm. If the browser only offers a bookmark shortcut, open the complete permanent link in the latest Chrome. [Chrome instructions](https://support.google.com/chrome/answer/9658361?hl=en&co=GENIE.Platform%3DAndroid)

### iPhone or iPad · Safari

Open the permanent link in Safari, tap Share and scroll down to Add to Home Screen. If you see Open as Web App, leave it on, then tap Add. If the option is missing, use Edit Actions at the bottom of the share sheet to add it. [Apple instructions](https://support.apple.com/guide/iphone/iphea86e5236/ios)

### Computer · Chrome or Edge

Click the install icon on the right side of the address bar, or choose the option to install this site from your browser’s menu. Confirm the installation. [Chrome desktop instructions](https://support.google.com/chrome/answer/9658361?hl=en&co=GENIE.Platform%3DDesktop)

### Open the app for the first time

Close the browser tab and tap the Aladdin (阿拉丁神灯) icon. If you see Connect your box (连接你的盒子), tap Paste permanent link (粘贴固定入口), enter the complete NII link you saved, tap Save and use (保存并使用) and unlock when prompted. When your assistant conversation reappears, setup is complete. The icon saves the link. The box must stay online with remote access enabled.

<a id="help"></a>

## Troubleshooting

**Can’t open the setup page?** Check your phone’s Wi-Fi settings to make sure it’s still connected to the box’s hotspot. Turn off automatic network switching, then type `https://192.168.4.1/` in the browser’s address bar.

**Wi-Fi setup succeeded but the workspace won’t open?** Check that your phone is back on the same home network. Avoid guest networks. Copy the full address from the Wi-Fi row again, including the protocol and port. If the local address is missing, wait for the workspace to start. If the page says the workspace isn’t listening on the home network, ask your installer to check the [local network settings](INSTALL.en.md).

**Forgot the workspace address or changed routers?** Reconnect to the box’s hotspot and check the setup page for the latest local address. If you changed routers, repeat step 2. Newer versions with a remote access panel also show the remote address after you enter the management code.

**Works at home but won’t open when you’re away?** In the local workspace, open Settings → Remote access (设置 → 远程访问), tap Refresh status (刷新状态) and check that it’s connected. If the cpolar address changed, reopen your complete permanent link. You can also send the exact message **远程地址** in your linked private chat to get the current cpolar address. Resetting a permanent link invalidates the old one. Copy the new link and replace the one saved in the app.

**Want to turn off remote access?** In the local workspace, open Settings → Remote access (设置 → 远程访问), select Stop remote access (停止远程访问) and confirm. Remote sessions will end. You can still use WeChat if you linked it.

**No reply in WeChat?** Try the same message in Assistant (助理) in your local workspace. If the assistant replies there, check for Listening (监听中) and send a new private message from the linked WeChat account. If the workspace doesn’t reply either, [test your model again in step 4](#model).

For help, [open a project issue](https://github.com/NII-AI-Labs/personal-agent-live-in-TV/issues). Include your version, browser and the step where you got stuck. Hide access codes, API keys, private addresses and QR codes.
