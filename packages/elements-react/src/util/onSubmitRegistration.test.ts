// Copyright © 2024 Ory Corp
// SPDX-License-Identifier: Apache-2.0

import { FlowType, RegistrationFlow } from "@ory/client-fetch"
import { OryElementsConfiguration } from "../context"
import { jsonResponseError } from "../tests/jest/response-errors"
import { recordSettlingLater } from "../tests/jest/test-utils"
import { readLastIdentifier, rememberLastIdentifier } from "./lastIdentifier"
import { onSubmitRegistration } from "./onSubmitRegistration"
import { OrySuccessEvent, OryValidationErrorEvent } from "./events"
import { RegistrationFlowContainer } from "./flowContainer"
import { LastUsedMethod } from "./last-used-method"

beforeEach(() => {
  jest.clearAllMocks()
  window.sessionStorage.clear()
  console.warn = jest.fn()
})

const mockFlow: RegistrationFlowContainer = {
  flowType: FlowType.Registration,
  flow: {
    id: "test-flow-id",
    ui: { action: "", method: "POST", nodes: [] },
  } as unknown as RegistrationFlow,
}

const mockConfig = {
  sdk: {
    url: "http://localhost:4455",
    options: {},
    frontend: {
      updateRegistrationFlowRaw: jest.fn(),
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
}

describe("onSubmitRegistration", () => {
  test("should fire registration success event before redirect on successful registration", async () => {
    const events: OrySuccessEvent[] = []
    const onSuccess = (event: OrySuccessEvent) => {
      events.push(event)
    }
    const onRedirect = jest.fn()
    const setFlowContainer = jest.fn()

    const mockIdentity = {
      id: "identity-id",
      schema_id: "default",
      schema_url: "",
      traits: {},
    }
    const mockSession = { id: "session-id", identity: mockIdentity }

    mockConfig.sdk.frontend.updateRegistrationFlowRaw.mockResolvedValue({
      value: () =>
        Promise.resolve({
          identity: mockIdentity,
          session: mockSession,
          continue_with: [
            {
              action: "redirect_browser_to",
              redirect_browser_to: "https://example.com/welcome",
            },
          ],
        }),
    })

    await onSubmitRegistration(
      mockFlow,
      mockConfig as unknown as OryElementsConfiguration,
      {
        body: {
          method: "password",
          traits: { email: "user@example.com" },
          password: "secret",
        } as any,
        onRedirect,
        setFlowContainer,
        onSuccess,
      },
    )

    expect(events).toHaveLength(1)
    expect(events[0]).toEqual({
      flowType: FlowType.Registration,
      method: "password",
      identity: mockIdentity,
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
              { id: 4000002, text: "Password too weak", type: "error" },
            ],
            attributes: {},
            type: "input",
            group: "default",
          },
        ],
        messages: [
          { id: 4000001, text: "Email already exists", type: "error" },
        ],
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

    mockConfig.sdk.frontend.updateRegistrationFlowRaw.mockRejectedValue(error)

    await onSubmitRegistration(
      mockFlow,
      mockConfig as unknown as OryElementsConfiguration,
      {
        body: {
          method: "password",
          traits: { email: "user@example.com" },
          password: "weak",
        } as any,
        onRedirect,
        setFlowContainer,
        onValidationError,
      },
    )

    expect(events).toHaveLength(1)
    expect(events[0]).toEqual({
      flowType: FlowType.Registration,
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

    mockConfig.sdk.frontend.updateRegistrationFlowRaw.mockRejectedValue(error)

    await onSubmitRegistration(
      mockFlow,
      mockConfig as unknown as OryElementsConfiguration,
      {
        body: {
          method: "password",
          traits: { email: "user@example.com" },
          password: "",
        } as any,
        onRedirect,
        setFlowContainer,
        onValidationError,
      },
    )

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

    mockConfig.sdk.frontend.updateRegistrationFlowRaw.mockResolvedValue({
      value: () =>
        Promise.resolve({
          identity: { id: "i" },
          session: { id: "s" },
          continue_with: [
            {
              action: "redirect_browser_to",
              redirect_browser_to: "https://example.com/welcome",
            },
          ],
        }),
    })

    await onSubmitRegistration(
      mockFlow,
      mockConfig as unknown as OryElementsConfiguration,
      {
        body: {
          method: "password",
          traits: { email: "a@b.com" },
          password: "secret",
        } as any,
        onRedirect,
        setFlowContainer,
        onSuccess,
      },
    )

    expect(order).toEqual(["onSuccess", "onRedirect"])
  })

  test("should not throw when callbacks are omitted", async () => {
    const onRedirect = jest.fn()
    const setFlowContainer = jest.fn()

    mockConfig.sdk.frontend.updateRegistrationFlowRaw.mockResolvedValue({
      value: () =>
        Promise.resolve({
          identity: { id: "i" },
          session: { id: "s" },
          continue_with: [
            {
              action: "redirect_browser_to",
              redirect_browser_to: "https://example.com/welcome",
            },
          ],
        }),
    })

    await expect(
      onSubmitRegistration(
        mockFlow,
        mockConfig as unknown as OryElementsConfiguration,
        {
          body: {
            method: "password",
            traits: { email: "a@b.com" },
            password: "secret",
          } as any,
          onRedirect,
          setFlowContainer,
        },
      ),
    ).resolves.not.toThrow()
  })

  describe("last used method", () => {
    const welcomeUrl = "https://example.com/welcome"
    const providerUrl = "https://accounts.example.com/authorize"

    function succeed() {
      mockConfig.sdk.frontend.updateRegistrationFlowRaw.mockResolvedValue({
        value: () =>
          Promise.resolve({
            identity: { id: "i" },
            session: { id: "s" },
            continue_with: [
              {
                action: "redirect_browser_to",
                redirect_browser_to: welcomeUrl,
              },
            ],
          }),
      })
    }

    function requireBrowserLocationChange() {
      const body = {
        error: { id: "browser_location_change_required", code: 422 },
        redirect_browser_to: providerUrl,
      }
      const response = {
        status: 422,
        json: () => Promise.resolve(body),
        clone: () => response,
        text: () => Promise.resolve(JSON.stringify(body)),
        headers: {
          get: (name: string) =>
            name === "content-type" ? "application/json" : null,
          entries: () => [["content-type", "application/json"]],
        },
      }
      mockConfig.sdk.frontend.updateRegistrationFlowRaw.mockRejectedValue(
        Object.assign(new Error("ResponseError"), {
          name: "ResponseError",
          response,
        }),
      )
    }

    const submitRegistration = async (
      body: Record<string, unknown>,
      onRecordLastUsedMethod: (entry: LastUsedMethod) => Promise<void>,
      order: unknown[] = [],
    ) => {
      await onSubmitRegistration(
        mockFlow,
        mockConfig as unknown as OryElementsConfiguration,
        {
          body: body as any,
          onRedirect: jest.fn((to: string) => order.push(to)),
          setFlowContainer: jest.fn(),
          onRecordLastUsedMethod,
        },
      )
    }

    test("should record oidc before redirecting", async () => {
      requireBrowserLocationChange()
      const order: unknown[] = []
      const onRecordLastUsedMethod = recordSettlingLater(order)

      await submitRegistration(
        { method: "oidc", provider: "google" },
        onRecordLastUsedMethod,
        order,
      )

      expect(onRecordLastUsedMethod).toHaveBeenCalledTimes(1)
      expect(order).toEqual([
        { method: "oidc", provider: "google" },
        providerUrl,
      ])
    })

    test("should record password on success", async () => {
      succeed()
      const order: unknown[] = []
      const onRecordLastUsedMethod = recordSettlingLater(order)

      await submitRegistration(
        {
          method: "password",
          traits: { email: "a@b.com" },
          password: "secret",
        },
        onRecordLastUsedMethod,
        order,
      )

      expect(onRecordLastUsedMethod).toHaveBeenCalledTimes(1)
      expect(order).toEqual([{ method: "password" }, welcomeUrl])
    })

    test("should not record profile", async () => {
      const onRecordLastUsedMethod = jest.fn(() => Promise.resolve())
      const order: unknown[] = []

      succeed()
      await submitRegistration(
        { method: "profile", traits: { email: "a@b.com" } },
        onRecordLastUsedMethod,
        order,
      )
      requireBrowserLocationChange()
      await submitRegistration(
        { method: "profile", traits: { email: "a@b.com" } },
        onRecordLastUsedMethod,
        order,
      )

      expect(order).toEqual([welcomeUrl, providerUrl])
      expect(onRecordLastUsedMethod).not.toHaveBeenCalled()
    })
  })
})

describe("last typed identifier", () => {
  function submit(
    method = "password",
    onRecordLastUsedMethod?: (entry: LastUsedMethod) => Promise<void>,
  ) {
    const identifiersAtRedirect: (string | undefined)[] = []
    const onRedirect = jest.fn(() =>
      identifiersAtRedirect.push(readLastIdentifier()),
    )
    return onSubmitRegistration(
      mockFlow,
      mockConfig as unknown as OryElementsConfiguration,
      {
        body: { method, provider: "google" } as any,
        onRedirect,
        setFlowContainer: jest.fn(),
        onRecordLastUsedMethod,
      },
    ).then(() => ({ onRedirect, identifiersAtRedirect }))
  }

  test("should forget the identifier once the user registers", async () => {
    rememberLastIdentifier("a@example.com")
    mockConfig.sdk.frontend.updateRegistrationFlowRaw.mockResolvedValue({
      value: () =>
        Promise.resolve({ identity: { id: "i" }, session: { id: "s" } }),
    })

    const { onRedirect, identifiersAtRedirect } = await submit()

    expect(readLastIdentifier()).toBeUndefined()
    expect(onRedirect).toHaveBeenCalledTimes(1)
    expect(identifiersAtRedirect).toEqual([undefined])
  })

  test("should keep the identifier after a validation error", async () => {
    rememberLastIdentifier("a@example.com")
    mockConfig.sdk.frontend.updateRegistrationFlowRaw.mockRejectedValue(
      jsonResponseError(400, mockFlow.flow),
    )

    const { onRedirect } = await submit()

    expect(readLastIdentifier()).toBe("a@example.com")
    expect(onRedirect).not.toHaveBeenCalled()
  })

  const redirects = [
    ["oidc", undefined, { method: "oidc", provider: "google" }],
    ["saml", undefined, { method: "saml", provider: "google" }],
    ["password", undefined, { method: "password" }],
    ["code", undefined, { method: "code" }],
    ["profile", undefined, undefined],
    ["passkey", "a@example.com", undefined],
    ["webauthn", "a@example.com", undefined],
  ] as const
  redirects.forEach(([method, expectedIdentifier, recorded]) => {
    ;[false, true].forEach((recording) => {
      test(`should handle the identifier before a ${method} registration redirect with recording ${recording}`, async () => {
        rememberLastIdentifier("a@example.com")
        mockConfig.sdk.frontend.updateRegistrationFlowRaw.mockRejectedValue(
          jsonResponseError(422, {
            error: { id: "browser_location_change_required", code: 422 },
            redirect_browser_to: "https://example.com/next",
          }),
        )
        const record = jest.fn(() => Promise.resolve())

        const { onRedirect, identifiersAtRedirect } = await submit(
          method,
          recording ? record : undefined,
        )

        expect(readLastIdentifier()).toBe(expectedIdentifier)
        expect(onRedirect).toHaveBeenCalledWith(
          "https://example.com/next",
          true,
        )
        expect(identifiersAtRedirect).toEqual([expectedIdentifier])
        expect(record).toHaveBeenCalledTimes(recording && recorded ? 1 : 0)
        if (recording && recorded) {
          expect(record).toHaveBeenCalledWith(recorded)
        }
      })
    })
  })
  ;["throws", "rejects"].forEach((failure) => {
    test(`should forget and redirect when recording ${failure}`, async () => {
      rememberLastIdentifier("a@example.com")
      mockConfig.sdk.frontend.updateRegistrationFlowRaw.mockRejectedValue(
        jsonResponseError(422, {
          error: { id: "browser_location_change_required", code: 422 },
          redirect_browser_to: "https://example.com/next",
        }),
      )
      const record = () => {
        if (failure === "throws") throw new Error("storage unavailable")
        return Promise.reject(new Error("storage unavailable"))
      }

      const { identifiersAtRedirect } = await submit("oidc", record)

      expect(readLastIdentifier()).toBeUndefined()
      expect(identifiersAtRedirect).toEqual([undefined])
    })
  })
})
