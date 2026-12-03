# Facts about Maestro test output (CP0)

What Maestro writes to disk, checked against Maestro's source code and against
real output generated in this repo's CI.

## Evidence

**Source code:** Maestro CLI 2.13.0, tag `cli-2.13.0`, commit
`81492bbb1f57d4aa4745d4b985a422f2c738e211`.

**Real output** (GitHub Actions, ubuntu-24.04, Android emulator API 34
`google_apis` x86_64, device `sdk_gphone64_x86_64`, Android 14, Maestro from
the release zip with its SHA-256 verified; `maestro --version` printed the
pinned version):

- Trial run [47008904335](https://github.com/cozgur/maestro-triage/actions/runs/47008904335)
  (flows and workflow at commit
  [b59e6fa](https://github.com/cozgur/maestro-triage/tree/b59e6fa/ci/flows/trial)):
  1 session, 2 flows (1 passed, 1 failed). Uploaded `--test-output-dir` and
  `~/.maestro/tests`.
- Corpus run [47009559426](https://github.com/cozgur/maestro-triage/actions/runs/47009559426):
  Maestro 2.13.0, 3 sessions × 5 flows. Per session: 3 passed (one after a
  retry), 2 failed. Its untrimmed output is attached to the `cp0` release.
- Corpus run [47014117495](https://github.com/cozgur/maestro-triage/actions/runs/47014117495)
  (CP1, commit fc4c0ee): Maestro **2.13.0 and 2.7.0**, each 3 sessions × 10
  flows, with run-meta.json. Adds `no-name`, `repeat-loop`,
  `nested-runflow`, `retry-exhausted` and `secret-input`. Flows:
  [ci/flows/corpus](../ci/flows/corpus).
- History run [47021321395](https://github.com/cozgur/maestro-triage/actions/runs/47021321395)
  (CP2, commit c09c2ad): Maestro 2.13.0, 8 sessions × 9 flows, with and
  without run-meta.json; results chosen by design with `-e SESSION=<n>`
  ([ci/flows/history](../ci/flows/history)). Kept out of git: untrimmed in
  the release asset
  [fixtures-history-r1](https://github.com/cozgur/maestro-triage/releases/tag/fixtures-history-r1),
  pinned by SHA-256 in [fixtures/remote.json](../fixtures/remote.json).
- History run [47067677965](https://github.com/cozgur/maestro-triage/actions/runs/47067677965)
  (commit 1a37afe): the same plus `conditional-step` and `with-hook`; release
  asset [fixtures-history-r2](https://github.com/cozgur/maestro-triage/releases/tag/fixtures-history-r2),
  the one tests use now.
- iOS run [47071076621](https://github.com/cozgur/maestro-triage/actions/runs/47071076621)
  (CP3, commit 575915a): Maestro 2.13.0 on macos-15 (Xcode 16.4), iPhone 16
  simulator with iOS 18.5, system Settings app, 3 sessions × 4 flows
  ([ci/flows/ios](../ci/flows/ios)); release asset
  [fixtures-ios-r1](https://github.com/cozgur/maestro-triage/releases/tag/fixtures-ios-r1).
  Bundle layout, manifest kinds, `commands.json` shape, step file names and
  error messages are the same as on Android. Confirms
  that a `${...}` expression stays as written in the unevaluated `command`
  and is resolved in `evaluatedCommand` (basis of step identity vs
  signature target).

The run 47014117495 corpora are committed at
[fixtures/corpus/android-api34-maestro-2.13.0](../fixtures/corpus/android-api34-maestro-2.13.0)
and [fixtures/corpus/android-api34-maestro-2.7.0](../fixtures/corpus/android-api34-maestro-2.7.0)
with device logs trimmed (see their NOTES.md). CI artifacts expire after 90
days.

**2.7.0 vs 2.13.0:** for all 10 corpus flows, manifest entries, command keys
and fields, statuses, depths, metadata keys, artifact paths and error
messages are identical; only the workflow's `MAESTRO_VERSION` and
`MAESTRO_ZIP_SHA256` env values differ. Facts marked ✅ hold for both.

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
| 1.2 | Session folder `yyyy-MM-dd_HHmmss`, no time zone. Seen in UTC only: cp0 session `2026-12-03_011400` (in the `cp0` release asset) has its earliest command at 01:14:18 UTC. That it is the host's local time is from source (`LocalDateTime.now()`). | ✅ / 📄 local time | `TDR` |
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
| 3.5 | Statuses seen: COMPLETED, FAILED, WARNED (a failed `optional: true` step, `repeat-loop`). Also possible: PENDING, RUNNING, SKIPPED. | ✅ / 📄 | CommandStatus.kt |
| 3.6 | No flow-level status. Rule: flow failed ⇔ some depth-0 step is FAILED. It matched the console in run 47009559426 and the expected outcome of all 60 flow executions in the committed corpora. | ✅ | corpus runs |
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
| 3a.3 | The `retryCommand` entry comes before its children and carries the final status: COMPLETED after a successful retry; FAILED, with the last attempt's error message, when retries run out (`retry-exhausted`: 2 attempts, both FAILED). | ✅ |
| 3a.4 | The `retryCommand` entry lists its declared children (`commands`), so attempts can be checked against that list (used by the parser). | ✅ |
| 3a.5 | `repeat` produces `repeatCommand` with its iterations as depth+1 children, also without iteration numbers. | ✅ |
| 3a.6 | The local CLI has no flow-level retry option (`TC` options); there are no whole-flow reruns within a session. | 📄 |

### 3b. Conditions and hooks (history run 47067677965)

| # | Fact | Status |
|---|------|--------|
| 3b.1 | A `runFlow` whose `when:` condition is false is recorded with status SKIPPED and no children; when true, its children follow at depth+1 (`conditional-step`). | ✅ |
| 3b.2 | `onFlowComplete` hook steps are recorded at depth 0 after the flow's own steps, also after a failing step (they still run): `with-hook` session 4 shows the FAILED assertion at seq 3 and the hook's COMPLETED assertion at seq 4. | ✅ |

## 4. Screenshots and hierarchy

| # | Fact | Status | Source |
|---|------|--------|--------|
| 4.1 | In a normal run only FAILED and WARNED steps get a screenshot + hierarchy pair (same in 2.7.0). Flows with no FAILED/WARNED step have neither folder; a flow that passed on retry keeps the failed attempt's pair. | ✅ ⚠️ WARNED not in brief | `AG` |
| 4.2 | With `maestro test --analyze` (local CLI) and on Maestro Cloud, every visible step and composite gets a pre-step screenshot, plus `screenshots/final.png` and a full-run `screen-recording.mp4`. The 2.7.0 changelog says "capture a screenshot before every step"; that is this mode. `--analyze` was not run; not covered. | 📄 | `AG` `captureFullArtifacts`, `TC` line 622 |
| 4.3 | Stem `step-<NNN>[-<type>[-<arg>]]`, NNN = seq + 1, zero-padded to 3. Seen: `step-004-tapOnElement-This_element_does_not_exist`, `step-005-assertCondition-Network_&_internet`, `step-007-assertCondition` (no arg). Spaces and path separators become `_`; `&` is kept; `<>:"\|?*` and control characters are removed; the slug is cut at 40 characters. | ✅ / 📄 removals and cut | `SAN` |
| 4.4 | Screenshot and hierarchy share the stem (`.png` / `.json`). The schema text's `step-<N>.json` is wrong; the code is right. | ✅ | `SAN`, `SCH` |
| 4.5 | Hierarchy JSON: a tree with a top-level `children` key, 66 KB for one settings screen. | ✅ | — |
| 4.6 | Composite commands get a screenshot but no hierarchy (`step-004-retry.png` in `retry-exhausted`). | ✅ | `SAN` |
| 4.7 | The step file name uses the **unevaluated** selector text: `secret-input` produced `step-006-assertCondition-${MAESTRO_PLANTED_TOKEN}.png` (variable name, cut at 40 characters), not the value. | ✅ | `SAN` |

## 5. Logs, crash and ANR

| # | Fact | Status | Source |
|---|------|--------|--------|
| 5.1 | `logs/maestro.log` is per flow (~32 KB). | ✅ | `AG` |
| 5.2 | **The local CLI writes device logs** (the "worker/cloud only" comments in `BL`/`SCH` are out of date). Android: `logs/device-logcat.txt`, DEVICE_LOG, `metadata.source = "emulator"`. | ✅ | `AD` |
| 5.3 | Android logcat is device-wide (all processes), cleared at flow start and dumped at flow end (`logcat -v time -d`). Size seen: 0.14–4.9 MB per flow (60 flows in the committed corpora, 92 MB before trimming). Lines have no year. | ✅ | `AD` |
| 5.4 | `source = "emulator"` is hard-coded for every Android device, physical ones included. | 📄 ⚠️ | `AD` |
| 5.5 | iOS: `logs/device-simulator.log` (`source = "simulator"`, up to 13 MB per flow) and `logs/device-xctest.log` (`source = "xctest"`), both listed as DEVICE_LOG. On iOS the session folder under `--test-output-dir` also holds `xctest_runner_<time>.log` next to the flow folders. | ✅ iOS 18.5 | `ID`, `DAF` |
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
| 7.1 | **`commands.json` contains environment values in plain text.** The first `defineVariablesCommand` holds every `--env` value and every shell variable whose name starts with `MAESTRO_`. `evaluatedCommand` holds interpolated values (e.g. typed text). The committed corpora hold the corpus job's values (`MAESTRO_OUT`, `MAESTRO_VERSION`, `MAESTRO_ZIP_SHA256`, two flags), Maestro's own (`MAESTRO_FILENAME`, `MAESTRO_DEVICE_UDID`, shard ids) and two planted fake secrets (`SECRET_MARKER`, `MAESTRO_PLANTED_TOKEN`, flow `secret-input`). No real secrets. | ✅ ⚠️ | `ENVK` `withInjectedShellEnvVars` |
| 7.2 | Device logcat is device-wide, so on a real phone it holds other apps' logs. | ✅ (emulator) | `AD` |
| 7.3 | The session `maestro.log` holds absolute paths of the flow files and of the output folder. | ✅ | — |

## 8. Flow identity

| # | Fact | Status | Source |
|---|------|--------|--------|
| 8.1 | Flow name = config `name:` if set, else the file name without extension. Confirmed both ways: `settings-opens` (from `name:`), `no-name` (from the file name). **The name is also recorded**: the top-level `applyConfigurationCommand.config.name` in `commands.json` holds it exactly (absent when the flow has no `name:`). | ✅ | `TSI`, TestRunner.kt, corpus |
| 8.2 | The flow folder is that name, sanitized: `/` → `_`, `-shard-N` when sharded, `-2`, `-3`… on collision; names over 234 bytes (255 minus room for hash, shard and collision suffixes) are cut and get `-<8 hex chars>`. | ✅ `-2`; rest 📄 | `TDR` |
| 8.3 | **`-2` depends on run order, not file order, and the order changes.** Run 47009559426: `settings-opens.yaml` → `settings-opens`, `duplicate-name.yaml` → `settings-opens-2`. Run 47014117495 (more files): the same under 2.7.0, but **the other way round under 2.13.0**, in all 3 sessions. | ✅ | corpus runs |
| 8.4 | **`commands.json` carries `MAESTRO_FILENAME`** (the flow file's base name, no extension, no directory) in the `defineVariablesCommand` env. From source, Maestro sets it after user values, so it overrides them. It distinguished the two `settings-opens*` folders in every session. | ✅ / 📄 override; ⚠️ new | `ENVK` `withDefaultEnvVars` |
| 8.5 | No source path or workspace in the bundle. The session `maestro.log` lists full flow paths in its `ExecutionPlan(...)` line (log text, not a contract). | ✅ | `TC` |
| 8.6 | Inside a nested `runFlow` there is no new `defineVariablesCommand`; `MAESTRO_FILENAME` stays the top-level flow's. The `runFlowCommand` has `sourceDescription`, the subflow path as written in the YAML (`subflows/check-home.yaml`). | ✅ | `nested-runflow` |

## 9. Device, platform, OS and configuration metadata

| # | Fact | Status | Source |
|---|------|--------|--------|
| 9.1 | Platform: DEVICE_LOG `metadata.source` (`emulator` → Android; `simulator`/`xctest` → iOS). | ✅ Android and iOS | `AD`, `ID` |
| 9.2 | Device id: `MAESTRO_DEVICE_UDID` in the `defineVariablesCommand` env (`emulator-5554`), and the session log line `Selected device …`. | ✅ | `ENVK` |
| 9.3 | Shard: `MAESTRO_SHARD_ID` / `MAESTRO_SHARD_INDEX` in the same env (always set; `1`/`0` when not sharded). | ✅ | `ENVK` |
| 9.4 | App id: from `applyConfigurationCommand.config.appId` and `launchAppCommand.appId`. | ✅ | — |
| 9.5 | Session `maestro.log` (log text): Maestro version, CI provider (`github`), host OS, architecture, Java, Xcode, and `DeviceInfo(platform=ANDROID, widthPixels=320, heightPixels=640, …)`. | ✅ | `TDR` |
| 9.6 | **Device model and OS version appear nowhere in Maestro's output** (no `sdk_gphone` in any Maestro-written JSON, `maestro.log` or logcat file; no Android/API version in any JSON or `maestro.log`). The committed corpora carry them only in the corpus job's own `run-meta.json`. | ✅ | — |
| 9.7 | JUnit report (`--format junit`) has a suite `device` attribute. Not tested. | 📄 | JUnitTestSuiteReporter.kt |

## 10. Versions tested

Support claims cover only these rows.

| Maestro CLI | Manifest schema | Platform | Evidence | Status |
|-------------|-----------------|----------|----------|--------|
| 2.13.0 | v1 | Android (emulator API 34) | runs 47008904335, 47009559426, 47014117495 | ✅ |
| 2.7.0 | v1 | Android (emulator API 34) | run 47014117495 | ✅ |
| 2.13.0 | v1 | iOS (iPhone 16 simulator, iOS 18.5, Xcode 16.4) | run 47071076621 | ✅ |
| 2.7.0 | v1 | iOS | — | not tested |

## 11. Open points (not blocking CP0)

- Crash, ANR, `--analyze`, sharding: not observed yet.
- Versions between 2.7.0 and 2.13.0 were not run; they are not claimed.
- The emulator and system image revisions are not pinned, so a regenerated
  corpus can differ in logcat and hierarchy bytes.
- Workflow env values named `MAESTRO_*` end up in `commands.json` (§7.1), so
  changing them changes the corpus bytes. The cp0 corpus had
  `MAESTRO_DISABLE_UPDATE_CHECK=1`, which Maestro ignores (it expects
  `true`); since run 47014117495 the workflow sets `true`.
