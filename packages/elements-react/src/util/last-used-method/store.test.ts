// Copyright © 2026 Ory Corp
// SPDX-License-Identifier: Apache-2.0

import { webcrypto } from "node:crypto"
import { memoryLastUsedMethodStorage } from "../../tests/jest/test-utils"
import { LAST_USED_METHOD_STORAGE_KEY, parseLastUsedMethodState } from "./state"
import {
  defaultLastUsedMethodStorage,
  readLastUsedMethod,
  recordLastUsedMethod,
  removeDefaultLastUsedMethodState,
  settleWithin,
} from "./store"
import { LastUsedMethod, LastUsedMethodStorage } from "./types"

function useCrypto(value: unknown) {
  Object.defineProperty(globalThis, "crypto", { configurable: true, value })
}

beforeEach(() => {
  useCrypto(webcrypto)
  window.localStorage.clear()
})

afterEach(() => {
  jest.useRealTimers()
  jest.restoreAllMocks()
})

function memoryStorage() {
  const storage = memoryLastUsedMethodStorage()
  return {
    storage,
    stored: () => storage.values.get(LAST_USED_METHOD_STORAGE_KEY),
  }
}

const google: LastUsedMethod = { method: "oidc", provider: "google" }

test("should resolve undefined when nothing is stored", async () => {
  const { storage } = memoryStorage()

  await expect(readLastUsedMethod(storage)).resolves.toBeUndefined()
})

test("should read back the global record", async () => {
  const { storage } = memoryStorage()

  await recordLastUsedMethod(storage, google)

  await expect(readLastUsedMethod(storage)).resolves.toStrictEqual(google)
})

test("should read back the entry of an identifier regardless of whitespace and case", async () => {
  const { storage } = memoryStorage()

  await recordLastUsedMethod(
    storage,
    { method: "password" },
    "jane@example.com",
  )

  await expect(
    readLastUsedMethod(storage, " JANE@example.com "),
  ).resolves.toStrictEqual({ method: "password" })
})

test("should not use the global record for an identifier without an entry", async () => {
  const { storage } = memoryStorage()

  await recordLastUsedMethod(storage, google, "alice@example.com")

  await expect(
    readLastUsedMethod(storage, "bob@example.com"),
  ).resolves.toBeUndefined()
})

const identifiers = Array.from({ length: 6 }, (_, i) => `user${i}@example.com`)
const methodOf = (i: number): LastUsedMethod => ({
  method: "oidc",
  provider: `provider${i}`,
})

test("should keep only the 5 most recently recorded identifiers", async () => {
  const { storage } = memoryStorage()

  for (const [i, identifier] of identifiers.entries()) {
    await recordLastUsedMethod(storage, methodOf(i), identifier)
  }

  await expect(
    readLastUsedMethod(storage, identifiers[0]),
  ).resolves.toBeUndefined()
  for (const i of [1, 2, 3, 4, 5]) {
    await expect(
      readLastUsedMethod(storage, identifiers[i]),
    ).resolves.toStrictEqual(methodOf(i))
  }
})

test("should evict the least recently recorded identifier", async () => {
  const { storage } = memoryStorage()

  for (const i of [0, 1, 2, 3, 4]) {
    await recordLastUsedMethod(storage, methodOf(i), identifiers[i])
  }
  await recordLastUsedMethod(storage, methodOf(0), identifiers[0])
  await recordLastUsedMethod(storage, methodOf(5), identifiers[5])

  await expect(
    readLastUsedMethod(storage, identifiers[1]),
  ).resolves.toBeUndefined()
  for (const i of [0, 2, 3, 4, 5]) {
    await expect(
      readLastUsedMethod(storage, identifiers[i]),
    ).resolves.toStrictEqual(methodOf(i))
  }
})

test("should never store the identifier", async () => {
  const { storage, stored } = memoryStorage()

  await recordLastUsedMethod(storage, google, "Jane@Example.com")
  await recordLastUsedMethod(
    storage,
    { method: "password" },
    "jane@example.com",
  )

  expect(stored()).not.toMatch(/jane|example\.com/i)
})

test("should reuse the salt across records", async () => {
  const { storage, stored } = memoryStorage()

  await recordLastUsedMethod(storage, google, "jane@example.com")
  const first = parseLastUsedMethodState(stored() ?? null)
  await recordLastUsedMethod(storage, { method: "password" }, "bob@example.com")
  const second = parseLastUsedMethodState(stored() ?? null)

  expect(first?.salt).toMatch(/^[0-9a-f]{32}$/)
  expect(second?.salt).toBe(first?.salt)
})

test("should record only the global record for a blank identifier", async () => {
  const { storage, stored } = memoryStorage()

  await recordLastUsedMethod(storage, google, "   ")

  await expect(readLastUsedMethod(storage)).resolves.toStrictEqual(google)
  expect(parseLastUsedMethodState(stored() ?? null)?.ids).toEqual([])
})

test("should ignore an entry with an unknown method", async () => {
  const { storage, stored } = memoryStorage()
  await recordLastUsedMethod(storage, google, "jane@example.com")
  const before = stored()

  await recordLastUsedMethod(
    storage,
    { method: "totp" } as unknown as LastUsedMethod,
    "jane@example.com",
  )

  expect(stored()).toBe(before)
})

