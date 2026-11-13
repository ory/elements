// Copyright © 2026 Ory Corp
// SPDX-License-Identifier: Apache-2.0

import { RegistrationFlowFromJSON } from "@ory/client-fetch"
import { act, render, screen } from "@testing-library/react"
import registrationOidc from "../../../../.stub-responses/registration/one-step/oidc/initial-form.json"
import {
  defaultConfiguration,
  memoryLastUsedMethodStorage,
} from "../../../tests/jest/test-utils"
import { recordLastUsedMethod } from "../../../util/last-used-method"
import { Registration } from "./registration"

jest.mock("../provider-logos", () => ({
  __esModule: true,
  default: {},
}))

test("should show no badge in registration flows", async () => {
  const storage = memoryLastUsedMethodStorage()
  await recordLastUsedMethod(storage, { method: "oidc", provider: "github" })
  storage.get.mockClear()

  render(
    <Registration
      flow={RegistrationFlowFromJSON(registrationOidc)}
      config={{
        ...defaultConfiguration,
        project: {
          ...defaultConfiguration.project,
          hide_ory_branding: true,
          show_last_used_method: true,
        },
      }}
      components={{ Card: { Header: () => null } }}
      lastUsedMethodStorage={storage}
    />,
  )
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 50))
  })

  expect(
    screen.getByRole("button", { name: "Sign up with GitHub" }),
  ).toBeInTheDocument()
  expect(screen.queryByTestId("ory/form/node/sso/last-used")).toBeNull()
  expect(storage.get).not.toHaveBeenCalled()
})
