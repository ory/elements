// Copyright © 2024 Ory Corp
// SPDX-License-Identifier: Apache-2.0

import { FlowType, RecoveryFlow } from "@ory/client-fetch"
import { OryElementsConfiguration } from "../context"
import { jsonResponseError } from "../tests/jest/response-errors"
import { readLastIdentifier, rememberLastIdentifier } from "./lastIdentifier"
import { onSubmitRecovery } from "./onSubmitRecovery"
import { OrySuccessEvent, OryValidationErrorEvent } from "./events"
import { OryFlowContainer } from "./flowContainer"

beforeEach(() => {
  jest.clearAllMocks()
  window.sessionStorage.clear()
  console.warn = jest.fn()
  console.error = jest.fn()
})

const mockFlow: OryFlowContainer = {
  flowType: FlowType.Recovery,
  flow: {
    id: "test-flow-id",
    ui: { action: "", method: "POST", nodes: [] },
  } as unknown as RecoveryFlow,
}

const mockConfig = {
  sdk: {
    url: "http://localhost:4455",
    options: {},
    frontend: {
      updateRecoveryFlowRaw: jest.fn(),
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

describe("onSubmitRecovery", () => {
  test("should fire recovery success event on successful submission", async () => {
    const events: OrySuccessEvent[] = []
    const onSuccess = (event: OrySuccessEvent) => {
      events.push(event)
    }
    const onRedirect = jest.fn()
    const setFlowContainer = jest.fn()

    const successFlow = {
      id: "test-flow-id",
      state: "sent_email",
      ui: { action: "", method: "POST", nodes: [] },
      continue_with: [],
    }

    mockConfig.sdk.frontend.updateRecoveryFlowRaw.mockResolvedValue({
      value: () => Promise.resolve(successFlow),
    })

    await onSubmitRecovery(
      mockFlow,
      mockConfig as unknown as OryElementsConfiguration,
      {
        body: { method: "code", email: "user@example.com" } as any,
        onRedirect,
        setFlowContainer,
        onSuccess,
      },
    )

    expect(events).toHaveLength(1)
    expect(events[0]).toEqual({
      flowType: FlowType.Recovery,
      method: "code",
      flow: successFlow,
    })
    expect(setFlowContainer).toHaveBeenCalled()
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
              { id: 4000002, text: "Email is required", type: "error" },
            ],
            attributes: {},
            type: "input",
            group: "default",
          },
        ],
        messages: [{ id: 4000001, text: "Account not found", type: "error" }],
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

    mockConfig.sdk.frontend.updateRecoveryFlowRaw.mockRejectedValue(error)

    await onSubmitRecovery(
      mockFlow,
      mockConfig as unknown as OryElementsConfiguration,
      {
        body: { method: "code", email: "unknown@example.com" } as any,
        onRedirect,
        setFlowContainer,
        onValidationError,
      },
    )

    expect(events).toHaveLength(1)
    expect(events[0]).toEqual({
      flowType: FlowType.Recovery,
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

    mockConfig.sdk.frontend.updateRecoveryFlowRaw.mockRejectedValue(error)

    await onSubmitRecovery(
      mockFlow,
      mockConfig as unknown as OryElementsConfiguration,
      {
        body: { method: "code", email: "user@example.com" } as any,
        onRedirect,
        setFlowContainer,
        onValidationError,
      },
    )

    expect(events).toHaveLength(0)
    expect(setFlowContainer).toHaveBeenCalled()
  })

  test("should await async onSuccess before setFlowContainer", async () => {
    const order: string[] = []
    const onSuccess = async () => {
      await new Promise((resolve) => setTimeout(resolve, 10))
      order.push("onSuccess")
    }
    const setFlowContainer = jest.fn().mockImplementation(() => {
      order.push("setFlowContainer")
    })
    const onRedirect = jest.fn()

    const successFlow = {
      id: "test-flow-id",
      state: "sent_email",
      ui: { action: "", method: "POST", nodes: [] },
      continue_with: [],
    }

    mockConfig.sdk.frontend.updateRecoveryFlowRaw.mockResolvedValue({
      value: () => Promise.resolve(successFlow),
    })

    await onSubmitRecovery(
      mockFlow,
      mockConfig as unknown as OryElementsConfiguration,
      {
        body: { method: "code", email: "user@example.com" } as any,
        onRedirect,
        setFlowContainer,
        onSuccess,
      },
    )

    expect(order).toEqual(["onSuccess", "setFlowContainer"])
  })

  test("should not throw when callbacks are omitted", async () => {
    const onRedirect = jest.fn()
    const setFlowContainer = jest.fn()

    const successFlow = {
      id: "test-flow-id",
      state: "sent_email",
      ui: { action: "", method: "POST", nodes: [] },
      continue_with: [],
    }

    mockConfig.sdk.frontend.updateRecoveryFlowRaw.mockResolvedValue({
      value: () => Promise.resolve(successFlow),
    })

    await expect(
      onSubmitRecovery(
        mockFlow,
        mockConfig as unknown as OryElementsConfiguration,
        {
          body: { method: "code", email: "user@example.com" } as any,
          onRedirect,
          setFlowContainer,
        },
      ),
    ).resolves.not.toThrow()
  })
})

describe("last typed identifier", () => {
  function submit() {
    const identifiersAtRedirect: (string | undefined)[] = []
    const onRedirect = jest.fn(() =>
      identifiersAtRedirect.push(readLastIdentifier()),
    )
    const setFlowContainer = jest.fn()
    return onSubmitRecovery(
      mockFlow,
      mockConfig as unknown as OryElementsConfiguration,
      {
        body: { method: "code", code: "123456" },
        onRedirect,
        setFlowContainer,
      },
    ).then(() => ({ onRedirect, identifiersAtRedirect, setFlowContainer }))
  }

  const continuations = [
    undefined,
    [{ action: "show_settings_ui", flow: { id: "settings-id" } }],
    [{ action: "set_ory_session_token", ory_session_token: "session-token" }],
  ]
  continuations.forEach((continueWith) => {
    test(`should forget the identifier after passing the recovery challenge with ${continueWith?.[0]?.action ?? "no continuation"}`, async () => {
      rememberLastIdentifier("a@example.com")
      mockConfig.sdk.frontend.updateRecoveryFlowRaw.mockResolvedValue({
        value: () =>
          Promise.resolve({
            ...mockFlow.flow,
            state: "passed_challenge",
            continue_with: continueWith,
          }),
      })

      if (continueWith?.[0]?.action === "set_ory_session_token") {
        await expect(submit()).rejects.toThrow(
          "Ory Elements does not support API flows yet.",
        )
      } else {
        await submit()
      }

      expect(readLastIdentifier()).toBeUndefined()
    })
  })
  ;["choose_method", "sent_email", "recovery_awaiting_code"].forEach(
    (state) => {
      test(`should keep the identifier during recovery in state ${state}`, async () => {
        rememberLastIdentifier("a@example.com")
        mockConfig.sdk.frontend.updateRecoveryFlowRaw.mockResolvedValue({
          value: () => Promise.resolve({ ...mockFlow.flow, state }),
        })

        const { setFlowContainer } = await submit()

        expect(readLastIdentifier()).toBe("a@example.com")
        expect(setFlowContainer).toHaveBeenCalledWith({
          flowType: FlowType.Recovery,
          flow: { ...mockFlow.flow, state },
        })
      })
    },
  )

  test("should forget the identifier before a recovery redirect", async () => {
    rememberLastIdentifier("a@example.com")
    mockConfig.sdk.frontend.updateRecoveryFlowRaw.mockRejectedValue(
      jsonResponseError(422, {
        error: { id: "browser_location_change_required", code: 422 },
        redirect_browser_to: "https://example.com/settings",
      }),
    )

    const { onRedirect, identifiersAtRedirect } = await submit()

    expect(readLastIdentifier()).toBeUndefined()
    expect(onRedirect).toHaveBeenCalledWith(
      "https://example.com/settings",
      true,
    )
    expect(identifiersAtRedirect).toEqual([undefined])
  })

  test("should keep the identifier after a recovery validation error", async () => {
    rememberLastIdentifier("a@example.com")
    mockConfig.sdk.frontend.updateRecoveryFlowRaw.mockRejectedValue(
      jsonResponseError(400, mockFlow.flow),
    )

    const { onRedirect } = await submit()

    expect(readLastIdentifier()).toBe("a@example.com")
    expect(onRedirect).not.toHaveBeenCalled()
  })
})
