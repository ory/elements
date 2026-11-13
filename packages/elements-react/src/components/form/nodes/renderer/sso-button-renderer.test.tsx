// Copyright © 2026 Ory Corp
// SPDX-License-Identifier: Apache-2.0

import { FlowType, LoginFlow, LoginFlowFromJSON } from "@ory/client-fetch"
import { render, screen, waitFor } from "@testing-library/react"
import loginOidc from "../../../../../.stub-responses/login/1fa/identifier_first/oidc/standalone/initial-form.json"
import loginSaml from "../../../../../.stub-responses/login/1fa/unified/saml/standalone/initial-form.json"
import { useLastUsedMethod } from "../../../../context/last-used-method"
import { OryProvider } from "../../../../context/provider"
import {
  defaultConfiguration,
  memoryLastUsedMethodStorage,
} from "../../../../tests/jest/test-utils"
import { getOryComponents } from "../../../../theme/default"
import { OryNodeSsoButtonProps } from "../../../../types"
import {
  LastUsedMethod,
  recordLastUsedMethod,
} from "../../../../util/last-used-method"
import { OryFormProvider } from "../../form-provider"
import { OryFormSsoButtons } from "../../social"

const config = {
  ...defaultConfiguration,
  project: { ...defaultConfiguration.project, show_last_used_method: true },
}

function SsoButtonProbe({ node, isLastUsed }: OryNodeSsoButtonProps) {
  return (
    <span
      data-testid={`probe/${node.group}/${String(node.attributes.value)}`}
      data-last-used={String(isLastUsed)}
    />
  )
}

function HintProbe() {
  return (
    <output data-testid="probe/hint">
      {JSON.stringify(useLastUsedMethod() ?? null)}
    </output>
  )
}

async function renderSsoButtons(flow: LoginFlow, lastUsed: LastUsedMethod) {
  const storage = memoryLastUsedMethodStorage()
  await recordLastUsedMethod(storage, lastUsed)

  render(
    <OryProvider
      flowType={FlowType.Login}
      flow={flow}
      config={config}
      components={getOryComponents({ Node: { SsoButton: SsoButtonProbe } })}
      lastUsedMethodStorage={storage}
    >
      <OryFormProvider>
        <HintProbe />
        <OryFormSsoButtons />
      </OryFormProvider>
    </OryProvider>,
  )
  await waitFor(() =>
    expect(screen.getByTestId("probe/hint")).toHaveTextContent(
      JSON.stringify(lastUsed),
    ),
  )
}

function markedButtons() {
  return screen
    .getAllByTestId(/^probe\/(oidc|saml)\//)
    .filter((button) => button.dataset.lastUsed === "true")
    .map((button) => button.dataset.testid)
}

test("should mark only the matching provider", async () => {
  await renderSsoButtons(LoginFlowFromJSON(loginOidc), {
    method: "oidc",
    provider: "google",
  })

  expect(screen.getByTestId("probe/oidc/google")).toHaveAttribute(
    "data-last-used",
    "true",
  )
  expect(screen.getByTestId("probe/oidc/github")).toHaveAttribute(
    "data-last-used",
    "false",
  )
  expect(markedButtons()).toEqual(["probe/oidc/google"])
})

test("should mark no button when the last method is password", async () => {
  await renderSsoButtons(LoginFlowFromJSON(loginOidc), { method: "password" })

  expect(screen.getByTestId("probe/oidc/google")).toHaveAttribute(
    "data-last-used",
    "false",
  )
  expect(markedButtons()).toEqual([])
})

test("should match saml provider ids", async () => {
  await renderSsoButtons(LoginFlowFromJSON(loginSaml), {
    method: "saml",
    provider: "okta",
  })

  expect(screen.getByTestId("probe/saml/okta")).toHaveAttribute(
    "data-last-used",
    "true",
  )
  expect(markedButtons()).toEqual(["probe/saml/okta"])
})

test("should not mark a saml button for an oidc record with the same provider id", async () => {
  await renderSsoButtons(LoginFlowFromJSON(loginSaml), {
    method: "oidc",
    provider: "okta",
  })

  expect(screen.getByTestId("probe/saml/okta")).toHaveAttribute(
    "data-last-used",
    "false",
  )
  expect(markedButtons()).toEqual([])
})
