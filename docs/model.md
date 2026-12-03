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
| Contract | A flow is read through `manifest.json`; `commands.json` is the manifest's COMMAND_METADATA entry. `$schema` must be artifact-manifest v1; anything else is an error and the session is not counted. Unknown kinds are skipped with a note. An unreadable input or session is reported (errors / skipped) without stopping the load. | §2 |
| Path safety | `manifest.json`, `run-meta.json`, every manifest `relativePath` and every `commands.json` artifact path must resolve inside their folder, also after symlinks (including dangling symlinks and symlinked parent folders). Otherwise nothing is read; the rejected path appears only in a note (scrubbed), never as an artifact path. Symlinked session and flow folders are not followed. | — |
| Outcome | `failed` if a depth-0 step is FAILED, else `passed`. WARNED steps are counted, not failures. | §3.6 |
| Recovered on retry | Inferred (`inferred: true`). Claimed only for a retry block whose executed direct children follow its declared `commands` list attempt by attempt: a new attempt starts only right after a FAILED direct child, at the first declared child; the last attempt replays the whole list without a FAILED direct child. Failed flags come from direct children only, so a nested retry that recovered does not fail the outer attempt. A `repeat` loop is never a retry. | §3a |
| Identity | `suiteLabel` (run-meta.json) + platform + flow name + `MAESTRO_FILENAME`. The flow name is the top-level `applyConfigurationCommand.config.name`, else `MAESTRO_FILENAME` (Maestro's own fallback), else the folder name; folder suffixes are never parsed. Two flows in one session with the same key are `ambiguous` and must never be aggregated into history. | §8 |
| Platform | From existing, path-checked DEVICE_LOG entries (`emulator` → android, `simulator`/`xctest` → ios), else run-meta.json, else `unknown`. | §9.1 |
| Secrets | Raw commands and env values are dropped. Only `MAESTRO_FILENAME` is kept from env. inputText is shown as `[redacted input]`. Other env values and typed text are replaced by `[redacted]` in every kept string (before quoting, so escaping cannot hide them; overlapping matches are masked as one range); an artifact path that contains one, also as Maestro's file-name slug or its cut prefix, is dropped. See the threshold and limit below. | §7 |
| Incomplete | A flow without manifest.json, with a malformed manifest (not an object, `entries` not an array), unreadable or empty commands.json, a step still RUNNING/PENDING, or an unknown step status makes its session incomplete. Folders without manifest.json, commands.json or logs/ are not flows (noted); dot-folders and `__MACOSX` are ignored. | §2.6 |
| Duplicates | Identical flow folder names and manifest.json/commands.json bytes in every flow, whatever the session folder is called (a renamed copy is still a duplicate). Decided before anything else, so an incomplete or unsupported duplicate is reported once. | — |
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
