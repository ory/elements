// Copyright © 2026 Ory Corp
// SPDX-License-Identifier: Apache-2.0

import { UiNode } from "@ory/client-fetch"
import { createIntl } from "react-intl"
import { fakeJsonResponse } from "../tests/jest/fake-response"
import {
  formatUsedRecoveryCode,
  parseRecoveryCodes,
  readLookupSecretUsage,
  recoveryCodesUsage,
} from "./recovery-codes"
import { UiNodeText } from "./utilFixSDKTypesHelper"

function unusedSecret(secret: string) {
  return { id: 1050009, text: secret, type: "info", context: { secret } }
}

function usedSecret(usedAt: string) {
  return {
    id: 1050014,
    text: `Secret was used at ${usedAt}`,
    type: "info",
    context: {
      used_at: usedAt,
      used_at_unix: Math.floor(new Date(usedAt).getTime() / 1000),
    },
  }
}

function codesNode(secrets: unknown[]): UiNodeText {
  return {
    type: "text",
    group: "lookup_secret",
    attributes: {
      id: "lookup_secret_codes",
      node_type: "text",
      text: { id: 1050015, text: "", type: "info", context: { secrets } },
    },
    messages: [],
    meta: {},
  } as unknown as UiNodeText
}

function remainingNode(context: unknown): UiNode {
  return {
    type: "text",
    group: "lookup_secret",
    attributes: {
      id: "lookup_secret_remaining",
      node_type: "text",
      text: { id: 1050025, text: "", type: "info", context },
    },
    messages: [],
    meta: {},
  } as unknown as UiNode
}

function inputNode(name: string): UiNode {
  return {
    type: "input",
    group: "lookup_secret",
    attributes: {
      name,
      type: "submit",
      value: "true",
      disabled: false,
      node_type: "input",
    },
    messages: [],
    meta: {},
  } as unknown as UiNode
}

test("should parse unused and used codes in order", () => {
  const usedAt = "2026-08-18T12:00:00Z"

  expect(
    parseRecoveryCodes(
      codesNode([
        unusedSecret("k3x9q2mf"),
        usedSecret(usedAt),
        unusedSecret("a4r6t0vb"),
      ]),
    ),
  ).toEqual([
    { used: false, code: "k3x9q2mf" },
    { used: true, usedAt: new Date(usedAt) },
    { used: false, code: "a4r6t0vb" },
  ])
})

test("should parse a used code without used_at as used with no date", () => {
  expect(
    parseRecoveryCodes(
      codesNode([
        { id: 1050014, text: "Secret was used", type: "info", context: {} },
        { id: 1050014, text: "Secret was used", type: "info" },
      ]),
    ),
  ).toEqual([
    { used: true, usedAt: undefined },
    { used: true, usedAt: undefined },
  ])
})

test("should return no codes when the codes node is missing", () => {
  expect(parseRecoveryCodes(undefined)).toEqual([])
})

test("should count usage from the codes list when no confirm node is present", () => {
  expect(
    recoveryCodesUsage([
      remainingNode({ remaining_codes: 5, total_codes: 12 }),
      codesNode([
        unusedSecret("k3x9q2mf"),
        usedSecret("2026-08-18T12:00:00Z"),
        unusedSecret("a4r6t0vb"),
      ]),
      inputNode("lookup_secret_regenerate"),
    ]),
  ).toEqual({ remaining: 2, total: 3 })
})

test("should read usage from the remaining node when the codes are not revealed", () => {
  expect(
    recoveryCodesUsage([
      remainingNode({ remaining_codes: 8, total_codes: 12 }),
      inputNode("lookup_secret_reveal"),
    ]),
  ).toEqual({ remaining: 8, total: 12 })
})

test("should return no usage while regenerated codes await confirmation", () => {
  expect(
    recoveryCodesUsage([
      remainingNode({ remaining_codes: 8, total_codes: 12 }),
      codesNode([unusedSecret("k3x9q2mf")]),
      inputNode("lookup_secret_confirm"),
    ]),
  ).toBeUndefined()
})

