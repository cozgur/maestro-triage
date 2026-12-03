# Analysis (CP2)

`analyze(load(roots))` in [src/analyze/analyze.ts](../src/analyze/analyze.ts)
turns the run model into cross-run findings
([src/analyze/types.ts](../src/analyze/types.ts)). Every label has a stated
rule; when the evidence is not there, the label is not given.

## Order of sessions

Sessions are ordered by their folder timestamp (host local time, no zone),
then by input and folder. "Session N" in a report is the Nth session in that
order.

## Terms

Kept strictly apart:

| Term | Applies to | Rule |
|------|-----------|------|
| **recovered on retry** | one execution | The flow passed and a `retry` block recovered: an earlier attempt failed and the last attempt passed. Inferred from command order ([docs/model.md](model.md)); always labelled as inferred. |
| **flaky flow** | a flow identity | Both outcomes within one comparable group: same `buildId`, same platform, same `deviceModel` and `osVersion` (run-meta.json). Requires a `buildId`. The evidence names the build and the sessions. |
| **changed with build** | a flow identity | Every run has a build id; at least two builds; one outcome per build (across devices too); builds come in contiguous blocks of sessions (a build that comes back after another is ambiguous); and the outcome differs between builds. Named by the build since which the latest outcome holds ("failing since build-b"). |
| **mixed outcomes** | a flow identity | Both outcomes, but neither flaky nor changed with build can be claimed: some runs have no build id, or the builds do not separate the outcomes. |
| **passing** / **failing** | a flow identity | The same outcome in every execution. |

A flow that recovered on retry is not flaky by that fact alone; the report
shows the recoveries next to the health label.

## Identity

Flows are aggregated by identity (docs/model.md): suite label, platform,
flow name and `MAESTRO_FILENAME`. Every aggregated view says it is matched by
name and file name. A key that is ambiguous in any session (two flows with
the same name and file name) is never aggregated, in any session: its
executions are listed per session only.

## Failures and signatures

- The **failing step** of a failed execution is the last FAILED step in the
  subtree of its last FAILED top-level step (the innermost failure: the
  assertion inside a `runFlow`, the last attempt inside an exhausted `retry`).
- **Signature** = command type + target + normalized error message of the
  failing step ([docs/normalization.md](normalization.md); targets keep their
  content, only whitespace is normalized). Signatures group failures across
  flows and sessions. Script steps are described by their unevaluated script
  (`assertTrue` → `scriptCondition <expression>`, `evalScript` → the script,
  `runScript` → the file), because their evaluated form is only true/false.
- Wording: "N failures share this signature", "these signatures account for
  X% of failures". A shared signature is not a shared root cause.
- **WARNED** steps (a failed `optional: true` step) are their own category:
  listed under warnings, never counted as failures, never in a signature.
- Failures recovered by a retry are not failures of the execution and are
  not in signatures.

### Signature status

Relative to the end of the analysed range, counted over the sessions in which
an affected flow ran. W is the window, a documented constant:
`STATUS_WINDOW_SESSIONS = 3` ([src/analyze/analyze.ts](../src/analyze/analyze.ts)).
Checked in this order; the first that applies wins:

| Status | Rule |
|--------|------|
| since first run | the affected flows ran in W sessions or fewer and the signature is there since their first session: too little history to tell new from recurring |
| inactive | last seen more than W sessions ago |
| resurfaced | last seen within the last W sessions, after a gap of at least W sessions without it |
| new | first seen within the last W sessions |
| recurring | seen in two or more sessions, last seen within the last W sessions |

Each signature also reports `absentBeforeLatest`: the sessions (in which an
affected flow ran) between its previous appearance and its latest one, 0 when
it appeared only once; and `absentSinceLatest`: such sessions after its
latest appearance. Note that while the analysed range has W sessions or
fewer, every signature is "new".
Never called a "regression": the tool does not know what changed.

## Failure classes

Checked in this order; the first match wins and its rule is the evidence.

Classes are decided per execution (a crash report belongs to one run); a
signature lists the classes of its executions with counts.

| Class | Evidence |
|-------|----------|
| app-crash | the flow has a CRASH_REPORT artifact |
| anr | the flow has an ANR_REPORT artifact |
| element-not-found | message starts with `Element not found: ` ([Orchestra.kt#L1538](https://github.com/mobile-dev-inc/Maestro/blob/cli-2.13.0/maestro-orchestra/src/main/java/maestro/orchestra/Orchestra.kt#L1538)) |
| assertion-failed | message starts with `Assertion is false: ` ([Orchestra.kt#L572](https://github.com/mobile-dev-inc/Maestro/blob/cli-2.13.0/maestro-orchestra/src/main/java/maestro/orchestra/Orchestra.kt#L572)); note that a failed `assertVisible` is this class, not element-not-found |
| timeout | message starts with `Maestro driver timed out ` ([IOSDriver.kt#L682](https://github.com/mobile-dev-inc/Maestro/blob/cli-2.13.0/maestro-client/src/main/java/maestro/drivers/IOSDriver.kt#L682)) |
| driver-or-infrastructure | app launch failures: `Unable to open …`, `Package … is not installed`, `App … is not installed` ([Errors.kt](https://github.com/mobile-dev-inc/Maestro/blob/cli-2.13.0/maestro-client/src/main/java/maestro/Errors.kt#L24)) |
| unknown | nothing above matched |

Crash and ANR rules are tested with synthetic fixtures only; the real corpus
has neither.

## Steps

- **Step identity** = command type + normalized *definition* target (from the
  unevaluated command, so `${...}` expressions stay as written) + occurrence
  index among siblings with the same type and target, nested under the parent
  step's identity. Attempts of a retry and iterations of a repeat fold onto
  the same identities; pass boundaries come from the declared command list
  (`Step.pass`), else from the first child coming back.
- **Hotspot**: per flow identity and step identity, `failed / reached`, where
  *reached* counts executions in which the step ran (not SKIPPED) and *failed*
  counts executions whose failing step it was. Both count at most once per
  execution, however many retry attempts or repeat iterations ran or failed
  (attempts fold onto one identity; an execution has one failing step).
- **Definition change**: the definition is the sequence of top-level step
  identities. A passed execution shows all of it; a failed one shows a prefix
  up to its failing step. When an execution cannot belong to the definition
  seen so far, a change is reported at that session with the added steps
  and, when both the old and the new definition come from passed executions,
  the removed steps. A change in order only can show empty added and removed
  lists. SKIPPED steps (a `when:` condition that was false) are still listed by
  Maestro, so they keep the definition stable.
