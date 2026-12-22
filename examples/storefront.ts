export type EmailKey =
  | `receipt:${string}`
  | `fulfillment:${string}`
  | `reminder:${string}`

// Application-owned interface with existing business metadata.
export interface StoreMessage {
  readonly kind: "receipt" | "fulfillment" | "reminder"
  readonly orderId: string
  readonly to: readonly string[]
  readonly subject: string
  readonly text: string
}

export interface Mailer {
  send(message: StoreMessage): Promise<void>
}

export const order = {
  id: "1042",
  customer: "customer@example.com",
  total: "€49.00",
} as const

export function createStore(mailer: Mailer) {
  const completed = new Set<string>()
  return {
    async confirmPayment(paidOrder: typeof order) {
      if (completed.has(paidOrder.id)) return
      completed.add(paidOrder.id)
      await mailer.send({
        kind: "receipt",
        orderId: paidOrder.id,
        to: [paidOrder.customer],
        subject: `Order #${paidOrder.id} confirmed`,
        text: `Order #${paidOrder.id}\nTotal: ${paidOrder.total}`,
      })
      await mailer.send({
        kind: "fulfillment",
        orderId: paidOrder.id,
        to: ["warehouse@example.com"],
        subject: `Prepare order #${paidOrder.id}`,
        text: `Order #${paidOrder.id}`,
      })
    },
  }
}

// Test-side projection. Existing production mailer interfaces need no library type.
export function project(message: StoreMessage) {
  const key: EmailKey = `${message.kind}:${message.orderId}`
  return { key, to: message.to, subject: message.subject, text: message.text }
}
