# Facts about Maestro test output (CP0)

What Maestro writes to disk, checked against Maestro's source code and against
real output generated in this repo's CI.

## Evidence

**Source code:** Maestro CLI 2.13.0, tag `cli-2.13.0`, commit
`81492bbb1f57d4aa4745d4b985a422f2c738e211`.

**Real output** (GitHub Actions, ubuntu-24.04, Android emulator API 34
`google_apis` x86_64, device `sdk_gphone64_x86_64`, Android 14, Maestro
2.13.0 from the release zip with its SHA-256 verified, `maestro --version`
printed `2.13.0`):

- Trial run [47008904335](https://github.com/cozgur/maestro-triage/actions/runs/47008904335)
  (flows and workflow at commit
  [b59e6fa](https://github.com/cozgur/maestro-triage/tree/b59e6fa/ci/flows/trial)):
  1 session, 2 flows (1 passed, 1 failed). Uploaded `--test-output-dir` and
  `~/.maestro/tests`.
- Corpus run [47009559426](https://github.com/cozgur/maestro-triage/actions/runs/47009559426):
  3 sessions × 5 flows = 15 flow folders, 15 manifests. Per session: 3
  passed (one after a retry), 2 failed. Flows: [ci/flows/corpus](../ci/flows/corpus).

The corpus is committed at
[fixtures/corpus/android-api34-maestro-2.13.0](../fixtures/corpus/android-api34-maestro-2.13.0)
with device logs trimmed (see its NOTES.md); the untrimmed corpus is attached
to the `cp0` GitHub release. CI artifacts expire after 90 days.

**Source files** (all at tag `cli-2.13.0`):

- `BL`  = [BundleLayout.kt](https://github.com/mobile-dev-inc/Maestro/blob/cli-2.13.0/maestro-orchestra/src/main/kotlin/maestro/orchestra/debug/BundleLayout.kt)
- `AG`  = [ArtifactsGenerator.kt](https://github.com/mobile-dev-inc/Maestro/blob/cli-2.13.0/maestro-orchestra/src/main/kotlin/maestro/orchestra/debug/ArtifactsGenerator.kt)
- `TOW` = [TestOutputWriter.kt](https://github.com/mobile-dev-inc/Maestro/blob/cli-2.13.0/maestro-orchestra/src/main/kotlin/maestro/orchestra/debug/TestOutputWriter.kt)
- `FDO` = [FlowDebugOutput.kt](https://github.com/mobile-dev-inc/Maestro/blob/cli-2.13.0/maestro-orchestra/src/main/kotlin/maestro/orchestra/debug/FlowDebugOutput.kt)
- `SAN` = [StepArtifactNaming.kt](https://github.com/mobile-dev-inc/Maestro/blob/cli-2.13.0/maestro-orchestra/src/main/kotlin/maestro/orchestra/debug/StepArtifactNaming.kt)
- `AM`  = [ArtifactManifest.kt](https://github.com/mobile-dev-inc/Maestro/blob/cli-2.13.0/maestro-orchestra-models/src/main/java/maestro/orchestra/ArtifactManifest.kt)
- `SCH` = [v1.schema.json](https://github.com/mobile-dev-inc/Maestro/blob/cli-2.13.0/maestro-orchestra-models/src/main/resources/maestro/orchestra/artifact-manifest/v1.schema.json)
- `ENVK` = [Env.kt](https://github.com/mobile-dev-inc/Maestro/blob/cli-2.13.0/maestro-orchestra-models/src/main/java/maestro/orchestra/util/Env.kt)
- `TDR` = [TestDebugReporter.kt](https://github.com/mobile-dev-inc/Maestro/blob/cli-2.13.0/maestro-cli/src/main/java/maestro/cli/report/TestDebugReporter.kt)
- `TSI` = [TestSuiteInteractor.kt](https://github.com/mobile-dev-inc/Maestro/blob/cli-2.13.0/maestro-cli/src/main/java/maestro/cli/runner/TestSuiteInteractor.kt)
- `ENV` = [EnvUtils.kt](https://github.com/mobile-dev-inc/Maestro/blob/cli-2.13.0/maestro-cli/src/main/java/maestro/cli/util/EnvUtils.kt)
- `TC`  = [TestCommand.kt](https://github.com/mobile-dev-inc/Maestro/blob/cli-2.13.0/maestro-cli/src/main/java/maestro/cli/command/TestCommand.kt)
- `AD`  = [AndroidDriver.kt](https://github.com/mobile-dev-inc/Maestro/blob/cli-2.13.0/maestro-client/src/main/java/maestro/drivers/AndroidDriver.kt)
- `ID`  = [IOSDriver.kt](https://github.com/mobile-dev-inc/Maestro/blob/cli-2.13.0/maestro-client/src/main/java/maestro/drivers/IOSDriver.kt)
- `DAF` = [DeviceArtifactFiles.kt](https://github.com/mobile-dev-inc/Maestro/blob/cli-2.13.0/maestro-client/src/main/java/maestro/device/DeviceArtifactFiles.kt)
- `CL`  = [CHANGELOG.md](https://github.com/mobile-dev-inc/Maestro/blob/cli-2.13.0/CHANGELOG.md)
- `REL` = [cli-2.7.0 release](https://github.com/mobile-dev-inc/Maestro/releases/tag/cli-2.7.0) (published 2026-07-20)

**Legend:**

- ✅ confirmed in real output (Android)
- 📄 from source only, not yet seen in output
- ⚠️ differs from what the brief assumed

## 1. Output layout

| # | Fact | Status | Source |
|---|------|--------|--------|
| 1.1 | The per-flow bundle with `manifest.json` arrived in 2.7.0 (released 2026-07-20). | 📄 | `CL` 2.7.0, `REL` |
| 1.2 | Session folder `yyyy-MM-dd_HHmmss`, no time zone. Seen in UTC only: the corpus session `2026-12-03_011400` has its earliest command at 01:14:18 UTC. That it is the host's local time is from source (`LocalDateTime.now()`). | ✅ / 📄 local time | `TDR` |
| 1.3 | `--test-output-dir <d>` gives `<d>/<session>/<flow>/…`. The session-level `maestro.log` stays in `~/.maestro/tests/<session>/maestro.log`, under the **same session folder name**. Nothing else is written there. | ✅ | `TDR` `install`, `getDebugOutputPath` |
| 1.4 | Flow folder contents seen: `manifest.json`, `commands.json`, `logs/maestro.log`, `logs/device-logcat.txt`, and on failure `screenshots/` and `screen-hierarchy/`. Also possible (from source): `takeScreenshot/`, `startRecording/`, `assert-screenshot/`, `ai-analysis/`, and with `maestro test --analyze` (local CLI too) or on Maestro Cloud `screenshots/final.png` and `screen-recording.mp4`. | ✅ / 📄 | `BL` |
| 1.5 | Flow folder name: see §8. | ✅ | — |

## 2. manifest.json

Real sample (failed flow, trial run):

```json
{
  "$schema" : "https://storage.googleapis.com/maestro-schemas/artifact-manifest/v1.schema.json",
  "entries" : [
    { "kind" : "MAESTRO_LOG", "format" : "TXT", "relativePath" : "logs/maestro.log", "sizeBytes" : 32197 },
    { "kind" : "SCREEN_HIERARCHY", "format" : "JSON", "relativePath" : "screen-hierarchy", "count" : 1 },
    { "kind" : "SCREENSHOT", "format" : "PNG", "relativePath" : "screenshots", "count" : 1 },
    { "kind" : "COMMAND_METADATA", "format" : "JSON", "relativePath" : "commands.json", "sizeBytes" : 3791 },
    { "kind" : "DEVICE_LOG", "format" : "TXT", "relativePath" : "logs/device-logcat.txt", "sizeBytes" : 3431076,
      "metadata" : { "source" : "emulator" } }
  ]
}
```

| # | Fact | Status | Source |
|---|------|--------|--------|
| 2.1 | Top level is `$schema` + `entries`. Nothing else. | ✅ | `TOW`, `SCH` |
| 2.2 | `$schema` is `…/artifact-manifest/v1.schema.json`. The `vN` path is the only version signal; no `schemaVersion` field. | ✅ | `AM` |
| 2.3 | Additive changes overwrite v1 in place; new `kind` values are additive. Rule for us: unknown `vN` → error; unknown `kind` or field → skip. | 📄 | `AM` KDoc |
| 2.4 | Directories are listed as one entry with `count` (no per-file list). Per-file paths for screenshots/hierarchy come from `commands.json` `artifacts`. | ✅ | — |
| 2.5 | **No run-level fields**: no flow name, status, timestamps, device or Maestro version. The only platform hint is indirect: the DEVICE_LOG entry's `metadata.source` (§9.1). | ✅ ⚠️ | — |
| 2.6 | Written at flow end; a killed run leaves no manifest. | 📄 | `AG` `onFlowEnd` |

## 3. commands.json

Real sample (failed step, trial run):

```json
{
  "command" : { "tapOnElement" : { "selector" : { "textRegex" : "This element does not exist", "optional" : false },
                                   "retryIfNoChange" : false, "waitUntilVisible" : false, "longPress" : false, "optional" : false } },
  "metadata" : {
    "status" : "FAILED", "timestamp" : 1796260184310, "duration" : 17542,
    "error" : { "message" : "Element not found: Text matching regex: This element does not exist",
                "debugMessage" : "Element with Text matching regex: … not found. Check the UI hierarchy …" },
    "sequenceNumber" : 3, "depth" : 0,
    "evaluatedCommand" : { "tapOnElement" : { … } },
    "artifacts" : [
      { "type" : "SCREEN_HIERARCHY", "path" : "screen-hierarchy/step-004-tapOnElement-This_element_does_not_exist.json" },
      { "type" : "SCREENSHOT", "path" : "screenshots/step-004-tapOnElement-This_element_does_not_exist.png" } ]
  }
}
```

| # | Fact | Status | Source |
|---|------|--------|--------|
| 3.1 | Array of `{command, metadata}`, one element per execution, in order. | ✅ | `TOW`, `FDO` |
| 3.2 | `command` is a single-key object named after the internal command class: `tapOnElement`, `assertConditionCommand` (for `assertVisible`, `assertNotVisible` and `assertTrue`), `launchAppCommand`, `evalScriptCommand`, `retryCommand`, `defineVariablesCommand`, `applyConfigurationCommand`. These are not the YAML names. | ✅ ⚠️ | — |
| 3.3 | Every flow starts with `defineVariablesCommand` (seq 0) and `applyConfigurationCommand` (seq 1). They count in `sequenceNumber`, so the first YAML step is seq 2 / `step-003`. | ✅ | — |
| 3.4 | `metadata`: `status`, `timestamp` (epoch ms, start), `duration` (ms), `error` `{message, debugMessage}`, `sequenceNumber`, `depth`, `evaluatedCommand`, `artifacts` `[{type, path}]`. Zero values (`sequenceNumber: 0`, `depth: 0`, `duration: 0`) are kept; null/empty `error` and `artifacts` are omitted. | ✅ | `FDO`, `TOW` |
| 3.5 | Statuses seen: COMPLETED, FAILED. Also possible: PENDING, RUNNING, WARNED (failed `optional: true` step), SKIPPED. | ✅ / 📄 | CommandStatus.kt |
| 3.6 | No flow-level status. Rule that matched the CI console in all 15 corpus flows: flow failed ⇔ some depth-0 step is FAILED. | ✅ | corpus run |
| 3.7 | Error messages seen: `Element not found: Text matching regex: <text>` (tapOn); `Assertion is false: "<text>" is not visible` (assertNotVisible); `Assertion is false: false is true` (assertTrue). A failed `assertVisible` is also `Assertion is false: …`, not "Element not found". | ✅ / 📄 last sentence | corpus run |

### 3a. Retries (passes-on-retry, all 3 sessions identical)

```
seq depth command                 status
  4   0   retryCommand            COMPLETED
  5   1   evalScriptCommand       COMPLETED   ← attempt 1
  6   1   assertConditionCommand  FAILED      ← attempt 1 fails; its 3rd step never runs
  7   1   evalScriptCommand       COMPLETED   ← attempt 2
  8   1   assertConditionCommand  COMPLETED
  9   1   assertConditionCommand  COMPLETED
```

| # | Fact | Status |
|---|------|--------|
| 3a.1 | Each attempt's steps get new sequence numbers; a failed attempt keeps its FAILED entry and its screenshot/hierarchy (`step-007-assertCondition`). | ✅ |
| 3a.2 | **No attempt number or attempt boundary is recorded.** Attempts can only be inferred: the children that follow a `retryCommand` at depth+1, restarting when the first child command repeats. | ✅ ⚠️ |
| 3a.3 | The `retryCommand` entry comes before its children. Seen: COMPLETED after a successful retry. Its status when all retries are exhausted was not observed. | ✅ / 📄 |
| 3a.4 | Flow-level retries (whole-flow reruns) were not tested. | — |

## 4. Screenshots and hierarchy

| # | Fact | Status | Source |
|---|------|--------|--------|
| 4.1 | In a normal run only FAILED (and, from source, WARNED) steps get a screenshot + hierarchy pair. Flows with no FAILED/WARNED step have neither folder; a flow that passed on retry keeps the failed attempt's pair. | ✅ ⚠️ WARNED not in brief | `AG` |
| 4.2 | With `maestro test --analyze` (local CLI) and on Maestro Cloud, every visible step and composite gets a pre-step screenshot, plus `screenshots/final.png` and a full-run `screen-recording.mp4`. The 2.7.0 changelog says "capture a screenshot before every step"; 2.7.0 may differ from 2.13.0 here (checked in CP1). | 📄 | `AG` `captureFullArtifacts`, `TC` line 622 |
| 4.3 | Stem `step-<NNN>[-<type>[-<arg>]]`, NNN = seq + 1, zero-padded to 3. Seen: `step-004-tapOnElement-This_element_does_not_exist`, `step-005-assertCondition-Network_&_internet`, `step-007-assertCondition` (no arg). Spaces and path separators become `_`; `&` is kept; `<>:"\|?*` and control characters are removed; the slug is cut at 40 characters. | ✅ / 📄 removals and cut | `SAN` |
| 4.4 | Screenshot and hierarchy share the stem (`.png` / `.json`). The schema text's `step-<N>.json` is wrong; the code is right. | ✅ | `SAN`, `SCH` |
| 4.5 | Hierarchy JSON: a tree with a top-level `children` key, 66 KB for one settings screen. | ✅ | — |
| 4.6 | Composite commands get a screenshot but no hierarchy. | 📄 | `SAN` |

## 5. Logs, crash and ANR

| # | Fact | Status | Source |
|---|------|--------|--------|
| 5.1 | `logs/maestro.log` is per flow (~32 KB). | ✅ | `AG` |
| 5.2 | **The local CLI writes device logs** (the "worker/cloud only" comments in `BL`/`SCH` are out of date). Android: `logs/device-logcat.txt`, DEVICE_LOG, `metadata.source = "emulator"`. | ✅ | `AD` |
| 5.3 | Android logcat is device-wide (all processes), cleared at flow start and dumped at flow end (`logcat -v time -d`). Size seen: 0.14–3.5 MB per flow; about 22 MB for 15 flows. Lines have no year. | ✅ | `AD` |
| 5.4 | `source = "emulator"` is hard-coded for every Android device, physical ones included. | 📄 ⚠️ | `AD` |
| 5.5 | iOS: `device-simulator.log` (`source = "simulator"`) and `device-xctest.log` (`source = "xctest"`). | 📄 | `ID`, `DAF` |
| 5.6 | Crash and ANR: `logs/crash-report.txt` (CRASH_REPORT), `logs/anr-report.txt` (ANR_REPORT), with `metadata.message`. Not observed. | 📄 | `AG`, `DAF` |

## 6. Output directory and retention

| # | Fact | Status | Source |
|---|------|--------|--------|
| 6.1 | Default root is `~/.maestro/tests`, or `$XDG_STATE_HOME/maestro/tests` when `XDG_STATE_HOME` is set. It was unset on the runner. | ✅ / 📄 | `ENV` |
| 6.2 | Override order: `--test-output-dir` > `testOutputDir` in `config.yaml` > default. `--debug-output <p>` → `<p>/.maestro/tests/<session>`; `--flatten-debug-output` → no session folder. | ✅ for `--test-output-dir`; rest 📄 | `TC`, `TDR` |
| 6.3 | **Retention: 14 days, also under `--test-output-dir`.** After each `maestro test`, every directory under the output root with mtime older than 14 days is deleted. Skipped with `--flatten-debug-output`. | 📄 ⚠️ | `TDR` `deleteOldFiles` |

## 7. Privacy

| # | Fact | Status | Source |
|---|------|--------|--------|
| 7.1 | **`commands.json` contains environment values in plain text.** The first `defineVariablesCommand` holds every `--env` value and every shell variable whose name starts with `MAESTRO_`. `evaluatedCommand` holds interpolated values (e.g. a typed password). In the corpus this was `MAESTRO_OUT`, `MAESTRO_VERSION`, `MAESTRO_ZIP_SHA256`, `MAESTRO_CLI_NO_ANALYTICS` and `MAESTRO_DISABLE_UPDATE_CHECK` from the workflow, plus Maestro's own `MAESTRO_FILENAME`, `MAESTRO_DEVICE_UDID`, `MAESTRO_SHARD_ID` and `MAESTRO_SHARD_INDEX`. No secrets. | ✅ ⚠️ | `ENVK` `withInjectedShellEnvVars` |
| 7.2 | Device logcat is device-wide, so on a real phone it holds other apps' logs. | ✅ (emulator) | `AD` |
| 7.3 | The session `maestro.log` holds absolute paths of the flow files and of the output folder. | ✅ | — |

## 8. Flow identity

| # | Fact | Status | Source |
|---|------|--------|--------|
| 8.1 | Flow name = config `name:` if set, else the file name without extension. Confirmed both ways: `settings-opens` (from `name:`), `wrong-selector` (from file name; trial run only, its artifacts expire 2027-03-03; the committed corpus has no flow without `name:`). | ✅ | `TSI`, TestRunner.kt |
| 8.2 | The flow folder is that name, sanitized: `/` → `_`, `-shard-N` when sharded, `-2`, `-3`… on collision; names over 234 bytes (255 minus room for hash, shard and collision suffixes) are cut and get `-<8 hex chars>`. | ✅ `-2`; rest 📄 | `TDR` |
| 8.3 | **`-2` depends on run order, not file order.** In every corpus session, `settings-opens.yaml` got `settings-opens` and `duplicate-name.yaml` (same `name:`) got `settings-opens-2`. Execution order was wrong-selector, wrong-assertion, settings-opens, duplicate-name, passes-on-retry (not alphabetical). | ✅ | corpus run |
| 8.4 | **`commands.json` carries `MAESTRO_FILENAME`** (the flow file's base name, no extension, no directory) in the `defineVariablesCommand` env. From source, Maestro sets it after user values, so it overrides them. It distinguished the two `settings-opens*` folders in every session. | ✅ / 📄 override; ⚠️ new | `ENVK` `withDefaultEnvVars` |
| 8.5 | No source path or workspace in the bundle. The session `maestro.log` lists full flow paths in its `ExecutionPlan(...)` line (log text, not a contract). | ✅ | `TC` |

## 9. Device, platform, OS and configuration metadata

| # | Fact | Status | Source |
|---|------|--------|--------|
| 9.1 | Platform: DEVICE_LOG `metadata.source` (`emulator` → Android; `simulator`/`xctest` → iOS). | ✅ Android / 📄 iOS | `AD`, `ID` |
| 9.2 | Device id: `MAESTRO_DEVICE_UDID` in the `defineVariablesCommand` env (`emulator-5554`), and the session log line `Selected device …`. | ✅ | `ENVK` |
| 9.3 | Shard: `MAESTRO_SHARD_ID` / `MAESTRO_SHARD_INDEX` in the same env (always set; `1`/`0` when not sharded). | ✅ | `ENVK` |
| 9.4 | App id: from `applyConfigurationCommand.config.appId` and `launchAppCommand.appId`. | ✅ | — |
| 9.5 | Session `maestro.log` (log text): Maestro version, CI provider (`github`), host OS, architecture, Java, Xcode, and `DeviceInfo(platform=ANDROID, widthPixels=320, heightPixels=640, …)`. | ✅ | `TDR` |
| 9.6 | **Device model and OS version appear nowhere in the output** (no `sdk_gphone` in any JSON, `maestro.log` or logcat file; no Android/API version in any JSON or `maestro.log`). | ✅ | — |
| 9.7 | JUnit report (`--format junit`) has a suite `device` attribute. Not tested. | 📄 | JUnitTestSuiteReporter.kt |

## 10. Versions tested

Support claims cover only these rows.

| Maestro CLI | Manifest schema | Platform | Evidence | Status |
|-------------|-----------------|----------|----------|--------|
| 2.13.0 | v1 | Android (emulator API 34) | runs 47008904335, 47009559426 | ✅ |
| 2.13.0 | v1 | iOS | — | not tested |
| 2.7.0 | — | — | — | planned for CP1 |

## 11. Open points (not blocking CP0)

- iOS output: source only until the CP3 macOS corpus.
- Crash, ANR, WARNED steps, `--analyze`, sharding, flow-level retries,
  exhausted retries: not observed yet.
- Maestro 2.7.0 may differ (its changelog mentions a screenshot before every
  step); checked when 2.7.0 is added in CP1.
- The emulator and system image revisions are not pinned, so a regenerated
  corpus can differ in logcat and hierarchy bytes.
- Workflow env values named `MAESTRO_*` end up in `commands.json` (§7.1), so
  changing them changes the corpus bytes. The committed corpus has
  `MAESTRO_DISABLE_UPDATE_CHECK=1`, which Maestro ignores (it expects
  `true`); the workflow now sets `true`.
