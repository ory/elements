// Copyright © 2026 Ory Corp
// SPDX-License-Identifier: Apache-2.0

import { FlowType, UiNode } from "@ory/client-fetch"
import { act, fireEvent, waitFor } from "@testing-library/react"
import { FieldError, useFormContext } from "react-hook-form"
import { useOryFlow } from "../../context/flow-context"
import { IntlProvider } from "../../context/intl-context"
import { OrySubmitGate, useOrySubmitGate } from "../../context/submit-gate"
import {
  badRequestResponseError,
  rateLimitedResponseError,
} from "../../tests/jest/response-errors"
import { renderWithOryElements } from "../../tests/jest/test-utils"
import { FormValues } from "../../types"
import { OryFlowContainer } from "../../util"
import { OryForm } from "./form"
import { useOryFormSubmit } from "./useOryFormSubmit"
import { useResendCode } from "./useResendCode"

type HarnessValues = ReturnType<typeof useResendCode> & {
  flow: OryFlowContainer["flow"]
  submit: (data: FormValues) => Promise<OryFlowContainer | undefined>
  onInvalid: ReturnType<typeof useOryFormSubmit>["onInvalid"]
  codeError: FieldError | undefined
}

let current: HarnessValues
let submitGate: OrySubmitGate

beforeEach(() => {
  jest.clearAllMocks()
  submitGate = () => ({ proceed: true })
})

afterEach(() => {
  jest.restoreAllMocks()
})

function ResendCodeHarness() {
  useOrySubmitGate(() => submitGate())
  const { flow } = useOryFlow()
  const { onSubmit, onInvalid } = useOryFormSubmit()
  const { errors } = useFormContext().formState
  current = {
    ...useResendCode(),
    flow,
    submit: onSubmit,
    onInvalid,
    codeError: errors.code as FieldError | undefined,
  }
  return null
}

function renderHarness(flow: OryFlowContainer) {
  return renderWithOryElements(
    <IntlProvider locale="en">
      <ResendCodeHarness />
    </IntlProvider>,
    { flow },
  )
}

function renderHarnessInForm(flow: OryFlowContainer) {
  return renderWithOryElements(
    <IntlProvider locale="en">
      <OryForm>
        <ResendCodeHarness />
      </OryForm>
    </IntlProvider>,
    { flow },
  )
}

async function mockSdk() {
  const sdk = {
    updateLoginFlowRaw: jest.fn(),
    updateRecoveryFlowRaw: jest.fn(),
    updateVerificationFlowRaw: jest.fn(),
  }
  const client = await import("../../util/client")
  jest
    .spyOn(client, "frontendClient")
    .mockReturnValue(sdk as unknown as ReturnType<typeof client.frontendClient>)
  return sdk
}

type Sdk = Awaited<ReturnType<typeof mockSdk>>

function updateFlowRaw(sdk: Sdk, flowType: FlowType) {
  switch (flowType) {
    case FlowType.Login:
      return sdk.updateLoginFlowRaw
    case FlowType.Recovery:
      return sdk.updateRecoveryFlowRaw
    default:
      return sdk.updateVerificationFlowRaw
  }
}

function inputNode(
  group: string,
  attributes: { name: string; type: string; value?: string },
  labelId?: number,
): UiNode {
  return {
    type: "input",
    group,
    attributes: { node_type: "input", disabled: false, ...attributes },
    messages: [],
    meta: labelId ? { label: { id: labelId, text: "", type: "info" } } : {},
  } as unknown as UiNode
}

function resendNode(name: string, value: string, group = "code") {
  return inputNode(group, { name, type: "submit", value }, 1070008)
}

function codeFlow(flowType: FlowType, resend: UiNode): OryFlowContainer {
  return {
    flowType,
    flow: {
      id: `${flowType}-flow`,
      active: "code",
      state: "sent_email",
      ui: {
        action: "",
        method: "POST",
        messages: [],
        nodes: [
          inputNode("default", {
            name: "csrf_token",
            type: "hidden",
            value: "csrf-token",
          }),
          inputNode("code", { name: "code", type: "text" }),
          resend,
        ],
      },
    },
  } as unknown as OryFlowContainer
}

function verificationFlow(resend = resendNode("email", "jane@example.com")) {
  return codeFlow(FlowType.Verification, resend)
}

function loginFlow() {
  return codeFlow(FlowType.Login, resendNode("resend", "code"))
}

function withMessage(
  { flow }: OryFlowContainer,
  message: { id: number; type: "info" | "error" },
) {
  return {
    ...flow,
    ui: { ...flow.ui, messages: [{ ...message, text: "" }] },
  }
}

