# Run model (CP1)

`load(roots)` in [src/parse/load.ts](../src/parse/load.ts) reads Maestro
output folders into the types in [src/model.ts](../src/model.ts). Input
folders are only read.

```
LoadResult
├─ sessions[]            Session: one Maestro session folder
│  └─ flows[]            FlowExecution: one flow folder
│     ├─ steps[]         Step: one commands.json entry (one execution)
│     └─ retries[]       RetryBlock → attempts[] (inferred)
├─ incomplete[]          sessions not counted as pass or fail
├─ duplicates[]          sessions seen twice, analysed once
├─ skipped[]             folders that are not sessions
└─ errors[]              e.g. unsupported manifest schema
```

## Rules

| Topic | Rule | Facts |
|-------|------|-------|
| Contract | A flow is read through `manifest.json`; `commands.json` is the manifest's COMMAND_METADATA entry. `$schema` must be artifact-manifest v1; anything else is an error and the session is not counted. Unknown kinds are skipped with a note. | §2 |
| Path safety | Every manifest `relativePath` and every `commands.json` artifact path must resolve inside the flow folder, also after symlinks. Otherwise the entry is rejected with a note and its path is not exposed. | — |
| Outcome | `failed` if a depth-0 step is FAILED, else `passed`. WARNED steps are counted, not failures. | §3.6 |
| Recovered on retry | Inferred. Claimed only for a retry block whose executed children replay its declared `commands` list attempt by attempt, where every non-final attempt ends with a FAILED step and the last attempt has none. A `repeat` loop is never a retry. | §3a |
| Identity | `suiteLabel` (run-meta.json) + platform + flow name + `MAESTRO_FILENAME`. The flow name is the folder name; a `-N` suffix is removed only when the base name and all lower numbers exist in the same session. Two flows in one session with the same key are `ambiguous` and must never be aggregated into history. | §8 |
| Platform | From existing, path-checked DEVICE_LOG entries (`emulator` → android, `simulator`/`xctest` → ios), else run-meta.json, else `unknown`. | §9.1 |
| Secrets | Raw commands and env values are dropped. Only `MAESTRO_FILENAME` is kept from env. inputText is shown as `[redacted input]`. Other env values and typed text are replaced by `[redacted]` in every kept string; an artifact path that contains one is dropped. See the threshold and limit below. | §7 |
| Incomplete | A flow without manifest.json, with unreadable or empty commands.json, or with a step still RUNNING/PENDING makes its session incomplete. | §2.6 |
| Duplicates | Same session folder name and identical manifest.json and commands.json bytes in every flow. | — |
| Size mismatch | Tolerated; noted on the flow. | — |

`maestro.log` is never parsed in v1.

## Secret scrubbing: threshold and limit

- The env map from `defineVariablesCommand` is always dropped, whatever the
  value length. Allowlisted keys (`MAESTRO_FILENAME`) are kept and never
  scrubbed.
- Values shorter than 4 characters and `true`/`false`/`null` are not
  scrubbed from text, because doing so would corrupt unrelated text (a value
  of `1` would remove every "1").
- Only values that came from env or inputText can be scrubbed. A secret from
  any other source, such as a literal in a flow file, cannot be detected.
