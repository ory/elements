// Copyright © 2026 Ory Corp
// SPDX-License-Identifier: Apache-2.0

import { triggerToFunction, triggerToWindowCall } from ".."

type PasskeyWindow = Window & {
  oryPasskeyLogin?: () => void
  oryPasskeyLoginAutocompleteInit?: () => Promise<void>
  abortPasskeyConditionalUI?: AbortController
}

const passkeyWindow = window as PasskeyWindow

// Mirrors Kratos' webauthn.js: the autocomplete init awaits a capability check
// before it publishes the abort controller of its conditional request, and a
// trigger-based login aborts only a controller that is already published.
function loadWebAuthnScript(
  capabilityCheck: Promise<void> = Promise.resolve(),
) {
  const conditionalRequests: AbortController[] = []
  const login = jest.fn(() => {
    passkeyWindow.abortPasskeyConditionalUI?.abort()
    passkeyWindow.abortPasskeyConditionalUI = undefined
  })
  const autocomplete = jest.fn(async () => {
    await capabilityCheck
    passkeyWindow.abortPasskeyConditionalUI?.abort()
    const controller = new AbortController()
    passkeyWindow.abortPasskeyConditionalUI = controller
    conditionalRequests.push(controller)
  })
  passkeyWindow.oryPasskeyLogin = login
  passkeyWindow.oryPasskeyLoginAutocompleteInit = autocomplete
  return {
    login,
    autocomplete,
    activeConditionalRequests: () =>
      conditionalRequests.filter((c) => !c.signal.aborted),
  }
}

function deferred() {
  let resolveDeferred!: () => void
  const promise = new Promise<void>((resolve) => {
    resolveDeferred = resolve
  })
  return { promise, resolve: resolveDeferred }
}

describe("triggerToWindowCall", () => {
  beforeEach(() => {
    jest.useFakeTimers()
    jest.spyOn(console, "debug").mockImplementation(() => {})
  })

  afterEach(() => {
    jest.clearAllTimers()
    jest.useRealTimers()
    jest.restoreAllMocks()
    delete passkeyWindow.oryPasskeyLogin
    delete passkeyWindow.oryPasskeyLoginAutocompleteInit
    delete passkeyWindow.abortPasskeyConditionalUI
  })

  test("calls a trigger that is already loaded right away", () => {
    const script = loadWebAuthnScript()

    triggerToWindowCall("oryPasskeyLogin")

    expect(script.login).toHaveBeenCalledTimes(1)
  })

  test("calls a trigger once the script loads", () => {
    triggerToWindowCall("oryPasskeyLoginAutocompleteInit")
    jest.advanceTimersByTime(300)

    const script = loadWebAuthnScript()
    jest.advanceTimersByTime(100)

    expect(script.autocomplete).toHaveBeenCalledTimes(1)
    jest.advanceTimersByTime(1000)
    expect(script.autocomplete).toHaveBeenCalledTimes(1)
  })

  test("does not start passkey autocomplete after a passkey login was requested", async () => {
    triggerToWindowCall("oryPasskeyLoginAutocompleteInit")
    triggerToWindowCall("oryPasskeyLogin")

    const script = loadWebAuthnScript()
    jest.advanceTimersByTime(100)
    await Promise.resolve()

    expect(script.login).toHaveBeenCalledTimes(1)
    expect(script.autocomplete).not.toHaveBeenCalled()
    expect(script.activeConditionalRequests()).toHaveLength(0)
  })

  test("does not start passkey autocomplete after a passkey login started through triggerToFunction", () => {
    triggerToWindowCall("oryPasskeyLoginAutocompleteInit")
    const script = loadWebAuthnScript()

    triggerToFunction("oryPasskeyLogin")?.()
    jest.advanceTimersByTime(100)

    expect(script.login).toHaveBeenCalledTimes(1)
    expect(script.autocomplete).not.toHaveBeenCalled()
  })

  test("aborts passkey autocomplete that was still starting when a passkey login began", async () => {
    const capabilityCheck = deferred()
    const script = loadWebAuthnScript(capabilityCheck.promise)

    triggerToWindowCall("oryPasskeyLoginAutocompleteInit")
    triggerToWindowCall("oryPasskeyLogin")
    capabilityCheck.resolve()
    await jest.runAllTimersAsync()

    expect(script.autocomplete).toHaveBeenCalledTimes(1)
    expect(script.login).toHaveBeenCalledTimes(1)
    expect(script.activeConditionalRequests()).toHaveLength(0)
    expect(passkeyWindow.abortPasskeyConditionalUI).toBeUndefined()
  })

  test("reports a rejected passkey autocomplete and still aborts it when a passkey login began", async () => {
    jest.useRealTimers()
    const error = jest.spyOn(console, "error").mockImplementation(() => {})
    const unhandled = jest.fn()
    process.on("unhandledRejection", unhandled)
    const capabilityCheck = deferred()
    const conditionalRequest = new AbortController()
    const login = jest.fn()
    passkeyWindow.oryPasskeyLogin = login
    passkeyWindow.oryPasskeyLoginAutocompleteInit = async () => {
      await capabilityCheck.promise
      passkeyWindow.abortPasskeyConditionalUI = conditionalRequest
      throw new Error("conditional mediation failed")
    }

    try {
      triggerToWindowCall("oryPasskeyLoginAutocompleteInit")
      triggerToWindowCall("oryPasskeyLogin")
      capabilityCheck.resolve()
      await new Promise((resolve) => setTimeout(resolve, 10))

      expect(login).toHaveBeenCalledTimes(1)
      expect(conditionalRequest.signal.aborted).toBe(true)
      expect(passkeyWindow.abortPasskeyConditionalUI).toBeUndefined()
      expect(error).toHaveBeenCalledWith(
        expect.stringMatching(/^\[@ory\/elements-react\] Passkey autocomplete/),
        expect.objectContaining({ message: "conditional mediation failed" }),
      )
      expect(unhandled).not.toHaveBeenCalled()
    } finally {
      process.off("unhandledRejection", unhandled)
    }
  })

  test("reports a passkey autocomplete that throws synchronously", () => {
    const error = jest.spyOn(console, "error").mockImplementation(() => {})
    passkeyWindow.oryPasskeyLoginAutocompleteInit = () => {
      throw new Error("missing form fields")
    }

    expect(() =>
      triggerToWindowCall("oryPasskeyLoginAutocompleteInit"),
    ).not.toThrow()
    expect(error).toHaveBeenCalledWith(
      expect.stringMatching(/^\[@ory\/elements-react\] Passkey autocomplete/),
      expect.objectContaining({ message: "missing form fields" }),
    )
  })

  test("keeps passkey autocomplete when no passkey login was requested", async () => {
    const script = loadWebAuthnScript()

    triggerToWindowCall("oryPasskeyLoginAutocompleteInit")
    await jest.runAllTimersAsync()

    expect(script.autocomplete).toHaveBeenCalledTimes(1)
    expect(script.activeConditionalRequests()).toHaveLength(1)
  })

  test("starts passkey autocomplete for a flow rendered after an earlier passkey login", async () => {
    const script = loadWebAuthnScript()
    triggerToWindowCall("oryPasskeyLogin")

    triggerToWindowCall("oryPasskeyLoginAutocompleteInit")
    await jest.runAllTimersAsync()

    expect(script.autocomplete).toHaveBeenCalledTimes(1)
    expect(script.activeConditionalRequests()).toHaveLength(1)
  })
})
