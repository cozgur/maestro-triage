# run-meta.json

Maestro's output does not record the build under test, the device model or
the OS version (docs/facts.md §9). CI can add them in an optional
`run-meta.json` in each session folder:

```
<test-output-dir>/
  2026-12-03_014639/
    run-meta.json        ← this file
    settings-opens/
      manifest.json
      ...
```

Schema: [schemas/run-meta.v1.schema.json](../schemas/run-meta.v1.schema.json).

```json
{
  "version": 1,
  "commit": "fc4c0ee8893aa112b6cd5b82152df993be96dcee",
  "branch": "main",
  "buildId": "47014117495-1-run1",
  "suiteLabel": "my-app",
  "platform": "android",
  "deviceModel": "sdk_gphone64_x86_64",
  "osVersion": "14"
}
```

| Field | Used for |
|-------|----------|
| `version` | Required, must be `1`. Any other value: the file is ignored with a note. |
| `commit`, `branch`, `buildId` | Flaky claims (CP2) compare runs of the same build. Without them the report says "mixed outcomes". |
| `suiteLabel` | Part of the flow identity, so flows from different apps or workspaces with the same name stay apart. |
| `platform` | Used only when the bundle has no device log. If both exist and disagree, the device log wins and a note is recorded. |
| `deviceModel`, `osVersion` | Device configuration; the only source for these. |

Invalid fields are ignored one by one, each with a note. Unknown fields are
ignored. The file is read only, like everything else in the input folders.

## GitHub Actions example

The corpus job writes one per session; see
[scripts/ci/run-corpus.sh](../scripts/ci/run-corpus.sh).
