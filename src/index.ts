import { isDeepStrictEqual } from "node:util"

export interface CapturedEmail<K extends string = string> {
  readonly key: K
  readonly to: readonly string[]
  readonly subject: string
  readonly text?: string
  readonly html?: string
}

export interface ExpectedEmail<K extends string = string> {
  readonly key: K
  readonly to?: readonly string[]
  readonly subject?: string
  readonly textContains?: readonly string[]
}

export type EmailDifference<K extends string = string> =
  | { kind: "missing"; key: K }
  | { kind: "duplicate"; key: K; expected: 1; actual: number }
  | { kind: "unexpected"; key: K; actual: number }
  | {
      kind: "mismatch"
      key: K
      field: "to" | "subject" | "text"
      expected: string | readonly string[]
      actual: string | readonly string[] | undefined
    }

export interface ContractResult<K extends string = string> {
  passed: boolean
  expectedCount: number
  actualCount: number
  differences: readonly EmailDifference<K>[]
}

// A literal empty capture infers its identity type from the expectations.
export function compareEmails<K extends string>(
  actual: readonly [],
  expected: readonly ExpectedEmail<K>[],
): ContractResult<K>
export function compareEmails<K extends string>(
  actual: readonly CapturedEmail<K>[],
  expected: readonly ExpectedEmail<NoInfer<K>>[],
): ContractResult<K>
export function compareEmails(
  actual: readonly CapturedEmail[],
  expected: readonly ExpectedEmail[],
): ContractResult {
  const expectedByKey = new Map<string, ExpectedEmail>()
  for (const message of expected) {
    if (expectedByKey.has(message.key)) {
      throw new TypeError(
        `Duplicate expectation key: ${JSON.stringify(message.key)}`,
      )
    }
    expectedByKey.set(message.key, message)
  }

  const actualByKey = new Map<string, CapturedEmail[]>()
  for (const message of actual) {
    const group = actualByKey.get(message.key) ?? []
    group.push(message)
    actualByKey.set(message.key, group)
  }

  const differences: EmailDifference[] = []
  for (const [key, expectation] of expectedByKey) {
    const group = actualByKey.get(key) ?? []
    if (group.length === 0) {
      differences.push({ kind: "missing", key })
      continue
    }
    if (group.length > 1) {
      differences.push({
        kind: "duplicate",
        key,
        expected: 1,
        actual: group.length,
      })
      continue
    }
    const message = group[0]
    if (!message) continue
    if (expectation.to !== undefined) {
      const expectedRecipients = [...expectation.to].sort()
      const actualRecipients = [...message.to].sort()
      if (!isDeepStrictEqual(expectedRecipients, actualRecipients)) {
        differences.push({
          kind: "mismatch",
          key,
          field: "to",
          expected: expectedRecipients,
          actual: actualRecipients,
        })
      }
    }
    if (
      expectation.subject !== undefined &&
      message.subject !== expectation.subject
    ) {
      differences.push({
        kind: "mismatch",
        key,
        field: "subject",
        expected: expectation.subject,
        actual: message.subject,
      })
    }
    for (const text of expectation.textContains ?? []) {
      if (message.text === undefined || !message.text.includes(text)) {
        differences.push({
          kind: "mismatch",
          key,
          field: "text",
          expected: text,
          actual: message.text,
        })
      }
    }
  }
  for (const key of [...actualByKey.keys()].sort()) {
    if (!expectedByKey.has(key)) {
      differences.push({
        kind: "unexpected",
        key,
        actual: actualByKey.get(key)?.length ?? 0,
      })
    }
  }

  return {
    passed: differences.length === 0,
    expectedCount: expected.length,
    actualCount: actual.length,
    differences,
  }
}

function formatValue(value: string | readonly string[] | undefined): string {
  return value === undefined ? "(absent)" : JSON.stringify(value)
}

function formatResult(result: ContractResult): string {
  const lines = [
    "Email contract failed",
    `Expected messages: ${result.expectedCount}`,
    `Actual messages:   ${result.actualCount}`,
  ]
  for (const difference of result.differences) {
    const key = JSON.stringify(difference.key)
    switch (difference.kind) {
      case "missing":
        lines.push(`MISSING ${key}: expected 1, actual 0`)
        break
      case "duplicate":
        lines.push(`DUPLICATE ${key}: expected 1, actual ${difference.actual}`)
        break
      case "unexpected":
        lines.push(`UNEXPECTED ${key}: expected 0, actual ${difference.actual}`)
        break
      case "mismatch":
        lines.push(
          `MISMATCH ${key} · ${difference.field}`,
          `  Expected${difference.field === "text" ? " to contain" : ""}: ${formatValue(difference.expected)}`,
          `  Actual: ${formatValue(difference.actual)}`,
        )
        break
    }
  }
  return lines.join("\n")
}

export function assertEmails<K extends string>(
  actual: readonly [],
  expected: readonly ExpectedEmail<K>[],
): void
export function assertEmails<K extends string>(
  actual: readonly CapturedEmail<K>[],
  expected: readonly ExpectedEmail<NoInfer<K>>[],
): void
export function assertEmails(
  actual: readonly CapturedEmail[],
  expected: readonly ExpectedEmail[],
): void {
  const result = compareEmails(actual, expected)
  if (!result.passed) throw new Error(formatResult(result))
}
