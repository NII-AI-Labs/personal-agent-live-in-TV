<p align="center">
  <sub><img src="docs/logo.svg" width="22" height="22" alt=""></sub>
  <strong>Aladdin</strong> · <a href="https://github.com/NII-AI-Labs">NII-AI-Labs</a> · <a href="README.md">简体中文</a>
</p>

![Aladdin, a Personal Agent that runs locally on a TV box](docs/aladdin.webp)

<h2 align="center">Your Personal Agent lives on your TV box</h2>

<p align="center">
  Your agent runs locally. Your personal data is stored on the box.<br>
  <strong>A CNY 230 DIY hardware budget is about <a href="#hardware-budget">1/30</a> the price of a Mac mini.</strong>
</p>

<p align="center">
  <a href="https://github.com/NII-AI-Labs/personal-agent-live-in-TV/releases/tag/v0.3.0-rc.58"><img src="docs/download-en.svg" width="96" alt="Download the Community Edition"></a>
  <a href="INSTALL.en.md"><img src="docs/guide-en.svg" width="84" alt="Install guide"></a>
  <a href="https://www.goofish.com/item?id=1106529715855&amp;categoryId=125952002" title="Buy a TV box with Aladdin preinstalled"><img src="docs/xianyu-en.svg" width="98" alt="Buy a preconfigured box on Xianyu"></a><br>
  <a href="https://huanneiquan-pub.oss-cn-shanghai.aliyuncs.com/releases/aladdin-community/v0.3.0-rc.58/aladdin-install.sh">China mirror</a>
</p>

<p align="center">
  <strong>Have a preinstalled box? <a href="GUIDE.en.md">Open the illustrated setup guide</a></strong> · <a href="https://nii-ai-labs.com/en/aladdin/guide/">Read on the NII site</a> · <a href="https://nii-ai-labs.com/en/aladdin/guide/aladdin.pdf">Offline PDF</a><br>
  <a href="GUIDE.en.md#wifi">Connect Wi-Fi</a> · <a href="GUIDE.en.md#model">Connect a model</a> · <a href="GUIDE.en.md#wechat">Use WeChat</a> · <a href="GUIDE.en.md#remote">Set up remote access</a> · <a href="GUIDE.en.md#install">Install the web app</a>
</p>

![The workspace shows a task list, an illustrated cycling itinerary for Erhai Lake, and a conversation with a downloadable checklist](docs/assistant.png)

<p align="center"><sub>A cycling itinerary and a downloadable checklist in the Chinese workspace. Screenshots use sample data.</sub></p>

## One assistant, one workspace

Start on your phone and close the tab. Your RK3528 TV box keeps working. Open the same workspace on your computer to check progress, ask for changes or download the result. No platform account or online activation is required.

<p align="center">
  <img width="31%" alt="Assistant organizing a camping trip" src="docs/followup.png">
  <img width="31%" alt="Tasks with search and status filters" src="docs/tasks.png">
  <img width="31%" alt="Task conversation with a preview card and downloadable checklist" src="docs/tools.png">
</p>

### Assistant · Follow up over time

> Sort our camping gear into shelter, cooking and warm clothing. Once we pick a date, remind me to buy groceries.

See what needs your reply and what’s scheduled. Ask for a packing spreadsheet in the conversation, open the linked task, and choose which preferences to keep in long-term memory. Give the assistant a name in chat or change it in Assistant settings.

Try “Send me a US market recap every morning at 8” or “Watch flights from Shanghai to Haikou for next Friday and let me know when fares drop.” The assistant explains when it will check and when it will notify you. When the assistant delivers a report, you can open the preview right below its summary. If you connect a chat channel, you also receive the report as an HTML file. Other attachments are limited to files linked in the reply.

Open More → Schedules to check the next run, change the frequency or pause. The box uses its own time zone and keeps working after you close the page. Each check may incur model fees.

### Tasks · Start work directly

> Plan a leisurely half-day ride along the west shore of Erhai Lake. Pick three stops, leave time for coffee and give me a checklist I can use offline.

On your phone, open Tasks and type a request. Tap the lamp for more examples, then tap an example to get a draft you can edit before sending. On desktop, you can also use the new task form. Tasks can browse the web, search your knowledge base, run Python and Bash, and create documents, spreadsheets and presentations. Search by title or filter by status to pick up where you left off.

### Manage your workspace

Assistant and task conversations open with the latest 30 messages. Scroll up to read earlier messages or down the task list to load more tasks. Search covers all task and result titles. To free space, save any files you want to keep, then choose Manage in the task list, select tasks and confirm deletion.

On mobile, tap the top-left menu for task history. The bottom bar switches between Tasks, Assistant and More. Open More for schedules, the knowledge base, channels, resources, the AI browser and settings. Tap the close button at the top right to return to your conversation.

In Resources you can import skills, edit and test connections, and select resources for your next message. Tap the preview card above the conversation to open a result. The card collapses when you type. Click, scroll or type in the browser at any time. If a site needs you to sign in, the assistant will ask in the conversation.

The box stores your conversations, files and long-term memory. Tasks use your configured chat model for visual checks. When a task needs to inspect an image, chart or web page, the workspace sends the relevant image or screenshot to that provider.

## Hardware budget

**Already own a compatible TV box? You can skip the hardware purchase.** For a new setup, here’s an example with a CNY 230 budget.

![Hardware budget example. CNY 230 for an RK3528 box is about one thirtieth of the CNY 6,999 starting price of an M6 Mac mini.](docs/budget.svg)

