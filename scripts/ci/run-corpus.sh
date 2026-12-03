#!/usr/bin/env bash
# Runs the corpus flows RUNS times, one Maestro session per run.
# Expects MAESTRO_OUT (absolute path) and RUNS to be set.
set -uo pipefail

echo "XDG_STATE_HOME=${XDG_STATE_HOME-<unset>}"
echo "maestro --version:"
maestro --version
echo "device: $(adb shell getprop ro.product.model) / Android $(adb shell getprop ro.build.version.release) / API $(adb shell getprop ro.build.version.sdk)"

mkdir -p "$MAESTRO_OUT"
for i in $(seq 1 "$RUNS"); do
  echo "=== run $i of $RUNS"
  maestro test --test-output-dir "$MAESTRO_OUT" ci/flows/corpus
  code=$?
  echo "maestro test exit code: $code"
  # Two flows fail on purpose, so every run must exit non-zero.
  if [ "$code" -eq 0 ]; then
    echo "Expected a non-zero exit code (seeded failures)."
    exit 1
  fi
  # Session folders are named to the second; keep runs apart.
  sleep 2
done
