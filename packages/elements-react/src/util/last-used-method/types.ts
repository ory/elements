// Copyright © 2026 Ory Corp
// SPDX-License-Identifier: Apache-2.0

/**
 * The login methods whose last use Ory Elements remembers on the device.
 *
 * @group Utilities
 */
export type LastUsedMethodName =
  | "oidc"
  | "saml"
  | "password"
  | "code"
  | "passkey"
  | "webauthn"

/**
 * The login method a user chose last time on this device.
 *
 * @group Utilities
 */
export type LastUsedMethod = {
  /**
   * The method group, for example `oidc` for social sign-in.
   */
  method: LastUsedMethodName
  /**
   * The provider ID for `oidc` and `saml`, for example `google`.
   */
  provider?: string
}

/**
 * A key-value store for the last used login method. The default keeps the
 * value in `window.localStorage`. Supply your own to keep it elsewhere.
 *
 * The storage has to survive page loads, because Ory Elements leaves the page
 * for the identity provider and after a successful sign-in, so an in-memory
 * store loses the choice. Define it outside any component, so that it is the
 * same object on every render, and pass it from a client component, because a
 * server component cannot pass functions.
 *
 * @example
 * This storage keeps the choice in `window.sessionStorage` until the tab
 * closes. Reading `window.sessionStorage` throws when the browser blocks site
 * data, so it reads it inside `try`.
 *
 * ```ts
 * function sessionStore(): Storage | undefined {
 *   try {
 *     return window.sessionStorage
 *   } catch {
 *     return undefined
 *   }
 * }
 *
 * export const lastUsedMethodStorage: LastUsedMethodStorage = {
 *   get: async (key) => sessionStore()?.getItem(key) ?? null,
 *   set: async (key, value) => {
 *     sessionStore()?.setItem(key, value)
 *   },
 * }
 * ```
 *
 * @group Utilities
 */
export interface LastUsedMethodStorage {
  /**
   * Returns the stored value, or `null` when nothing is stored.
   *
   * @param key - The storage key.
   */
  get(key: string): Promise<string | null>
  /**
   * Stores the value, replacing any previous value.
   *
   * @param key - The storage key.
   * @param value - The value to store.
   */
  set(key: string, value: string): Promise<void>
}
