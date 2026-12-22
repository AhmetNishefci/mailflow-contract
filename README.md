# Mailflow Contract

**Structured regression diagnostics for transactional emails in TypeScript applications.**

Mailflow Contract is an independent, experimental library that compares emails captured by your existing tests with explicit expectations. It identifies missing, duplicate, unexpected, and incorrect messages.

> **Developer preview.** The proof of concept is working. Integration with representative applications and developer adoption remain to be validated. The project is currently source-only.

## Why Mailflow Contract?

A single application action can generate several transactional emails. Completing an order might send a customer receipt and a warehouse notification. When those outputs change, a generic array diff can make it difficult to identify which messages are missing and which fields are incorrect.

### Actual failure output

These output excerpts come from the same duplicate-message regression in the proof of concept.

**Conventional Vitest**

```text
AssertionError: expected [ …(3) ] to match object [ …(2) ]

- Expected
+ Received

+   {
+     "key": "receipt:1042",
+     "subject": "Order #1042 confirmed",
+     "text": "Order #1042
+ Total: €49.00",
+     "to": [
+       "customer@example.com",
      ],
    },
    {
      "key": "receipt:1042",
```

**Mailflow Contract**

```text
Email contract failed
Expected messages: 2
Actual messages:   3
DUPLICATE "receipt:1042": expected 1, actual 2
```

When several regressions occur together, Mailflow groups the differences by message identity.

```text
Email contract failed
Expected messages: 2
Actual messages:   3
MISMATCH "receipt:1042" · to
  Expected: ["customer@example.com"]
  Actual: ["other@example.com"]
MISMATCH "receipt:1042" · subject
  Expected: "Order #1042 confirmed"
  Actual: "Order delayed"
MISMATCH "receipt:1042" · text
  Expected to contain: "Total: €49.00"
  Actual: "Total: €59.00"
MISSING "fulfillment:1042": expected 1, actual 0
UNEXPECTED "reminder:1042": expected 0, actual 2
```

## Conventional Vitest vs. Mailflow Contract

Both approaches use the same application workflow and captured messages. Given those messages, ordinary Vitest can assert their exact count and contents using a sorted array.

### Conventional Vitest

```ts
const sorted = messages
  .map(message => ({ ...message, to: [...message.to].sort() }))
  .sort((a, b) => a.key.localeCompare(b.key))

expect(sorted).toMatchObject([
  {
    key: "fulfillment:1042",
    to: ["warehouse@example.com"],
    subject: "Prepare order #1042",
  },
  {
    key: "receipt:1042",
    to: ["customer@example.com"],
    subject: "Order #1042 confirmed",
    text: expect.stringContaining("Total: €49.00"),
  },
])
```

### Mailflow Contract

```ts
assertEmails(messages, [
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
])
```

Both approaches detect all five regressions tested in the proof of concept. Mailflow's additional value is explicit diagnostic classification, especially in multi-message workflows.

## Getting started

Requires Node.js 24 and pnpm. From the repository directory, run the following commands.

```sh
pnpm install
pnpm test
pnpm typecheck
pnpm lint
pnpm build
```

Inspect the terminal diagnostics from both approaches.

```sh
pnpm diagnostics --reporter=verbose
```

The diagnostics demonstration intentionally exits with status 1. It runs five faulty message collections against each approach, while the normal test suite verifies that both reject each fault.

## Usage

The fictional storefront example uses an existing typed Vitest mailer mock.

```ts
import { test, vi } from "vitest"
import { assertEmails } from "./src/index.js"
import {
  createStore,
  type Mailer,
  order,
  project,
} from "./examples/storefront.js"

test("payment generates the expected emails", async () => {
  const send = vi.fn<Mailer["send"]>().mockResolvedValue(undefined)
  const shop = createStore({ send })

  await shop.confirmPayment(order)

  const messages = send.mock.calls.map(([message]) => project(message))

  assertEmails(messages, [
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
  ])
})
```

### Message identities

Each message has a stable application-defined key. The storefront derives its identity from notification metadata entirely within the test-side projection.

