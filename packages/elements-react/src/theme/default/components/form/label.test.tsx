// Copyright © 2026 Ory Corp
// SPDX-License-Identifier: Apache-2.0

import { FlowType } from "@ory/client-fetch"
import {
  OryFlowContainer,
  OryResendCodeStatus,
  UiNodeInput,
  useResendCode,
} from "@ory/elements-react"
import { act, fireEvent, screen, within } from "@testing-library/react"
import type { SVGProps } from "react"
import { IntlProvider } from "react-intl"
import { Node } from "../../../../components/form/nodes/node"
import enMessages from "../../../../locales/en.json"
import { renderWithOryElements } from "../../../../tests/jest/test-utils"

jest.mock("@ory/elements-react", (): unknown => ({
  ...jest.requireActual("@ory/elements-react"),
  useResendCode: jest.fn(),
}))
jest.mock(
  "../../assets/icons/check.svg",
  () =>
    function CheckIcon(props: SVGProps<SVGSVGElement>) {
      return <svg data-testid="icon-check" {...props} />
    },
)

// jsdom does not implement ResizeObserver or document.elementFromPoint, which
// the pin code input uses.
beforeAll(() => {
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  document.elementFromPoint = () => null
})

beforeEach(() => {
  jest.clearAllMocks()
})

function codeNode(label?: { id: number; text: string }) {
  return {
    type: "input",
    group: "code",
    attributes: {
      name: "code",
      type: "text",
      required: true,
      disabled: false,
      node_type: "input",
      autocomplete: "one-time-code",
      maxlength: 6,
    },
    messages: [],
    meta: label ? { label: { ...label, type: "info" } } : {},
  } as unknown as UiNodeInput
}

function resendNode(name: string, value: string) {
  return {
    type: "input",
    group: "code",
    attributes: { name, type: "submit", value, node_type: "input" },
    messages: [],
    meta: { label: { id: 1070008, text: "Resend code", type: "info" } },
  } as unknown as UiNodeInput
}

const emailNode = {
  type: "input",
  group: "default",
  attributes: {
    name: "traits.email",
    type: "email",
    value: "jane@example.com",
    required: true,
    disabled: false,
    node_type: "input",
  },
  messages: [
    {
      id: 4000007,
      text: "An account with the same identifier (email, phone, username, ...) exists already.",
      type: "error",
    },
  ],
  meta: {
    label: {
      id: 1070002,
      text: "E-Mail",
      type: "info",
      context: { title: "E-Mail" },
    },
  },
} as unknown as UiNodeInput

async function renderCodeScreen(
  flowType: FlowType.Verification | FlowType.Registration,
  nodes: UiNodeInput[],
  resend: UiNodeInput,
  resendCodeStatus: OryResendCodeStatus,
) {
  const resendCode = jest.fn()
  const mockStatus = (status: OryResendCodeStatus) =>
    jest.mocked(useResendCode).mockReturnValue({
      resendCode,
      resendCodeNode: resend,
      resendCodeStatus: status,
    })
  mockStatus(resendCodeStatus)
  const flow = {
    flowType,
    flow: {
      id: "flow-id",
      active: "code",
      state: "sent_email",
      ui: { action: "", method: "POST", nodes: [...nodes, resend] },
    },
  } as unknown as OryFlowContainer

  const codeScreen = () => (
    <IntlProvider locale="en" messages={enMessages}>
      {nodes.map((node) => (
        <Node key={node.attributes.name} node={node} />
      ))}
    </IntlProvider>
  )
  const { rerender } = renderWithOryElements(codeScreen(), { flow })
  // OryFormProvider focuses the first field in a microtask after mount, and
  // the pin code input updates its state on focus.
  await act(async () => {})
  return {
    resendCode,
    setStatus: (status: OryResendCodeStatus) => {
      mockStatus(status)
      rerender(codeScreen())
    },
  }
}

function labelRow(label: string) {
  return screen.getByText(label).parentElement as HTMLElement
}

async function renderVerificationCode(
  resendCodeStatus: OryResendCodeStatus,
  code = codeNode({ id: 1070011, text: "Verification code" }),
) {
  return renderCodeScreen(
    FlowType.Verification,
    [code],
    resendNode("email", "jane@example.com"),
    resendCodeStatus,
  )
}

test("should render the resend button in the label row of the code input", async () => {
  await renderVerificationCode("idle")

  const button = within(labelRow("Verification code")).getByRole("button", {
    name: "Resend code",
  })
  expect(button).toHaveAttribute("type", "button")
  expect(button).toHaveAttribute("name", "email")
  expect(button).toHaveAttribute("value", "jane@example.com")
  expect(button).not.toHaveAttribute("aria-disabled")
})

test("should resend the code when the button is clicked", async () => {
  const { resendCode } = await renderVerificationCode("idle")

  fireEvent.click(screen.getByRole("button", { name: "Resend code" }))

  expect(resendCode).toHaveBeenCalledTimes(1)
})

