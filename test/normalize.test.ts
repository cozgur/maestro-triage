import { test } from "node:test";
import assert from "node:assert/strict";
import { normalize, normalizeTarget, RULES } from "../src/analyze/normalize.ts";

const CASES: [string, string, string, string][] = [
  // [rule, input, expected, untouched example]
  ["uuid", "Order 3f2b8c1e-9a4d-4c2e-8b1a-0e5f6a7b8c9d not shown", "Order <uuid> not shown", "abc-123"],
  ["timestamp", "Expected 2026-12-03T01:14:18Z", "Expected <timestamp>", "on 2026-12-03 at 1:14"],
  ["hex-id", "session a3f9c2e1b7d04f65", "session <hex>", "deadbeef"],
  ["long-number", "id 1796260519779", "id <number>", "Item 3 on page 12, error 404 in 2026"],
  ["point", "tap at (540, 1172)", "tap at <point>", "1,000 items"],
  ["whitespace", "Element  not\nfound ", "Element not found", "Element not found"],
];

test("every documented rule exists, in the documented order", () => {
  assert.deepEqual(
    RULES.map((r) => r.name),
    CASES.map((c) => c[0]),
  );
});

for (const [rule, input, expected, untouched] of CASES) {
  test(`rule ${rule}: example and untouched case`, () => {
    assert.equal(normalize(input), expected);
    assert.equal(normalize(untouched), untouched);
  });
}

test("different targets are never merged", () => {
  assert.notEqual(normalize('text="Item 3"'), normalize('text="Item 4"'));
  assert.notEqual(normalize("Login"), normalize("login"));
  assert.notEqual(normalize('id="com.app:id/button_1"'), normalize('id="com.app:id/button_2"'));
});

test("point taps have <point> as their target", () => {
  assert.equal(normalizeTarget("tapOnPointV2", "540,1172"), "<point>");
  assert.equal(normalizeTarget("tapOnElement", null), "");
});
