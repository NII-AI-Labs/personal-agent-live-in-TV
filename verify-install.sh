#!/usr/bin/env bash
# Run this copy from the trusted tools repository, before unpacking an archive.
set -euo pipefail
usage() {
  echo 'bash verify-install.sh PACKAGE.tgz [--install --accept-license]' >&2
  exit 2
}
[[ $# == 1 || ( $# == 3 && ${2:-} == --install && ${3:-} == --accept-license ) ]] || usage
pkg=$1
name=${pkg##*/}
case "$name" in
  personal-agent.tgz|personal-agent-linux-arm64.tgz|personal-agent-rk3528-full.tgz) ;;
  *) usage ;;
esac
here=$(cd "$(dirname "$0")" && pwd -P)
key="$here/release-ed25519.pub"
[[ -f $key && -f $pkg && -f $pkg.sha256 && -f $pkg.sig ]] || { echo '缺少安装包、校验文件、签名或可信公钥。' >&2; exit 1; }
umask 077
if [[ $# == 3 ]]; then
  [[ $(id -u) == 0 && $(uname -s) == Linux && $(uname -m) == aarch64 ]] || { echo '请在 ARM64 Linux 上以 root 安装。' >&2; exit 1; }
  tmp=$(mktemp -d /var/tmp/personal-agent.XXXXXXXX)
else
  tmp=$(mktemp -d)
fi
trap 'rm -rf -- "$tmp"' EXIT
cp -- "$pkg.sha256" "$tmp/digest"
cp -- "$pkg.sig" "$tmp/signature"
[[ $(wc -c < "$tmp/signature") -eq 64 ]] || { echo '签名长度无效。' >&2; exit 1; }
openssl pkeyutl -verify -rawin -pubin -inkey "$key" -in "$tmp/digest" -sigfile "$tmp/signature" >/dev/null || {
  echo '签名不匹配，已停止。' >&2; exit 1;
}
# Use the same private copy for verification and extraction, including under sudo.
cp -- "$pkg" "$tmp/archive"
digest=$(openssl dgst -sha256 -binary "$tmp/archive" | od -An -v -tx1 | tr -d '[:space:]')
printf '%s  %s\n' "$digest" "$name" | cmp -s - "$tmp/digest" || {
  echo '文件内容或文件名与签名不符，已停止。' >&2; exit 1;
}
if [[ -n ${PA_EXPECTED_VERSION:-} && $(tar -xzOf "$tmp/archive" VERSION) != "$PA_EXPECTED_VERSION" ]]; then
  echo "安装包版本不匹配。" >&2
  exit 1
fi
echo "已验证发布签名和 SHA-256  $name  $digest"
if [[ $# == 3 ]]; then
  mkdir "$tmp/payload"
  # Do not let the private temporary umask make the installed service unreadable.
  umask 022
  tar --no-same-owner -xzf "$tmp/archive" -C "$tmp/payload"
  bash "$tmp/payload/install.sh" --accept-license
fi
