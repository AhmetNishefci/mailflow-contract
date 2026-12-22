import { expect } from "vitest"
import type { EmailKey } from "../examples/storefront.js"
import type { CapturedEmail } from "../src/index.js"
import { conventional } from "./fixtures.js"

export function assertConventional(actual: readonly CapturedEmail<EmailKey>[]) {
  const { sorted, receipt, fulfillment } = conventional(actual)
  expect(sorted).toMatchObject([
    fulfillment,
    {
      key: receipt.key,
      to: receipt.to,
      subject: receipt.subject,
      text: expect.stringContaining(receipt.textContains[0]),
    },
  ])
}
