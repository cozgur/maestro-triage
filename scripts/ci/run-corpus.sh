#!/usr/bin/env bash
# Runs the corpus flows RUNS times, one Maestro session per run, and drops a
# run-meta.json into each new session folder.
# Expects MAESTRO_OUT (absolute path), RUNS and SECRET_MARKER to be set.
set -uo pipefail

echo "XDG_STATE_HOME=${XDG_STATE_HOME-<unset>}"
echo "maestro --version:"
maestro --version
model=$(adb shell getprop ro.product.model | tr -d '\r')
release=$(adb shell getprop ro.build.version.release | tr -d '\r')
sdk=$(adb shell getprop ro.build.version.sdk | tr -d '\r')
echo "device: $model / Android $release / API $sdk"

mkdir -p "$MAESTRO_OUT"
for i in $(seq 1 "$RUNS"); do
  echo "=== run $i of $RUNS"
  before=$(ls "$MAESTRO_OUT")
  maestro test --test-output-dir "$MAESTRO_OUT" -e SECRET_MARKER="$SECRET_MARKER" ci/flows/corpus
  code=$?
  echo "maestro test exit code: $code"
  # Some flows fail on purpose, so every run must exit non-zero.
  if [ "$code" -eq 0 ]; then
    echo "Expected a non-zero exit code (seeded failures)."
    exit 1
  fi
  session=$(comm -13 <(echo "$before") <(ls "$MAESTRO_OUT"))
  if [ "$(echo "$session" | wc -w)" -ne 1 ]; then
    echo "Expected exactly one new session folder, got: $session"
    exit 1
  fi
  cat > "$MAESTRO_OUT/$session/run-meta.json" <<JSON
{
  "version": 1,
  "commit": "${GITHUB_SHA:-unknown}",
  "branch": "${GITHUB_REF_NAME:-unknown}",
  "buildId": "${GITHUB_RUN_ID:-unknown}-${GITHUB_RUN_ATTEMPT:-1}-run$i",
  "suiteLabel": "maestro-triage-corpus",
  "platform": "android",
  "deviceModel": "$model",
  "osVersion": "$release"
}
JSON
  # Session folders are named to the second; keep runs apart.
  sleep 2
done
