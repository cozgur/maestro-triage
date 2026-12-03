# Synthetic fixtures

**Everything under this folder is synthetic: hand-built, not produced by
Maestro.** The files imitate Maestro 2.13.0's bundle layout (docs/facts.md) to
test edge cases the real corpus does not contain. Each folder is one input root
holding one session (`2026-01-01_000000`).

| Folder | Case |
|--------|------|
| `unknown-schema` | manifest `$schema` is v2 → clear error |
| `path-escape` | manifest and commands.json paths that leave the flow folder (`../`, absolute) |
| `size-mismatch` | manifest `sizeBytes` differs from the file; an unknown manifest kind |
| `incomplete` | a flow folder without manifest.json → session listed as incomplete |
| `malformed` | truncated commands.json → session listed as incomplete |
| `secrets` | marker values in env, inputText, an assertion, an error message and a screenshot file name |
| `identity` | `-2` collision folders: same file name (ambiguous), different file name, and `report-2` without `report` |
| `retry-unidentifiable` | a retry block whose executed children do not split into attempts |
| `run-meta` | no device log; platform comes from run-meta.json |

Symlink cases are created by the tests at run time in a temporary folder.