test("should ignore an entry with an invalid provider", async () => {
  const { storage, stored } = memoryStorage()
  await recordLastUsedMethod(storage, google, "jane@example.com")
  const before = stored()

  for (const provider of ["", "x".repeat(257)]) {
    await recordLastUsedMethod(
      storage,
      { method: "oidc", provider },
      "jane@example.com",
    )
  }

  expect(stored()).toBe(before)
})

test("should not write a state that is too long to read back", async () => {
  const { storage, stored } = memoryStorage()
  const escaped: LastUsedMethod = {
    method: "oidc",
    provider: "\u0000".repeat(256),
  }
  await recordLastUsedMethod(storage, escaped, "jane@example.com")
  const before = stored()

  await recordLastUsedMethod(storage, escaped, "bob@example.com")

  expect(before).toBeDefined()
  expect(stored()).toBe(before)
})

test("should resolve undefined when the storage fails to read", async () => {
  const storage: LastUsedMethodStorage = {
    get: () => Promise.reject(new Error("denied")),
    set: () => Promise.resolve(),
  }

  await expect(readLastUsedMethod(storage)).resolves.toBeUndefined()
  await expect(
    readLastUsedMethod(storage, "jane@example.com"),
  ).resolves.toBeUndefined()
})

test("should resolve when the storage fails to write", async () => {
  const storage: LastUsedMethodStorage = {
    get: () => Promise.resolve(null),
    set: () => Promise.reject(new Error("quota")),
  }

  await expect(
    recordLastUsedMethod(storage, google, "jane@example.com"),
  ).resolves.toBeUndefined()
})

test("should record when the storage resolves undefined for a missing key", async () => {
  const values = new Map<string, string>()
  const storage = {
    get: (key: string) => Promise.resolve(values.get(key)),
    set: (key: string, value: string) => {
      values.set(key, value)
      return Promise.resolve()
    },
  } as unknown as LastUsedMethodStorage

  await recordLastUsedMethod(storage, google)

  await expect(readLastUsedMethod(storage)).resolves.toStrictEqual(google)
})

test("should record only the global record when crypto.subtle is missing", async () => {
  const { storage, stored } = memoryStorage()
  useCrypto({ getRandomValues: webcrypto.getRandomValues.bind(webcrypto) })

  await recordLastUsedMethod(storage, google, "jane@example.com")

  await expect(readLastUsedMethod(storage)).resolves.toStrictEqual(google)
  expect(parseLastUsedMethodState(stored() ?? null)?.ids).toEqual([])
})

test("should resolve undefined for an identifier when crypto.subtle is missing", async () => {
  const { storage } = memoryStorage()
  await recordLastUsedMethod(storage, google, "jane@example.com")
  useCrypto({ getRandomValues: webcrypto.getRandomValues.bind(webcrypto) })

  await expect(
    readLastUsedMethod(storage, "jane@example.com"),
  ).resolves.toBeUndefined()
})

test("should keep the state in window.localStorage by default", async () => {
  await defaultLastUsedMethodStorage.set(LAST_USED_METHOD_STORAGE_KEY, "value")

  expect(window.localStorage.getItem(LAST_USED_METHOD_STORAGE_KEY)).toBe(
    "value",
  )
  await expect(
    defaultLastUsedMethodStorage.get(LAST_USED_METHOD_STORAGE_KEY),
  ).resolves.toBe("value")
})

test("should fall back silently when the browser blocks localStorage", async () => {
  jest.spyOn(window, "localStorage", "get").mockImplementation(() => {
    throw new DOMException("denied", "SecurityError")
  })

  await expect(
    defaultLastUsedMethodStorage.get(LAST_USED_METHOD_STORAGE_KEY),
  ).resolves.toBeNull()
  await expect(
    defaultLastUsedMethodStorage.set(LAST_USED_METHOD_STORAGE_KEY, "value"),
  ).resolves.toBeUndefined()
})

test("should remove the state from window.localStorage", () => {
  window.localStorage.setItem(LAST_USED_METHOD_STORAGE_KEY, "value")

  removeDefaultLastUsedMethodState()

  expect(window.localStorage.getItem(LAST_USED_METHOD_STORAGE_KEY)).toBeNull()
})

test("should not throw when removing the state while the browser blocks localStorage", () => {
  jest.spyOn(window, "localStorage", "get").mockImplementation(() => {
    throw new DOMException("denied", "SecurityError")
  })

  expect(() => removeDefaultLastUsedMethodState()).not.toThrow()
})

test("should stop waiting for a promise that never settles", async () => {
  jest.useFakeTimers()
  const onSettled = jest.fn()

  const waiting = settleWithin(new Promise(() => {}), 250).then(onSettled)
  await jest.advanceTimersByTimeAsync(249)
  expect(onSettled).not.toHaveBeenCalled()
  await jest.advanceTimersByTimeAsync(1)
  expect(onSettled).toHaveBeenCalled()

  await waiting
})

test("should stop waiting as soon as the promise settles", async () => {
  jest.useFakeTimers()
  const onSettled = jest.fn()

  const waiting = settleWithin(Promise.resolve(), 250).then(onSettled)
  await jest.advanceTimersByTimeAsync(0)
  expect(onSettled).toHaveBeenCalled()

  await waiting
})

test("should resolve when the promise rejects", async () => {
  await expect(
    settleWithin(Promise.reject(new Error("x")), 250),
  ).resolves.toBeUndefined()
})
