// Copyright © 2026 Ory Corp
// SPDX-License-Identifier: Apache-2.0

import {
  LastUsedMethodState,
  parseLastUsedMethodState,
  serializeLastUsedMethodState,
} from "./state"

const salt = "0123456789abcdef0123456789abcdef"
const fp = "fedcba9876543210fedcba9876543210"

const validState: LastUsedMethodState = {
  v: 1,
  salt,
  last: { method: "oidc", provider: "google" },
  ids: [
    { fp, method: "oidc", provider: "google" },
    { fp: "00000000000000000000000000000001", method: "password" },
  ],
}

const validStates: [string, LastUsedMethodState][] = [
  ["a full state", validState],
  ["a state without a global record", { v: 1, salt, ids: [] }],
]

validStates.forEach(([description, state]) => {
  test(`should round-trip ${description}`, () => {
    expect(
      parseLastUsedMethodState(serializeLastUsedMethodState(state)),
    ).toStrictEqual(state)
  })
})

const validJson = JSON.stringify(validState)

const invalidInputs: [string, string | null][] = [
  ["null", null],
  ["an empty string", ""],
  ["a string that is not JSON", "not json"],
  ["an array", "[]"],
  ["an unknown version", JSON.stringify({ ...validState, v: 2 })],
  [
    "a salt that is not 32 lowercase hex characters",
    JSON.stringify({ ...validState, salt: salt.toUpperCase() }),
  ],
  ["an unknown top-level key", JSON.stringify({ ...validState, extra: true })],
  [
    "an unknown method",
    JSON.stringify({ ...validState, last: { method: "totp" } }),
  ],
  [
    "an empty provider",
    JSON.stringify({ ...validState, last: { method: "oidc", provider: "" } }),
  ],
  [
    "a provider longer than 256 characters",
    JSON.stringify({
      ...validState,
      last: { method: "oidc", provider: "x".repeat(257) },
    }),
  ],
  [
    "a numeric provider",
    JSON.stringify({ ...validState, last: { method: "oidc", provider: 42 } }),
  ],
  [
    "more than 5 identifier entries",
    JSON.stringify({
      ...validState,
      ids: Array.from({ length: 6 }, (_, i) => ({
        fp: i.toString(16).padStart(32, "0"),
        method: "password",
      })),
    }),
  ],
  [
    "a fingerprint that is not 32 hex characters",
    JSON.stringify({
      ...validState,
      ids: [{ fp: fp.slice(1), method: "password" }],
    }),
  ],
  [
    "an unknown key in an identifier entry",
    JSON.stringify({
      ...validState,
      ids: [{ fp, method: "password", identifier: "jane@example.com" }],
    }),
  ],
  ["a string longer than 4096 characters", validJson + " ".repeat(4096)],
  ["a __proto__ key", '{"__proto__":{"polluted":true},' + validJson.slice(1)],
]

invalidInputs.forEach(([description, raw]) => {
  test(`should return undefined for ${description}`, () => {
    expect(parseLastUsedMethodState(raw)).toBeUndefined()
  })
})

test("should not pollute the object prototype", () => {
  parseLastUsedMethodState(
    '{"__proto__":{"polluted":true},' + validJson.slice(1),
  )

  expect(({} as Record<string, unknown>).polluted).toBeUndefined()
})
