import { test } from "vitest"
import { assertEmails } from "../src/index.js"
import { assertConventional } from "./baseline.js"
import { capture, expected, regress, type Scenario } from "./fixtures.js"

// Intentionally failing tests for direct terminal comparison; separate from normal suite.
const scenarios: Scenario[] = [
  "duplicate",
  "missing",
  "unexpected",
  "content",
  "compound",
]
test.each(scenarios)("ordinary Vitest: %s", async (scenario) => {
  assertConventional(regress(await capture(), scenario))
})
test.each(scenarios)("Mailflow Contract: %s", async (scenario) => {
  assertEmails(regress(await capture(), scenario), expected)
})