function codeSentFlow(container: OryFlowContainer) {
  return withMessage(container, { id: 1080003, type: "info" })
}

function okResponse(flow: unknown) {
  return { value: () => Promise.resolve(flow) }
}

function requestBody(update: jest.Mock): unknown {
  const request = update.mock.calls[0][0] as Record<string, unknown>
  return (
    request.updateLoginFlowBody ??
    request.updateRecoveryFlowBody ??
    request.updateVerificationFlowBody
  )
}

async function settle() {
  await act(() => new Promise<void>((resolve) => setTimeout(resolve, 0)))
}

function deferred<T>() {
  let resolvePromise: (value: T) => void = () => {}
  let rejectPromise: (reason: unknown) => void = () => {}
  const promise = new Promise<T>((resolve, reject) => {
    resolvePromise = resolve
    rejectPromise = reject
  })
  return { promise, resolve: resolvePromise, reject: rejectPromise }
}

async function waitForResendToSettle(update: jest.Mock) {
  await waitFor(() => {
    expect(update).toHaveBeenCalled()
    expect(current.resendCodeStatus).not.toBe("sending")
  })
}

test('should report "idle" before any resend', async () => {
  await mockSdk()
  renderHarness(verificationFlow())

  expect(current.resendCodeStatus).toBe("idle")
})

test('should report "sending" while the resend request is in flight', async () => {
  const sdk = await mockSdk()
  const flow = verificationFlow()
  const response = deferred<unknown>()
  sdk.updateVerificationFlowRaw.mockReturnValue(response.promise)
  renderHarness(flow)

  act(() => current.resendCode())
  await waitFor(() =>
    expect(sdk.updateVerificationFlowRaw).toHaveBeenCalledTimes(1),
  )

  expect(current.resendCodeStatus).toBe("sending")

  response.resolve(okResponse(codeSentFlow(flow)))
  await waitForResendToSettle(sdk.updateVerificationFlowRaw)
})
;[
  {
    name: "verification (HTTP 200, node email)",
    flowType: FlowType.Verification,
    node: { name: "email", value: "jane@example.com" },
    status: 200,
  },
  {
    name: "login (HTTP 400, node resend)",
    flowType: FlowType.Login,
    node: { name: "resend", value: "code" },
    status: 400,
  },
  {
    name: "recovery v2 (HTTP 200, node recovery_confirm_address)",
    flowType: FlowType.Recovery,
    node: { name: "recovery_confirm_address", value: "jane@example.com" },
    status: 200,
  },
].forEach((c) => {
  test(`should report "sent" after a successful resend on ${c.name}`, async () => {
    const sdk = await mockSdk()
    const flow = codeFlow(c.flowType, resendNode(c.node.name, c.node.value))
    const update = updateFlowRaw(sdk, c.flowType)
    if (c.status === 200) {
      update.mockResolvedValue(okResponse(codeSentFlow(flow)))
    } else {
      update.mockRejectedValue(badRequestResponseError(codeSentFlow(flow)))
    }
    renderHarness(flow)

    act(() => current.resendCode())

    await waitFor(() => expect(current.resendCodeStatus).toBe("sent"))
    const body = requestBody(update)
    expect(body).toMatchObject({ [c.node.name]: c.node.value, method: "code" })
    if (c.node.name !== "email") {
      expect(body).not.toHaveProperty("email")
    }
  })
})

test('should report "idle" when the resend returns a flow with errors', async () => {
  const sdk = await mockSdk()
  const flow = loginFlow()
  sdk.updateLoginFlowRaw.mockRejectedValue(
    badRequestResponseError(withMessage(flow, { id: 4000001, type: "error" })),
  )
  renderHarness(flow)

  act(() => current.resendCode())
  await waitForResendToSettle(sdk.updateLoginFlowRaw)

  expect(current.resendCodeStatus).toBe("idle")
})

test('should report "idle" after a rate-limited resend', async () => {
  const sdk = await mockSdk()
  sdk.updateLoginFlowRaw.mockRejectedValue(rateLimitedResponseError())
  renderHarness(loginFlow())

  act(() => current.resendCode())
  await waitForResendToSettle(sdk.updateLoginFlowRaw)

  expect(current.resendCodeStatus).toBe("idle")
})

test('should report "idle" and log the error when the resend request throws', async () => {
  const sdk = await mockSdk()
  const consoleError = jest.spyOn(console, "error").mockImplementation(() => {})
  const error = new Error("Network down")
  sdk.updateVerificationFlowRaw.mockRejectedValue(error)
  renderHarness(verificationFlow())

  act(() => current.resendCode())

  await waitFor(() =>
    expect(consoleError).toHaveBeenCalledWith(
      expect.stringMatching(/^\[@ory\/elements-react\] /),
      error,
    ),
  )
  expect(current.resendCodeStatus).toBe("idle")
})

