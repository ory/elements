// Copyright © 2026 Ory Corp
// SPDX-License-Identifier: Apache-2.0

import { LoginFlowFromJSON } from "@ory/client-fetch"
import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import loginPasskey from "../../../../.stub-responses/login/1fa/unified/passkey/initial-form.json"
import { defaultConfiguration } from "../../../tests/jest/test-utils"
import { Login } from "./login"

jest.mock("../provider-logos", () => ({
  __esModule: true,
  default: {},
}))

const config = {
  ...defaultConfiguration,
  project: { ...defaultConfiguration.project, hide_ory_branding: true },
}

const triggers = ["oryPasskeyLogin", "oryPasskeyLoginAutocompleteInit"]

beforeEach(() => {
  jest.spyOn(console, "debug").mockImplementation(() => {})
})

afterEach(() => {
  jest.restoreAllMocks()
  for (const trigger of triggers) {
    Reflect.deleteProperty(window, trigger)
  }
})

function loadWebAuthnScript() {
  const login = jest.fn()
  const autocomplete = jest.fn(() => Promise.resolve())
  Object.assign(window, {
    oryPasskeyLogin: login,
    oryPasskeyLoginAutocompleteInit: autocomplete,
  })
  return { login, autocomplete }
}

test("should not start passkey autocomplete when the passkey button is clicked before Ory's script loads", async () => {
  render(
    <Login
      flow={LoginFlowFromJSON(loginPasskey)}
      config={config}
      components={{ Card: { Header: () => null } }}
    />,
  )
  const passkeyButton = screen.getByRole("button", {
    name: "Sign in with passkey",
  })
  await waitFor(() => expect(passkeyButton).toBeEnabled())

  fireEvent.click(passkeyButton)
  const script = loadWebAuthnScript()

  await waitFor(() => expect(script.login).toHaveBeenCalledTimes(1))
  await new Promise((resolve) => setTimeout(resolve, 300))
  expect(script.autocomplete).not.toHaveBeenCalled()
  expect(script.login).toHaveBeenCalledTimes(1)
})

test("should start passkey autocomplete once Ory's script loads", async () => {
  render(
    <Login
      flow={LoginFlowFromJSON(loginPasskey)}
      config={config}
      components={{ Card: { Header: () => null } }}
    />,
  )
  const script = loadWebAuthnScript()

  await waitFor(() => expect(script.autocomplete).toHaveBeenCalledTimes(1))
  expect(script.login).not.toHaveBeenCalled()
})
