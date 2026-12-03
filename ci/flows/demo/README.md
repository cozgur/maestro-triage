# Demo corpus flows (CP4)

Realistic flows against the system Settings app, run on Android and iOS for
the README screenshot, the hosted demo and `maestro-triage demo`. Separate
from the conformance corpus (ci/flows/history), whose designed results are
checked in CI. Each session runs with `-e RUN=<1..8>`; `data/targets.js` picks
the element each step looks for from RUN, so every result is real Maestro
output chosen by design. Sessions 1-4 test release 2.3.0, sessions 5-8
release 2.4.0 (run-meta.json `buildId` is the same on both platforms).

| Flow | Pattern |
|------|---------|
| Open Settings | passes every run |
| Network settings | fails since release 2.4.0 (a renamed entry) |
| Pair a device | flaky on the same build |
| Turn on dark mode | fails in sessions 1, 2 and 8: a resurfaced signature |
| Search settings | flaky on the same build |
| Account banner | passes only after a retry in sessions 3, 5 and 6 |
| App permissions | gains a step with release 2.4.0 (definition change) |
