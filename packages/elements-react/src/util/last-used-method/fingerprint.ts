// Copyright © 2026 Ory Corp
// SPDX-License-Identifier: Apache-2.0

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join(
    "",
  )
}

function fromHex(hex: string): Uint8Array {
  const bytes = new Uint8Array(hex.length / 2)
  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16)
  }
  return bytes
}

/**
 * Creates a random per-device salt.
 *
 * @returns 16 random bytes as 32 lowercase hex characters.
 */
export function createSalt(): string {
  return toHex(globalThis.crypto.getRandomValues(new Uint8Array(16)))
}

/**
 * Computes the salted fingerprint of an identifier: the SHA-256 digest of the
 * salt bytes followed by the trimmed, lowercased identifier in UTF-8,
 * truncated to 32 hex characters.
 *
 * @param identifier - The identifier as the user entered it.
 * @param salt - The device salt, as returned by {@link createSalt}.
 * @returns The fingerprint as 32 lowercase hex characters. Rejects when Web
 * Crypto is unavailable.
 */
export async function fingerprintIdentifier(
  identifier: string,
  salt: string,
): Promise<string> {
  const saltBytes = fromHex(salt)
  const identifierBytes = new TextEncoder().encode(
    identifier.trim().toLowerCase(),
  )
  const data = new Uint8Array(saltBytes.length + identifierBytes.length)
  data.set(saltBytes)
  data.set(identifierBytes, saltBytes.length)
  const digest = await globalThis.crypto.subtle.digest("SHA-256", data)
  return toHex(new Uint8Array(digest)).slice(0, 32)
}
