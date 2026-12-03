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
- A CI job that runs Maestro on an Android emulator and keeps the output as a
  fixture corpus.

Planned:

- Parse Maestro per-flow output (`manifest.json`, `commands.json`).
- Flow stability, recurring failure signatures, step hotspots.
- Terminal summary, HTML report, JSON.
- `npx maestro-triage` with no arguments reads `~/.maestro/tests`.

Supported Maestro versions will be the versions tested in CI, listed in
[docs/facts.md](docs/facts.md). Today: output format checked for Maestro
2.13.0 on Android; iOS untested.

## Privacy

Analysis makes no network calls and has no telemetry. Installing through npm
needs network.

## License

MIT
