#!/usr/bin/env bash
# Runs the trial flows once and checks the exit code.
# Expects MAESTRO_OUT to be set to an absolute path.
set -uo pipefail

echo "XDG_STATE_HOME=${XDG_STATE_HOME-<unset>}"
echo "maestro --version:"
maestro --version
echo "device: $(adb shell getprop ro.product.model) / Android $(adb shell getprop ro.build.version.release) / API $(adb shell getprop ro.build.version.sdk)"

mkdir -p "$MAESTRO_OUT"
maestro test --test-output-dir "$MAESTRO_OUT" ci/flows/trial
code=$?
echo "maestro test exit code: $code"

# One flow fails on purpose, so a non-zero exit is the expected result.
if [ "$code" -eq 0 ]; then
  echo "Expected a non-zero exit code (one flow is meant to fail)."
  exit 1
fi
