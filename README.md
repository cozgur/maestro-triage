# maestro-triage

**Stop debugging the same Maestro failures over and over.**

A local-first command-line tool for Maestro. It reads the test output
folders of many runs and shows which flows are unstable, which failures keep
recurring, and at which step they break, with links to the evidence.

> Not affiliated with mobile.dev. Maestro is a product of mobile.dev.

## Status

Early development. Nothing is usable yet and nothing is published to npm.

What exists:

- [docs/brief.md](docs/brief.md): scope and design rules.
- [docs/facts.md](docs/facts.md): what Maestro's output contains, checked
  against Maestro's source code and real output.
- A parser that reads Maestro's per-flow output (`manifest.json`,
  `commands.json`, `run-meta.json`) into a run model
  ([docs/model.md](docs/model.md)). No command-line interface for it yet.
- A CI job that runs Maestro on an Android emulator and checks its output.
- A fixture corpus of real Maestro output in
  [fixtures/corpus](fixtures/corpus), imported from that job.

Planned:

- Flow stability, recurring failure signatures, step hotspots.
- Terminal summary, HTML report, JSON.
- `npx maestro-triage` with no arguments reads `~/.maestro/tests`.

Supported Maestro versions will be the versions tested in CI, listed in
[docs/facts.md](docs/facts.md). Android verified, iOS untested (output
format of Maestro 2.7.0 and 2.13.0).

## Tip for Maestro users

Give every flow a unique `name:`. Results are matched across runs by flow
name and file name; flows that share both cannot be told apart.

## Privacy

By design, analysis makes no network calls and has no telemetry. Installing
through npm needs network. (Nothing is implemented yet; this is the rule the
code will follow.)

## License

MIT