test('should go back to "sending" when resending from "sent"', async () => {
  const sdk = await mockSdk()
  const flow = verificationFlow()
  const second = deferred<unknown>()
  sdk.updateVerificationFlowRaw
    .mockResolvedValueOnce(okResponse(codeSentFlow(flow)))
    .mockReturnValueOnce(second.promise)
  renderHarness(flow)

  act(() => current.resendCode())
  await waitFor(() => expect(current.resendCodeStatus).toBe("sent"))

  act(() => current.resendCode())
  expect(current.resendCodeStatus).toBe("sending")

  const resent = codeSentFlow(flow)
  second.resolve(okResponse(resent))
  await waitFor(() => expect(current.resendCodeStatus).toBe("sent"))
  expect(current.flow).toBe(resent)
})

test('should report "idle" once the user submits a code after a resend', async () => {
  const sdk = await mockSdk()
  const flow = loginFlow()
  const codeResponse = deferred<unknown>()
  sdk.updateLoginFlowRaw
    .mockRejectedValueOnce(badRequestResponseError(codeSentFlow(flow)))
    .mockReturnValueOnce(codeResponse.promise)
  renderHarness(flow)

  act(() => current.resendCode())
  await waitFor(() => expect(current.resendCodeStatus).toBe("sent"))

  let submission: Promise<OryFlowContainer | undefined> | undefined
  act(() => {
    submission = current.submit({
      method: "code",
      code: "123456",
      csrf_token: "csrf-token",
    })
  })
  await waitFor(() => expect(sdk.updateLoginFlowRaw).toHaveBeenCalledTimes(2))
  expect(current.resendCodeStatus).toBe("idle")

  await act(async () => {
    codeResponse.reject(
      badRequestResponseError(
        withMessage(flow, { id: 4010008, type: "error" }),
      ),
    )
    await submission
  })
  expect(current.resendCodeStatus).toBe("idle")
})

test('should report "idle" after a code submit that throws following a resend', async () => {
  const sdk = await mockSdk()
  const flow = loginFlow()
  const error = new Error("Network down")
  sdk.updateLoginFlowRaw
    .mockRejectedValueOnce(badRequestResponseError(codeSentFlow(flow)))
    .mockRejectedValueOnce(error)
  renderHarness(flow)

  act(() => current.resendCode())
  await waitFor(() => expect(current.resendCodeStatus).toBe("sent"))

  await act(async () => {
    await expect(
      current.submit({
        method: "code",
        code: "123456",
        csrf_token: "csrf-token",
      }),
    ).rejects.toBe(error)
  })
  expect(current.resendCodeStatus).toBe("idle")

  await settle()
  expect(current.resendCodeStatus).toBe("idle")
})

test('should report "idle" after a submit gate cancels a code submit following a resend', async () => {
  const sdk = await mockSdk()
  const flow = loginFlow()
  sdk.updateLoginFlowRaw.mockRejectedValueOnce(
    badRequestResponseError(codeSentFlow(flow)),
  )
  renderHarness(flow)

  act(() => current.resendCode())
  await waitFor(() => expect(current.resendCodeStatus).toBe("sent"))

  submitGate = () => Promise.resolve({ proceed: false })
  await act(async () => {
    await current.submit({
      method: "code",
      code: "123456",
      csrf_token: "csrf-token",
    })
  })
  expect(sdk.updateLoginFlowRaw).toHaveBeenCalledTimes(1)
  expect(current.resendCodeStatus).toBe("idle")

  await settle()
  expect(current.resendCodeStatus).toBe("idle")
})

test('should report "idle" when a code submit fails client validation after a resend', async () => {
  const sdk = await mockSdk()
  const consoleError = jest.spyOn(console, "error").mockImplementation(() => {})
  const flow = loginFlow()
  sdk.updateLoginFlowRaw.mockRejectedValueOnce(
    badRequestResponseError(codeSentFlow(flow)),
  )
  const { container } = renderHarnessInForm(flow)

  act(() => current.resendCode())
  await waitFor(() => expect(current.resendCodeStatus).toBe("sent"))

  fireEvent.submit(container.querySelector("form") as HTMLFormElement)
  await waitFor(() => expect(current.codeError).toMatchObject({ id: 4000002 }))

  expect(sdk.updateLoginFlowRaw).toHaveBeenCalledTimes(1)
  expect(current.resendCodeStatus).toBe("idle")
  expect(consoleError).toHaveBeenCalledWith(
    expect.stringMatching(/^\[@ory\/elements-react\] /),
    expect.objectContaining({ code: expect.objectContaining({ id: 4000002 }) }),
  )
})

