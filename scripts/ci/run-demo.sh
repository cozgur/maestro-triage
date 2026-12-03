#!/usr/bin/env bash
# Runs the demo corpus (ci/flows/demo/<PLATFORM>): SESSIONS sessions, session
# i with -e RUN=i, and writes run-meta.json into each session folder. Sessions
# 1-4 test release 2.3.0 (build 2.3.0-412), sessions 5-8 release 2.4.0 (build
# 2.4.0-431), the same ids on Android and iOS.
# Expects MAESTRO_OUT (absolute), SESSIONS, PLATFORM (android|ios); for iOS
# also SIM_UDID.
set -uo pipefail

maestro --version
if [ "$PLATFORM" = "android" ]; then
  model=$(adb shell getprop ro.product.model | tr -d '\r')
  os=$(adb shell getprop ro.build.version.release | tr -d '\r')
  device=()
else
  model=$(xcrun simctl list devices -j | python3 -c 'import json,sys,os; d=json.load(sys.stdin)["devices"]; print(next(x["name"] for v in d.values() for x in v if x["udid"]==os.environ["SIM_UDID"]))')
  os=$(xcrun simctl list devices -j | python3 -c 'import json,sys,os; d=json.load(sys.stdin)["devices"]; print(next(k.split("SimRuntime.")[1].replace("iOS-","").replace("-",".") for k,v in d.items() for x in v if x["udid"]==os.environ["SIM_UDID"]))')
  device=(--device "$SIM_UDID")
fi
echo "device: $model / $os"

mkdir -p "$MAESTRO_OUT"
for i in $(seq 1 "$SESSIONS"); do
  echo "=== session $i of $SESSIONS ($PLATFORM)"
  ws="$RUNNER_TEMP/demo-workspace-$i"
  rm -rf "$ws" && mkdir -p "$ws"
  cp ci/flows/demo/"$PLATFORM"/*.yaml "$ws/"
  cp -R ci/flows/demo/"$PLATFORM"/data "$ws/data"
  if [ "$i" -ge 5 ]; then cp ci/flows/demo/"$PLATFORM"/variants/app-permissions.v2.yaml "$ws/app-permissions.yaml"; fi
  build="2.3.0-412"; if [ "$i" -ge 5 ]; then build="2.4.0-431"; fi

  before=$(ls "$MAESTRO_OUT")
  maestro ${device[@]+"${device[@]}"} test --test-output-dir "$MAESTRO_OUT" -e RUN="$i" "$ws"
  echo "maestro test exit code: $?"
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
  "buildId": "$build",
  "suiteLabel": "settings-demo",
  "platform": "$PLATFORM",
  "deviceModel": "$model",
  "osVersion": "$os"
}
JSON
  sleep 2
done
