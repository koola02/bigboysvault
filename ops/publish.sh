#!/usr/bin/env bash
# Every 5 minutes: auto-publish (the owner, 5 Dec 2026, so work done from the iPad goes live by itself).
# When GitHub's master has moved past what was last published, and GitHub's tests for that change have all passed,
# run ops/deploy.sh: back up the database, publish with Fly, check the site answers.
# Tests that fail: one alert per change, nothing is published. Tests still running: wait for the next run.
# The last published change is kept in ~/bbv/published.sha. A new VM starts from what is on GitHub now
# (it is assumed live), so turning this on never republishes old code.
. "$(dirname "$0")/lib.sh"
one_at_a_time
: "${REPO_DIR:=$(dirname "$OPS_DIR")}"
: "${GH_REPO:=koola02/bigboysvault}"
BRANCH="${PUBLISH_BRANCH:-master}"
DONE_FILE="$DATA_DIR/published.sha"; FAILED_FILE="$DATA_DIR/publish-failed.sha"
export GIT_TERMINAL_PROMPT=0

HEAD_SHA="$(timeout 60 git -C "$REPO_DIR" ls-remote origin "refs/heads/$BRANCH" | cut -f1)"
[ -n "$HEAD_SHA" ] || { log "could not read $BRANCH from GitHub; trying again next time"; exit 0; }
if [ ! -s "$DONE_FILE" ]; then
  echo "$HEAD_SHA" > "$DONE_FILE"; log "first run: ${HEAD_SHA:0:7} counted as already live"; exit 0
fi
[ "$HEAD_SHA" = "$(cat "$DONE_FILE")" ] && exit 0
[ "$HEAD_SHA" = "$(cat "$FAILED_FILE" 2>/dev/null || true)" ] && exit 0

# GitHub's checks for that change (public project: no sign-in needed).
STATE="$(curl -sS --max-time 30 -H 'Accept: application/vnd.github+json' "https://api.github.com/repos/$GH_REPO/commits/$HEAD_SHA/check-runs?per_page=50" | python3 -c '
import json, sys
runs = json.load(sys.stdin).get("check_runs", [])
if not runs: print("none")
elif any(r["status"] != "completed" for r in runs): print("running")
elif all(r["conclusion"] in ("success", "skipped", "neutral") for r in runs): print("passed")
else: print("failed " + ", ".join(r["name"] for r in runs if r["conclusion"] not in ("success", "skipped", "neutral")))
' 2>/dev/null || echo error)"

case "$STATE" in
  running|none|error) log "${HEAD_SHA:0:7}: GitHub's tests are $STATE; waiting"; exit 0 ;;
  failed*)
    echo "$HEAD_SHA" > "$FAILED_FILE"
    alert "Not published: GitHub's tests failed for ${HEAD_SHA:0:7} (${STATE#failed }). The site stays as it was. See https://github.com/$GH_REPO/actions"
    exit 0 ;;
esac

log "${HEAD_SHA:0:7}: tests passed; publishing"
if bash "$OPS_DIR/deploy.sh" "$BRANCH" "$HEAD_SHA"; then
  echo "$HEAD_SHA" > "$DONE_FILE"
  done_ok "Published ${HEAD_SHA:0:7}: $(git -C "$DATA_DIR/deploy-src" log -1 --format=%s "$HEAD_SHA" 2>/dev/null | cut -c1-120)"
else
  echo "$HEAD_SHA" > "$FAILED_FILE"
  alert "Publishing ${HEAD_SHA:0:7} failed (tests had passed). See $LOG_DIR/publish.log on the VM."
fi
trim_logs
