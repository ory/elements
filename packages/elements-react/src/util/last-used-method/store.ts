// Copyright © 2026 Ory Corp
// SPDX-License-Identifier: Apache-2.0

import { createSalt, fingerprintIdentifier } from "./fingerprint"
import {
  LAST_USED_METHOD_STORAGE_KEY,
  LastUsedMethodState,
  maxIdentifierEntries,
  parseLastUsedMethodState,
  serializeLastUsedMethodState,
  toLastUsedMethod,
} from "./state"
import { LastUsedMethod, LastUsedMethodStorage } from "./types"

/**
 * The longest time, in milliseconds, to wait for a record to be written
 * before the browser leaves the page.
 */
export const LAST_USED_METHOD_REDIRECT_WAIT_MS = 250

async function readState(
  storage: LastUsedMethodStorage,
): Promise<LastUsedMethodState | undefined> {
  return parseLastUsedMethodState(
    await storage.get(LAST_USED_METHOD_STORAGE_KEY),
  )
}

async function fingerprintOrUndefined(
  identifier: string,
  salt: string,
): Promise<string | undefined> {
  try {
    return await fingerprintIdentifier(identifier, salt)
  } catch {
    return undefined
  }
}

/**
 * Reads the last used login method. Never rejects.
 *
 * @param storage - Where the state is kept.
 * @param identifier - The identifier the user entered, if known.
 * @returns Without an identifier, the device-global record. With an
 * identifier, only that identifier's own entry. `undefined` when there is no
 * matching record or reading fails.
 */
export async function readLastUsedMethod(
  storage: LastUsedMethodStorage,
  identifier?: string,
): Promise<LastUsedMethod | undefined> {
  try {
    const state = await readState(storage)
    if (!state || identifier === undefined) {
      return state?.last
    }
    const fp = await fingerprintIdentifier(identifier, state.salt)
    return toLastUsedMethod(state.ids.find((id) => id.fp === fp))
  } catch {
    return undefined
  }
}

/**
 * Records the last used login method. Never rejects, and writes nothing when
 * the entry is invalid or reading the current state fails.
 *
 * @param storage - Where the state is kept.
 * @param entry - The method the user chose.
 * @param identifier - The identifier the user entered, if known. When given,
 * the entry is also kept for this identifier.
 */
export async function recordLastUsedMethod(
  storage: LastUsedMethodStorage,
  entry: LastUsedMethod,
  identifier?: string,
): Promise<void> {
  try {
    const last = toLastUsedMethod(entry)
    if (!last) {
      return
    }

    const current = await readState(storage)
    const salt = current?.salt ?? createSalt()
    let ids = current?.ids ?? []

    const fp = identifier?.trim()
      ? await fingerprintOrUndefined(identifier, salt)
      : undefined
    if (fp) {
      ids = [{ fp, ...last }, ...ids.filter((id) => id.fp !== fp)].slice(
        0,
        maxIdentifierEntries,
      )
    }

    const raw = serializeLastUsedMethodState({ v: 1, salt, last, ids })
    // Never write a state that the next read would discard.
    if (parseLastUsedMethodState(raw)) {
      await storage.set(LAST_USED_METHOD_STORAGE_KEY, raw)
    }
  } catch {
    return
  }
}

function withLocalStorage<T>(action: (storage: Storage) => T, fallback: T): T {
  if (typeof window === "undefined") {
    return fallback
  }
  try {
    // Reading the property throws when the browser blocks site data.
    return action(window.localStorage)
  } catch {
    return fallback
  }
}

/**
 * Keeps the state in `window.localStorage`. Blocked storage reads as empty,
 * and failed writes are dropped.
 */
export const defaultLastUsedMethodStorage: LastUsedMethodStorage = {
  get: (key) =>
    Promise.resolve(withLocalStorage((storage) => storage.getItem(key), null)),
  set: (key, value) =>
    Promise.resolve(
      withLocalStorage((storage) => storage.setItem(key, value), undefined),
    ),
}

/**
 * Removes the state from `window.localStorage`. Does nothing when storage is
 * blocked.
 */
export function removeDefaultLastUsedMethodState(): void {
  withLocalStorage(
    (storage) => storage.removeItem(LAST_USED_METHOD_STORAGE_KEY),
    undefined,
  )
}

/**
 * Waits until the promise settles or the time runs out, whichever comes
 * first. Never rejects.
 *
 * @param promise - The promise to wait for.
 * @param ms - The longest time to wait, in milliseconds.
 */
export async function settleWithin(
  promise: Promise<unknown>,
  ms: number,
): Promise<void> {
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    await Promise.race([
      promise,
      new Promise<void>((resolve) => {
        timer = setTimeout(resolve, ms)
      }),
    ])
  } catch {
    return
  } finally {
    clearTimeout(timer)
  }
}
