#!/usr/bin/env bash
# Publish one kids game: bump the offline cache, smoke-test, commit only that
# game (plus kids-kit if it changed), push, and verify the live page.
set -euo pipefail

usage() {
  echo "usage: ./kids-kit/tools/ship.sh <vehicle-play|owen-puzzles|mason-vehicles> [commit-message]" >&2
  exit 2
}

GAME="${1:-}"
[[ "$GAME" == "vehicle-play" || "$GAME" == "owen-puzzles" || "$GAME" == "mason-vehicles" ]] || usage
SHIFT_MSG="${2:-}"

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
cd "$ROOT"

if [[ ! -d "$GAME" ]]; then
  echo "FAIL: $GAME folder is missing in $ROOT" >&2
  exit 1
fi

# Don't trampole over a newer published version.
if git rev-parse --is-inside-work-tree >/dev/null 2>&1; then
  if git remote get-url origin >/dev/null 2>&1; then
    git fetch origin --quiet || true
    BRANCH="$(git rev-parse --abbrev-ref HEAD)"
    if git rev-parse --verify "origin/$BRANCH" >/dev/null 2>&1; then
      if ! git merge-base --is-ancestor HEAD "origin/$BRANCH" 2>/dev/null; then
        # we have local commits not on origin — fine
        true
      fi
      AHEAD="$(git log --oneline HEAD.."origin/$BRANCH" -- "$GAME" 'kids-kit' 2>/dev/null | wc -l | tr -d ' ')"
      if [[ "$AHEAD" != "0" ]]; then
        echo "FAIL: origin/$BRANCH has newer commits for $GAME or kids-kit. Pull/rebase those first so this ship will not overwrite them:" >&2
        git log --oneline HEAD.."origin/$BRANCH" -- "$GAME" 'kids-kit' >&2
        exit 1
      fi
    fi
  fi
fi

node kids-kit/tools/sync-kit.js "$GAME"

# Bump CACHE name: prefix-vN -> prefix-vN+1. If sw.js is not yet generated, start at v1.
SW="$GAME/sw.js"
if [[ -f "$SW" ]] && grep -q "var CACHE=" "$SW"; then
  OLD="$(sed -n "s/^var CACHE='\\([^']*\\)';/\\1/p" "$SW" | head -1)"
else
  OLD=""
fi
if [[ "$OLD" =~ ^(.*)-v([0-9]+)$ ]]; then
  PREFIX="${BASH_REMATCH[1]}"
  NUM="${BASH_REMATCH[2]}"
  NEW_CACHE="${PREFIX}-v$((NUM + 1))"
elif [[ -n "$OLD" ]]; then
  NEW_CACHE="${OLD}-v2"
else
  NEW_CACHE="${GAME}-v1"
fi
if [[ "$GAME" == "owen-puzzles" || "$GAME" == "mason-vehicles" ]]; then
  # These folders are only redirects into Vehicle Play now; keep their redirect worker, just bump its cache.
  sed -i "s/^var CACHE='[^']*';/var CACHE='${NEW_CACHE}';/" "$SW"
  echo "wrote $SW (redirect worker) CACHE=$NEW_CACHE"
else
  node kids-kit/tools/write-sw.js "$GAME" "$NEW_CACHE"
fi
echo "cache $OLD -> $NEW_CACHE"

# Smoke tests against a local server of the repo root.
PORT="${SHIP_PORT:-8765}"
# If the port is busy, pick another.
if command -v python3 >/dev/null; then
  PORT="$(python3 - "$PORT" <<'PY'
import socket,sys
p=int(sys.argv[1])
for n in range(p,p+20):
    s=socket.socket(); s.setsockopt(socket.SOL_SOCKET,socket.SO_REUSEADDR,1)
    try:
        s.bind(("127.0.0.1",n)); s.close(); print(n); break
    except OSError:
        continue
else:
    raise SystemExit("no free port")
PY
)"
fi
python3 -m http.server "$PORT" --bind 127.0.0.1 >/tmp/kids-kit-http.log 2>&1 &
HTTP_PID=$!
cleanup() { kill "$HTTP_PID" >/dev/null 2>&1 || true; }
trap cleanup EXIT
for i in 1 2 3 4 5 6 7 8 9 10; do
  curl -sf "http://127.0.0.1:$PORT/$GAME/" >/dev/null && break
  sleep 0.2
done
URL="http://127.0.0.1:$PORT/$GAME/"
echo "smoke $URL"
node kids-kit/tests/run.js "$GAME" smoke "$URL"
cleanup
trap - EXIT

# Stage only this game's published files plus the kit if it changed.
# (whole folder, so mode subfolders like vehicle-play/puzzles/ ship too; .gitignore still applies)
git add -A "$GAME"
[[ -f "$GAME/README.md" ]] && git add "$GAME/README.md"
# kit + tests (never screenshots or node_modules; those are gitignored)
git add kids-kit
# If the repo root README mentions the kit, include it when changed.
[[ -f README.md ]] && git add README.md || true
[[ -f .gitignore ]] && git add .gitignore || true
# Site root redirect page (points at vehicle-play/ since 2026-12-07) -- index.html stage
[[ -f index.html ]] && git add index.html || true

if git diff --cached --quiet; then
  echo "FAIL: nothing to commit (cache bump should have changed sw.js)" >&2
  exit 1
fi

MSG="${SHIFT_MSG:-${GAME} ${NEW_CACHE}: ship via kids-kit (shared lock, tests, publish helper)}"
git commit -m "$MSG"

# Push
if [[ "${SHIP_NO_PUSH:-}" == "1" ]]; then
  echo "SHIP_NO_PUSH=1; committed locally, not pushed. cache=$NEW_CACHE"
  exit 0
fi

push_ok=0
if git push origin HEAD; then
  push_ok=1
elif command -v gh >/dev/null && gh auth status >/dev/null 2>&1; then
  gh auth setup-git >/dev/null 2>&1 || true
  git push origin HEAD && push_ok=1
fi
if [[ "$push_ok" != "1" ]]; then
  echo "FAIL: git push failed. Commit is local. Set GITHUB_TOKEN or run gh auth login, then: git push origin HEAD" >&2
  echo "CACHE=$NEW_CACHE" >&2
  exit 1
fi

LIVE="https://kjk89.github.io/${GAME}/"
echo "waiting for $LIVE to serve $NEW_CACHE"
ok=0
for i in $(seq 1 36); do
  sleep 5
  CODE="$(curl -s -o /tmp/kids-kit-live-index.html -w '%{http_code}' "$LIVE" || true)"
  SWCODE="$(curl -s -o /tmp/kids-kit-live-sw.js -w '%{http_code}' "${LIVE}sw.js?t=${i}" || true)"
  if [[ "$CODE" == "200" && "$SWCODE" == "200" ]] && grep -q "var CACHE='${NEW_CACHE}'" /tmp/kids-kit-live-sw.js; then
    echo "live 200, sw.js is $NEW_CACHE (after $((i*5))s)"
    ok=1
    break
  fi
  echo "  try $i: page=$CODE sw=$SWCODE cache=$(grep -o "CACHE='[^']*'" /tmp/kids-kit-live-sw.js 2>/dev/null || echo none)"
done
if [[ "$ok" != "1" ]]; then
  echo "FAIL: live site did not serve $NEW_CACHE with HTTP 200 in time" >&2
  exit 1
fi
echo "SHIP OK $GAME $NEW_CACHE $LIVE"
