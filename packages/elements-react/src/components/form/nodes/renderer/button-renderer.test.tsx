// Copyright © 2026 Ory Corp
// SPDX-License-Identifier: Apache-2.0

import { FlowType, LoginFlowFromJSON, UiNode } from "@ory/client-fetch"
import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import loginPasskeyTrigger from "../../../../../.stub-responses/login/1fa/identifier_first/passkey/passkey-trigger.json"
import { OryProvider } from "../../../../context/provider"
import { useOryBlockNativeSubmit } from "../../../../context/submit-gate"
import { IntlProvider } from "../../../../context/intl-context"
import {
  defaultConfiguration,
  memoryLastUsedMethodStorage,
  renderWithOryElements,
} from "../../../../tests/jest/test-utils"
import { getOryComponents } from "../../../../theme/default"
import {
  LastUsedMethodStorage,
  readLastUsedMethod,
} from "../../../../util/last-used-method"
import {
  readLastIdentifier,
  rememberLastIdentifier,
} from "../../../../util/lastIdentifier"
import { OryFormProvider } from "../../form-provider"
import { Node } from "../node"

beforeEach(() => {
  window.sessionStorage.clear()
})

afterEach(() => {
  jest.restoreAllMocks()
  Reflect.deleteProperty(window, "oryPasskeyLogin")
  Reflect.deleteProperty(window, "oryWebAuthnLogin")
})

function button(name: string, label: string, onclickTrigger?: string): UiNode {
  return {
    type: "input",
    group: "webauthn",
    attributes: {
      name,
      type: onclickTrigger ? "button" : "submit",
      value: "",
      disabled: false,
      node_type: "input",
      ...(onclickTrigger ? { onclickTrigger } : {}),
    } as unknown as never,
    messages: [],
    meta: { label: { id: 1, text: label, type: "info" } },
  }
}

function BlockNativeSubmit({ blocked }: { blocked: boolean }) {
  useOryBlockNativeSubmit(blocked)
  return null
}

function renderButtons(blocked: boolean) {
  return renderWithOryElements(
    <IntlProvider locale="en">
      <BlockNativeSubmit blocked={blocked} />
      <Node
        node={button(
          "webauthn_login_trigger",
          "Use security key",
          "oryWebAuthnLogin",
        )}
      />
      <Node node={button("method", "Continue")} />
    </IntlProvider>,
  )
}

test("should disable buttons that submit natively while native submits are blocked", () => {
  renderButtons(true)

  expect(
    screen.getByRole("button", { name: "Use security key" }),
  ).toBeDisabled()
  expect(screen.getByRole("button", { name: "Continue" })).toBeEnabled()
})

test("should enable buttons that submit natively when nothing blocks them", () => {
  renderButtons(false)

  expect(screen.getByRole("button", { name: "Use security key" })).toBeEnabled()
})

const passkeyTriggerFlow = LoginFlowFromJSON(loginPasskeyTrigger)
const passkeyTriggerNode = passkeyTriggerFlow.ui.nodes.find(
  (node) =>
    "name" in node.attributes &&
    node.attributes.name === "passkey_login_trigger",
)!

function installTrigger(name: string, onTrigger: () => void = () => {}) {
  const trigger = jest.fn(onTrigger)
  Object.defineProperty(window, name, {
    configurable: true,
    writable: true,
    value: trigger,
  })
  return trigger
}

function renderInLastUsedLogin(node: UiNode, storage: LastUsedMethodStorage) {
  render(
    <OryProvider
      flowType={FlowType.Login}
      flow={passkeyTriggerFlow}
      config={{
        ...defaultConfiguration,
        project: {
          ...defaultConfiguration.project,
          show_last_used_method: true,
        },
      }}
      components={getOryComponents()}
      lastUsedMethodStorage={storage}
    >
      <OryFormProvider>
        <Node node={node} />
      </OryFormProvider>
    </OryProvider>,
  )
}

test("should record passkey on click in an enabled login flow", async () => {
  const order: string[] = []
  const storage = memoryLastUsedMethodStorage()
  storage.get.mockImplementation((key: string) => {
    order.push("record")
    return Promise.resolve(storage.values.get(key) ?? null)
  })
  installTrigger("oryPasskeyLogin", () => order.push("trigger"))

  renderInLastUsedLogin(passkeyTriggerNode, storage)
  const passkeyButton = screen.getByRole("button", {
    name: "Sign in with passkey",
  })
  await waitFor(() => expect(passkeyButton).toBeEnabled())
  await waitFor(() => expect(storage.get).toHaveBeenCalled())
  order.length = 0

  fireEvent.click(passkeyButton)

  expect(order).toEqual(["record", "trigger"])
  await waitFor(() => expect(storage.set).toHaveBeenCalled())
  await expect(readLastUsedMethod(storage)).resolves.toEqual({
    method: "passkey",
  })
  await expect(readLastUsedMethod(storage, "dev@ory.dev")).resolves.toEqual({
    method: "passkey",
  })
})

test("should record webauthn on click in an enabled login flow", async () => {
  const storage = memoryLastUsedMethodStorage()
  const trigger = installTrigger("oryWebAuthnLogin")

  renderInLastUsedLogin(
    button("webauthn_login_trigger", "Use security key", "oryWebAuthnLogin"),
    storage,
  )
  const securityKeyButton = screen.getByRole("button", {
    name: "Use security key",
  })
  await waitFor(() => expect(securityKeyButton).toBeEnabled())

  fireEvent.click(securityKeyButton)

  expect(trigger).toHaveBeenCalledTimes(1)
  await waitFor(() => expect(storage.set).toHaveBeenCalled())
  await expect(readLastUsedMethod(storage, "dev@ory.dev")).resolves.toEqual({
    method: "webauthn",
  })
})

test("should call the trigger when the storage fails", async () => {
  const storage = memoryLastUsedMethodStorage()
  storage.set.mockRejectedValue(new Error("quota"))
  const trigger = installTrigger("oryPasskeyLogin")

  renderInLastUsedLogin(passkeyTriggerNode, storage)
  const passkeyButton = screen.getByRole("button", {
    name: "Sign in with passkey",
  })
  await waitFor(() => expect(passkeyButton).toBeEnabled())

  fireEvent.click(passkeyButton)

  expect(trigger).toHaveBeenCalledTimes(1)
  await waitFor(() => expect(storage.set).toHaveBeenCalled())
})

const identifierButtons = [
  { group: "passkey", trigger: "oryPasskeyLogin" },
  { group: "webauthn", trigger: "oryWebAuthnLogin" },
  { group: "default", trigger: "oryPasskeyLogin" },
  { group: "passkey", trigger: undefined },
  { group: "webauthn", trigger: undefined },
] as const
identifierButtons.forEach(({ group, trigger }) => {
  test(`should keep the identifier on a ${group} button with trigger ${trigger ?? "absent"}`, async () => {
    rememberLastIdentifier("a@example.com")
    const identifiersAtPrompt: (string | undefined)[] = []
    if (trigger) {
      installTrigger(trigger, () =>
        identifiersAtPrompt.push(readLastIdentifier()),
      )
    }
    const node = { ...button("method", "Continue", trigger), group }
    renderWithOryElements(
      <IntlProvider locale="en">
        <Node node={node} />
      </IntlProvider>,
    )
    const renderedButton = screen.getByRole("button", { name: "Continue" })
    await waitFor(() => expect(renderedButton).toBeEnabled())

    fireEvent.click(renderedButton)

    expect(readLastIdentifier()).toBe("a@example.com")
    expect(identifiersAtPrompt).toEqual(trigger ? ["a@example.com"] : [])
  })
})
