# maestro-triage: brief (v1.9)

v1 plus the CP0 decisions (name, repo, publishing), the v1.1 amendments and
the v1.2 fact-driven corrections (flow identity, platform and device,
wording, tested versions) and the v1.3 CP0 decisions (identity with
MAESTRO_FILENAME, corpus storage) and the v1.4 CP1 decisions (secrets,
retry inference, robustness, compatibility) and the v1.5 decisions at
the CP1 gate (trim size, secret threshold, no maestro.log parsing, WARNED
category, CP3 secret test) and the v1.6 CP2 terms (recovered on retry,
flaky flow, mixed outcomes kept apart) and the v1.7 CP2-gate decisions
(windowed signature status with inactive, out-of-tree corpora) and the v1.8 CP3 gate decisions
(analysed range, report design, changed with build, JSON ids, 0.0.1 preview).

## Goal
An open-source, local-first CLI that reads Maestro test output folders from
many runs and answers three questions with evidence: which flows are
unstable, which failures keep recurring, and at which step and screen they
break. No account, no upload. Analysis makes no network calls and has no
telemetry; installing through npm needs network.

Target experience: `npx maestro-triage` with no arguments reads
~/.maestro/tests and prints a useful summary in under 60 seconds on a
machine that has run Maestro.

## Scope
In v1: Maestro CLI per-flow artifact folders (manifest.json, commands.json,
screenshots, screen-hierarchy, logs), introduced in 2.7.0. Android and iOS
output.
Tested versions: Maestro 2.13.0 now (manifest schema v1). CP1 adds 2.7.0 as
a second pinned version. If its output differs, document the difference; if
it cannot be supported, raise the minimum version instead of guessing.
Support claims cover the versions actually tested, listed in docs/facts.md;
no open-ended ">= 2.7.0" claim.
Out of v1: Playwright, older flat `commands-*.json` layouts, Maestro Cloud
APIs, AI narration, a hosted service, a history database.
Single-run debugging is not the goal; Maestro already covers it. This tool
is about patterns across runs.

## Identity and positioning
- Name: maestro-triage. Repo: cozgur/maestro-triage, public from day one
  (the emulator CI job needs the free Actions minutes of a public repo).
- About: "Find unstable Maestro flows, cluster recurring failures, and
  pinpoint failing steps across test runs. Local-first, zero-config,
  evidence-driven."
- Package description describes the tool as "for Maestro" (the About text
  does not need to). Never present it as an official Maestro tool.
- README advice: give every flow a unique `name:`.
- README headline: "Stop debugging the same Maestro failures over and over."
- README from the first commit: a status section that separates what exists
  from what is planned, and the line "Not affiliated with mobile.dev.
  Maestro is a product of mobile.dev." No Maestro logo or artwork.
- No scores, star targets or "observability platform" language in the README.
- A shared signature is not a shared root cause. Write "N failures share this
  signature" and "these signatures account for X% of failures". Never
  "fixing X resolves Y%".
- No npm publish before CP3, when npx works.

## Facts to verify first (docs/facts.md, with source URLs and real samples)
- Output layout: timestamped session folder, one folder per flow,
  manifest.json as the documented contract with a $schema.
- commands.json: one entry per executed step with command, status, duration,
  sequenceNumber, error and artifacts; retried steps appear once per attempt.
- Only the failing step gets a screenshot in a normal session; files are
  named step-<NNN>-<type>-<detail>.png with a matching hierarchy file.
- Default directory ~/.maestro/tests; --test-output-dir and testOutputDir
  override it; how long the default directory is retained.
- Which run metadata exists (timestamps, device, platform, app id, Maestro
  version). Verify against real output, not only the docs.
- How a flow is identified in the artifacts: name, source path, workspace;
  what happens when two flows share a name; shard and collision suffixes.
- Which device, platform, OS and configuration metadata each run records.
- The Maestro versions and manifest schema versions actually tested.
If a fact fails, stop and report before building on it.

## Design rules
- Read-only on input folders. Never modify or delete user artifacts.
- Parse through manifest.json. Unknown schema version → clear error, no guess.
- Path safety (CP1): every manifest relativePath and commands.json artifact
  path must resolve inside its flow folder, also after resolving symlinks;
  otherwise reject the entry.
