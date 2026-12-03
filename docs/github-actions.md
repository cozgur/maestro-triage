# GitHub Actions

[examples/github-actions.yml](../examples/github-actions.yml) shows the whole
setup. The three parts that matter:

1. **Keep sessions between workflow runs.** maestro-triage finds patterns
   across runs, so it needs more than the current session. The example keeps
   a `maestro-history` folder in the Actions cache and copies each new
   session into it. (Maestro deletes output folders older than 14 days only
   in the folder it writes to, `maestro-out` here.)
2. **Write run-meta.json** into each session folder with at least a
   `buildId`. Without it the tool reports "mixed outcomes", never "flaky"
   ([docs/run-meta.md](run-meta.md)).
3. **`--format markdown`** prints a summary for `$GITHUB_STEP_SUMMARY`;
   `--html` writes the full report for an artifact. Artifact text is escaped
   in both.

Screenshots in the HTML report can show data from the app under test; see
"Before you share a report" in the README before you publish the artifact.
