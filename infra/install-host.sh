#!/usr/bin/env bash
# The release's deploy.sh calls this with its extracted host directory and /.
# A temporary root lets the rehearsal exercise the same installer without systemd.
set -euo pipefail
source_dir="${1:?missing release host directory}"
root="${2:?missing host root}"
stamp="$root/etc/fire-watch/host.sha256"
files=(backup.conf fire-watch-diskguard.service fire-watch-diskguard.timer fire-watch.service
       fw-diskguard fw-notify-failure fw-notify-failure@.service fw-provision fw-restore-drill)

destination() {
  case "$1" in
    backup.conf) printf '%s/etc/fire-watch/backup.env' "$root" ;;
    *.service|*.timer) printf '%s/etc/systemd/system/%s' "$root" "$1" ;;
    *) printf '%s/usr/local/sbin/%s' "$root" "$1" ;;
  esac
}

# Never take filenames or installation paths from the checksum file.
inventory() {
  local name path digest
  for name in "${files[@]}"; do
    if [[ "$1" == release ]]; then path="$source_dir/$name"; else path="$(destination "$name")"; fi
    [[ -f "$path" && ! -L "$path" ]] || return 1
    digest="$(sha256sum <"$path")" || return 1
    printf '%s  %s\n' "${digest%% *}" "$name"
  done
}

verify() {
  local manifest=$2
  if [[ ! -f "$manifest" || -L "$manifest" ]] || ! inventory "$1" | cmp -s - "$manifest"; then
    echo "deploy: $1 host payload missing or differs from its manifest" >&2
    exit 1
  fi
}

verify release "$source_dir/SHA256SUMS"
if [[ -e "$stamp" || -L "$stamp" ]]; then
  verify installed "$stamp"
else
  if [[ -s "$root/srv/fire-watch/last_good" ]]; then
    echo "deploy: existing release without installed host manifest" >&2
    exit 1
  fi
  for name in "${files[@]}"; do
    path="$(destination "$name")"
    if [[ -e "$path" || -L "$path" ]]; then
      echo "deploy: unmanaged host file $path, refusing to overwrite" >&2
      exit 1
    fi
  done
fi

# All checks precede the first write. Replace each file on its own filesystem
# and commit the new baseline only after verifying the installed bytes.
replace_file() {
  local tmp
  tmp="$(mktemp "$2.XXXXXXXX")"
  install -m "$3" "$1" "$tmp"
  mv -f "$tmp" "$2"
}
for name in "${files[@]}"; do
  case "$name" in
    backup.conf) mode=0640 ;;
    *.service|*.timer) mode=0644 ;;
    *) mode=0750 ;;
  esac
  replace_file "$source_dir/$name" "$(destination "$name")" "$mode"
done
verify installed "$source_dir/SHA256SUMS"
replace_file "$source_dir/SHA256SUMS" "$stamp" 0640
