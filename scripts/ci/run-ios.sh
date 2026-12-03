#!/usr/bin/env bash
# Runs the iOS corpus flows RUNS times on a booted simulator, one Maestro
# session per run, and drops a run-meta.json into each new session folder.
# Expects MAESTRO_OUT (absolute path), RUNS and SIM_UDID to be set.
set -uo pipefail

maestro --version
model=$(xcrun simctl list devices -j | python3 -c 'import json,sys,os; d=json.load(sys.stdin)["devices"]; print(next(x["name"] for v in d.values() for x in v if x["udid"]==os.environ["SIM_UDID"]))')
os=$(xcrun simctl list devices -j | python3 -c 'import json,sys,os; d=json.load(sys.stdin)["devices"]; print(next(k.split("SimRuntime.")[1].replace("iOS-","").replace("-",".") for k,v in d.items() for x in v if x["udid"]==os.environ["SIM_UDID"]))')
echo "device: $model / iOS $os ($SIM_UDID)"

mkdir -p "$MAESTRO_OUT"
for i in $(seq 1 "$RUNS"); do
  echo "=== run $i of $RUNS"
  before=$(ls "$MAESTRO_OUT")
  maestro --device "$SIM_UDID" test --test-output-dir "$MAESTRO_OUT" ci/flows/ios
  code=$?
  echo "maestro test exit code: $code"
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
  "suiteLabel": "maestro-triage-ios-corpus",
  "platform": "ios",
  "deviceModel": "$model",
  "osVersion": "$os"
}
JSON
  sleep 2
done