- Secrets (CP1): env values are dropped at ingestion; only allowlisted keys
  (MAESTRO_FILENAME) reach the model. inputText values are redacted by
  default (an explicit flag may show them later). All other env values and
  typed text are scrubbed from every kept string; an artifact path that
  contains one is dropped. Threshold: values shorter than 4 characters and
  true/false/null are not scrubbed from text (the env map itself is always
  dropped, whatever the length); allowlisted keys are never scrubbed.
  Limit: only values that came from env or inputText can be scrubbed;
  secrets from other sources (e.g. hard-coded in a flow) cannot be detected. A test plants marker secrets in env and inputText
  and asserts they appear nowhere in the model or any output.
- Retry (CP1): "recovered on retry" is inferred from command order and
  labelled as inferred. It is claimed only when the retry block splits into
  attempts that replay its declared children, a failed attempt is followed
  by a restart, and the last attempt passes. A `repeat` loop is never a
  retry.
- Robustness (CP1): duplicate sessions are analysed once; incomplete
  sessions (a flow without manifest.json, unreadable or unfinished
  commands.json) are listed separately and never counted as pass or fail; a
  size mismatch between manifest and file is tolerated and noted.
  Adversarial fixtures are hand-built and marked synthetic.
- Flow identity (CP1): identity = flow name + MAESTRO_FILENAME (the flow
  file's base name, from commands.json) + platform. Every output that
  aggregates across sessions says "matched by name and file name". An
  optional suite label from run-meta.json or --label namespaces flows from
  different apps or workspaces. Two flows in one session with the same name
  and the same file name (e.g. same-named files in different folders) are
  "ambiguous identity": show their results per session, never aggregate
  them into history, and name the problem in the output. Do not derive
  identity from the maestro.log run plan line or from "-2" folder suffixes
  (they follow run order).
- Platform is a first-class dimension (CP1 model, CP3 views): every view can
  be filtered by Android or iOS. Platform comes from the manifest's
  device-log artifacts when present (logcat vs simulator/xctest logs), else
  from run-meta.json, else "unknown". Never guessed.
- Device model and OS version come only from run-meta.json.
- maestro.log is not parsed in v1 (no version, host or device hints).
- run-meta.json (CP1): define its schema (commit, branch, build id, suite
  label, platform, device model, OS version) and include it in fixtures.
- Every finding links to its evidence: flow, step, screenshot, log excerpt.
- Deterministic rules only. Each label needs stated evidence; otherwise
  "unknown".
- Terms are kept strictly apart (docs/analysis.md): "recovered on retry" is
  an execution that passed after a retry block recovered (inferred);
  "flaky flow" is claimed only when a flow has both outcomes on the same
  build, same platform and same device configuration, where that metadata
  exists; "changed with build" when every run has a build id and the
  outcome is consistent within each build but differs between builds
  (named "failing since <build>"); otherwise "mixed outcomes across N
  runs". Without run-meta.json the tool reports "mixed outcomes", not
  "flaky". Build info comes from an optional run-meta.json that CI can
  drop into the session folder.
- Failure signature = failing command type + normalized target + normalized
  error message. Signatures group failures across flows and runs.
- Signature normalization (CP2): rules for ids, UUIDs, timestamps, numbers
  and coordinates listed in docs/normalization.md with reason and example.
  Conservative: when unsure, do not merge.
- Signature status (CP2), relative to the end of the analysed range, window
  W = 3 sessions in which the flow ran (a documented constant): new (first
  seen within the last W), recurring (seen in two or more sessions, last seen
  within the last W), resurfaced (last seen within the last W after a gap of
  at least W), inactive (last seen more than W sessions ago). Do not call it
  "regression". When the affected flows ran in W sessions or fewer and the
  signature is there since their first session, the status is "since first
  run" (too little history to tell new from recurring).
- Step hotspot (CP2): failure rate per step among executions that reached
  that step.
- Failure classes: element not found, assertion failed, timeout, app crash,
  ANR, driver or infrastructure error, unknown.
- WARNED steps (a failed `optional: true` step) are their own category:
  reported separately, never counted as failures, never part of a failure
  signature.
- Outputs: terminal summary, one self-contained HTML file, JSON;
  --format markdown for $GITHUB_STEP_SUMMARY (CP4).
- Every output states the analysed range (first and last session, session
  and run counts) and warns that older sessions may be gone when the input
  is Maestro's default folder or the range spans 13 days or more (Maestro
  deletes output folders older than 14 days on every run).
- Terminal (CP3): about 30 lines by default: header with the analysed range,
  the lead sentence, top 5 signatures at two lines each, only flows that did
  not pass every run (the rest as one count line), top 5 hotspots, the path
  of the HTML report. No zero-value items; evidence paths only with
  --verbose. A zero-argument run writes maestro-triage-report.html to the
  current folder and says when it replaces a file; --no-html skips it.
