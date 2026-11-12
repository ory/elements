// Copyright © 2026 Ory Corp
// SPDX-License-Identifier: Apache-2.0

"use client"

import { createContext, PropsWithChildren, useContext } from "react"

const RecoveryCodesReminderContext = createContext(false)

/**
 * Marks the surrounding card as able to show the reminder to generate new
 * backup recovery codes after a login.
 */
export function RecoveryCodesReminderProvider({ children }: PropsWithChildren) {
  return (
    <RecoveryCodesReminderContext.Provider value={true}>
      {children}
    </RecoveryCodesReminderContext.Provider>
  )
}

/**
 * Returns whether a login submitted from here may show the reminder to
 * generate new backup recovery codes instead of redirecting right away.
 *
 * @returns false outside of a `RecoveryCodesReminderProvider`.
 */
export function useRecoveryCodesReminderEnabled(): boolean {
  return useContext(RecoveryCodesReminderContext)
}