```ts
const key = `${message.kind}:${message.orderId}`
```

Stable identities allow Mailflow Contract to associate messages even when their recipients, subjects, or content change.

## API

### `compareEmails(actual, expected)`

Returns structured comparison results.

```ts
const result = compareEmails([], [{ key: "receipt:1042" }])
```

```json
{
  "passed": false,
  "expectedCount": 1,
  "actualCount": 0,
  "differences": [
    {
      "kind": "missing",
      "key": "receipt:1042"
    }
  ]
}
```

### `assertEmails(actual, expected)`

Throws an error containing all unambiguous differences when the comparison fails.

An empty expectation collection asserts that the application generated zero messages.

```ts
assertEmails(messages, [])
```

### Matching rules

| Behavior | Rule |
| --- | --- |
| Message ordering | Ignored |
| Expected identity | Exactly one occurrence required |
| Duplicate expectation keys | Throw a `TypeError` |
| Recipient ordering | Ignored |
| Recipient multiplicity and case | Preserved |
| Subject | Exact comparison |
| Plain text | Every required substring must be present |
| Omitted expectation fields | Unchecked |
| Input mutation | Inputs remain untouched |

Duplicate message groups are reported without arbitrarily selecting one message for content evaluation. Unexpected keys are reported with their occurrence counts.

A literal empty capture can infer identity types from expectations. Typed capture arrays retain their identity type even when empty.

## Architecture

```mermaid
flowchart LR
    A[Application test] --> B[Existing mailer mock]
    B --> C[Captured messages]
    C --> D[Mailflow Contract]
    E[Typed expectations] --> D
    D --> F[Structured result]
    D --> G[Assertion diagnostics]
```

- Applications control test execution, fixtures, rendering, and capture.
- The core is independent of Vitest and React Email and has zero runtime package dependencies.
- Comparison results are separate from assertion formatting.
- Diagnostics are deterministic, following expected key order and then lexical order for unexpected keys.

## Proof-of-concept results

The fictional storefront produces customer receipts and warehouse notifications using synthetic data.

| Regression | Conventional Vitest | Mailflow Contract |
| --- | --- | --- |
| Missing message | Detected | Detected |
| Duplicate message | Detected | Detected |
| Unexpected message | Detected | Detected |
| Incorrect content | Detected | Detected |
| Compound regression | Detected | Detected |

The completed implementation verification recorded 17 passing tests, successful type checking, Biome checks, production build, and a compiled ESM import check.

## Known limitations

- Stable message identities may require test-side mapping or an application integration change. Deriving keys from fields being tested can obscure field-level differences.
- Multiple legitimate messages require distinct identities.
- All relevant application work must complete before comparison.
- Assertions cover recipients, subjects, and plain-text substrings. HTML, attachments, provider transformations, and deliverability are outside the current scope.
- Diagnostics contain captured message values. Use synthetic test data.
- The fictional storefront omits production persistence and recovery behavior. Faults are injected into captured collections so both assertion approaches receive identical observations.

## Validation roadmap

- [x] Implement the comparison engine and structured diagnostics.
- [x] Verify TypeScript inference, deterministic behavior, and input immutability.
- [x] Compare results with conventional Vitest assertions.
- [ ] Validate integration with representative applications.
- [ ] Evaluate identity mapping across different mailer architectures.
- [ ] Gather developer feedback and assess diagnostic value.
- [ ] Evaluate whether visual reporting adds sufficient value.
- [ ] Prepare an initial package release if validation supports it.

## Feedback

If you maintain a TypeScript application that generates transactional emails, I would appreciate feedback through GitHub Issues.

- How do you currently test the emails your application generates?
- Would the API fit your existing mailer abstraction?
- Can you provide stable message identities without significant changes?
- Would these structured diagnostics improve your development workflow?
- What would prevent you from using the library?

Mailflow Contract is an independent, experimental project. Developer feedback will help determine whether the proof of concept warrants further development.

## License

Mailflow Contract is licensed under the [MIT License](LICENSE).
