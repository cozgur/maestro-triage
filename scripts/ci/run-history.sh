#!/usr/bin/env bash
# Runs the history corpus: SESSIONS sessions, session i with -e SESSION=i.
# Expects MAESTRO_OUT (absolute path), SESSIONS and VARIANT (with-meta|no-meta).
# with-meta writes run-meta.json into each session (build-a for sessions 1-4,
# build-b after); no-meta writes none.
set -uo pipefail

maestro --version
model=$(adb shell getprop ro.product.model | tr -d '\r')
release=$(adb shell getprop ro.build.version.release | tr -d '\r')
echo "device: $model / Android $release"

mkdir -p "$MAESTRO_OUT"
for i in $(seq 1 "$SESSIONS"); do
  echo "=== session $i of $SESSIONS ($VARIANT)"
  ws="$RUNNER_TEMP/history-workspace-$i"
  rm -rf "$ws" && mkdir -p "$ws"
  cp ci/flows/history/*.yaml "$ws/"
  # Real definition change: grows-a-step gains a step from session 5 on.
  if [ "$i" -ge 5 ]; then cp ci/flows/history/variants/grows-a-step.v2.yaml "$ws/grows-a-step.yaml"; fi

  before=$(ls "$MAESTRO_OUT")
  maestro test --test-output-dir "$MAESTRO_OUT" -e SESSION="$i" "$ws"
  code=$?
  echo "maestro test exit code: $code"
  if [ "$code" -eq 0 ]; then
    echo "Expected a non-zero exit code (always-fails fails in every session)."
    exit 1
  fi
  session=$(comm -13 <(echo "$before") <(ls "$MAESTRO_OUT"))
  if [ "$(echo "$session" | wc -w)" -ne 1 ]; then
    echo "Expected exactly one new session folder, got: $session"
    exit 1
  fi
  if [ "$VARIANT" = "with-meta" ]; then
    build="build-a"; if [ "$i" -ge 5 ]; then build="build-b"; fi
    cat > "$MAESTRO_OUT/$session/run-meta.json" <<JSON
{
  "version": 1,
  "commit": "${GITHUB_SHA:-unknown}",
  "branch": "${GITHUB_REF_NAME:-unknown}",
  "buildId": "$build",
  "suiteLabel": "maestro-triage-history",
  "platform": "android",
  "deviceModel": "$model",
  "osVersion": "$release"
}
JSON
  fi
  sleep 2
done
