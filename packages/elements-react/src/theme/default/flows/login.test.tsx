// Copyright © 2026 Ory Corp
// SPDX-License-Identifier: Apache-2.0

import { LoginFlowFromJSON } from "@ory/client-fetch"
import { render, screen, waitFor } from "@testing-library/react"
import loginSelectMethod from "../../../../.stub-responses/login/1fa/identifier_first/oidc/credential-select.json"
import loginProvideIdentifier from "../../../../.stub-responses/login/1fa/identifier_first/oidc/standalone/initial-form.json"
import loginInitial from "../../../../.stub-responses/login/1fa/none/initial-form.json"
import {
  defaultConfiguration,
  memoryLastUsedMethodStorage,
  settle,
} from "../../../tests/jest/test-utils"
import {
  LastUsedMethod,
  recordLastUsedMethod,
} from "../../../util/last-used-method"
import { Login } from "./login"

jest.mock("../provider-logos", () => ({
  __esModule: true,
  default: {},
}))

const config = {
  ...defaultConfiguration,
  project: { ...defaultConfiguration.project, hide_ory_branding: true },
}

const lastUsedConfig = {
  ...config,
  project: { ...config.project, show_last_used_method: true },
}

const components = { Card: { Header: () => null } }

const pillTestId = "ory/form/node/sso/last-used"

const google: LastUsedMethod = { method: "oidc", provider: "google" }
const github: LastUsedMethod = { method: "oidc", provider: "github" }

test("should point the registration link at the base URL attached to the flow", () => {
  render(
    <Login
      flow={Object.assign(LoginFlowFromJSON(loginInitial), {
        ory_base_url: "https://attached.example.com",
      })}
      config={config}
      components={components}
    />,
  )

  expect(
    screen.getByTestId("ory/screen/login/action/register"),
  ).toHaveAttribute(
    "href",
    expect.stringMatching(
      /^https:\/\/attached\.example\.com\/self-service\/registration\/browser/,
    ),
  )
})

test("should show the badge for the device record on provide_identifier", async () => {
  const storage = memoryLastUsedMethodStorage()
  await recordLastUsedMethod(storage, github)

  render(
    <Login
      flow={LoginFlowFromJSON(loginProvideIdentifier)}
      config={lastUsedConfig}
      components={components}
      lastUsedMethodStorage={storage}
    />,
  )

  const pill = await screen.findByTestId(pillTestId)
  expect(pill).toHaveTextContent("Last used")
  expect(
    screen.getByRole("button", { name: "Sign in with GitHub" }),
  ).toContainElement(pill)
  expect(screen.getAllByTestId(pillTestId)).toHaveLength(1)
})

test("should show the badge on select_method for the identifier's own record", async () => {
  const storage = memoryLastUsedMethodStorage()
  await recordLastUsedMethod(storage, google, "dev@ory.dev")

  render(
    <Login
      flow={LoginFlowFromJSON(loginSelectMethod)}
      config={lastUsedConfig}
      components={components}
      lastUsedMethodStorage={storage}
    />,
  )

  const pill = await screen.findByTestId(pillTestId)
  expect(
    screen.getByRole("button", { name: "Sign in with Google" }),
  ).toContainElement(pill)
})

test("should show no badge on select_method for another identifier", async () => {
  const storage = memoryLastUsedMethodStorage()
  await recordLastUsedMethod(storage, google, "someone@example.com")

  render(
    <Login
      flow={LoginFlowFromJSON(loginSelectMethod)}
      config={lastUsedConfig}
      components={components}
      lastUsedMethodStorage={storage}
    />,
  )
  await waitFor(() => expect(storage.get).toHaveBeenCalled())
  await settle()

  expect(
    screen.getByRole("button", { name: "Sign in with Google" }),
  ).toBeInTheDocument()
  expect(screen.queryByTestId(pillTestId)).toBeNull()
})

test("should show no badge when show_last_used_method is false", async () => {
  const storage = memoryLastUsedMethodStorage()
  await recordLastUsedMethod(storage, github)
  storage.get.mockClear()

  render(
    <Login
      flow={LoginFlowFromJSON(loginProvideIdentifier)}
      config={config}
      components={components}
      lastUsedMethodStorage={storage}
    />,
  )
  await settle()

  expect(
    screen.getByRole("button", { name: "Sign in with GitHub" }),
  ).toBeInTheDocument()
  expect(screen.queryByTestId(pillTestId)).toBeNull()
  expect(storage.get).not.toHaveBeenCalled()
})
