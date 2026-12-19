#!/usr/bin/env bash
# The public verifier checks the download before running this script.
set -euo pipefail
cd "$(dirname "$0")"
[[ "$(id -u)" == 0 && "$(uname -m)" == aarch64 ]] || { echo 'Requires root on ARM64 Linux'; exit 1; }
if [[ $# != 1 || ${1:-} != --accept-license ]]; then
  echo "社区版仅限个人非商业使用。请先阅读 PERSONAL-LICENSE.txt，再通过 verify-install.sh 验签并确认许可。" >&2
  exit 2
fi
test -s PERSONAL-LICENSE.txt
test -s licenses/THIRD-PARTY.md
node_bin="${NODE_BIN:-$PWD/runtime/node}"
if [[ -z "${NODE_BIN:-}" && ! -f "$node_bin" ]]; then node_bin="$(command -v node || true)"; fi
[[ -x "$node_bin" && -f dist/server.mjs && -d node_modules/playwright-core ]] || { echo 'Missing Node runtime or package'; exit 1; }
"$node_bin" -e 'const [major,minor]=process.versions.node.split(".").map(Number); if(major<22||(major===22&&minor<16))process.exit(1);require("node:sqlite")'
prefix=/opt/rk-personal-agent
etc=/etc/rk-personal-agent
unit=/etc/systemd/system/rk-personal-agent.service
install -d -m 755 "$prefix" "$etc"
if [[ ! -f $etc/access-code ]]; then
  (umask 077; printf '12345\n' > "$etc/access-code")
fi
if [[ ! -e $etc/runtime.env ]]; then
  printf 'HOST=127.0.0.1\nPORT=8787\n' > "$etc/runtime.env"
fi
if [[ ! -d $prefix/extra/execution ]]; then
  if [[ ! -d ${EXECUTION_DIR:-$PWD/execution} ]]; then
    echo "Supply an execution package or set EXECUTION_DIR with Python 3.13 and ARM64 wheels." >&2
    exit 1
  fi
  bash setup-python.sh "${EXECUTION_DIR:-$PWD/execution}"
fi
release=$(mktemp -d "$prefix/release-XXXXXXXX")
install -m755 "$node_bin" "$release/node"
cp -R dist node_modules licenses PERSONAL-LICENSE.txt VERSION update.mjs update-service.mjs "$release/"
mkdir "$release/portal"
cp portal/{index.html,box.js,access.css,lamp.png} "$release/portal/"
chmod -R a+rX "$release"
systemd-run --wait --pipe --collect -p DynamicUser=yes -p NoNewPrivileges=yes -p ProtectSystem=strict -p ProtectHome=yes -p PrivateTmp=yes "$release/node" "$release/dist/server.mjs" --check-execution
# Check the service environment, not the installer's desktop. Browsing is optional.
if ! systemd-run --quiet --wait --pipe --collect -p DynamicUser=yes -p NoNewPrivileges=yes -p ProtectHome=yes -p PrivateTmp=yes \
  -p "EnvironmentFile=$etc/runtime.env" /bin/sh -s <<'CHECK_BROWSER'
if [ -z "${DISPLAY:-}" ]; then
  for tool in Xvfb xvfb-run xauth; do
    command -v "$tool" >/dev/null || exit 1
  done
fi
for bin in "${BROWSER_PATH:-}" /usr/bin/chromium /usr/bin/chromium-browser /usr/bin/google-chrome; do
  case "${bin##*/}" in headless[-_]shell|chrome[-_]headless[-_]shell) continue ;; esac
  if [ -f "$bin" ] && [ -x "$bin" ]; then exit 0; fi
done
exit 1
CHECK_BROWSER
then
  echo 'AI 浏览器依赖检查未通过。工作台将继续安装。请检查 BROWSER_PATH 和完整版 Chromium，无屏设备还需安装 xvfb 和 xauth。' >&2
fi
previous="$(readlink "$prefix/current" || true)"
if [[ -f $unit ]]; then cp -p "$unit" "$release/previous.service"; fi
getent group rk-agent-update >/dev/null || groupadd --system rk-agent-update
cat > /etc/systemd/system/rk-personal-agent-update.socket <<'UNIT'
[Unit]
Description=Local application update socket
[Socket]
ListenStream=/run/rk-personal-agent-update.sock
SocketMode=0660
SocketGroup=rk-agent-update
RemoveOnStop=yes
[Install]
WantedBy=sockets.target
UNIT
cat > /etc/systemd/system/rk-personal-agent-update.service <<'UNIT'
[Unit]
Description=Verify and switch signed Personal Agent application releases
[Service]
ExecStart=/opt/rk-personal-agent/current/node /opt/rk-personal-agent/current/update-service.mjs
NoNewPrivileges=yes
PrivateTmp=yes
ProtectHome=yes
ProtectSystem=strict
ReadWritePaths=/opt/rk-personal-agent
UMask=0022
MemoryMax=384M
TasksMax=48
UNIT
cat > "$unit" <<'UNIT'
[Unit]
Description=Personal Agent Community workspace
After=network.target
[Service]
DynamicUser=yes
SupplementaryGroups=rk-agent-update
StateDirectory=rk-personal-agent
StateDirectoryMode=0700
WorkingDirectory=/opt/rk-personal-agent/current
EnvironmentFile=/etc/rk-personal-agent/runtime.env
Environment=DATA_DIR=/var/lib/rk-personal-agent
Environment=HOME=/var/lib/rk-personal-agent
Environment=XDG_CACHE_HOME=/var/lib/rk-personal-agent/.cache
LoadCredential=access-code:/etc/rk-personal-agent/access-code
Environment=USE_DEVICE_CREDENTIAL=1
ExecStart=/opt/rk-personal-agent/current/node dist/server.mjs
NoNewPrivileges=yes
PrivateTmp=yes
ProtectSystem=strict
ProtectHome=yes
TemporaryFileSystem=/run/pa-scratch:size=320M,mode=1777,nosuid,nodev
Environment=EXECUTION_TMP=/run/pa-scratch
MemoryHigh=1800M
MemoryMax=2400M
TasksMax=480
# Let the workspace flush its Chromium profile before systemd reaps remaining children.
KillMode=mixed
Restart=on-failure
RestartSec=5
UMask=0077
[Install]
WantedBy=multi-user.target
UNIT
bash ./install-hotspot.sh
ln -sfn "$release" "$prefix/current"
systemctl daemon-reload
systemctl enable --now rk-personal-agent-update.socket
systemctl enable rk-personal-agent
check_ready() {
  local port host
  port=$(sed -n 's/^PORT=//p' "$etc/runtime.env" | tail -1)
  host=$(sed -n 's/^HOST=//p' "$etc/runtime.env" | tail -1)
  [[ -n "$host" && "$host" != 0.0.0.0 ]] || host=127.0.0.1
  for _ in {1..35};do
    if systemctl is-active --quiet rk-personal-agent && curl --max-time 2 -fs "http://$host:${port:-8787}/health" | grep -q '"ok":true';then return 0; fi
    sleep 1
  done
  return 1
}
if systemctl restart rk-personal-agent && check_ready; then
  echo "Ready. Check $etc/runtime.env for network settings. Change the initial code in Settings > Device."
else
  systemctl stop rk-personal-agent
  if [[ -f $release/previous.service ]];then cp -p "$release/previous.service" "$unit";systemctl daemon-reload;fi
  if [[ -n $previous ]]; then ln -sfn "$previous" "$prefix/current"; systemctl start rk-personal-agent; fi
  echo 'Startup failed. Inspect journalctl -u rk-personal-agent.'
  exit 1
fi
