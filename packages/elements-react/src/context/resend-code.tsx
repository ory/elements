// Copyright © 2026 Ory Corp
// SPDX-License-Identifier: Apache-2.0

"use client"

import {
  createContext,
  PropsWithChildren,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
} from "react"
import { OryFlowContainer } from "../util/flowContainer"

type ResendCodeState = {
  sending: boolean
  resolved?: OryFlowContainer
}

type ResendCodeContextValue = ResendCodeState & {
  resend: (submit: () => Promise<OryFlowContainer | undefined>) => void
  submissionAttempted: () => void
}

const ResendCodeContext = createContext<ResendCodeContextValue | null>(null)

/**
 * Holds the state of the last code resend, so that every caller of
 * `useResendCode` in a flow shares it and it survives their remounts.
 */
export function OryResendCodeProvider({ children }: PropsWithChildren) {
  // Blocks a second resend at once, even one called in the same tick as the
  // first, before `sending` has rendered.
  const inFlight = useRef(false)
  const attempts = useRef(0)
  const [state, setState] = useState<ResendCodeState>({ sending: false })

  // Every submit attempt makes the last resend's result stale, including one
  // that validation blocks or that fails and leaves the flow as it was.
  const submissionAttempted = useCallback(() => {
    attempts.current += 1
    setState((current) =>
      current.resolved ? { sending: current.sending } : current,
    )
  }, [])

  const resend = useCallback(
    (submit: () => Promise<OryFlowContainer | undefined>) => {
      if (inFlight.current) {
        return
      }
      inFlight.current = true
      setState({ sending: true })
      void (async () => {
        try {
          const pending = submit()
          // `submit` records its own attempt synchronously, so the count is read
          // after calling it.
          const ownAttempt = attempts.current
          const resolved = await pending
          setState({
            sending: false,
            resolved: attempts.current === ownAttempt ? resolved : undefined,
          })
        } catch (error) {
          setState({ sending: false })
          console.error(
            "[@ory/elements-react] The request to resend the code failed. The user can try again.",
            error,
          )
        } finally {
          inFlight.current = false
        }
      })()
    },
    [],
  )

  const value = useMemo(
    () => ({ ...state, resend, submissionAttempted }),
    [state, resend, submissionAttempted],
  )

  return (
    <ResendCodeContext.Provider value={value}>
      {children}
    </ResendCodeContext.Provider>
  )
}

/**
 * Returns the shared resend state of the surrounding flow, the function that
 * starts a resend, and the function that records a submit attempt.
 */
export function useResendCodeContext() {
  const ctx = useContext(ResendCodeContext)
  if (!ctx) {
    throw new Error(
      "[@ory/elements-react] useResendCode must be used inside <OryProvider> from `@ory/elements-react`, or inside a flow component such as <Login> from `@ory/elements-react/theme`. See https://www.ory.com/docs/elements/reference/@ory/elements-react/functions/OryProvider",
    )
  }
  return ctx
}
