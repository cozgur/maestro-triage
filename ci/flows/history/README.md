# History corpus flows (CP2)

Run once per session with `-e SESSION=<1..8>`. Each flow picks its result
from SESSION with a JS expression inside the step, so every step runs in
every session (the definition stays the same) while the result is known by
design. `ground-truth.json` lists the expected result of every execution and
the expected analysis. `grows-a-step.yaml` is replaced by
`variants/grows-a-step.v2.yaml` from session 5 on (a real definition change).

| Flow | Sessions that fail | Purpose |
|------|--------------------|---------|
| stable-pass | none | control |
| always-fails | all | recurring signature |
| resurfacing | 1, 2, 8 | signature absent for 5 sessions, then back (resurfaced) |
| new-failure | 8 | signature first seen in the last session (new) |
| intermittent | 2, 5, 7 | both outcomes on the same build (flaky with run-meta; mixed outcomes without) |
| build-break | 5, 6, 7, 8 | fails only on the second build: "changed with build", failing since build-b (with run-meta); mixed outcomes without |
| recovers-on-retry | none; recovers on retry in 3 and 6 | recovered on retry |
| hotspot | step A in 2, 4; step B in 6 | hotspot rate among executions that reached the step; A is inactive at the end (last seen more than 3 sessions ago), B is new |
| grows-a-step | new step fails in 7 | definition changes at session 5 |
| conditional-step | none | a `runFlow` with `when:` that runs only in 3 and 4 (SKIPPED otherwise): not reached when skipped, no definition change |
| with-hook | 4 | an `onFlowComplete` hook: how hook steps are recorded, no definition change |
