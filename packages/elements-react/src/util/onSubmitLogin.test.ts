// Copyright © 2024 Ory Corp
// SPDX-License-Identifier: Apache-2.0

import { FlowType, LoginFlow, loginUrl } from "@ory/client-fetch"
import { OryElementsConfiguration } from "../context"
import { fakeJsonResponse } from "../tests/jest/fake-response"
import { jsonResponseError } from "../tests/jest/response-errors"
import { recordSettlingLater } from "../tests/jest/test-utils"
import { onSubmitLogin } from "./onSubmitLogin"
import { OrySuccessEvent, OryValidationErrorEvent } from "./events"
import { LoginFlowContainer } from "./flowContainer"
import { readLastIdentifier, rememberLastIdentifier } from "./lastIdentifier"
import { LastUsedMethod } from "./last-used-method"

beforeEach(() => {
  jest.clearAllMocks()
  window.sessionStorage.clear()
  console.warn = jest.fn()
})

afterEach(() => {
  jest.restoreAllMocks()
})

const mockFlow: LoginFlowContainer = {
  flowType: FlowType.Login,
  flow: {
    id: "test-flow-id",
    ui: { action: "", method: "POST", nodes: [] },
  } as unknown as LoginFlow,
}

const mockConfig = {
  sdk: {
    url: "http://localhost:4455",
    options: {},
    frontend: {
      updateLoginFlowRaw: jest.fn(),
    },
  },
  project: {
    name: "test",
    login_ui_url: "http://localhost:4455/login",
    recovery_ui_url: "http://localhost:4455/recovery",
    registration_ui_url: "http://localhost:4455/registration",
    verification_ui_url: "http://localhost:4455/verification",
    recovery_enabled: true,
    registration_enabled: true,
    verification_enabled: true,
    default_redirect_url: "http://localhost:4455",
    error_ui_url: "http://localhost:4455/error",
    settings_ui_url: "http://localhost:4455/settings",
  },
} as unknown as OryElementsConfiguration

