import { describe, expect, test } from "vitest"
import { createStore, order } from "../examples/storefront.js"
import { assertEmails, compareEmails } from "../src/index.js"
import { assertConventional } from "./baseline.js"
import { capture, expected, regress, type Scenario } from "./fixtures.js"

describe("storefront", () => {
  test("both approaches accept correct output, including reordered messages and replay", async () => {
    const actual = (await capture(true)).reverse()
    assertConventional(actual)
    assertEmails(actual, expected)
  })

  test.each<Scenario>([
    "duplicate",
    "missing",
    "unexpected",
    "content",
    "compound",
  ])("both approaches reject %s", async (scenario) => {
    const actual = regress(await capture(), scenario)
    expect(() => assertConventional(actual)).toThrow()
    expect(() => assertEmails(actual, expected)).toThrow(
      "Email contract failed",
    )
  })

  test("compound failure contains every independent difference", async () => {
    const result = compareEmails(regress(await capture(), "compound"), expected)
    expect(result).toEqual({
      passed: false,
      expectedCount: 2,
      actualCount: 3,
      differences: [
        {
          kind: "mismatch",
          key: "receipt:1042",
          field: "to",
          expected: ["customer@example.com"],
          actual: ["other@example.com"],
        },
        {
          kind: "mismatch",
          key: "receipt:1042",
          field: "subject",
          expected: "Order #1042 confirmed",
          actual: "Order delayed",
        },
        {
          kind: "mismatch",
          key: "receipt:1042",
          field: "text",
          expected: "Total: €49.00",
          actual: "Total: €59.00",
        },
        { kind: "missing", key: "fulfillment:1042" },
        { kind: "unexpected", key: "reminder:1042", actual: 2 },
      ],
    })
  })

  test("independent captures do not leak messages", async () => {
    const results = await Promise.all([capture(), capture(true), capture()])
    for (const actual of results) assertEmails(actual, expected)
  })
})

test("application errors propagate through the mailer boundary", async () => {
  const shop = createStore({
    async send() {
      throw new Error("Application failed")
    },
  })
  await expect(shop.confirmPayment(order)).rejects.toThrow("Application failed")
})
