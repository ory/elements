// Copyright © 2026 Ory Corp
// SPDX-License-Identifier: Apache-2.0

import { LastUsedMethod, LastUsedMethodName } from "./types"

/**
 * The storage key under which the last used login method is kept.
 */
export const LAST_USED_METHOD_STORAGE_KEY = "ory_elements_last_used_method"

/**
 * The stored state: the device-global record, the per-identifier entries
 * keyed by salted fingerprint (most recent first), and the device salt.
 */
export type LastUsedMethodState = {
  v: 1
  salt: string
  last?: LastUsedMethod
  ids: { fp: string; method: LastUsedMethodName; provider?: string }[]
}

export const maxIdentifierEntries = 5

const maxStateLength = 4096
const maxProviderLength = 256

const methodNames: Record<LastUsedMethodName, true> = {
  oidc: true,
  saml: true,
  password: true,
  code: true,
  passkey: true,
  webauthn: true,
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

function own(value: Record<string, unknown>, key: string): unknown {
  return Object.prototype.hasOwnProperty.call(value, key)
    ? value[key]
    : undefined
}

function hasOnlyKeys(
  value: Record<string, unknown>,
  keys: readonly string[],
): boolean {
  return Object.keys(value).every((key) => keys.includes(key))
}

function isHex32(value: unknown): value is string {
  return typeof value === "string" && /^[0-9a-f]{32}$/.test(value)
}

function isLastUsedMethodName(value: unknown): value is LastUsedMethodName {
  return (
    typeof value === "string" &&
    Object.prototype.hasOwnProperty.call(methodNames, value)
  )
}

function isProvider(value: unknown): value is string {
  return (
    typeof value === "string" &&
    value.length > 0 &&
    value.length <= maxProviderLength
  )
}

/**
 * Copies the method and provider of a value into a new record.
 *
 * @param value - The value to copy. Other properties are dropped.
 * @returns The record, or `undefined` when the method or provider is invalid.
 */
export function toLastUsedMethod(value: unknown): LastUsedMethod | undefined {
  if (!isRecord(value)) {
    return undefined
  }
  const method = own(value, "method")
  const provider = own(value, "provider")
  if (!isLastUsedMethodName(method)) {
    return undefined
  }
  if (provider === undefined) {
    return { method }
  }
  return isProvider(provider) ? { method, provider } : undefined
}

function parseLastUsedMethod(value: unknown): LastUsedMethod | undefined {
  if (!isRecord(value) || !hasOnlyKeys(value, ["method", "provider"])) {
    return undefined
  }
  return toLastUsedMethod(value)
}

function parseIdentifierEntry(
  value: unknown,
): LastUsedMethodState["ids"][number] | undefined {
  if (!isRecord(value) || !hasOnlyKeys(value, ["fp", "method", "provider"])) {
    return undefined
  }
  const fp = own(value, "fp")
  const method = toLastUsedMethod(value)
  return isHex32(fp) && method ? { fp, ...method } : undefined
}

/**
 * Parses and validates a stored state.
 *
 * @param raw - The stored value. Anything other than a string counts as
 * nothing stored.
 * @returns The state, or `undefined` when nothing is stored or the stored
 * value fails validation.
 */
export function parseLastUsedMethodState(
  raw: unknown,
): LastUsedMethodState | undefined {
  if (typeof raw !== "string" || raw.length > maxStateLength) {
    return undefined
  }

  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    return undefined
  }

  if (!isRecord(parsed) || !hasOnlyKeys(parsed, ["v", "salt", "last", "ids"])) {
    return undefined
  }
  const salt = own(parsed, "salt")
  const rawLast = own(parsed, "last")
  const rawIds = own(parsed, "ids")
  if (
    own(parsed, "v") !== 1 ||
    !isHex32(salt) ||
    !Array.isArray(rawIds) ||
    rawIds.length > maxIdentifierEntries
  ) {
    return undefined
  }

  const ids: LastUsedMethodState["ids"] = []
  for (const rawId of rawIds) {
    const id = parseIdentifierEntry(rawId)
    if (!id) {
      return undefined
    }
    ids.push(id)
  }

  if (rawLast === undefined) {
    return { v: 1, salt, ids }
  }
  const last = parseLastUsedMethod(rawLast)
  return last ? { v: 1, salt, last, ids } : undefined
}

/**
 * Serializes a state for storage. Only known keys are written, so extra
 * properties never make the stored value fail validation.
 *
 * @param state - The state to serialize.
 * @returns The string to store.
 */
export function serializeLastUsedMethodState(
  state: LastUsedMethodState,
): string {
  return JSON.stringify({
    v: state.v,
    salt: state.salt,
    last: state.last && {
      method: state.last.method,
      provider: state.last.provider,
    },
    ids: state.ids.map(({ fp, method, provider }) => ({
      fp,
      method,
      provider,
    })),
  })
}
