#!/usr/bin/env bash
# Publish Road School. Same steps as kids-kit/tools/ship.sh (that script only knows
# owen-puzzles and mason-vehicles): refuse if origin has newer road-school/kit
# commits, copy the shared lock into kit/, refresh the clip list, bump the offline
# cache (with the bundled audio in the asset list), smoke-test, commit ONLY
# road-school/, then push (unless SHIP_NO_PUSH=1) and check the live sw.js.
set -euo pipefail
GAME=road-school
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
cd "$ROOT"
MSG="${1:-}"

if git remote get-url origin >/dev/null 2>&1; then
  git fetch origin --quiet || true
  BRANCH="$(git rev-parse --abbrev-ref HEAD)"
  if git rev-parse --verify "origin/$BRANCH" >/dev/null 2>&1; then
    AHEAD="$(git log --oneline HEAD.."origin/$BRANCH" -- "$GAME" kids-kit 2>/dev/null | wc -l | tr -d ' ')"
    if [[ "$AHEAD" != "0" ]]; then
      echo "FAIL: origin/$BRANCH has newer commits for $GAME or kids-kit; pull first:" >&2
      git log --oneline HEAD.."origin/$BRANCH" -- "$GAME" kids-kit >&2
      exit 1
    fi
  fi
fi

node kids-kit/tools/sync-kit.js "$GAME"
node "$GAME/tools/build.js" ${RS_AUDIO_SRC:+"$RS_AUDIO_SRC"}

SW="$GAME/sw.js"
OLD=""; [[ -f "$SW" ]] && OLD="$(sed -n "s/^var CACHE='\([^']*\)';/\1/p" "$SW" | head -1)"
if [[ "$OLD" =~ ^(.*)-v([0-9]+)$ ]]; then NEW_CACHE="${BASH_REMATCH[1]}-v$((BASH_REMATCH[2] + 1))"; else NEW_CACHE="${GAME}-v1"; fi
node kids-kit/tools/write-sw.js "$GAME" "$NEW_CACHE" "$(node -e "process.stdout.write(JSON.stringify(require('./$GAME/sw-assets.json')))")"
echo "cache ${OLD:-none} -> $NEW_CACHE"

PORT="$(python3 - "${SHIP_PORT:-8765}" <<'PY'
import socket,sys
p=int(sys.argv[1])
for n in range(p,p+20):
    s=socket.socket()
    try:
        s.bind(("127.0.0.1",n)); s.close(); print(n); break
    except OSError: continue
PY
)"
python3 -m http.server "$PORT" --bind 127.0.0.1 >/tmp/road-school-http.log 2>&1 &
HTTP_PID=$!
trap 'kill $HTTP_PID >/dev/null 2>&1 || true' EXIT
for i in $(seq 1 20); do curl -sf "http://127.0.0.1:$PORT/$GAME/" >/dev/null && break; sleep 0.2; done
node "$GAME/tests/run.js" smoke "http://127.0.0.1:$PORT/$GAME/"
kill $HTTP_PID >/dev/null 2>&1 || true; trap - EXIT

git add -A "$GAME/index.html" "$GAME/sw.js" "$GAME/sw-assets.json" "$GAME/manifest.webmanifest" "$GAME/icon.svg" "$GAME/kit" "$GAME/voice.js" "$GAME/voice2.js" "$GAME/tests" "$GAME/tools" "$GAME/README.md"
if git diff --cached --quiet; then echo "FAIL: nothing to commit" >&2; exit 1; fi
if git diff --cached --name-only | grep -v "^$GAME/" ; then echo "FAIL: staged files outside $GAME/" >&2; exit 1; fi
git commit -q -m "${MSG:-$GAME $NEW_CACHE}"
echo "committed $(git rev-parse --short HEAD) cache=$NEW_CACHE"

if [[ "${SHIP_NO_PUSH:-}" == "1" ]]; then echo "SHIP_NO_PUSH=1; committed locally, not pushed. cache=$NEW_CACHE"; exit 0; fi
git push origin HEAD || { echo "FAIL: git push failed; commit is local. CACHE=$NEW_CACHE" >&2; exit 1; }
LIVE="https://kjk89.github.io/$GAME/"
for i in $(seq 1 36); do
  sleep 5
  if curl -sf "${LIVE}sw.js?t=$i" | grep -q "var CACHE='${NEW_CACHE}'"; then echo "SHIP OK $GAME $NEW_CACHE $LIVE"; exit 0; fi
done
echo "FAIL: live site did not serve $NEW_CACHE in time" >&2; exit 1
