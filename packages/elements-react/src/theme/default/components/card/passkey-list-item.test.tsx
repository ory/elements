// Copyright © 2026 Ory Corp
// SPDX-License-Identifier: Apache-2.0

import { LoginFlowFromJSON, RegistrationFlowFromJSON } from "@ory/client-fetch"
import { OryCardAuthMethodListItemProps } from "@ory/elements-react"
import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import loginPasskeyTrigger from "../../../../../.stub-responses/login/1fa/identifier_first/passkey/passkey-trigger.json"
import registrationPasskeyTrigger from "../../../../../.stub-responses/registration/two-step/passkey/passkey-trigger.json"
import {
  defaultConfiguration,
  memoryLastUsedMethodStorage,
} from "../../../../tests/jest/test-utils"
import {
  readLastIdentifier,
  rememberLastIdentifier,
} from "../../../../util/lastIdentifier"
import { readLastUsedMethod } from "../../../../util/last-used-method"
import { Login } from "../../flows/login"
import { Registration } from "../../flows/registration"

jest.mock(
  "../../assets/icons/passkey.svg",
  () =>
    function PasskeyIcon() {
      return <svg data-testid="icon-passkey" />
    },
)

beforeEach(() => {
  window.sessionStorage.clear()
  installTrigger("oryPasskeyLoginAutocompleteInit")
})

afterEach(() => {
  jest.restoreAllMocks()
  Reflect.deleteProperty(window, "oryPasskeyLogin")
  Reflect.deleteProperty(window, "oryPasskeyRegistration")
  Reflect.deleteProperty(window, "oryPasskeyLoginAutocompleteInit")
})

const config = {
  ...defaultConfiguration,
  project: {
    ...defaultConfiguration.project,
    hide_ory_branding: true,
    show_last_used_method: true,
  },
}

// The header shows the current identifier through the session client, which
// these tests do not need.
const components = { Card: { Header: () => null } }

function installTrigger(name: string) {
  const trigger = jest.fn()
  Object.defineProperty(window, name, {
    configurable: true,
    writable: true,
    value: trigger,
  })
  return trigger
}

async function clickPasskeyOption() {
  const option = screen.getByTestId("ory/form/auth-picker/passkey")
  await waitFor(() => expect(option).toBeEnabled())
  fireEvent.click(option)
}

test("should record passkey when the identifier-first picker's passkey option is clicked", async () => {
  const storage = memoryLastUsedMethodStorage()
  const trigger = installTrigger("oryPasskeyLogin")

  render(
    <Login
      flow={LoginFlowFromJSON(loginPasskeyTrigger)}
      config={config}
      components={components}
      lastUsedMethodStorage={storage}
    />,
  )
  await clickPasskeyOption()

  expect(trigger).toHaveBeenCalledTimes(1)
  await waitFor(() => expect(storage.set).toHaveBeenCalled())
  await expect(readLastUsedMethod(storage, "dev@ory.dev")).resolves.toEqual({
    method: "passkey",
  })
  await expect(readLastUsedMethod(storage)).resolves.toEqual({
    method: "passkey",
  })
  expect(screen.getByTestId("ory/form/auth-picker/passkey")).toBeInTheDocument()
})

test("should record passkey when the registration picker's passkey option is clicked", async () => {
  const storage = memoryLastUsedMethodStorage()
  const trigger = installTrigger("oryPasskeyRegistration")

  render(
    <Registration
      flow={RegistrationFlowFromJSON(registrationPasskeyTrigger)}
      config={config}
      components={components}
      lastUsedMethodStorage={storage}
    />,
  )
  await clickPasskeyOption()

  expect(trigger).toHaveBeenCalledTimes(1)
  await waitFor(() => expect(storage.set).toHaveBeenCalled())
  await expect(readLastUsedMethod(storage)).resolves.toEqual({
    method: "passkey",
  })
  expect(screen.getByTestId("ory/form/auth-picker/passkey")).toBeInTheDocument()
})