test("should render the resend button when the code input has no label", async () => {
  await renderVerificationCode("idle", codeNode())

  expect(screen.getByRole("button", { name: "Resend code" })).toBeVisible()
  expect(screen.getByRole("status")).toBeInTheDocument()
})

test("should render the resend button only in the label row of the code input", async () => {
  await renderCodeScreen(
    FlowType.Registration,
    [emailNode, codeNode({ id: 1070012, text: "Registration code" })],
    resendNode("resend", "code"),
    "idle",
  )

  expect(
    screen.getByText(
      "An account with the same identifier (email, phone, username, ...) exists already.",
    ),
  ).toBeVisible()
  const buttons = screen.getAllByRole("button", { name: "Resend code" })
  expect(buttons).toHaveLength(1)
  expect(
    within(labelRow("Registration code")).getByRole("button", {
      name: "Resend code",
    }),
  ).toBe(buttons[0])
})

test("should not run useResendCode for the labels of other inputs", async () => {
  await renderCodeScreen(
    FlowType.Registration,
    [emailNode],
    resendNode("resend", "code"),
    "idle",
  )

  expect(screen.getByText("E-Mail")).toBeVisible()
  expect(useResendCode).not.toHaveBeenCalled()
})

test("should render an empty status region before a resend", async () => {
  await renderVerificationCode("idle")

  expect(screen.getByRole("status")).toBeEmptyDOMElement()
})

test('should mark the button busy while the status is "sending"', async () => {
  await renderVerificationCode("sending")

  const button = screen.getByRole("button", { name: "Resend code" })
  expect(button).toHaveAttribute("aria-disabled", "true")
  expect(button).toHaveAttribute("data-loading", "true")
  expect(screen.getByRole("status")).toBeEmptyDOMElement()
})

test('should show "Code sent" on the button and in the status region when the status is "sent"', async () => {
  await renderVerificationCode("sent")

  const button = within(labelRow("Verification code")).getByRole("button", {
    name: "Code sent",
  })
  expect(button).toHaveAttribute("aria-disabled", "true")
  expect(button).toHaveAttribute("data-loading", "false")
  expect(within(button).getByTestId("icon-check")).toHaveAttribute(
    "aria-hidden",
    "true",
  )
  expect(screen.getByRole("status")).toHaveTextContent("Code sent")
})

test('should not resend the code when the button is clicked while it shows "Code sent"', async () => {
  const { resendCode } = await renderVerificationCode("sent")

  fireEvent.click(screen.getByRole("button", { name: "Code sent" }))

  expect(resendCode).not.toHaveBeenCalled()
})

test('should keep the focus on the button when it changes to "Code sent"', async () => {
  const { setStatus } = await renderVerificationCode("idle")
  const button = screen.getByRole("button", { name: "Resend code" })
  act(() => button.focus())

  setStatus("sending")
  setStatus("sent")

  expect(screen.getByRole("button", { name: "Code sent" })).toBe(button)
  expect(button).toHaveFocus()
})

describe('after the status becomes "sent"', () => {
  beforeEach(() => {
    jest.useFakeTimers()
  })

  afterEach(() => {
    jest.useRealTimers()
  })

  test('should return to "Resend code" after 5 seconds', async () => {
    const { resendCode } = await renderVerificationCode("sent")

    act(() => {
      jest.advanceTimersByTime(4999)
    })
    expect(screen.getByRole("button", { name: "Code sent" })).toBeVisible()

    act(() => {
      jest.advanceTimersByTime(1)
    })
    const button = screen.getByRole("button", { name: "Resend code" })
    expect(button).not.toHaveAttribute("aria-disabled")
    expect(screen.getByRole("status")).toBeEmptyDOMElement()
    fireEvent.click(button)
    expect(resendCode).toHaveBeenCalledTimes(1)
  })

  test('should return to "Resend code" as soon as the status is no longer "sent"', async () => {
    const { setStatus } = await renderVerificationCode("sent")

    setStatus("idle")

    expect(
      screen.getByRole("button", { name: "Resend code" }),
    ).not.toHaveAttribute("aria-disabled")
    expect(screen.getByRole("status")).toBeEmptyDOMElement()
  })

  test('should show "Code sent" for 5 seconds again after the next resend', async () => {
    const { setStatus } = await renderVerificationCode("sent")
    act(() => {
      jest.advanceTimersByTime(5000)
    })

    setStatus("sending")
    setStatus("sent")

    expect(screen.getByRole("button", { name: "Code sent" })).toBeVisible()
    act(() => {
      jest.advanceTimersByTime(4999)
    })
    expect(screen.getByRole("button", { name: "Code sent" })).toBeVisible()
    act(() => {
      jest.advanceTimersByTime(1)
    })
    expect(screen.getByRole("button", { name: "Resend code" })).toBeVisible()
  })
})