describe("onSubmitLogin", () => {
  test("should fire login success event before redirect on successful login", async () => {
    const events: OrySuccessEvent[] = []
    const onSuccess = (event: OrySuccessEvent) => {
      events.push(event)
    }
    const onRedirect = jest.fn()
    const setFlowContainer = jest.fn()

    const mockSession = {
      id: "session-id",
      identity: {
        id: "identity-id",
        schema_id: "default",
        schema_url: "",
        traits: {},
      },
    }

    jest
      .spyOn(await import("./client"), "frontendClient")
      // eslint-disable-next-line @typescript-eslint/no-unsafe-argument
      .mockReturnValue({
        updateLoginFlowRaw: jest.fn().mockResolvedValue({
          value: () =>
            Promise.resolve({
              session: mockSession,
              continue_with: [
                {
                  action: "redirect_browser_to",
                  redirect_browser_to: "https://example.com/callback",
                },
              ],
            }),
        }),
      } as any)

    await onSubmitLogin(mockFlow, mockConfig, {
      body: {
        method: "password",
        identifier: "user@example.com",
        password: "secret",
      } as any,
      onRedirect,
      setFlowContainer,
      onSuccess,
    })

    expect(events).toHaveLength(1)
    expect(events[0]).toEqual({
      flowType: FlowType.Login,
      method: "password",
      session: mockSession,
      flow: mockFlow.flow,
    })
    expect(onRedirect).toHaveBeenCalled()
  })

  test("should fire validation error event on validation failure", async () => {
    const events: OryValidationErrorEvent[] = []
    const onValidationError = (event: OryValidationErrorEvent) => {
      events.push(event)
    }
    const onRedirect = jest.fn()
    const setFlowContainer = jest.fn()

    const errorFlow = {
      id: "test-flow-id",
      ui: {
        action: "",
        method: "POST",
        nodes: [
          {
            messages: [
              { id: 4000002, text: "Field is required", type: "error" },
            ],
            attributes: {},
            type: "input",
            group: "default",
          },
        ],
        messages: [{ id: 4000001, text: "Invalid credentials", type: "error" }],
      },
    }

    const mockResponse = {
      status: 400,
      json: () => Promise.resolve(errorFlow),
      clone: () => mockResponse,
      text: () => Promise.resolve(JSON.stringify(errorFlow)),
      headers: {
        get: (name: string) =>
          name === "content-type" ? "application/json" : null,
        entries: () => [["content-type", "application/json"]],
      },
    }
    const error = Object.assign(new Error("Validation error"), {
      name: "ResponseError",
      response: mockResponse,
    })

    jest
      .spyOn(await import("./client"), "frontendClient")
      // eslint-disable-next-line @typescript-eslint/no-unsafe-argument
      .mockReturnValue({
        updateLoginFlowRaw: jest.fn().mockRejectedValue(error),
      } as any)

    await onSubmitLogin(mockFlow, mockConfig, {
      body: {
        method: "password",
        identifier: "user@example.com",
        password: "wrong",
      } as any,
      onRedirect,
      setFlowContainer,
      onValidationError,
    })

    expect(events).toHaveLength(1)
    expect(events[0]).toEqual({
      flowType: FlowType.Login,
      flow: errorFlow,
    })
    expect(setFlowContainer).toHaveBeenCalled()
  })

  test("should not fire validation error event on step transition without errors", async () => {
    const events: OryValidationErrorEvent[] = []
    const onValidationError = (event: OryValidationErrorEvent) => {
      events.push(event)
    }
    const onRedirect = jest.fn()
    const setFlowContainer = jest.fn()

    // A step-transition flow has no error messages — Kratos returns 400 but
    // the flow simply moved to the next step (e.g. identifier_first).
    const stepTransitionFlow = {
      id: "test-flow-id",
      ui: {
        action: "",
        method: "POST",
        nodes: [
          {
            messages: [],
            attributes: {},
            type: "input",
            group: "default",
          },
        ],
        messages: [],
      },
    }

    const mockResponse = {
      status: 400,
      json: () => Promise.resolve(stepTransitionFlow),
      clone: () => mockResponse,
      text: () => Promise.resolve(JSON.stringify(stepTransitionFlow)),
      headers: {
        get: (name: string) =>
          name === "content-type" ? "application/json" : null,
        entries: () => [["content-type", "application/json"]],
      },
    }
    const error = Object.assign(new Error("Bad request"), {
      name: "ResponseError",
      response: mockResponse,
    })

    jest
      .spyOn(await import("./client"), "frontendClient")
      // eslint-disable-next-line @typescript-eslint/no-unsafe-argument
      .mockReturnValue({
        updateLoginFlowRaw: jest.fn().mockRejectedValue(error),
      } as any)

    await onSubmitLogin(mockFlow, mockConfig, {
      body: {
        method: "password",
        identifier: "user@example.com",
        password: "",
      } as any,
      onRedirect,
      setFlowContainer,
      onValidationError,
    })

    expect(events).toHaveLength(0)
    expect(setFlowContainer).toHaveBeenCalled()
  })

  test("should await async onSuccess before redirect", async () => {
    const order: string[] = []
    const onSuccess = async () => {
      await new Promise((resolve) => setTimeout(resolve, 10))
      order.push("onSuccess")
    }
    const onRedirect = jest.fn().mockImplementation(() => {
      order.push("onRedirect")
    })
    const setFlowContainer = jest.fn()

    jest
      .spyOn(await import("./client"), "frontendClient")
      // eslint-disable-next-line @typescript-eslint/no-unsafe-argument
      .mockReturnValue({
        updateLoginFlowRaw: jest.fn().mockResolvedValue({
          value: () =>
            Promise.resolve({
              session: { id: "s" },
              continue_with: [
                {
                  action: "redirect_browser_to",
                  redirect_browser_to: "https://example.com/callback",
                },
              ],
            }),
        }),
      } as any)

    await onSubmitLogin(mockFlow, mockConfig, {
      body: { method: "password", identifier: "a", password: "b" } as any,
      onRedirect,
      setFlowContainer,
      onSuccess,
    })

    expect(order).toEqual(["onSuccess", "onRedirect"])
  })

  test("should not throw when callbacks are omitted", async () => {
    const onRedirect = jest.fn()
    const setFlowContainer = jest.fn()

    jest
      .spyOn(await import("./client"), "frontendClient")
      // eslint-disable-next-line @typescript-eslint/no-unsafe-argument
      .mockReturnValue({
        updateLoginFlowRaw: jest.fn().mockResolvedValue({
          value: () =>
            Promise.resolve({
              session: { id: "s" },
              continue_with: [
                {
                  action: "redirect_browser_to",
                  redirect_browser_to: "https://example.com/callback",
                },
              ],
            }),
        }),
      } as any)

    await expect(
      onSubmitLogin(mockFlow, mockConfig, {
        body: { method: "password", identifier: "a", password: "b" } as any,
        onRedirect,
        setFlowContainer,
      }),
    ).resolves.not.toThrow()
  })

  describe("last typed identifier", () => {
    async function submit(body: Record<string, unknown>) {
      jest
        .spyOn(await import("./client"), "frontendClient")
        // eslint-disable-next-line @typescript-eslint/no-unsafe-argument
        .mockReturnValue({
          updateLoginFlowRaw: jest
            .fn()
            .mockRejectedValue(jsonResponseError(400, mockFlow.flow)),
        } as any)

      await onSubmitLogin(mockFlow, mockConfig, {
        body: body as any,
        onRedirect: jest.fn(),
        setFlowContainer: jest.fn(),
      })
    }

    test("should remember the identifier submitted in the identifier step", async () => {
      await submit({ method: "identifier_first", identifier: "a@example.com" })

      expect(readLastIdentifier()).toBe("a@example.com")
    })

    test("should keep the identifier after an identifier step and a wrong password", async () => {
      await submit({ method: "identifier_first", identifier: "a@example.com" })
      await submit({
        method: "password",
        identifier: "a@example.com",
        password: "wrong",
      })

      expect(readLastIdentifier()).toBe("a@example.com")
    })

    test("should overwrite the remembered identifier on the next identifier step", async () => {
      await submit({ method: "identifier_first", identifier: "a@example.com" })
      await submit({ method: "identifier_first", identifier: "b@example.com" })

      expect(readLastIdentifier()).toBe("b@example.com")
    })

    test("should remember the identifier even when the submission is rejected", async () => {
      jest
        .spyOn(await import("./client"), "frontendClient")
        // eslint-disable-next-line @typescript-eslint/no-unsafe-argument
        .mockReturnValue({
          updateLoginFlowRaw: jest.fn().mockRejectedValue(new Error("boom")),
        } as any)

      await onSubmitLogin(mockFlow, mockConfig, {
        body: {
          method: "identifier_first",
          identifier: "a@example.com",
        } as any,
        onRedirect: jest.fn(),
        setFlowContainer: jest.fn(),
      }).catch(() => undefined)

      expect(readLastIdentifier()).toBe("a@example.com")
    })

    const otherMethods = ["password", "code", "oidc", "passkey", "webauthn"]
    otherMethods.forEach((method) => {
      test(`should not remember the identifier of a ${method} submission`, async () => {
        await submit({ method, identifier: "a@example.com" })

        expect(readLastIdentifier()).toBeUndefined()
      })
    })

    test("should not remember anything when the identifier step carries no identifier", async () => {
      await submit({ method: "identifier_first" })

      expect(readLastIdentifier()).toBeUndefined()
    })
  })

  describe("recovery codes reminder", () => {
    const returnTo = "https://example.com/return-to"

    function successBody(lookupSecret?: unknown) {
      return {
        session: { id: "s" },
        continue_with: [
          { action: "redirect_browser_to", redirect_browser_to: returnTo },
        ],
        ...(lookupSecret === undefined ? {} : { lookup_secret: lookupSecret }),
      }
    }

    function remaining(remainingCodes: number) {
      return successBody({ remaining_codes: remainingCodes, total_codes: 12 })
    }

    async function submit({
      responseBody,
      method = "lookup_secret",
      onRecoveryCodesLow,
    }: {
      responseBody: unknown
      method?: string
      onRecoveryCodesLow?: jest.Mock
    }) {
      const raw = fakeJsonResponse(responseBody)
      jest
        .spyOn(await import("./client"), "frontendClient")
        // eslint-disable-next-line @typescript-eslint/no-unsafe-argument
        .mockReturnValue({
          updateLoginFlowRaw: jest
            .fn()
            .mockResolvedValue({ raw, value: () => raw.json() }),
        } as any)
      const onRedirect = jest.fn()

      await onSubmitLogin(mockFlow, mockConfig, {
        body: { method, lookup_secret: "k3x9q2mf" } as any,
        onRedirect,
        setFlowContainer: jest.fn(),
        onRecoveryCodesLow,
      })

      return onRedirect
    }

    test("should defer the redirect and report usage when 2 codes are left", async () => {
      const onRecoveryCodesLow = jest.fn()

      const onRedirect = await submit({
        responseBody: remaining(2),
        onRecoveryCodesLow,
      })

      expect(onRecoveryCodesLow).toHaveBeenCalledWith(
        { remaining: 2, total: 12 },
        expect.any(Function),
      )
      expect(onRedirect).not.toHaveBeenCalled()

      const [, proceed] = onRecoveryCodesLow.mock.calls[0] as [
        unknown,
        () => void,
      ]
      proceed()

      expect(onRedirect).toHaveBeenCalledTimes(1)
      expect(onRedirect).toHaveBeenCalledWith(returnTo, true)
    })

    const deferredCounts = [
      ["exactly 3", 3],
      ["0", 0],
    ] as const
    deferredCounts.forEach(([name, count]) => {
      test(`should defer at ${name} codes left`, async () => {
        const onRecoveryCodesLow = jest.fn()

        const onRedirect = await submit({
          responseBody: remaining(count),
          onRecoveryCodesLow,
        })

        expect(onRecoveryCodesLow).toHaveBeenCalledWith(
          { remaining: count, total: 12 },
          expect.any(Function),
        )
        expect(onRedirect).not.toHaveBeenCalled()
      })
    })

    test("should redirect immediately when 4 codes are left", async () => {
      const onRecoveryCodesLow = jest.fn()

      const onRedirect = await submit({
        responseBody: remaining(4),
        onRecoveryCodesLow,
      })

      expect(onRecoveryCodesLow).not.toHaveBeenCalled()
      expect(onRedirect).toHaveBeenCalledWith(returnTo, true)
    })

    test("should redirect immediately when no reminder callback is given", async () => {
      const onRedirect = await submit({ responseBody: remaining(2) })

      expect(onRedirect).toHaveBeenCalledWith(returnTo, true)
    })

    test("should redirect immediately when the method is not lookup_secret", async () => {
      const onRecoveryCodesLow = jest.fn()

      const onRedirect = await submit({
        responseBody: remaining(2),
        method: "totp",
        onRecoveryCodesLow,
      })

      expect(onRecoveryCodesLow).not.toHaveBeenCalled()
      expect(onRedirect).toHaveBeenCalledWith(returnTo, true)
    })

    test("should redirect immediately when the response has no lookup_secret field", async () => {
      const onRecoveryCodesLow = jest.fn()

      const onRedirect = await submit({
        responseBody: successBody(),
        onRecoveryCodesLow,
      })

      expect(onRecoveryCodesLow).not.toHaveBeenCalled()
      expect(onRedirect).toHaveBeenCalledWith(returnTo, true)
    })

    test("should fall back to the login URL when proceed is called without continue_with", async () => {
      const onRecoveryCodesLow = jest.fn()

      const onRedirect = await submit({
        responseBody: {
          session: { id: "s" },
          lookup_secret: { remaining_codes: 2, total_codes: 12 },
        },
        onRecoveryCodesLow,
      })
      const [, proceed] = onRecoveryCodesLow.mock.calls[0] as [
        unknown,
        () => void,
      ]
      proceed()

      expect(onRedirect).toHaveBeenCalledWith(loginUrl(mockConfig), true)
    })
  })

  describe("last used method", () => {
    const callbackUrl = "https://example.com/callback"
    const providerUrl = "https://accounts.example.com/authorize"
    const nextStepUrl = "https://example.com/next-step"

    async function respondWith(updateLoginFlowRaw: jest.Mock) {
      jest
        .spyOn(await import("./client"), "frontendClient")
        // eslint-disable-next-line @typescript-eslint/no-unsafe-argument
        .mockReturnValue({ updateLoginFlowRaw } as any)
    }

    function succeed() {
      return respondWith(
        jest.fn().mockResolvedValue({
          value: () =>
            Promise.resolve({
              session: { id: "s" },
              continue_with: [
                {
                  action: "redirect_browser_to",
                  redirect_browser_to: callbackUrl,
                },
              ],
            }),
        }),
      )
    }

    function requireBrowserLocationChange(redirectTo = providerUrl) {
      return respondWith(
        jest.fn().mockRejectedValue(
          jsonResponseError(422, {
            error: { id: "browser_location_change_required", code: 422 },
            redirect_browser_to: redirectTo,
          }),
        ),
      )
    }

    function failValidation() {
      return respondWith(
        jest.fn().mockRejectedValue(
          jsonResponseError(400, {
            id: "test-flow-id",
            ui: {
              action: "",
              method: "POST",
              nodes: [],
              messages: [
                { id: 4000006, text: "Invalid credentials", type: "error" },
              ],
            },
          }),
        ),
      )
    }

    function submitLogin(
      body: Record<string, unknown>,
      {
        onRecordLastUsedMethod,
        onRedirect = jest.fn(),
      }: {
        onRecordLastUsedMethod?: (entry: LastUsedMethod) => Promise<void>
        onRedirect?: jest.Mock
      },
    ) {
      return onSubmitLogin(mockFlow, mockConfig, {
        body: body as any,
        onRedirect,
        setFlowContainer: jest.fn(),
        onRecordLastUsedMethod,
      })
    }

    test("should forget the identifier once the user signs in", async () => {
      rememberLastIdentifier("a@example.com")
      await succeed()
      const onRedirect = jest.fn(() => {
        expect(readLastIdentifier()).toBeUndefined()
      })

      await submitLogin({ method: "password" }, { onRedirect })

      expect(onRedirect).toHaveBeenCalledWith(callbackUrl, true)
      expect(readLastIdentifier()).toBeUndefined()
    })

    const identifierRedirects = [
      ["oidc", undefined, { method: "oidc", provider: "google" }],
      ["saml", undefined, { method: "saml", provider: "google" }],
      ["password", undefined, { method: "password" }],
      ["code", undefined, { method: "code" }],
      ["totp", undefined, undefined],
      ["passkey", "a@example.com", undefined],
      ["webauthn", "a@example.com", undefined],
    ] as const
    identifierRedirects.forEach(([method, expectedIdentifier, recorded]) => {
      ;[false, true].forEach((recording) => {
        test(`should handle the identifier before a ${method} redirect with recording ${recording}`, async () => {
          rememberLastIdentifier("a@example.com")
          await requireBrowserLocationChange()
          const order: unknown[] = []
          const record = recordSettlingLater(order)
          const onRedirect = jest.fn((to: string) => {
            order.push(to)
            expect(readLastIdentifier()).toBe(expectedIdentifier)
          })

          await submitLogin(
            { method, provider: "google" },
            {
              onRedirect,
              onRecordLastUsedMethod: recording ? record : undefined,
            },
          )

          expect(readLastIdentifier()).toBe(expectedIdentifier)
          expect(onRedirect).toHaveBeenCalledWith(providerUrl, true)
          expect(record).toHaveBeenCalledTimes(recording && recorded ? 1 : 0)
          expect(order).toEqual(
            recording && recorded ? [recorded, providerUrl] : [providerUrl],
          )
        })
      })
    })

    test("should record password on success before redirecting", async () => {
      await succeed()
      const order: unknown[] = []
      const onRecordLastUsedMethod = recordSettlingLater(order)

      await submitLogin(
        { method: "password", identifier: "a", password: "b" },
        {
          onRecordLastUsedMethod,
          onRedirect: jest.fn((to: string) => order.push(to)),
        },
      )

      expect(onRecordLastUsedMethod).toHaveBeenCalledTimes(1)
      expect(order).toEqual([{ method: "password" }, callbackUrl])
    })

    const confirmedMethods = ["code", "passkey", "webauthn"]
    confirmedMethods.forEach((method) => {
      test(`should record ${method} on success before redirecting`, async () => {
        await succeed()
        const order: unknown[] = []

        await submitLogin(
          { method },
          {
            onRecordLastUsedMethod: recordSettlingLater(order),
            onRedirect: jest.fn((to: string) => order.push(to)),
          },
        )

        expect(order).toEqual([{ method }, callbackUrl])
      })
    })

    const singleSignOnMethods = ["oidc", "saml"]
    singleSignOnMethods.forEach((method) => {
      test(`should record ${method} with its provider before following browser_location_change_required`, async () => {
        await requireBrowserLocationChange()
        const order: unknown[] = []
        const onRecordLastUsedMethod = recordSettlingLater(order)

        await submitLogin(
          { method, provider: "google" },
          {
            onRecordLastUsedMethod,
            onRedirect: jest.fn((to: string) => order.push(to)),
          },
        )

        expect(onRecordLastUsedMethod).toHaveBeenCalledTimes(1)
        expect(order).toEqual([{ method, provider: "google" }, providerUrl])
      })
    })

    const acceptedBeforeNextStepMethods = ["password", "code"]
    acceptedBeforeNextStepMethods.forEach((method) => {
      test(`should record ${method} before following browser_location_change_required to the next step`, async () => {
        await requireBrowserLocationChange(nextStepUrl)
        const order: unknown[] = []
        const onRecordLastUsedMethod = recordSettlingLater(order)

        await submitLogin(
          { method, identifier: "a" },
          {
            onRecordLastUsedMethod,
            onRedirect: jest.fn((to: string) => order.push(to)),
          },
        )

        expect(onRecordLastUsedMethod).toHaveBeenCalledTimes(1)
        expect(order).toEqual([{ method }, nextStepUrl])
      })
    })

    const challengeMethods = ["passkey", "webauthn"]
    challengeMethods.forEach((method) => {
      test(`should not record ${method} when browser_location_change_required starts its challenge`, async () => {
        await requireBrowserLocationChange(nextStepUrl)
        const onRecordLastUsedMethod = jest.fn(() => Promise.resolve())
        const onRedirect = jest.fn()

        await submitLogin({ method }, { onRecordLastUsedMethod, onRedirect })

        expect(onRedirect).toHaveBeenCalledWith(nextStepUrl, true)
        expect(onRecordLastUsedMethod).not.toHaveBeenCalled()
      })
    })

    test("should not record on a validation error", async () => {
      for (const body of [
        { method: "password", identifier: "a", password: "b" },
        { method: "oidc", provider: "google" },
      ]) {
        await failValidation()
        const onRecordLastUsedMethod = jest.fn(() => Promise.resolve())

        await submitLogin(body, { onRecordLastUsedMethod })

        expect(onRecordLastUsedMethod).not.toHaveBeenCalled()
      }
    })

    const unrecordedMethods = ["identifier_first", "totp", "lookup_secret"]
    unrecordedMethods.forEach((method) => {
      test(`should not record ${method}`, async () => {
        const onRecordLastUsedMethod = jest.fn(() => Promise.resolve())
        const onRedirect = jest.fn()

        await succeed()
        await submitLogin({ method }, { onRecordLastUsedMethod, onRedirect })
        await requireBrowserLocationChange()
        await submitLogin({ method }, { onRecordLastUsedMethod, onRedirect })

        expect(onRedirect.mock.calls).toEqual([
          [callbackUrl, true],
          [providerUrl, true],
        ])
        expect(onRecordLastUsedMethod).not.toHaveBeenCalled()
      })
    })

    const redirects = [
      {
        name: "a password login",
        body: { method: "password", identifier: "a", password: "b" },
        respond: succeed,
        url: callbackUrl,
      },
      {
        name: "a single sign-on redirect",
        body: { method: "oidc", provider: "google" },
        respond: requireBrowserLocationChange,
        url: providerUrl,
      },
    ]
    redirects.forEach(({ name, body, respond, url }) => {
      test(`should redirect after 250 ms when recording never settles on ${name}`, async () => {
        await respond()
        jest.useFakeTimers()
        try {
          const onRedirect = jest.fn()
          const submission = submitLogin(body, {
            onRecordLastUsedMethod: () => new Promise<void>(() => {}),
            onRedirect,
          })

          await jest.advanceTimersByTimeAsync(249)
          expect(onRedirect).not.toHaveBeenCalled()

          await jest.advanceTimersByTimeAsync(1)
          await submission
          expect(onRedirect).toHaveBeenCalledWith(url, true)
        } finally {
          jest.useRealTimers()
        }
      })

      test(`should redirect when recording rejects on ${name}`, async () => {
        await respond()
        rememberLastIdentifier("a@example.com")
        const onRedirect = jest.fn()

        await submitLogin(body, {
          onRecordLastUsedMethod: () => Promise.reject(new Error("boom")),
          onRedirect,
        })

        expect(onRedirect).toHaveBeenCalledWith(url, true)
        expect(readLastIdentifier()).toBeUndefined()
      })

      test(`should redirect when recording throws on ${name}`, async () => {
        await respond()
        rememberLastIdentifier("a@example.com")
        const onRedirect = jest.fn()

        await submitLogin(body, {
          onRecordLastUsedMethod: () => {
            throw new Error("boom")
          },
          onRedirect,
        })

        expect(onRedirect).toHaveBeenCalledWith(url, true)
        expect(readLastIdentifier()).toBeUndefined()
      })
    })
  })
})
