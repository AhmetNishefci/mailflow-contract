import { vi } from "vitest"
import type { EmailKey } from "../examples/storefront.js"
import {
  createStore,
  type Mailer,
  order,
  project,
} from "../examples/storefront.js"
import type { CapturedEmail, ExpectedEmail } from "../src/index.js"

export const expected = [
  {
    key: "receipt:1042",
    to: ["customer@example.com"],
    subject: "Order #1042 confirmed",
    textContains: ["Total: €49.00"],
  },
  {
    key: "fulfillment:1042",
    to: ["warehouse@example.com"],
    subject: "Prepare order #1042",
  },
] as const satisfies readonly ExpectedEmail<EmailKey>[]

export async function capture(replay = false) {
  const send = vi.fn<Mailer["send"]>().mockResolvedValue(undefined)
  const shop = createStore({ send })
  await shop.confirmPayment(order)
  if (replay) await shop.confirmPayment(order)
  return send.mock.calls.map(([message]) => project(message))
}

export type Scenario =
  | "duplicate"
  | "missing"
  | "unexpected"
  | "content"
  | "compound"

export function regress(
  actual: readonly CapturedEmail<EmailKey>[],
  scenario: Scenario,
): CapturedEmail<EmailKey>[] {
  const receipt = actual.find((message) => message.key === "receipt:1042")
  const fulfillment = actual.find(
    (message) => message.key === "fulfillment:1042",
  )
  if (!receipt || !fulfillment) throw new Error("Invalid fixture")
  const reminder: CapturedEmail<EmailKey> = {
    key: "reminder:1042",
    to: ["customer@example.com"],
    subject: "Reminder",
  }
  const badReceipt = {
    ...receipt,
    to: ["other@example.com"],
    subject: "Order delayed",
    text: "Total: €59.00",
  }
  switch (scenario) {
    case "duplicate":
      return [...actual, receipt]
    case "missing":
      return [receipt]
    case "unexpected":
      return [...actual, reminder]
    case "content":
      return [badReceipt, fulfillment]
    case "compound":
      return [badReceipt, reminder, reminder]
  }
}

export function conventional(actual: readonly CapturedEmail<EmailKey>[]) {
  // Exact length and identity, insensitive to message and recipient order.
  const sorted = actual
    .map((message) => ({ ...message, to: [...message.to].sort() }))
    .sort((a, b) => a.key.localeCompare(b.key))
  const receipt = expected[0]
  const fulfillment = expected[1]
  return { sorted, receipt, fulfillment }
}
