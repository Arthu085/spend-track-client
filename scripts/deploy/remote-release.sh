#!/usr/bin/env bash
set -euo pipefail
umask 022

readonly sha_pattern='^[0-9a-f]{40}$'

fail() {
  echo "remote-release: $*" >&2
  exit 1
}

usage() {
  echo "Usage: DEPLOY_PATH=<directory> [KEEP_RELEASES=5] remote-release.sh deploy <sha> <archive.tar.gz>" >&2
  echo "       DEPLOY_PATH=<directory> remote-release.sh switch <sha>" >&2
  exit 2
}

require_sha() {
  [[ $1 =~ $sha_pattern ]] || fail "invalid release '$1': expected a full 40-character lowercase commit SHA"
}

current_release() {
  if [[ -L $current ]]; then
    basename -- "$(readlink -- "$current")"
  fi
}

switch_current() {
  local link=$deploy_path/.current.tmp
  ln -sfn -- "releases/$1" "$link"
  mv -T -- "$link" "$current"
  echo "current -> releases/$1"
}

copy_missing_assets() {
  local source=$1/assets target=$2/assets file relative copied=0
  [[ -d $source ]] || return 0
  while IFS= read -r -d '' file; do
    relative=${file#"$source"/}
    if [[ ! -e $target/$relative ]]; then
      mkdir -p -- "$(dirname -- "$target/$relative")"
      cp -p -- "$file" "$target/$relative"
      copied=$((copied + 1))
    fi
  done < <(find "$source" -type f -print0)
  echo "Copied $copied asset(s) from release $(basename -- "$1")"
}

normalize_permissions() {
  find "$1" -type d -exec chmod 755 {} +
  find "$1" -type f -exec chmod 644 {} +
}

prune_releases() {
  local active name rank=0
  active=$(current_release)
  while IFS= read -r name; do
    rank=$((rank + 1))
    if ((rank > keep_releases)) && [[ $name != "$active" ]]; then
      rm -rf -- "${releases:?}/$name"
      echo "Removed release $name"
    fi
  done < <(
    find "$releases" -mindepth 1 -maxdepth 1 -type d -regextype posix-extended -regex '.*/[0-9a-f]{40}' -printf '%T@ %f\n' |
      sort -rn |
      cut -d ' ' -f 2
  )
}

deploy_release() {
  local sha=$1 archive=$2 active
  require_sha "$sha"
  [[ -f $archive ]] || fail "archive '$archive' not found"

  local target=$releases/$sha staging=$releases/$sha.tmp
  active=$(current_release)
  [[ $active != *.tmp ]] || fail "current points to the unfinished release $active; switch to a complete release first"

  mkdir -p -- "$releases"
  find "$releases" -mindepth 1 -maxdepth 1 -name '*.tmp' -exec rm -rf -- {} +
  mkdir -- "$staging"
  tar -xzf "$archive" -C "$staging" --no-same-owner --no-same-permissions
  [[ -f $staging/index.html ]] || fail "archive has no index.html"

  if [[ -n $active && -d $releases/$active ]]; then
    copy_missing_assets "$releases/$active" "$staging"
  fi
  normalize_permissions "$staging"
  touch -- "$staging"

  if [[ $active == "$sha" ]]; then
    switch_current "$sha.tmp"
    rm -rf -- "$target"
    cp -al -- "$staging" "$target"
    switch_current "$sha"
    rm -rf -- "$staging"
  else
    rm -rf -- "$target"
    mv -T -- "$staging" "$target"
    switch_current "$sha"
  fi

  prune_releases
}

switch_release() {
  local sha=$1
  require_sha "$sha"
  [[ -f $releases/$sha/index.html ]] || fail "release $sha does not exist in $releases"
  switch_current "$sha"
}

deploy_path=${DEPLOY_PATH:-}
[[ $deploy_path == /* ]] || fail "DEPLOY_PATH must be an absolute path"
[[ -d $deploy_path ]] || fail "DEPLOY_PATH '$deploy_path' is not a directory"
keep_releases=${KEEP_RELEASES:-5}
[[ $keep_releases =~ ^[1-9][0-9]*$ ]] || fail "KEEP_RELEASES must be a positive integer"
releases=$deploy_path/releases
current=$deploy_path/current

case ${1:-} in
  deploy)
    (($# == 3)) || usage
    archive=$3
    trap 'rm -f -- "$archive"' EXIT
    deploy_release "$2" "$archive"
    ;;
  switch)
    (($# == 2)) || usage
    switch_release "$2"
    ;;
  *)
    usage
    ;;
esac
