import { expect, test } from "vitest"
import { assertEmails, compareEmails } from "../src/index.js"

const message = Object.freeze({
  key: "receipt",
  to: Object.freeze(["b@example.com", "a@example.com", "a@example.com"]),
  subject: "Receipt",
  text: "Order placed",
})

test("empty capture and empty expectations", () => {
  expect(compareEmails([], [])).toEqual({
    passed: true,
    expectedCount: 0,
    actualCount: 0,
    differences: [],
  })
  assertEmails([], [])
  expect(compareEmails([], [{ key: "receipt" }]).differences).toEqual([
    { kind: "missing", key: "receipt" },
  ])
  expect(compareEmails([message], []).differences).toEqual([
    { kind: "unexpected", key: "receipt", actual: 1 },
  ])
})

test("duplicate expectations are invalid even with empty capture", () => {
  expect(() =>
    compareEmails([], [{ key: "receipt" }, { key: "receipt" }]),
  ).toThrow(TypeError)
  expect(() =>
    assertEmails([message], [{ key: "receipt" }, { key: "receipt" }]),
  ).toThrow("Duplicate expectation key")
})

test("recipient multiset equality preserves multiplicity and avoids mutation", () => {
  const expectation = Object.freeze({
    key: "receipt",
    to: Object.freeze(["a@example.com", "a@example.com", "b@example.com"]),
  })
  const actual = Object.freeze([message])
  const expected = Object.freeze([expectation])
  expect(compareEmails(actual, expected).passed).toBe(true)
  expect(
    compareEmails(actual, [
      { key: "receipt", to: ["a@example.com", "b@example.com"] },
    ]).differences,
  ).toEqual([
    {
      kind: "mismatch",
      key: "receipt",
      field: "to",
      expected: ["a@example.com", "b@example.com"],
      actual: ["a@example.com", "a@example.com", "b@example.com"],
    },
  ])
  expect(message.to).toEqual([
    "b@example.com",
    "a@example.com",
    "a@example.com",
  ])
  expect(expectation.to).toEqual([
    "a@example.com",
    "a@example.com",
    "b@example.com",
  ])
})

test("duplicates have no arbitrary content pairing", () => {
  expect(
    compareEmails(
      [message, { ...message, subject: "Wrong" }],
      [{ key: "receipt", subject: "Receipt" }],
    ).differences,
  ).toEqual([{ kind: "duplicate", key: "receipt", expected: 1, actual: 2 }])
})

test("absent plain text and all missing substrings are reported", () => {
  const actual = [{ key: "receipt", to: [], subject: "" }]
  expect(
    compareEmails(actual, [{ key: "receipt", textContains: ["one", "two"] }])
      .differences,
  ).toEqual([
    {
      kind: "mismatch",
      key: "receipt",
      field: "text",
      expected: "one",
      actual: undefined,
    },
    {
      kind: "mismatch",
      key: "receipt",
      field: "text",
      expected: "two",
      actual: undefined,
    },
  ])
  assertEmails(actual, [{ key: "receipt", subject: "", to: [] }])
})

test("diagnostics are stable for reordered messages, group unknown keys", () => {
  const actual = [
    { ...message, key: "z" },
    message,
    { ...message, key: "a" },
    { ...message, key: "z" },
  ]
  const expected = [{ key: "receipt", subject: "Wrong" }]
  const result = compareEmails(actual, expected)
  expect(compareEmails([...actual].reverse(), expected)).toEqual(result)
  expect(result.differences.map((difference) => difference.key)).toEqual([
    "receipt",
    "a",
    "z",
  ])
  expect(result.differences.at(-1)).toEqual({
    kind: "unexpected",
    key: "z",
    actual: 2,
  })
})

test("equal counts cannot hide one missing and one duplicate identity", () => {
  const result = compareEmails<"receipt" | "fulfillment">(
    [message, { ...message }],
    [{ key: "receipt" }, { key: "fulfillment" }],
  )
  expect(result.passed).toBe(false)
  expect(result.differences).toEqual([
    { kind: "duplicate", key: "receipt", expected: 1, actual: 2 },
    { kind: "missing", key: "fulfillment" },
  ])
})

test("terminal diagnostics are stable and escape multiline content", () => {
  const actual = [
    { ...message, text: "Wrong\nTotal" },
    { ...message, key: "extra" },
  ]
  const expected = [{ key: "receipt", textContains: ["Correct"] }]
  const diagnostic = [
    "Email contract failed",
    "Expected messages: 1",
    "Actual messages:   2",
    'MISMATCH "receipt" · text',
    '  Expected to contain: "Correct"',
    '  Actual: "Wrong\\nTotal"',
    'UNEXPECTED "extra": expected 0, actual 1',
  ].join("\n")
  expect(() => assertEmails(actual, expected)).toThrow(new Error(diagnostic))
  expect(() => assertEmails([...actual].reverse(), expected)).toThrow(
    new Error(diagnostic),
  )
})
