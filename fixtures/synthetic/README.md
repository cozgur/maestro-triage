# Synthetic fixtures

**Everything under this folder is synthetic: hand-built, not produced by
Maestro.** The files imitate Maestro 2.13.0's bundle layout (docs/facts.md) to
test edge cases the real corpus does not contain. Each folder is one input root
holding one or more sessions (`2026-01-0N_000000`).

| Folder | Case |
|--------|------|
| `unknown-schema` | manifest `$schema` is v2 → clear error |
| `path-escape` | manifest and commands.json paths that leave the flow folder (`../`, absolute) |
| `size-mismatch` | manifest `sizeBytes` differs from the file; an unknown manifest kind |
| `incomplete` | a flow folder without manifest.json → session listed as incomplete |
| `malformed` | truncated commands.json → session listed as incomplete |
| `secrets` | marker values in env, inputText, an assertion, an error message, a screenshot file name, a manifest path; a value with `"` and `\`; typed text that appears as a Maestro file-name slug; overlapping secrets; a `runScript` env value; a script condition |
| `identity` | names from `applyConfigurationCommand.config.name`: `login`/`login-2` same name and file (ambiguous), `checkout`/`checkout-2` same name, other file; `report-2` without a name (file name used) |
| `retry-cases` | `partial` (last attempt does not replay the list), `dup-first` (declared list starts with the same command twice, recovers), `nested` (inner retry exhausted, then recovers), `restart-without-failure` (not identifiable) |
| `run-meta` | no device log; platform comes from run-meta.json |
| `history-ambiguous` | 3 sessions; `login`/`login-2` share name and file name in session 1 → the `login` key is never aggregated, in any session |
| `classes` | one failure per class rule: crash report, ANR report, driver timeout, app launch failure, unknown message |
| `mixed-classes` | 2 sessions; the same element-not-found failure, once with a crash report → one signature, two classes |
| `hook-after-failure` | 3 sessions; a top-level step after the failing one is skipped while an `onFlowComplete` hook step is still recorded (as Maestro does) → no definition change, cause = the first failure |
| `signature-normalization` | 2 sessions; the same assertion with a different order UUID → one signature |

Symlink, permission, renamed-copy and stray-folder cases are created by the tests at run time in a temporary folder.
