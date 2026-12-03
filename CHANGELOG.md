# Changelog

All notable changes. The JSON output shape is unstable until 0.1.0.

## 0.0.1 (unreleased)

First preview.

- Reads Maestro per-flow output (`manifest.json`, `commands.json`) from many
  sessions; tested with Maestro 2.7.0 and 2.13.0 on Android and 2.13.0 on iOS.
- Flow health across runs: flaky flow (needs a build id), changed with
  build, mixed outcomes, recovered on retry (inferred).
- Failure signatures with status (new, recurring, resurfaced, inactive,
  since first run), failure classes with evidence, step hotspots, flow
  definition changes.
- Terminal summary, one self-contained HTML report, JSON, Markdown for
  `$GITHUB_STEP_SUMMARY`, and `maestro-triage demo`.
- Read-only on input folders; secrets from `--env`, `MAESTRO_*` variables and
  `inputText` are redacted; no network calls, no telemetry.