- HTML (CP3): the lead sentence is the most prominent text; at most five
  tiles without zero values; one compact row per signature (count, share
  bar, command + target, class, short status, flows, per-session presence);
  active signatures first, inactive ones after and muted; red marks
  failures only; flow strips aligned by session in a fixed grid of the last
  20 sessions with build boundaries, a glyph per state, all-pass flows
  collapsed; hotspots show the resolved target (the expression as written in
  the title); evidence as a grid of thumbnail cards; affiliation line in the
  footer. No wrapped strips and no horizontal scroll at 1280 and 390 px.
- JSON (CP3): flows have a short stable id and structured identity fields;
  signatures reference flows by id; class rules appear once. The JSON shape
  is unstable until 0.1.0.
- Report layout (CP3), in this order: summary numbers; recurring failure
  signatures ranked by count, with flows affected and share of failures;
  flow stability strip (last N executions per flow: passed, failed, passed
  on retry); step hotspots per flow; evidence links.
- Report safety (CP3): escape all artifact-derived text in HTML. Screenshots
  and log excerpts may contain personal data: limit excerpt size, provide
  --no-screenshots and --no-logs, and warn in the README before sharing.
- TypeScript, ESM, pinned Node, Node built-in test runner, minimal runtime
  dependencies. The published package ships compiled JavaScript, engines
  Node >= 22; CI tests Node 22, 24 and 26. MIT. README states the project is not affiliated with
  mobile.dev.

## Fixture corpus
Committed under fixtures/corpus/ with device logs trimmed (head and tail
kept: 200 lines each up to CP1, 50 lines each for corpora added later; a
marker line in between, every trimmed file listed in NOTES.md);
manifest.json and commands.json stay byte-exact. The full corpus is a
compressed release asset with a SHA-256 checksum. From CP2 on, no raw
corpus goes into git: new corpora are release assets pinned by SHA-256 in
fixtures/remote.json, fetched by `npm run fixtures` and cached in CI. The
two CP1 corpora already in fixtures/corpus stay.
Real Maestro output, generated in GitHub Actions on an Android emulator
(API 34, google_apis, x86_64) with a pinned Maestro version. Flows target
system apps on the image, so no custom app is needed. Seed failures in the
flows: wrong selector, wrong assertion, a timing race that passes on retry.
Crash and ANR fixtures may be hand-built and must be marked synthetic.
iOS (CP3 prerequisite): one real iOS corpus generated on a macOS runner
against a system app. Until it exists the README says "Android verified,
iOS untested".

## Checkpoints (each ends with gate check, pre-tag review, signed tag)
- CP0: facts verified; name chosen; repo skeleton; CI job that produces the
  fixture corpus. Gate: CI green, docs/facts.md complete, corpus contains at
  least one passing, one failing and one retried flow.
- CP1: manifest-driven parser into a run model (session, flow, attempt,
  step), with flow identity, platform, path safety, the run-meta.json
  schema and a second pinned Maestro version (2.7.0). Gate: whole corpus
  parses; snapshot tests.
- CP2: flow health, failure signatures, normalization, signature status,
  step hotspots, classification. ground-truth.json labels the corpus; CI
  publishes expected vs actual as an accuracy table.
- CP3: terminal summary, HTML report, JSON, zero-argument default path,
  report safety, real iOS corpus. Gates: the secret-marker test passes
  against the terminal, HTML and JSON outputs; works via npx from a clean checkout
  in under 60 seconds; analysing the fixture corpus scaled to 500 flow
  executions finishes in under 5 seconds after install, measured in CI.
  First npm publish.
- CP4 decisions (v1.9): a separate demo corpus (ci/flows/demo; realistic
  Settings flows on Android and iOS, same build ids on both, no seeding in
  names) is a pinned release asset; README images and the hosted demo are
  generated from it by CI (site.yml) and served from GitHub Pages;
  `maestro-triage demo` uses a small derived copy (commands.json and
  manifests only) built at pack time; `--format markdown`; releases after
  0.0.1 are published from CI with provenance (publish.yml, tag v<version>).
- CP4: launch pack: README with a screenshot at the top, demo report on
  GitHub Pages, `maestro-triage demo` rendering a small bundled corpus
  (works without Maestro; keep the package small), --format markdown with a
  GitHub Actions workflow example.

## Working rules
- All code, comments, identifiers and docs in English.
- Personal git identity and signing key, set locally in this repo, the same
  ones used in cozgur/appium-change-lab. No commit before signing works.
- No scope beyond the current checkpoint. Ask before adding a dependency.