CNY 230 ÷ [CNY 6,999](https://www.apple.com.cn/newsroom/2026/08/apple-unveils-powerful-mac-mini-with-m6-and-m5-pro/) ≈ **3.3%**. The baseline is Apple’s launch price for the M6 Mac mini in mainland China. This compares hardware purchase costs only. Box prices vary, the machines differ in computing power, and electricity and model API usage are extra.

| Tested on | R69MAX TV box |
| --- | --- |
| Hardware | Quad-core RK3528, 4 GB RAM, 32 GB storage |
| System | ARM64 Linux with systemd. No Docker, monitor or dedicated GPU required. |
| Workspace service | About 149 MiB in one idle sample of the service alone |
| Tasks tested | Searching local documents, creating and editing PowerPoint files, checking layouts, running Python and Bash |

The box runs tasks, manages files and hosts the browser. **You supply the API for model inference.** Browsing, document conversion and concurrent tasks use more memory. We haven’t established a minimum RAM requirement.

## Get started

**Preinstalled box** · Start with the [setup guide](GUIDE.en.md). Steps 1–4 are enough for local use. WeChat works without a public URL.

**Installing the software yourself**

1. **Check your system.** You need compatible ARM64 Linux. Stock Android cannot run the installer. See [device and network requirements](INSTALL.en.md).
2. **Download and verify.** Follow the [installation guide](INSTALL.en.md#verify-and-install) for v0.3.0-rc.58. The installer tries the Shanghai mirror, then GitHub. Future releases support [online and offline updates](INSTALL.en.md#application-updates).
3. **Connect your model.** [Open the workspace](INSTALL.en.md#open-the-workspace), change the access code and enter your API base URL, model name and key under Settings → Model services. Save and test the connection.

The workspace and assistant engine are **closed source** and free for [personal, noncommercial use](PERSONAL-LICENSE.txt). The device tools, installer and SDK are open source under the [MIT license](LICENSE).

## Tools for developers

| Resource | What you can do |
| --- | --- |
| [MCP SDK](sdk/README.md) (Chinese) | Connect a read-only tool with Node.js and no third-party runtime dependencies |
| [Device scripts](device/rk3528/) | Set up Python, systemd, and the hotspot and network portal on compatible firmware |
| [Package verifier](verify-install.sh) | Check the signature and digest against the [release public key](release-ed25519.pub) before extraction |
| [Service controls](agentctl) | Run `bash agentctl status` to find the workspace address and service status |

<details>
<summary><strong>Run your first MCP tool</strong> · No app or model required</summary>

Try the temperature converter on any computer with Node.js 22.16 or later.

```sh
git clone https://github.com/NII-AI-Labs/personal-agent-live-in-TV.git
cd personal-agent-live-in-TV/sdk
node --test
node examples/server.mjs
```

The example listens on loopback only. To connect it to the app, run it on the same box as the workspace. Under Resource management → MCP, add `http://127.0.0.1:8791/mcp`, enable it and test the connection. With a tool-capable model, create a task to convert 25°C. Expect 77°F.

</details>

<details>
<summary><strong>Development, testing and maintenance</strong></summary>

Run these commands from the repository root. Verification tests require OpenSSL 3. The portal’s Python tests require aiohttp. Set `TEST_BROWSER` to the full path of a local Chromium or Chrome executable to run browser tests.

```sh
npm ci
npm test
npm run portal:build
python3 -m unittest discover -s device/rk3528/hotspot
python3 -m unittest discover -s device/rk3528/portal/tests
```

The network portal requires a hotspot and a network control service supplied by compatible firmware. On standard Linux, use the system’s networking tools. To install the workspace, use the full release package. Once active tasks have finished, an administrator can run `sudo bash agentctl restart` to restart the workspace.

</details>

## Data and licensing

The AI browser connects directly from the box. The assistant and each task use their own browser for searches and reading source pages. Open the floating browser preview in the conversation to see and interact with the same tab. Anyone with workspace access, including remote users, and tasks on the box can open sites on the local network. Local and remote access use the same device code. Change the initial code under Settings → Device before enabling remote access. Share it only with people you trust.

Conversations, files and settings live on the box. Your model provider receives the content it needs to process each request. If you enable image generation, transcription, text-to-speech, chat channels, web browsing or cpolar remote access, the corresponding services also receive relevant data. Fees may apply.

The first time you set up cpolar under **Settings → Remote access**, the optional [NII entry](entry/README.md) is selected so you get both a stable bookmark and the current tunnel URL. Uncheck it before connecting to use cpolar alone. Existing installations can enable it manually. No NII account is required. The box registers its public key and current cpolar URL with the directory. Your access code and tunnel token stay off the directory. Bookmark the full link copied from Settings. After cpolar rotates the address, reopen the bookmark and unlock the box. Replace the bookmark if you reset the entry.

The [MIT license](LICENSE) covers the public tools, SDK, examples and developer documentation and permits commercial use. Third-party dependencies retain their own licenses. The [community application](PERSONAL-LICENSE.txt) core source is private. Product names, trademarks, icons, banners and screenshots are outside the tools’ MIT license.

[NII-AI-Labs](https://github.com/NII-AI-Labs) maintains Aladdin. Use [Issues](https://github.com/NII-AI-Labs/personal-agent-live-in-TV/issues) for feedback or to request a commercial contact. Keep keys, access codes, private files, remote URLs, personal contact details and confidential business information out of public posts.
