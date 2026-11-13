// Copyright © 2026 Ory Corp
// SPDX-License-Identifier: Apache-2.0

import { createHash } from "node:crypto"
import { createSalt, fingerprintIdentifier } from "./fingerprint"

const salt = "0123456789abcdef0123456789abcdef"

test("should return 32 lowercase hex characters", async () => {
  await expect(
    fingerprintIdentifier("jane@example.com", salt),
  ).resolves.toMatch(/^[0-9a-f]{32}$/)
})

test("should hash the salt bytes followed by the normalized identifier", async () => {
  const expected = createHash("sha256")
    .update(Buffer.from(salt, "hex"))
    .update("jane@example.com", "utf8")
    .digest("hex")
    .slice(0, 32)

  await expect(fingerprintIdentifier("jane@example.com", salt)).resolves.toBe(
    expected,
  )
})

test("should ignore surrounding whitespace and letter case", async () => {
  expect(await fingerprintIdentifier(" Jane@Example.COM ", salt)).toBe(
    await fingerprintIdentifier("jane@example.com", salt),
  )
})

test("should give different fingerprints for different salts", async () => {
  expect(
    await fingerprintIdentifier("jane@example.com", createSalt()),
  ).not.toBe(await fingerprintIdentifier("jane@example.com", createSalt()))
})

test("should create a random salt of 32 lowercase hex characters", () => {
  const first = createSalt()

  expect(first).toMatch(/^[0-9a-f]{32}$/)
  expect(createSalt()).not.toBe(first)
})
