#!/usr/bin/env bash
# Integrate only with firmware that supplies the management AP and local network daemon.
set -euo pipefail
cd "$(dirname "$0")"
units=/etc/systemd/system
etc=/etc/rk-personal-agent
prefix=/opt/rk-personal-agent
for required in "$units"/nuwa-{device,network,hotspot}.service /opt/nuwa-device/{hotspot.py,web.py,public/{index.html,box.js,box.css}} /etc/nuwa-device/{name,cert.pem,admin-key,ap-key}; do
  if [[ ! -f $required ]]; then
    echo 'No compatible provisioning firmware. Skipping hotspot integration.'
    exit 0
  fi
done
if ! systemctl is-enabled --quiet nuwa-hotspot.service || ! systemctl is-enabled --quiet nuwa-device.service; then
  echo 'Provisioning disabled. Leaving the network unchanged.'
  exit 0
fi
command -v hostapd_cli >/dev/null
command -v iw >/dev/null
/usr/bin/python3 -I -B -c 'import aiohttp; import ast, pathlib; [ast.parse(pathlib.Path(p).read_text()) for p in ("portal/web.py", "hotspot/rename.py")]'
getent group rk-pa-hotspot >/dev/null || groupadd --system rk-pa-hotspot
install -d -m755 "$etc"/{portal,hotspot} "$prefix/hotspot" "$units"/{nuwa-hotspot,nuwa-device,rk-personal-agent}.service.d

# Store only the files we replace. The firmware identity, passwords, station
# profiles and certificates are never rewritten, even on the first install.
backup=$(mktemp -d)
ap="$units/nuwa-hotspot.service.d/personal-workspace.conf"
web="$units/nuwa-device.service.d/personal-workspace.conf"
app="$units/rk-personal-agent.service.d/hotspot.conf"
sock="$units/rk-pa-hotspot.socket"
unit="$units/rk-pa-hotspot@.service"
files=("$ap" "$web" "$app" "$sock" "$unit" "$prefix/hotspot/rename.py" "$etc/portal/"{web.py,index.html,box.js,access.css,lamp.png})
for f in "${files[@]}"; do
  if [[ -f $f ]]; then cp -p --parents "$f" "$backup"; fi
done
changed_ap=0
rollback() {
  trap - ERR
  set +e
  echo 'Restoring previous provisioning files.' >&2
  if [[ ! -e $backup$sock ]]; then systemctl disable --now rk-pa-hotspot.socket; fi
  for f in "${files[@]}"; do
    if [[ -f $backup$f ]]; then cp -p "$backup$f" "$f"; else rm -f -- "$f"; fi
  done
  systemctl daemon-reload
  if (( changed_ap )); then systemctl restart nuwa-hotspot.service; fi
  systemctl restart nuwa-device.service
  exit 1
}
trap 'rm -r -- "$backup"' EXIT
trap rollback ERR

if [[ ! -e $etc/hotspot/ssid ]]; then
  printf 'Personal-Agent\n' > "$etc/hotspot/ssid"
  changed_ap=1
fi
chmod 644 "$etc/hotspot/ssid"
install -m644 portal/{web.py,index.html,box.js,access.css,lamp.png} "$etc/portal/"
install -m644 hotspot/rename.py "$prefix/hotspot/"
cat > "$ap" <<'UNIT'
[Service]
BindReadOnlyPaths=/etc/rk-personal-agent/hotspot/ssid:/etc/nuwa-device/name
UNIT
if ! cmp -s "$ap" "$backup$ap"; then changed_ap=1; fi
cat > "$web" <<'UNIT'
[Service]
SupplementaryGroups=rk-pa-hotspot
BindReadOnlyPaths=/etc/rk-personal-agent/portal/web.py:/opt/nuwa-device/web.py
BindReadOnlyPaths=/etc/rk-personal-agent/portal/index.html:/opt/nuwa-device/public/index.html
BindReadOnlyPaths=/etc/rk-personal-agent/portal/box.js:/opt/nuwa-device/public/box.js
UNIT
cat > "$app" <<'UNIT'
[Service]
RuntimeDirectory=rk-pa-workspace
RuntimeDirectoryMode=0755
SupplementaryGroups=rk-pa-hotspot
UNIT
cat > "$sock" <<'UNIT'
[Unit]
Description=Personal Agent hotspot settings
[Socket]
ListenStream=/run/rk-pa-hotspot.sock
SocketMode=0660
SocketGroup=rk-pa-hotspot
Accept=yes
MaxConnections=4
RemoveOnStop=yes
[Install]
WantedBy=sockets.target
UNIT
cat > "$unit" <<'UNIT'
[Unit]
Description=Apply a local management hotspot name
[Service]
Type=exec
ExecStart=/usr/bin/python3 -I -B /opt/rk-personal-agent/hotspot/rename.py
StandardInput=socket
StandardOutput=socket
StandardError=journal
NoNewPrivileges=yes
ProtectHome=yes
ProtectSystem=strict
ReadWritePaths=/etc/rk-personal-agent/hotspot
PrivateTmp=yes
RestrictAddressFamilies=AF_UNIX AF_NETLINK AF_INET AF_INET6
UMask=0077
RuntimeMaxSec=29s
TimeoutStopSec=2s
UNIT
systemctl daemon-reload
systemctl enable --now rk-pa-hotspot.socket
if (( changed_ap )); then
  systemctl restart nuwa-hotspot.service
  for _ in {1..16}; do
    if [[ -e /run/nuwa-hotspot/ready ]]; then break; fi
    sleep 1
  done
  test -f /run/nuwa-hotspot/ready
  cmp -s "$etc/hotspot/ssid" "/proc/$(systemctl show -p MainPID --value nuwa-hotspot.service)/root/etc/nuwa-device/name"
fi
systemctl restart nuwa-device.service
ready() {
  # install.sh switches the current release only after this service is ready.
  local css=portal/access.css
  if [[ -f $prefix/current/portal/access.css ]]; then css=$prefix/current/portal/access.css; fi
  for _ in {1..12}; do
    if curl --max-time 2 --noproxy '*' -fsS --cacert /etc/nuwa-device/cert.pem https://192.168.4.1/access.css 2>/dev/null | cmp -s - "$css"; then return 0; fi
    sleep 1
  done
  return 1
}
ready
trap - ERR