test("should start the passkey prompt when the storage fails", async () => {
  const storage = memoryLastUsedMethodStorage()
  storage.set.mockRejectedValue(new Error("quota"))
  const trigger = installTrigger("oryPasskeyLogin")

  render(
    <Login
      flow={LoginFlowFromJSON(loginPasskeyTrigger)}
      config={config}
      components={components}
      lastUsedMethodStorage={storage}
    />,
  )
  await clickPasskeyOption()

  expect(trigger).toHaveBeenCalledTimes(1)
  await waitFor(() => expect(storage.set).toHaveBeenCalled())
})

function CustomAuthMethodListItem({
  group,
  onClick,
  disabled,
}: OryCardAuthMethodListItemProps) {
  return (
    <button
      type="button"
      data-testid={`custom/auth-picker/${group}`}
      onClick={onClick}
      disabled={disabled}
    >
      {group}
    </button>
  )
}

test("should still open the passkey method and record it when a custom list item calls onClick", async () => {
  const storage = memoryLastUsedMethodStorage()
  installTrigger("oryPasskeyLogin")

  render(
    <Login
      flow={LoginFlowFromJSON(loginPasskeyTrigger)}
      config={config}
      components={{
        Card: {
          ...components.Card,
          AuthMethodListItem: CustomAuthMethodListItem,
        },
      }}
      lastUsedMethodStorage={storage}
    />,
  )
  const option = screen.getByTestId("custom/auth-picker/passkey")
  await waitFor(() => expect(option).toBeEnabled())
  fireEvent.click(option)

  expect(
    await screen.findByRole("button", { name: "Sign in with passkey" }),
  ).toBeInTheDocument()
  expect(
    screen.queryByTestId("custom/auth-picker/passkey"),
  ).not.toBeInTheDocument()
  await waitFor(() => expect(storage.set).toHaveBeenCalled())
  await expect(readLastUsedMethod(storage, "dev@ory.dev")).resolves.toEqual({
    method: "passkey",
  })
})

const identifierPickers = [
  {
    name: "login",
    Component: Login,
    flow: LoginFlowFromJSON(loginPasskeyTrigger),
    triggerName: "oryPasskeyLogin",
  },
  {
    name: "registration",
    Component: Registration,
    flow: RegistrationFlowFromJSON(registrationPasskeyTrigger),
    triggerName: "oryPasskeyRegistration",
  },
] as const
identifierPickers.forEach(({ name, Component, flow, triggerName }) => {
  test(`should keep the identifier when the ${name} picker starts a passkey prompt`, async () => {
    rememberLastIdentifier("a@example.com")
    const identifiersAtPrompt: (string | undefined)[] = []
    installTrigger(triggerName).mockImplementation(() =>
      identifiersAtPrompt.push(readLastIdentifier()),
    )
    render(
      <Component
        flow={flow as never}
        config={{
          ...config,
          project: { ...config.project, show_last_used_method: false },
        }}
        components={components}
      />,
    )

    await clickPasskeyOption()

    expect(readLastIdentifier()).toBe("a@example.com")
    expect(identifiersAtPrompt).toEqual(["a@example.com"])
  })

  test(`should keep the identifier when the ${name} picker trigger function is missing`, async () => {
    rememberLastIdentifier("a@example.com")
    installTrigger(triggerName)
    jest.spyOn(console, "error").mockImplementation(() => {})
    jest.spyOn(console, "debug").mockImplementation(() => {})
    render(
      <Component
        flow={flow as never}
        config={config}
        components={components}
      />,
    )
    const option = screen.getByTestId("ory/form/auth-picker/passkey")
    await waitFor(() => expect(option).toBeEnabled())
    Reflect.deleteProperty(window, triggerName)

    fireEvent.click(option)

    expect(readLastIdentifier()).toBe("a@example.com")
  })
})