test("should return no usage without a codes node or a remaining node", () => {
  expect(
    recoveryCodesUsage([
      inputNode("lookup_secret_reveal"),
      inputNode("lookup_secret_disable"),
    ]),
  ).toBeUndefined()
})

const invalidContexts: [string, unknown][] = [
  ["non-numeric", { remaining_codes: "8", total_codes: "12" }],
  ["negative", { remaining_codes: -1, total_codes: 12 }],
  ["fractional", { remaining_codes: 1.5, total_codes: 12 }],
  ["larger than the total", { remaining_codes: 13, total_codes: 12 }],
  ["zero total", { remaining_codes: 0, total_codes: 0 }],
  ["missing", undefined],
]
invalidContexts.forEach(([name, context]) => {
  test(`should return no usage for a ${name} remaining node context`, () => {
    expect(recoveryCodesUsage([remainingNode(context)])).toBeUndefined()
  })
})

const intl = createIntl({ locale: "en", timeZone: "UTC" })
const now = new Date("2026-11-06T12:00:00Z")

test("should format a code used this year without the year", () => {
  expect(
    formatUsedRecoveryCode(intl, new Date("2026-08-18T12:00:00Z"), now),
  ).toBe("Used Aug 18")
})

test("should format a code used in an earlier year with the year", () => {
  expect(
    formatUsedRecoveryCode(intl, new Date("2025-08-18T12:00:00Z"), now),
  ).toBe("Used Aug 18, 2025")
})

test("should format a code without a date as used", () => {
  expect(formatUsedRecoveryCode(intl, undefined, now)).toBe("Used")
})

test("should read the lookup secret usage from the login response", async () => {
  const raw = fakeJsonResponse({
    session: {},
    lookup_secret: { remaining_codes: 2, total_codes: 12 },
  })

  await expect(readLookupSecretUsage(raw)).resolves.toEqual({
    remaining: 2,
    total: 12,
  })
})

test("should read the lookup secret usage when the caller consumes the body right after", async () => {
  const raw = fakeJsonResponse({
    lookup_secret: { remaining_codes: 2, total_codes: 12 },
  })

  const usage = readLookupSecretUsage(raw)
  await raw.json()

  await expect(usage).resolves.toEqual({ remaining: 2, total: 12 })
})

test("should return no lookup secret usage without a response", async () => {
  await expect(readLookupSecretUsage(undefined)).resolves.toBeUndefined()
})

test("should return no lookup secret usage when the body cannot be parsed", async () => {
  const raw = {
    clone: () => ({
      json: () => Promise.reject(new SyntaxError("Unexpected token")),
    }),
  } as unknown as Response

  await expect(readLookupSecretUsage(raw)).resolves.toBeUndefined()
})

test("should return no lookup secret usage when the body was already read", async () => {
  const raw = fakeJsonResponse({
    lookup_secret: { remaining_codes: 2, total_codes: 12 },
  })
  await raw.json()

  await expect(readLookupSecretUsage(raw)).resolves.toBeUndefined()
})

const invalidLoginBodies: [string, unknown][] = [
  ["no lookup_secret field", { session: {} }],
  ["a lookup_secret field that is not an object", { lookup_secret: 2 }],
  [
    "string counts",
    { lookup_secret: { remaining_codes: "2", total_codes: "12" } },
  ],
  [
    "negative counts",
    { lookup_secret: { remaining_codes: -1, total_codes: 12 } },
  ],
  [
    "more remaining than total codes",
    { lookup_secret: { remaining_codes: 13, total_codes: 12 } },
  ],
  ["a body that is not an object", null],
]
invalidLoginBodies.forEach(([name, body]) => {
  test(`should return no lookup secret usage for a body with ${name}`, async () => {
    await expect(
      readLookupSecretUsage(fakeJsonResponse(body)),
    ).resolves.toBeUndefined()
  })
})
