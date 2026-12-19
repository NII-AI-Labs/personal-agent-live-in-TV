#!/usr/bin/env bash
# Run from an empty download directory using a trusted copy of these tools.
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd -P)
tag=v0.3.0-rc.58
mirror=https://huanneiquan-pub.oss-cn-shanghai.aliyuncs.com/releases/aladdin-community
github=https://github.com/NII-AI-Labs/personal-agent-live-in-TV/releases/download
name=personal-agent-rk3528-full.tgz
case ${1:-auto} in
  auto) sources=("$mirror" "$github") ;;
  oss) sources=("$mirror") ;;
  github) sources=("$github") ;;
  *) echo 'Usage: bash download.sh [auto|oss|github]' >&2; exit 2 ;;
esac
tmp=$(mktemp -d ./.aladdin-XXXXXXXX)
trap 'rm -r -- "$tmp"' EXIT
get() {
  curl --disable --fail --show-error --silent --location --proto '=https' --proto-redir '=https' \
    --connect-timeout 10 --speed-time 30 --speed-limit 1024 --max-time 1800 \
    --max-filesize "$3" --output "$2" "$1"
}
for base in "${sources[@]}"; do
  echo "Downloading $tag from $base"
  if get "$base/$tag/$name.sha256" "$tmp/$name.sha256" 256 &&
     get "$base/$tag/$name.sig" "$tmp/$name.sig" 64 &&
     get "$base/$tag/$name" "$tmp/$name" 734003200 &&
     bash "$here/verify-install.sh" "$tmp/$name" &&
     [[ $(tar -xzOf "$tmp/$name" VERSION) == "${tag#v}" ]]; then
    for suffix in '' .sha256 .sig; do
      mv -f "$tmp/$name$suffix" "$name$suffix"
    done
    echo "Verified $tag"
    exit 0
  fi
  echo "Download or verification failed for $base" >&2
done
echo '请从其他设备下载完整包、.sha256 和 .sig，在盒子上离线验签。' >&2
exit 1
