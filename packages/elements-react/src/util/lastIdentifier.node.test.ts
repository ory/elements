/**
 * @jest-environment node
 */
// Copyright © 2026 Ory Corp
// SPDX-License-Identifier: Apache-2.0

import {
  forgetLastIdentifier,
  readLastIdentifier,
  rememberLastIdentifier,
} from "./lastIdentifier"

test("should skip storage when window is undefined", () => {
  expect(typeof window).toBe("undefined")

  rememberLastIdentifier("jane@example.com")
  forgetLastIdentifier()

  expect(readLastIdentifier()).toBeUndefined()
})