test('should report "idle" when the invalid handler runs after a resend', async () => {
  const sdk = await mockSdk()
  jest.spyOn(console, "error").mockImplementation(() => {})
  const flow = loginFlow()
  sdk.updateLoginFlowRaw.mockRejectedValueOnce(
    badRequestResponseError(codeSentFlow(flow)),
  )
  renderHarness(flow)

  act(() => current.resendCode())
  await waitFor(() => expect(current.resendCodeStatus).toBe("sent"))

  act(() => void current.onInvalid({}))

  expect(current.resendCodeStatus).toBe("idle")
})

test('should report "idle" when a code submit fails while the resend is in flight', async () => {
  const sdk = await mockSdk()
  const flow = loginFlow()
  const resendResponse = deferred<unknown>()
  const error = new Error("Network down")
  sdk.updateLoginFlowRaw
    .mockReturnValueOnce(resendResponse.promise)
    .mockRejectedValueOnce(error)
  renderHarness(flow)

  act(() => current.resendCode())
  await waitFor(() => expect(sdk.updateLoginFlowRaw).toHaveBeenCalledTimes(1))

  await act(async () => {
    await expect(
      current.submit({
        method: "code",
        code: "123456",
        csrf_token: "csrf-token",
      }),
    ).rejects.toBe(error)
  })

  resendResponse.reject(badRequestResponseError(codeSentFlow(flow)))
  await waitForResendToSettle(sdk.updateLoginFlowRaw)
  expect(current.resendCodeStatus).toBe("idle")

  await settle()
  expect(current.resendCodeStatus).toBe("idle")
})

test("should send one request when resendCode is called twice while sending", async () => {
  const sdk = await mockSdk()
  const flow = verificationFlow()
  sdk.updateVerificationFlowRaw.mockResolvedValue(
    okResponse(codeSentFlow(flow)),
  )
  renderHarness(flow)

  act(() => {
    current.resendCode()
    current.resendCode()
  })
  await waitFor(() => expect(current.resendCodeStatus).toBe("sent"))

  expect(sdk.updateVerificationFlowRaw).toHaveBeenCalledTimes(1)
})

test("should keep the status when the component calling useResendCode remounts", async () => {
  const sdk = await mockSdk()
  const flow = verificationFlow()
  sdk.updateVerificationFlowRaw.mockResolvedValue(
    okResponse(codeSentFlow(flow)),
  )
  const { rerender } = renderHarness(flow)

  act(() => current.resendCode())
  await waitFor(() => expect(current.resendCodeStatus).toBe("sent"))

  rerender(
    <IntlProvider locale="en">
      <ResendCodeHarness key="remounted" />
    </IntlProvider>,
  )

  expect(current.resendCodeStatus).toBe("sent")
})

test('should submit the value of an "sms" resend node as "email"', async () => {
  const sdk = await mockSdk()
  const flow = verificationFlow(
    inputNode(
      "code",
      { name: "sms", type: "submit", value: "+12124567890" },
      1070008,
    ),
  )
  sdk.updateVerificationFlowRaw.mockResolvedValue(
    okResponse(codeSentFlow(flow)),
  )
  renderHarness(flow)

  act(() => current.resendCode())
  await waitForResendToSettle(sdk.updateVerificationFlowRaw)

  expect(sdk.updateVerificationFlowRaw).toHaveBeenCalledWith(
    expect.objectContaining({
      updateVerificationFlowBody: expect.objectContaining({
        email: "+12124567890",
        method: "code",
      }),
    }),
  )
  expect(
    sdk.updateVerificationFlowRaw.mock.calls[0][0].updateVerificationFlowBody,
  ).not.toHaveProperty("sms")
})

test("should not treat a submit input without the resend label as the resend node", async () => {
  await mockSdk()
  renderHarness(
    codeFlow(
      FlowType.Login,
      inputNode("code", { name: "resend", type: "submit", value: "code" }),
    ),
  )

  expect(current.resendCodeNode).toBeUndefined()
})

test("should not treat an input with the resend label that is not a submit input as the resend node", async () => {
  await mockSdk()
  renderHarness(
    codeFlow(
      FlowType.Recovery,
      inputNode(
        "code",
        { name: "email", type: "email", value: "jane@example.com" },
        1070008,
      ),
    ),
  )

  expect(current.resendCodeNode).toBeUndefined()
})
