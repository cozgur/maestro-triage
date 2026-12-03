# Facts about Maestro test output (DRAFT, CP0)

Status: **incomplete**. Source-code facts are verified. Facts that need real
Maestro >= 2.7.0 output are marked *pending real sample*. No such output has
been generated yet (see "Blockers").

Reference version: Maestro CLI **2.13.0** (latest release, 2026-11-27),
tag `cli-2.13.0`, commit `81492bbb1f57d4aa4745d4b985a422f2c738e211`.

Source abbreviations used below:

- `BL`  = [BundleLayout.kt](https://github.com/mobile-dev-inc/Maestro/blob/cli-2.13.0/maestro-orchestra/src/main/kotlin/maestro/orchestra/debug/BundleLayout.kt)
- `AG`  = [ArtifactsGenerator.kt](https://github.com/mobile-dev-inc/Maestro/blob/cli-2.13.0/maestro-orchestra/src/main/kotlin/maestro/orchestra/debug/ArtifactsGenerator.kt)
- `TOW` = [TestOutputWriter.kt](https://github.com/mobile-dev-inc/Maestro/blob/cli-2.13.0/maestro-orchestra/src/main/kotlin/maestro/orchestra/debug/TestOutputWriter.kt)
- `FDO` = [FlowDebugOutput.kt](https://github.com/mobile-dev-inc/Maestro/blob/cli-2.13.0/maestro-orchestra/src/main/kotlin/maestro/orchestra/debug/FlowDebugOutput.kt)
- `SAN` = [StepArtifactNaming.kt](https://github.com/mobile-dev-inc/Maestro/blob/cli-2.13.0/maestro-orchestra/src/main/kotlin/maestro/orchestra/debug/StepArtifactNaming.kt)
- `AM`  = [ArtifactManifest.kt](https://github.com/mobile-dev-inc/Maestro/blob/cli-2.13.0/maestro-orchestra-models/src/main/java/maestro/orchestra/ArtifactManifest.kt)
- `SCH` = [v1.schema.json](https://github.com/mobile-dev-inc/Maestro/blob/cli-2.13.0/maestro-orchestra-models/src/main/resources/maestro/orchestra/artifact-manifest/v1.schema.json)
- `TDR` = [TestDebugReporter.kt](https://github.com/mobile-dev-inc/Maestro/blob/cli-2.13.0/maestro-cli/src/main/java/maestro/cli/report/TestDebugReporter.kt)
- `ENV` = [EnvUtils.kt](https://github.com/mobile-dev-inc/Maestro/blob/cli-2.13.0/maestro-cli/src/main/java/maestro/cli/util/EnvUtils.kt)
- `TC`  = [TestCommand.kt](https://github.com/mobile-dev-inc/Maestro/blob/cli-2.13.0/maestro-cli/src/main/java/maestro/cli/command/TestCommand.kt)
- `CL`  = [CHANGELOG.md](https://github.com/mobile-dev-inc/Maestro/blob/cli-2.13.0/CHANGELOG.md)

Legend: ✅ verified · ⚠️ verified, differs from the brief · ⏳ pending real sample

## 1. Output layout

| # | Fact | Status | Source |
|---|------|--------|--------|
| 1.1 | The per-flow bundle with `manifest.json` arrived in 2.7.0 (2026-07-20): "revamp per-flow output into a leaner, flat bundle with a structured manifest". | ✅ | `CL` 2.7.0 |
| 1.2 | Session folder name is `yyyy-MM-dd_HHmmss` in **local time, no time zone**. | ✅ | `TDR` `folderNameFormatter` |
| 1.3 | One folder per flow under the session folder. Name = flow name with `/` replaced by `_`; `-shard-N` suffix when sharded; `-2`, `-3`… on a name collision; names over 255 bytes are cut and get a 12-char SHA-256 suffix (2.12.0+). | ✅ | `TDR` `resolveFlowDir`, `flowDirBaseName` |
| 1.4 | Bundle contents: `manifest.json`, `commands.json`, `logs/maestro.log`, `screenshots/`, `screen-hierarchy/`, `takeScreenshot/`, `startRecording/`, `assert-screenshot/`, `screen-recording.mp4` (cloud only), `ai-analysis/`. Only what was produced exists. | ✅ | `BL` |
| 1.5 | The session folder also holds a session-level `maestro.log`. | ✅ code, ⏳ sample | `TDR` `install()` |
| 1.6 | Whether a flow name comes from the config `name:` or the file name. | ⏳ | — |

## 2. manifest.json

| # | Fact | Status | Source |
|---|------|--------|--------|
| 2.1 | Top level is `{ "$schema": "<url>", "entries": [...] }`. Nothing else. | ✅ | `TOW` `saveManifest`, `SCH` |
| 2.2 | `$schema` = `https://storage.googleapis.com/maestro-schemas/artifact-manifest/v1.schema.json`. The `vN` path segment is the **only** version signal; there is no `schemaVersion` field. A breaking change gets a new `vN`. | ✅ | `AM` `SCHEMA_URL` |
| 2.3 | Additive changes overwrite v1 in place. New `kind` values are additive: readers must treat `kind` as an open string and skip unknown values. So the rule for us is: error on an unknown `vN`, ignore unknown `kind`s and fields. | ✅ | `AM` KDoc, `SCH` `additionalProperties: true` |
| 2.4 | Entry: `kind` (required), `relativePath` (required), `format` (PNG/MP4/JSON/TXT/HTML), `count` (set for a directory), `sizeBytes`, `metadata` (string map). Empty fields are omitted. | ✅ | `SCH`, `TOW` NON_EMPTY mapper |
| 2.5 | Kinds: SCREENSHOT, TAKE_SCREENSHOT, SCREENSHOT_DIFF, SCREEN_RECORDING, START_SCREEN_RECORDING, SCREEN_HIERARCHY, COMMAND_METADATA, MAESTRO_LOG, DEVICE_LOG, CRASH_REPORT, ANR_REPORT, AI_ANALYSIS (reserved). | ✅ | `AM` |
| 2.6 | **The manifest has no run metadata.** No timestamps, device, platform, app id, flow name, status or Maestro version. | ⚠️ | `SCH` |
| 2.7 | `manifest.json` is written at flow end. A run killed mid-flow leaves no manifest. | ✅ code | `AG` `onFlowEnd` |

## 3. commands.json

| # | Fact | Status | Source |
|---|------|--------|--------|
| 3.1 | An array of `{ "command": <MaestroCommand>, "metadata": {...} }`, one element **per execution**. A retry or repeat attempt is its own entry. | ✅ | `TOW` `saveCommands`, `FDO` `executedSteps` |
| 3.2 | `metadata` fields: `status`, `timestamp` (epoch ms, start), `duration` (ms), `error`, `sequenceNumber`, `depth` (0 at top, +1 per runFlow/repeat/retry), `evaluatedCommand`, `artifacts` (`[{type, path}]`). | ✅ | `FDO` `CommandDebugMetadata` |
| 3.3 | `error` is serialized as `{message, debugMessage}` only. Stack traces go to `maestro.log`; the hierarchy is no longer inline. | ✅ | `TOW` `SlimThrowableMixin` |
| 3.4 | Status values: PENDING, RUNNING, COMPLETED, FAILED, WARNED, SKIPPED. WARNED = a failed `optional: true` step. | ✅ | [CommandStatus.kt](https://github.com/mobile-dev-inc/Maestro/blob/cli-2.13.0/maestro-orchestra/src/main/kotlin/maestro/orchestra/debug/CommandStatus.kt) |
| 3.5 | Empty and null fields are omitted (NON_EMPTY). Whether `sequenceNumber: 0` and `depth: 0` survive. | ⏳ | `TOW` |
| 3.6 | The exact JSON shape of `command` (e.g. a `tapOnElement` key) and of `error.message` for each failure class. | ⏳ | — |
| 3.7 | What a passed-on-retry step looks like: a FAILED attempt, then a COMPLETED attempt at a higher `depth` under a `retry` composite. | ✅ code, ⏳ sample | `FDO`, `AG` |
| 3.8 | `commands.json` is not written when no command executed. | ✅ | `TOW` |

## 4. Screenshots and hierarchy

| # | Fact | Status | Source |
|---|------|--------|--------|
| 4.1 | In a normal `maestro test`, only **FAILED and WARNED** steps get a screenshot plus a view hierarchy, taken at the moment of the outcome. | ⚠️ the brief says "only the failing step"; WARNED steps also get one | `AG` `onCommandFinished` |
| 4.2 | With `maestro test --analyze` (and on Maestro Cloud) every step gets a screenshot taken before it runs, plus `screenshots/final.png`. The 2.7.0 changelog line "screenshot before every step" describes this mode, not the default. | ⚠️ | `AG` `captureFullArtifacts`, `TC` line 622 |
| 4.3 | Name stem `step-<NNN>[-<type>[-<arg>]]`. NNN = sequenceNumber + 1, zero-padded to at least 3. `type` = command class name without `Command`, lowerCamel. `arg` = selector text/id regex, typed text, app id, link, key, point; sanitized. Slug at most 40 chars. **`<detail>` is optional.** | ⚠️ | `SAN` |
| 4.4 | Screenshot `screenshots/<stem>.png`, hierarchy `screen-hierarchy/<stem>.json`, same stem. The schema text says `step-<N>.json`, which disagrees with the code. | ✅ code, ⏳ sample | `SAN`, `AG`, `SCH` |
| 4.5 | Composite commands (runFlow, retry, repeat) get a screenshot on failure but no hierarchy. Non-visible commands (defineVariables, applyConfiguration) get neither. | ✅ | `SAN` |
| 4.6 | The failing step's files are found through that step's `metadata.artifacts` in `commands.json`. | ✅ | `SCH` SCREENSHOT kind |

## 5. Logs, crash and ANR

| # | Fact | Status | Source |
|---|------|--------|--------|
| 5.1 | `logs/maestro.log` is the flow-scoped Maestro log. | ✅ | `AG` |
| 5.2 | Device logs (`metadata.source` = simulator / xctest / emulator), CRASH_REPORT and ANR_REPORT go under `logs/`. The code starts capture on every run, but comments in `BL` and `SCH` say "worker/cloud only". Whether the local CLI writes them. | ⏳ contradiction | `AG` `DeviceArtifactCapturer`, `BL`, `SCH` |
| 5.3 | Crash/ANR entries carry `metadata.message` (friendly message). | ✅ code | `AG` `adoptDeviceArtifact` |

## 6. Output directory and retention

| # | Fact | Status | Source |
|---|------|--------|--------|
| 6.1 | Default root is `~/.maestro/tests`, **but** `$XDG_STATE_HOME/maestro/tests` when `XDG_STATE_HOME` is set. | ⚠️ | `ENV` `xdgStateHome`, `TDR` |
| 6.2 | Override order: `--test-output-dir` > `testOutputDir` in workspace `config.yaml` > default. `--debug-output <p>` gives `<p>/.maestro/tests/<session>`; `--flatten-debug-output` writes into `<p>` with no session folder. | ✅ | `TC` lines 349–352, `TDR` |
| 6.3 | **Retention is 14 days, and it also applies to `--test-output-dir`.** After each `maestro test`, Maestro deletes every directory under the output root whose mtime is older than 14 days. Skipped with `--flatten-debug-output`. | ⚠️ | `TDR` `deleteOldFiles(days = 14)`, `TC` lines 516/593/635 |

## 7. Run metadata

| # | Fact | Status | Source |
|---|------|--------|--------|
| 7.1 | Per-step timestamps exist (`commands.json`). Session start time comes only from the folder name (local, no time zone). | ✅ | §1.2, §3.2 |
| 7.2 | Maestro version, OS, Java and Xcode version are logged in the session `maestro.log` ("---- System Info ----"). Log text, not a contract. | ✅ code, ⏳ sample | `TDR` `logSystemInfo` |
| 7.3 | Device id, platform and app id: no structured source found. Possible sources: `launchApp` arguments in `commands.json`, `metadata.source` of DEVICE_LOG, maestro.log. | ⏳ | — |
| 7.4 | Flow pass/fail at flow level: no field. It has to be derived from step statuses. | ⏳ confirm with sample | — |

## 8. Flow identity

Sources: [TestSuiteInteractor.kt](https://github.com/mobile-dev-inc/Maestro/blob/cli-2.13.0/maestro-cli/src/main/java/maestro/cli/runner/TestSuiteInteractor.kt) `runFlow`,
[TestRunner.kt](https://github.com/mobile-dev-inc/Maestro/blob/cli-2.13.0/maestro-cli/src/main/java/maestro/cli/runner/TestRunner.kt) `runSingle`,
`TDR` `resolveFlowDir`.

| # | Fact | Status | Source |
|---|------|--------|--------|
| 8.1 | Flow name = the flow's config `name:` if set, otherwise the file name without extension. Same rule for single-flow and multi-flow runs. | ✅ | `runFlow`, `runSingle` |
| 8.2 | The flow folder name is that flow name, sanitized (§1.3). It is the only identity the bundle carries. | ✅ code, ⏳ sample | — |
| 8.3 | **Neither the source path nor the workspace is in manifest.json or commands.json.** The session `maestro.log` logs `Selected device <id> using port <n> with execution plan <plan>`; the plan lists flow paths, but it is log text, not a contract. | ⚠️ | `TC` line 475, `SCH` |
| 8.4 | Two flows with the same name in one session (e.g. `login.yaml` in two folders, or two flows with the same `name:`): the second folder gets `-2`. Nothing in the bundle says which file produced which folder. Across sessions, same-named flows from different files are indistinguishable from the bundle alone. | ⚠️ | `TDR` `resolveFlowDir` |
| 8.5 | Sharded runs: `-shard-N` suffix (1-based). Combined with collisions: `<name>-shard-N-2`. | ✅ code | `TDR` |
| 8.6 | Implication for CP1: by default identity is "flow folder name with suffix stripped + platform" and must be flagged as name-based. Source path is available only if run-meta.json or maestro.log parsing provides it. | inferred | — |

## 9. Device, platform, OS and configuration metadata

| # | Fact | Status | Source |
|---|------|--------|--------|
| 9.1 | Nothing structured about device, platform, OS or configuration in the per-flow bundle (§2.6). | ✅ | `SCH`, `FDO` |
| 9.2 | Session `maestro.log`: Maestro version, CI provider, host OS name/version, architecture, Java, Xcode, Flutter (host info, not device info), and the selected device id. | ✅ code, ⏳ sample | `TDR` `logSystemInfo`, `TC` line 475 |
| 9.3 | Platform may be inferable from DEVICE_LOG `metadata.source` (`emulator` → Android, `simulator`/`xctest` → iOS), if the local CLI writes device logs (§5.2). | ⏳ | `SCH` |
| 9.4 | JUnit report (`--format junit`): suite-level `device` attribute (device name) and per-flow properties/tags. Only when the user asked for a report, and not inside the bundle. | ✅ code | [JUnitTestSuiteReporter.kt](https://github.com/mobile-dev-inc/Maestro/blob/cli-2.13.0/maestro-cli/src/main/java/maestro/cli/report/JUnitTestSuiteReporter.kt) |
| 9.5 | Device OS version, model, locale, orientation, screen size: no structured source found. | ⏳ check maestro.log and device logs in a sample | — |
| 9.6 | App id: only as the argument of `launchApp`/`stopApp`/`clearState` commands in `commands.json`, when the flow uses them. | ✅ code, ⏳ sample | §3.2 |

## 10. Versions tested

Only versions listed here are supported. Nothing is tested yet.

| Maestro CLI | Manifest schema | Platform | Corpus | Status |
|-------------|-----------------|----------|--------|--------|
| 2.13.0 (source read) | v1 | — | — | ⏳ no real output yet |

## Blockers

- No real Maestro >= 2.7.0 output yet. All ⏳ items need it.
