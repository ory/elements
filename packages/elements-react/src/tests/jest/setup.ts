// Copyright © 2025 Ory Corp
// SPDX-License-Identifier: Apache-2.0

import "@testing-library/jest-dom"
// import "@testing-library/jest-dom/jest-globals"
import { webcrypto } from "node:crypto"
import { TextEncoder } from "node:util"

// jsdom has neither crypto.subtle nor TextEncoder, which the last used method
// fingerprint needs.
Object.defineProperty(globalThis, "crypto", {
  configurable: true,
  value: webcrypto,
})
Object.defineProperty(globalThis, "TextEncoder", {
  configurable: true,
  writable: true,
  value: TextEncoder,
})
