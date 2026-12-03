# Contributing

Thanks for taking a look. Small, focused pull requests are easiest to review.

- **Setup:** Node 22 or later (`.nvmrc` pins the development version),
  `npm ci`, `npm run fixtures` (downloads the pinned test corpora), `npm test`.
- **Rules:** deterministic analysis only; every label needs stated evidence
  ([docs/analysis.md](docs/analysis.md)); input folders are only read; no
  network calls in `src/`. Ask in an issue before adding a dependency.
- **Facts about Maestro's output** go in [docs/facts.md](docs/facts.md) with a
  source link or a real sample.
- **Tests:** a change to the analysis must keep the conformance table at 100%
  (`node scripts/ci/accuracy.ts --check`) or explain the change in
  [ci/flows/history/ground-truth.json](ci/flows/history/ground-truth.json).
- **Commits** are signed. By contributing you agree that your contribution
  is licensed under the MIT License.

Not affiliated with mobile.dev. Maestro is a product of mobile.dev.
