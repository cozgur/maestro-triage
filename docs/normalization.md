# Normalization

A failure signature is `command type + target + normalized error message`
of the failing step ([src/analyze/analyze.ts](../src/analyze/analyze.ts)).
The rules below apply to **error messages only**. Targets (selector text,
ids, app ids) and step identities keep their content; only whitespace is
collapsed, and a point tap's target is `<point>`. Normalization
([src/analyze/normalize.ts](../src/analyze/normalize.ts)) removes values that
change from run to run without meaning a different failure.

**Rule of thumb: when unsure, do not merge.** A rule only rewrites text that is
clearly a generated value. Two different failures that end up with one
signature would hide a problem; two signatures for one failure only cost a
line in the report.

Rules run in this order.

| # | Rule | Rewrites | Reason | Example | Not touched |
|---|------|----------|--------|---------|-------------|
| 1 | `uuid` | 8-4-4-4-12 hex groups → `<uuid>` | Generated per run (order ids, request ids). | `Order 3f2b8c1e-9a4d-4c2e-8b1a-0e5f6a7b8c9d not shown` → `Order <uuid> not shown` | `abc-123` |
| 2 | `timestamp` | ISO-like date + time, optional seconds, fraction and zone → `<timestamp>` | A clock value in a message or label. | `Expected 2026-12-03T01:14:18Z` → `Expected <timestamp>` | a date alone (`2026-12-03`), a time alone (`1:14`): could be content under test |
| 3 | `hex-id` | 16+ hex characters with at least one digit and one letter → `<hex>` | Hashes, tokens, device or object ids. | `session a3f9c2e1b7d04f65` → `session <hex>` | `deadbeef` (8 chars), `1234567890123456` (no letter, see rule 4), words |
| 4 | `long-number` | 6+ digit integers → `<number>` | Epoch times, ids, counters. | `id 1796260519779` → `id <number>` | `Item 3`, `Page 12`, `404`, `2026`: short numbers often are the content under test |
| 5 | `point` | `(x, y)` with 1–5 digit coordinates, or `x%, y%` → `<point>` | Screen coordinates differ by device and run. | `tap at (540, 1172)` → `tap at <point>` | `1,000` (no parentheses, no `%`) |
| 6 | `whitespace` | runs of whitespace → one space, trimmed | Line breaks and padding in messages. | `Element  not\nfound` → `Element not found` | — |

Point taps (`tapOnPoint…`) have a coordinate as their whole target, so their
target is always `<point>`.

Not normalized on purpose:

- **Case.** `Login` and `login` may be different elements.
- **Targets.** `text="Item 3"` and `text="Item 4"`, `text="Order 100001"` and
  `text="Order 100002"` are different targets (an order number, an OTP or a
  SKU is the content under test); `id="com.app:id/button_1"` is an identity,
  not noise. Because the target is part of the signature, two failures whose
  messages normalize alike still differ when their targets differ.
- **Secrets.** Already replaced by `[redacted]` at ingestion
  ([docs/model.md](model.md)); `[redacted]` is kept as is, so two failures
  that differ only in a secret share a signature.
- **Maestro's `debugMessage`.** It is not part of the signature; the
  `message` line is.

Each rule has a test with its example and its "not touched" case in
[test/normalize.test.ts](../test/normalize.test.ts).
