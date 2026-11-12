// Copyright © 2026 Ory Corp
// SPDX-License-Identifier: Apache-2.0

import { renderHook } from "@testing-library/react"
import {
  RecoveryCodesReminderProvider,
  useRecoveryCodesReminderEnabled,
} from "./recovery-codes-reminder"

test("should disable the recovery codes reminder outside the provider", () => {
  const { result } = renderHook(() => useRecoveryCodesReminderEnabled())

  expect(result.current).toBe(false)
})

test("should enable the recovery codes reminder inside the provider", () => {
  const { result } = renderHook(() => useRecoveryCodesReminderEnabled(), {
    wrapper: RecoveryCodesReminderProvider,
  })

  expect(result.current).toBe(true)
})
