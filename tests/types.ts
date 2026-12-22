import {
  assertEmails,
  type CapturedEmail,
  type ContractResult,
  compareEmails,
} from "../src/index.js"

type Key = "receipt" | "fulfillment"
declare const captured: readonly CapturedEmail<Key>[]
const result: ContractResult<Key> = compareEmails(captured, [])
void result
compareEmails(captured, [{ key: "receipt" }])
// @ts-expect-error unknown identity on typed capture
compareEmails(captured, [{ key: "typo" }])
// @ts-expect-error unknown identity on typed capture
assertEmails(captured, [{ key: "typo" }])
const missing: ContractResult<"receipt"> = compareEmails(
  [],
  [{ key: "receipt" }],
)
void missing
assertEmails([], [{ key: "receipt" }])
compareEmails([], [])
assertEmails([], [])
const typedEmpty: readonly CapturedEmail<Key>[] = []
// @ts-expect-error typed empty capture retains its identity type
compareEmails(typedEmpty, [{ key: "typo" }])
// @ts-expect-error incorrect expectation field type
compareEmails(captured, [{ key: "receipt", to: "wrong" }])

const emptyTuple = [] as const
const fromEmptyTuple: ContractResult<"fulfillment"> = compareEmails(
  emptyTuple,
  [{ key: "fulfillment" }],
)
void fromEmptyTuple
const noMessages: ContractResult<Key> = compareEmails(typedEmpty, emptyTuple)
void noMessages
assertEmails(typedEmpty, emptyTuple)
