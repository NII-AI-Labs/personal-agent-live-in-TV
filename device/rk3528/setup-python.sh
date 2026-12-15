#!/bin/bash
# Install a new, immutable Python runtime from a prepared ARM64 wheelhouse.
set -euo pipefail
[[ $(id -u) == 0 && $(uname -m) == aarch64 ]]
source_dir=$(realpath "$1")
runtime=/opt/rk-personal-agent/extra/execution
manifest=$(realpath "$(dirname "$0")/wheels.sha256")
[[ $runtime == /* && ! -e $runtime && -x $source_dir/python-base/bin/python3.13 ]]
(cd "$source_dir"; sha256sum --quiet -c "$manifest")
if ! [[ -x /usr/bin/bwrap || -x $source_dir/bw/usr/bin/bwrap ]]; then echo "Missing bubblewrap" >&2; exit 1; fi
install -d -m755 "$runtime"
trap 'if [[ -e "$runtime/.installing" ]]; then mv "$runtime" "$runtime.failed-$"; fi' EXIT
touch "$runtime/.installing"
cp -R "$source_dir/python-base" "$runtime/"
chown -R root:root "$runtime"
chmod -R go-w,a+rX "$runtime"
if [[ ! -x /usr/bin/bwrap && -x $source_dir/bw/usr/bin/bwrap ]]; then
  install -m755 "$source_dir/bw/usr/bin/bwrap" "$runtime/bwrap"
else
  test -x /usr/bin/bwrap
fi
envdir=$runtime/python
"$runtime/python-base/bin/python3.13" -I -m venv "$envdir"
py=$envdir/bin/python3.13
"$py" -I -m pip --isolated install --disable-pip-version-check --no-index --find-links="$source_dir/wheels" --no-deps --no-cache-dir -q -r "$(dirname "$0")/python-locked.txt"
"$py" -I -m pip --isolated check
OPENBLAS_NUM_THREADS=1 "$py" -I - <<'PY'
import cv2, numpy, pandas, scipy, openpyxl, pptx, docx, pypdf, pdfplumber, matplotlib, reportlab, sklearn, fastapi, cairosvg
print("Python packages validated")
PY
chmod -R go-w,a+rX "$runtime"

rm "$runtime/.installing"
